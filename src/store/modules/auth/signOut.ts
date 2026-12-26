import { useAuthStore } from './index'
import type { SessionScope } from './helper'
import { logout } from '@/api'

// Both account menus wait for the server, then clear only the login that
// initiated the request. A refresh during /logout keeps the same loginId.
export async function signOut() {
  const auth = useAuthStore()
  const scope = auth.captureSession()
  try {
    const result = await logout()
    if (result.code !== 0 && auth.token) return 'login.logoutUnconfirmed'
  }
  catch {
    return auth.isSessionCurrent(scope) ? 'login.logoutUnconfirmed' : 'login.sessionChanged'
  }
  return finishSignOut(scope)
}

export async function finishSignOut(scope: SessionScope) {
  const auth = useAuthStore()
  try {
    // A confirmed rejection from the refresh endpoint may have cleared it.
    if (!auth.token) {
      const guest = { ...scope, signedIn: false, accountId: null, loginId: null }
      return await auth.checkSession(guest) ? null : 'login.sessionChanged'
    }
    return await auth.removeToken(scope) ? null : 'login.sessionChanged'
  }
  catch (error) {
    console.warn('Sign-out failed while clearing the local session', error instanceof Error ? error.name : 'StorageError')
    return 'login.sessionClearFailed'
  }
}
