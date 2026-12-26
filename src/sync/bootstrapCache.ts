import { getBootstrap } from '@/api/sync'
import { getRuntime } from '@/runtime'
import { isBootstrapResponseV1, isBootstrapUnchanged, parseBootstrapSnapshot, prepareBootstrapSnapshot, serializeBootstrapSnapshot, withBootstrapAccount } from './bootstrapSnapshot'
import { knownSyncRevision } from './revision'
import { retryNetworkOperation } from './retry'

export const BOOTSTRAP_SNAPSHOT_KEY_PREFIX = 'PANEL_NEXT_BOOTSTRAP_SNAPSHOT_V1.'

function cacheKey(accountId: number) {
  return `${BOOTSTRAP_SNAPSHOT_KEY_PREFIX}${accountId}`
}

// Only hold the per-origin lock around a local read/commit. Another tab may
// have finished a newer request while this page was waiting for the network.
async function withLatestSnapshot<T>(origin: string, accountId: number, run: (raw: string | null) => Promise<T>) {
  const { storage } = getRuntime()
  const key = cacheKey(accountId)
  const commit = async () => {
    if (origin !== getRuntime().getServerOrigin()) throw new Error('Dashboard server changed')
    const raw = storage.getFreshItem ? await storage.getFreshItem(key) : storage.getItem(key)
    if (origin !== getRuntime().getServerOrigin()) throw new Error('Dashboard server changed')
    return run(raw)
  }
  if (typeof navigator !== 'undefined' && navigator.locks)
    return navigator.locks.request(`panel-next-snapshot:${origin}`, commit)
  return commit()
}

async function persistSnapshot(key: string, serialized: string, current: () => boolean) {
  const storage = getRuntime().storage
  const previous = storage.getItem(key)
  try {
    storage.setItem(key, serialized)
    await storage.flush?.()
    if (!current()) return false
    // Only the active account needs a bootstrap snapshot. Old account
    // snapshots can otherwise consume the extension's shared local quota.
    const staleKeys = storage.keys?.().filter(candidate =>
      candidate.startsWith(BOOTSTRAP_SNAPSHOT_KEY_PREFIX) && candidate !== key,
    ) ?? []
    staleKeys.forEach(candidate => storage.removeItem(candidate))
    if (staleKeys.length) {
      try {
        await storage.flush?.()
      }
      catch (error) {
        console.warn('Failed to prune stale bootstrap snapshots.', error)
      }
    }
    return true
  }
  catch (error) {
    console.warn('[dashboard.snapshot] write failed', error instanceof Error ? error.name : 'storage')
    if (!current() || storage.getItem(key) !== serialized) return false
    try {
      if (previous === null)
        storage.removeItem(key)
      else
        storage.setItem(key, previous)
      await storage.flush?.()
    }
    catch {
      // Storage may still be unavailable. The caller reports the failed write.
    }
    return false
  }
}

export function readBootstrapSnapshot(accountId: number) {
  const runtime = getRuntime()
  if (runtime.kind !== 'extension')
    return null
  const origin = runtime.getServerOrigin()
  if (!origin)
    return null
  // Reads never rewrite or remove an old value outside the commit lock.
  // The next successful network refresh saves legacy envelopes as v2.
  return parseBootstrapSnapshot(runtime.storage.getItem(cacheKey(accountId)), origin, accountId)
}

/** The trusted snapshot revision is the last durably applied client cursor. */
export function readBootstrapRevisionCursor(accountId: number): Sync.Revision | null {
  return readBootstrapSnapshot(accountId)?.cursorRevision ?? null
}

export async function updateBootstrapAccount(user: User.Info, current: () => boolean = () => true) {
  const runtime = getRuntime()
  const origin = runtime.getServerOrigin()
  const id = user.id
  if (!id || !origin || runtime.kind !== 'extension') return true
  return withLatestSnapshot(origin, id, async (raw) => {
    if (!current()) return false
    const cached = parseBootstrapSnapshot(raw, origin, id)
    if (!cached) return true
    const data = withBootstrapAccount(cached.data, user)
    const serialized = data && serializeBootstrapSnapshot(data, origin, id, cached.savedAt)
    return serialized ? persistSnapshot(cacheKey(id), serialized, current) : false
  })
}

export interface BootstrapRefreshResult {
  status: 'live' | 'saved' | 'too-large' | 'write-failed' | 'invalid' | 'network' | 'blocked' | 'legacy' | 'superseded' | 'unchanged'
  data: Sync.BootstrapResponseV1 | null
  savedAt: string | null
  attempts: number
  account?: Sync.BootstrapAccount
  resetFrom?: Sync.Revision
}

/** One request budget per refresh. Only transport errors are retried. A
 * storage failure never sends the caller back to the bootstrap endpoint. */
export async function refreshBootstrapSnapshot(
  accountId?: number,
  current: () => boolean = () => true,
  ifRevision?: Sync.Revision,
): Promise<BootstrapRefreshResult> {
  const runtime = getRuntime()
  const origin = runtime.getServerOrigin()
  const cache = runtime.kind === 'extension' && origin && accountId
  const startRevision = knownSyncRevision()
  const before = cache ? runtime.storage.getItem(cacheKey(accountId)) : null
  const result = await retryNetworkOperation(async () => {
    try {
      if (!current()) return { code: 1, data: null }
      return await getBootstrap(ifRevision)
    }
    catch (error) {
      if (error && typeof error === 'object' && 'retryable' in error && error.retryable === false) {
        // Legacy servers may not implement the versioned bootstrap route.
        if ('status' in error && (error.status === 404 || error.status === 405))
          return null
        return { code: 1, data: null }
      }
      throw error
    }
  }, cache ? undefined : [0])
  const empty = { data: null, savedAt: null, attempts: result.attempts }
  if (!current()) return { ...empty, status: 'blocked' }
  if (!result.ok)
    return { ...empty, status: 'network' }
  if (!result.value || result.value.code === -1)
    return { ...empty, status: 'legacy' }
  if (result.value.code !== 0)
    return { ...empty, status: 'blocked' }
  const data = result.value.data
  const stale = { ...empty, status: 'superseded' as const }
  if (isBootstrapUnchanged(data, ifRevision, accountId)) {
    if (knownSyncRevision() !== ifRevision) return stale
    return { ...empty, status: 'unchanged', account: data.account }
  }
  if (!data || typeof data !== 'object' || 'unchanged' in data || (accountId && data.account?.id !== accountId))
    return { ...empty, status: 'invalid' }

  const savedAt = new Date().toISOString()
  const prepared = cache ? prepareBootstrapSnapshot(data, origin, accountId, savedAt) : null
  if (cache ? !prepared : !isBootstrapResponseV1(data))
    return { ...empty, status: 'invalid' }

  // A backup restore can legitimately lower the revision. Only allow this
  // after an independent server confirmation with an unchanged local base.
  let resetFrom: Sync.Revision | undefined
  if (startRevision && BigInt(data.revision) < BigInt(startRevision)) {
    if (!current() || knownSyncRevision() !== startRevision
      || (cache && runtime.storage.getItem(cacheKey(accountId)) !== before)) return stale
    const confirmation = await getBootstrap(data.revision)
    empty.attempts++
    if (confirmation.code !== 0 || !current() || knownSyncRevision() !== startRevision) return stale
    const verified = confirmation.data
    if (!isBootstrapUnchanged(verified, data.revision, accountId)
      && !(isBootstrapResponseV1(verified) && verified.account.id === data.account.id
        && verified.revision === data.revision)) return stale
    resetFrom = startRevision
  }

  const stillCurrent = () => {
    const cursor = knownSyncRevision()
    return current() && (resetFrom ? cursor === resetFrom : !cursor || BigInt(data.revision) >= BigInt(cursor))
  }
  if (!stillCurrent()) return stale
  const live = { ...empty, data, resetFrom }
  if (!cache || !origin || !accountId || !prepared)
    return { ...live, status: 'live' }
  const key = cacheKey(accountId)
  return withLatestSnapshot<BootstrapRefreshResult>(origin, accountId, async (raw) => {
    if (!stillCurrent() || (resetFrom && raw !== before)) return stale
    const latest = parseBootstrapSnapshot(raw, origin, accountId)
    if (!resetFrom && latest && (BigInt(latest.cursorRevision) > BigInt(data.revision)
      || (raw !== before && latest.cursorRevision === data.revision))) return stale
    // Older servers ignore ifRevision. Ignore timestamp-only differences
    // only after comparing the entire panel, so legacy edits remain visible.
    if (ifRevision === data.revision && latest?.cursorRevision === data.revision
      && JSON.stringify(latest.data.panel) === JSON.stringify(data.panel))
      return { ...empty, status: 'unchanged', account: data.account }
    if (!prepared.serialized) return { ...live, status: 'too-large' }
    if (!await persistSnapshot(key, prepared.serialized, current))
      return { ...live, status: 'write-failed' }
    return { ...live, savedAt, status: 'saved' }
  })
}
