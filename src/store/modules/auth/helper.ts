import type { AuthState } from './index'
import { getRuntime } from '@/runtime'
import { persistentStorage } from '@/utils/storage'

const LOCAL_NAME = 'AUTH_TOKEN'

export function getStorage() {
  return persistentStorage.get<Partial<AuthState>>(LOCAL_NAME)
}

// A login may outlive many access and refresh tokens. Old installations keep
// a null loginId until their first explicit login after this upgrade.
export interface SessionScope {
  origin: string | null
  signedIn: boolean
  accountId: number | null
  loginId: string | null
}

export function matchesSession(scope: SessionScope, state?: Partial<AuthState> | null) {
  return getRuntime().getServerOrigin() === scope.origin && Boolean(state?.token) === scope.signedIn
    && (!scope.signedIn || ((state?.userInfo?.id ?? null) === scope.accountId && (state?.loginId ?? null) === scope.loginId))
}

// The worker shares this short commit lock with extension pages. The Web
// refresh lock that serializes requests is deliberately a separate lock.
export function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  const runtime = getRuntime()
  if (!navigator.locks) return task()
  const origin = runtime.getServerOrigin()
  return navigator.locks.request(`panel-next-${runtime.kind}-session:${origin}`, () => {
    if (origin !== runtime.getServerOrigin()) throw new Error('Session server changed')
    return task()
  })
}

export async function readCurrentSession() {
  await getRuntime().storage.getFreshItem?.(LOCAL_NAME)
  return getStorage()
}

// Publish changes to Pinia only after the local write has succeeded. Chrome's
// flush covers unrelated keys too, so check whether our own write succeeded.
export async function persistSession(state: AuthState | null) {
  if (state) persistentStorage.set(LOCAL_NAME, state)
  else persistentStorage.remove(LOCAL_NAME)
  try {
    await getRuntime().storage.flush?.()
  }
  catch (error) {
    const actual = await readCurrentSession()
    if (JSON.stringify(actual) !== JSON.stringify(state)) throw error
  }
}
