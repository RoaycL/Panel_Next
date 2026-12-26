import { defineStore } from 'pinia'
import axios from 'axios'
import { getStorage, matchesSession, persistSession, readCurrentSession, withSessionLock } from './helper'
import type { SessionScope } from './helper'
import { VisitMode } from '@/enums/auth'
import { getRuntime } from '@/runtime'
import { useAppStore } from '@/store/modules/app'
import { getDeviceIdentity } from '@/runtime/device'
import { clearWidgetNetworkState } from '@/widgets/networkState'

export interface AuthState {
  token: string | null
  refreshToken: string | null
  loginId: string | null
  authMode: 'legacy' | 'device'
  accessExpiresAt: string | null
  refreshExpiresAt: string | null
  userInfo: User.Info | null
  visitMode: VisitMode
}

function defaultState(): AuthState {
  return {
    token: null,
    refreshToken: null,
    loginId: null,
    authMode: 'legacy',
    accessExpiresAt: null,
    refreshExpiresAt: null,
    userInfo: null,
    visitMode: VisitMode.VISIT_MODE_LOGIN,
  }
}

function credentials(pair: Login.DeviceSessionRefreshResponse) {
  if (!pair || typeof pair.accessToken !== 'string' || !pair.accessToken.trim()
    || typeof pair.refreshToken !== 'string' || !pair.refreshToken.trim()
    || !Number.isFinite(Date.parse(pair.accessExpiresAt)) || !Number.isFinite(Date.parse(pair.refreshExpiresAt)))
    throw new Error('Incomplete session response')
  return {
    token: pair.accessToken,
    refreshToken: pair.refreshToken,
    accessExpiresAt: pair.accessExpiresAt,
    refreshExpiresAt: pair.refreshExpiresAt,
  }
}

// A rejected access token is recoverable. Only an explicit rejection of the
// refresh credential by the session endpoint ends a Web device session.
async function refreshWeb(refreshToken: string) {
  try {
    const { data } = await axios.post(
      `${getRuntime().getApiBaseUrl()}/v1/sessions/refresh`,
      { refreshToken, ...getDeviceIdentity() },
      { headers: { lang: useAppStore().language }, timeout: 8000 },
    )
    if (data.code === 1001) return 'rejected'
    return data.code === 0 ? credentials(data.data) : 'unavailable'
  }
  catch (error) {
    if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0) && error.response?.data?.code === 1001)
      return 'rejected'
    return 'unavailable'
  }
}

let pending: { scope: SessionScope; promise: Promise<boolean> } | undefined

export const useAuthStore = defineStore('auth-store', {
  state: (): AuthState => ({ ...defaultState(), ...getStorage() }),

  actions: {
    captureSession(): SessionScope {
      return {
        origin: getRuntime().getServerOrigin(),
        signedIn: Boolean(this.token),
        accountId: this.token ? this.userInfo?.id ?? null : null,
        loginId: this.loginId,
      }
    },

    isSessionCurrent(scope: SessionScope) {
      return matchesSession(scope, this) && matchesSession(scope, getStorage())
    },

    async checkSession(scope: SessionScope) {
      if (!this.isSessionCurrent(scope)) return false
      if (getRuntime().kind === 'web') return true
      return withSessionLock(async () => {
        const latest = await readCurrentSession()
        return matchesSession(scope, latest) && matchesSession(scope, this)
      })
    },

    async saveDeviceLogin(session: Login.DeviceSessionLoginResponse, scope: SessionScope) {
      return withSessionLock(async () => {
        const latest = await readCurrentSession()
        if (!matchesSession(scope, latest) || !matchesSession(scope, this)) return false
        if (!session?.user?.id) throw new Error('Missing login account')
        const state: AuthState = {
          ...defaultState(), ...credentials(session), authMode: 'device', userInfo: session.user,
          // Older servers can reuse their session ID on the same device.
          loginId: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
        }
        await persistSession(state)
        if (getRuntime().getServerOrigin() !== scope.origin) return false
        this.$state = state
        clearWidgetNetworkState()
        return true
      })
    },

    applyStoredSession(stored: Partial<AuthState>) {
      if (stored.token) this.$state = { ...defaultState(), ...stored }
    },

    async refreshSession(): Promise<boolean> {
      if (this.authMode !== 'device' || !this.refreshToken) return false
      return this.renewSession()
    },

    async upgradeLegacyExtensionSession(): Promise<boolean> {
      if (getRuntime().kind !== 'extension' || this.authMode !== 'legacy' || !this.token) return true
      return this.renewSession()
    },

    async renewSession(): Promise<boolean> {
      if (pending && this.isSessionCurrent(pending.scope)) return pending.promise
      const runtime = getRuntime()
      const scope = this.captureSession()
      const { token, refreshToken, authMode } = this
      if (!scope.origin || !token) return false

      const run = async () => {
        // A different tab may have rotated while we waited for the Web lock.
        const read = async () => {
          const saved = await readCurrentSession()
          return matchesSession(scope, saved) && matchesSession(scope, this) ? saved : null
        }
        const changed = (saved: Partial<AuthState>) => saved.token !== token
          || (saved.refreshToken ?? null) !== refreshToken || (saved.authMode ?? 'legacy') !== authMode
        const adopt = (saved: Partial<AuthState>) => {
          if (!saved.token || !saved.refreshToken || saved.authMode !== 'device') return false
          this.applyStoredSession(saved)
          return true
        }

        let result: Awaited<ReturnType<typeof refreshWeb>> | 'renewed' | 'changed'
        if (runtime.kind === 'extension') {
          if (!runtime.renewSession || !scope.origin) return false
          const device = getDeviceIdentity()
          await runtime.storage.flush?.()
          if (!this.isSessionCurrent(scope)) return false
          result = await runtime.renewSession({
            origin: scope.origin, mode: authMode, accessToken: token, loginId: scope.loginId,
            device, language: useAppStore().language,
          })
        }
        else {
          const saved = await read()
          if (!saved || !refreshToken) return false
          if (changed(saved)) return adopt(saved)
          result = await refreshWeb(refreshToken)
        }

        return withSessionLock(async () => {
          const latest = await read()
          if (!latest) return false
          // A worker can commit the pair even if its reply channel closes.
          if (changed(latest)) return adopt(latest)
          if (result === 'rejected') {
            await persistSession(null)
            this.$state = defaultState()
            clearWidgetNetworkState()
            return false
          }
          if (typeof result === 'string') return false
          const updated = { ...defaultState(), ...latest, ...result }
          await persistSession(updated)
          return adopt(updated)
        })
      }

      const promise = runtime.kind === 'web' && navigator.locks
        ? navigator.locks.request('panel-next-device-session-refresh', run)
        : run()
      pending = { scope, promise }
      try {
        return await promise
      }
      catch (error) {
        console.warn('Could not renew local session', error instanceof Error ? error.name : 'storage unavailable')
        return false
      }
      finally {
        if (pending?.promise === promise) pending = undefined
      }
    },

    saveProfile() {
      const scope = this.captureSession()
      if (!scope.signedIn || !scope.accountId) return
      return withSessionLock(async () => {
        const latest = await readCurrentSession()
        if (!latest || !matchesSession(scope, latest) || !matchesSession(scope, this)) return
        await persistSession({ ...defaultState(), ...latest, userInfo: this.userInfo, visitMode: this.visitMode })
      }).catch((error) => {
        console.warn('Could not persist profile metadata', error instanceof Error ? error.name : 'storage unavailable')
      })
    },

    setUserInfo(userInfo: User.Info) {
      if (this.token && this.userInfo?.id && this.userInfo.id !== userInfo.id) return
      if (this.userInfo && JSON.stringify(this.userInfo) === JSON.stringify(userInfo)) return
      this.userInfo = userInfo
      return this.saveProfile()
    },

    setVisitMode(visitMode: VisitMode) {
      if (this.visitMode === visitMode) return
      this.visitMode = visitMode
      return this.saveProfile()
    },

    async removeToken(scope: SessionScope) {
      return withSessionLock(async () => {
        const latest = await readCurrentSession()
        if (!matchesSession(scope, latest) || !matchesSession(scope, this)) return false
        await persistSession(null)
        this.$state = defaultState()
        clearWidgetNetworkState()
        return true
      })
    },
  },
})
