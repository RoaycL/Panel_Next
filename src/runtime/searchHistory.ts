export function normalizeSearchHistory(entries: unknown): string[] {
  if (!Array.isArray(entries)) return []
  return Array.from(new Set(entries.filter((item): item is string => typeof item === 'string')
    .map(item => item.trim()).filter(item => item.length > 0 && item.length <= 200))).slice(0, 10)
}
export function addSearchHistory(entries: string[], query: string): string[] {
  return normalizeSearchHistory([query, ...entries])
}

type LocalStore = Pick<import('./types').StorageAdapter, 'getItem' | 'setItem' | 'removeItem' | 'flush'>

// A public page has the owner's account ID even when the visitor is signed out.
export function searchHistoryKey(origin: string | null, accountId: number | undefined, signedIn: boolean, surface: 'dashboard' | 'desk' = 'dashboard') {
  const id = accountId && Number.isSafeInteger(accountId) && accountId > 0 ? accountId : null
  const owner = id ? `${signedIn ? 'account' : 'public'}:${id}` : 'guest'
  return `PANEL_NEXT_SEARCH_HISTORY_V2:${surface}:${encodeURIComponent(origin || 'local')}:${owner}`
}

export function readLocalHistory(storage: LocalStore, key: string) {
  try { return normalizeSearchHistory(JSON.parse(storage.getItem(key) ?? '[]')) }
  catch { return [] }
}

export async function writeLocalHistory(storage: LocalStore, key: string, entries: string[]) {
  const values = normalizeSearchHistory(entries)
  if (values.length) storage.setItem(key, JSON.stringify(values))
  else storage.removeItem(key)
  await storage.flush?.()
}

// Old dashboards mixed queries from different accounts. Preserve a local copy
// before the next layout save removes them, without assigning them to a user.
export async function preserveUnassignedHistory(storage: LocalStore, origin: string | null, entries: string[]) {
  if (!entries.length) return
  const key = `PANEL_NEXT_SEARCH_HISTORY_UNASSIGNED_V1:${encodeURIComponent(origin || 'local')}`
  if (storage.getItem(key) === null)
    await writeLocalHistory(storage, key, entries)
}
