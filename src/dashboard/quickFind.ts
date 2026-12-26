import type { DashboardGroup } from './core'
import { isDesktopGroup } from './core'
import type { ThemeIconName } from '@/themes/types'

export type QuickAction = 'settings' | 'widgets' | 'add' | 'groups' | 'backup' | 'style' | 'server' | 'queue'
export type QuickTarget =
  | { kind: 'bookmark', card: Panel.ItemInfo, group: string }
  | { kind: 'group', id: number, count: number }
  | { kind: 'action', action: QuickAction }

export interface QuickEntry {
  title: string
  icon: ThemeIconName
  target: QuickTarget
  detail: string
  name: string
  keywords: string
}

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().trim()

// Keep the index in memory for the lifetime of the dialog only. Search all
// fields locally, but never print query strings or credentials in the list.
function host(url: string) {
  try {
    return new URL(url).host
  }
  catch {
    return ''
  }
}

export function quickEntries(
  groups: readonly DashboardGroup[],
  actions: readonly { action: QuickAction, title: string, icon: ThemeIconName, aliases: string }[],
): QuickEntry[] {
  const entries: QuickEntry[] = actions.map(({ action, title, icon, aliases }) => ({
    target: { kind: 'action', action }, icon, title, name: normalize(title), detail: '', keywords: normalize(aliases),
  }))
  const pages = groups.filter(isDesktopGroup)
  for (const group of pages) {
    if (group.id == null)
      continue
    const title = group.title || ''
    entries.push({
      target: { kind: 'group', id: group.id, count: group.items.length }, title,
      icon: 'folder', name: normalize(title), detail: '', keywords: '',
    })
  }
  for (const group of pages) {
    for (const card of group.items) {
      const detail = host(card.url) || host(card.lanUrl || '')
      const title = card.title || detail
      entries.push({
        target: { kind: 'bookmark', card, group: group.title || '' }, title, detail,
        icon: 'externalLink', name: normalize(title),
        keywords: normalize([group.title, card.url, card.lanUrl, card.description].join('\n')),
      })
    }
  }
  return entries
}

export type QuickFilter = 'all' | QuickTarget['kind']

// Stable buckets preserve desktop order for equally good matches. Each
// whitespace-separated word can match a different field of the same entry.
export function matchQuickEntries(entries: readonly QuickEntry[], input: string, filter: QuickFilter) {
  const query = normalize(input)
  const tokens = query.split(/\s+/)
  const buckets: QuickEntry[][] = [[], [], [], []]
  for (const entry of entries) {
    if (filter !== 'all' && entry.target.kind !== filter)
      continue
    if (!query || entry.name === query)
      buckets[0].push(entry)
    else if (entry.name.startsWith(query))
      buckets[1].push(entry)
    else if (tokens.every(word => entry.name.includes(word)))
      buckets[2].push(entry)
    else if (tokens.every(word => entry.name.includes(word) || entry.keywords.includes(word)))
      buckets[3].push(entry)
  }
  return buckets.flat()
}
