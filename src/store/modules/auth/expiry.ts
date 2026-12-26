import type { AuthState } from './index'

// A finite refresh deadline is normal for the Web. Only an old extension
// session needs one early refresh to adopt the non-expiring extension policy.
export function needsSessionRefresh(
  session: Pick<AuthState, 'accessExpiresAt' | 'refreshExpiresAt'>,
  runtime: 'web' | 'extension',
  now = Date.now(),
) {
  const expiry = Date.parse(session.accessExpiresAt ?? '')
  return !Number.isFinite(expiry) || expiry - now < 60_000
    || (runtime === 'extension' && new Date(session.refreshExpiresAt ?? '').getUTCFullYear() < 9999)
}
