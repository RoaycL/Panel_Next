import { ref } from 'vue'
import { migrateWidgetStorage, withWidgetLayoutLock } from '@/widgets/context'
import { getBootstrap } from '@/api/sync'
import { mutationPost } from '@/api/panel/mutation'
import { useAppStore, useAuthStore, usePanelState } from '@/store'
import { getSyncRevision, setSyncRevision } from '@/sync/revision'
import { getRuntime } from './index'
import { EXTENSION_APPEARANCE_KEY, EXTENSION_WIDGETS_KEY, readExtensionWidgets } from './extensionAppearance'
import type { ExtensionWidgetPreferences } from './extensionAppearance'
import { readWallpaperFavorites, wallpaperFavoritesKey } from './wallpaperFavorites'
import type { FavoriteWallpaper } from './wallpaperFavorites'
import { onSettingsChanged } from './settingsEvents'
import { clearSyncFailure, reportSyncFailure, trackSyncActivity } from '@/sync/activity'

export interface SharedPreferences {
  schemaVersion: 1
  networkMode: 0 | 1 | 2
  app: { theme: 'auto' | 'light' | 'dark', language: 'zh-CN' | 'en-US' }
  widgets: ExtensionWidgetPreferences
  favorites: FavoriteWallpaper[]
}
interface SettingsSnapshot { panel: Panel.panelConfig, preferences: SharedPreferences }
interface PendingSettings extends SettingsSnapshot { changes: ChangedKeys }
export const settingsSyncState = ref<'local' | 'pending' | 'syncing' | 'synced' | 'error'>('local')
export const settingsSyncError = ref('')
const PREFIX = 'PANEL_NEXT_LATEST_SETTINGS_V1:'
const SIZE_ERROR = '设置超过同步安全上限（800 KB），请减少过大的组件配置或布局后重试；本机设置仍保留。'
let applying = false
let timer: ReturnType<typeof setTimeout> | undefined
let activeFlush: Promise<void> | null = null
let activeScope = ''
let observed: SettingsSnapshot | undefined
const unstored = new Map<string, PendingSettings>()
const storing = new Map<string, Promise<boolean>>()

function scope() {
  const auth = useAuthStore()
  return auth.token && auth.userInfo?.id ? `${encodeURIComponent(getRuntime().getServerOrigin() || '')}:${auth.userInfo.id}` : ''
}

function partition<T>(layouts: Record<string, T> | undefined, id: number, own = true) {
  const prefix = `${id}:`
  return Object.fromEntries(Object.entries(layouts ?? {}).filter(([key]) => key.startsWith(prefix) === own))
}

function scopedWidgets(widgets: ExtensionWidgetPreferences, id: number, fromCloud = false): ExtensionWidgetPreferences {
  return {
    ...widgets,
    pageLayouts: partition(widgets.pageLayouts, id),
    bookmarkLayouts: partition(widgets.bookmarkLayouts, id),
    // Only the account's server response may supply an unkeyed migration source.
    contentLayout: fromCloud && widgets.contentLayout ? widgets.contentLayout : { schemaVersion: 1, widgets: [] },
    searchHistory: [],
    pendingWidgetCleanupIds: [],
  }
}

function scopedConfig(config: Panel.panelConfig, id: number): Panel.panelConfig {
  const shared = config.sharedPreferences
  if (shared?.schemaVersion !== 1 || !shared.widgets) return config
  return { ...config, sharedPreferences: { ...shared, widgets: scopedWidgets(shared.widgets, id, true) } }
}

function capture(id: number, local = readExtensionWidgets()): SettingsSnapshot {
  const app = useAppStore()
  const panel = usePanelState()
  const runtime = getRuntime()
  // Store notifications carry no widget edits. Keep the already detached
  // widget branch, so a theme update never re-clones every page.
  const reuseWidgets = observed?.preferences.widgets === local
  const widgets = reuseWidgets ? local : scopedWidgets(local, id)
  const config = { ...panel.panelConfig }
  delete config.sharedPreferences
  delete config.widgets // Never copy a legacy layout out of local appearance.
  config.clockShow = widgets.clock
  config.clockShowSecond = widgets.clockSeconds
  config.searchBoxShow = widgets.search
  // Detach the baseline from reactive view models before subsequent edits.
  const snapshot: SettingsSnapshot = JSON.parse(JSON.stringify({
    panel: config,
    preferences: {
      schemaVersion: 1, networkMode: panel.networkMode === 0 || panel.networkMode === 1 ? panel.networkMode : 2,
      app: { theme: app.theme, language: app.language }, widgets: reuseWidgets ? undefined : widgets,
      favorites: readWallpaperFavorites(runtime.storage, wallpaperFavoritesKey(runtime.getServerOrigin(), id), runtime.getServerOrigin()),
    },
  }))
  if (reuseWidgets) snapshot.preferences.widgets = widgets
  return snapshot
}

// The durable three-way diff needs only the keys that changed since the local
// baseline. The staged snapshot holds their values; an absent key is a deletion.
function groups(snapshot: SettingsSnapshot) {
  const { networkMode, favorites, app } = snapshot.preferences
  const { pageLayouts, bookmarkLayouts, ...widgets } = snapshot.preferences.widgets
  return { panel: snapshot.panel, settings: { networkMode, favorites }, app, widgets, pageLayouts, bookmarkLayouts }
}
type Groups = ReturnType<typeof groups>
type ChangedKeys = Record<keyof Groups, string[]>

// Go and the browser may serialize an unchanged object in different key order.
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length
    && keys.every(key => Object.hasOwn(b, key) && sameValue(Reflect.get(a, key), Reflect.get(b, key)))
}

function changesSince(before: SettingsSnapshot | undefined, after: SettingsSnapshot) {
  const old = before && groups(before)
  const next = groups(after)
  const changes = {} as ChangedKeys
  for (const name of Object.keys(next) as (keyof Groups)[]) {
    if (old?.[name] === next[name]) {
      changes[name] = []
      continue
    }
    const a: Record<string, unknown> = { ...old?.[name] }
    const b: Record<string, unknown> = { ...next[name] }
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    changes[name] = [...keys].filter(key => !sameValue(a[key], b[key]))
  }
  return changes
}

// Overlay only edited fields on the newest cloud state. A page (including its
// order) and a bookmark size are atomic; unrelated pages may change in parallel.
function mergeSettings(remote: SettingsSnapshot, local: SettingsSnapshot, changes: ChangedKeys): SettingsSnapshot {
  const cloud = groups(remote)
  const staged = groups(local)
  function merge<K extends keyof Groups>(group: K): Groups[K] {
    const result = { ...cloud[group] }
    const source = staged[group]
    for (const key of changes[group] as (keyof Groups[K])[]) {
      if (Object.hasOwn(source, key)) result[key] = source[key]
      else delete result[key]
    }
    return result
  }
  return {
    panel: merge('panel'),
    preferences: {
      ...remote.preferences, ...merge('settings'), app: merge('app'),
      widgets: { ...merge('widgets'), pageLayouts: merge('pageLayouts'), bookmarkLayouts: merge('bookmarkLayouts') },
    },
  }
}

function overlayPending(config: Panel.panelConfig, pending: PendingSettings): Panel.panelConfig {
  const { sharedPreferences, ...panel } = config
  const preferences = sharedPreferences?.schemaVersion === 1 && sharedPreferences.widgets ? sharedPreferences : pending.preferences
  const merged = mergeSettings({ panel, preferences }, pending, pending.changes)
  return { ...merged.panel, sharedPreferences: merged.preferences }
}

function readPending(raw: string | null, id: number): PendingSettings | null {
  try {
    const value = JSON.parse(raw || 'null')
    if (!value?.panel || value.preferences?.schemaVersion !== 1 || !value.preferences.widgets) return null
    // Pre-upgrade pending slots can contain foreign maps and no diff. Keep
    // their own explicit values without inferring deletions of newer pages.
    delete value.panel.sharedPreferences
    delete value.panel.widgets
    value.preferences.widgets = scopedWidgets(value.preferences.widgets, id)
    value.changes ??= changesSince(undefined, value)
    for (const field of ['pageLayouts', 'bookmarkLayouts'])
      value.changes[field] = value.changes[field].filter((name: string) => name.startsWith(`${id}:`))
    return value
  }
  catch { return null }
}

function tooLarge(serialized: string) {
  return new TextEncoder().encode(serialized).byteLength > 800 * 1024
}

function syncFailed(error: unknown) {
  settingsSyncState.value = 'error'
  settingsSyncError.value = error instanceof Error ? error.message : String(error)
  reportSyncFailure(`设置同步失败：${settingsSyncError.value}`)
}

function combine(previous: PendingSettings | null, edit: PendingSettings): PendingSettings {
  if (!previous) return edit
  const changes = { ...edit.changes }
  for (const field of Object.keys(changes) as (keyof Groups)[])
    changes[field] = [...new Set([...previous.changes[field], ...changes[field]])]
  return { ...mergeSettings(previous, edit, edit.changes), changes }
}

// Serialize the durable read/modify/write separately from upload. Another
// tab must be able to save and close even when a POST takes a long time.
function withPendingSlot<T>(key: string, id: number, task: (raw: string | null, checkOrigin: () => void) => Promise<T>): Promise<T> {
  const runtime = getRuntime()
  const checkOrigin = () => {
    if (`${encodeURIComponent(runtime.getServerOrigin() || '')}:${id}` !== key)
      throw new Error('服务器已切换，取消旧页面设置写入')
  }
  const run = async () => {
    checkOrigin()
    const { storage } = runtime
    const raw = storage.getFreshItem ? await storage.getFreshItem(PREFIX + key) : storage.getItem(PREFIX + key)
    checkOrigin()
    return task(raw, checkOrigin)
  }
  return navigator.locks ? navigator.locks.request(`panel-next-pending-settings:${key}`, run) : run()
}

function persistPending(key: string, id: number): Promise<boolean> {
  const running = storing.get(key)
  if (running) return running
  if (!unstored.has(key)) return Promise.resolve(true)
  const task = withPendingSlot(key, id, async (raw, checkOrigin) => {
    const { storage } = getRuntime()
    const previous = readPending(raw, id)
    while (unstored.has(key)) {
      checkOrigin()
      const edit = unstored.get(key)!
      const serialized = JSON.stringify(combine(previous, edit))
      if (tooLarge(serialized)) throw new Error(SIZE_ERROR)
      storage.setItem(PREFIX + key, serialized)
      await storage.flush?.()
      if (unstored.get(key) === edit) unstored.delete(key)
    }
  }).then(() => {
    storing.delete(key)
    return unstored.has(key) ? persistPending(key, id) : true
  }, (error) => {
    storing.delete(key)
    if (key === scope()) syncFailed(error)
    return false
  })
  storing.set(key, task)
  return task
}

export function scheduleSettingsSync() { stageSettings() }

type PreferenceKey = keyof ExtensionWidgetPreferences
interface WidgetEdit {
  preferences: ExtensionWidgetPreferences
  pages?: readonly string[]
  bookmarks?: readonly string[]
  fields?: readonly PreferenceKey[]
}

export function stageWidgetSettings(
  preferences: ExtensionWidgetPreferences,
  pages?: readonly string[],
  bookmarks?: readonly string[],
  fields?: readonly PreferenceKey[],
) {
  stageSettings({ preferences, pages, bookmarks, fields })
}

// Read only explicitly edited keys. The baseline is already detached, but
// edited pages and bookmark sizes can still be live Vue proxies at this point.
function copyEdits<T extends object>(baseline: T, source: T, keys: string[]): T {
  const result = { ...baseline }
  for (const key of keys as (keyof T)[]) {
    const value = source && Object.hasOwn(source, key) ? source[key] : undefined
    if (value === undefined) delete result[key]
    else result[key] = typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value
  }
  return result
}

const mirrors = { clockShow: 'clock', clockShowSecond: 'clockSeconds', searchBoxShow: 'search' } as const
const mirrorKeys = Object.keys(mirrors) as (keyof typeof mirrors)[]

function applyWidgetEdit(base: SettingsSnapshot, source: ExtensionWidgetPreferences, changes: ChangedKeys): SettingsSnapshot {
  const previous = base.preferences.widgets
  const widgets = copyEdits(previous, source, changes.widgets)
  if (changes.pageLayouts.length)
    widgets.pageLayouts = copyEdits(previous.pageLayouts, source.pageLayouts, changes.pageLayouts)
  if (changes.bookmarkLayouts.length)
    widgets.bookmarkLayouts = copyEdits(previous.bookmarkLayouts, source.bookmarkLayouts, changes.bookmarkLayouts)
  const panel = { ...base.panel }
  for (const name of mirrorKeys) {
    if (changes.panel.includes(name)) panel[name] = widgets[mirrors[name]]
  }
  return { panel, preferences: { ...base.preferences, widgets } }
}

function stageSettings(edit?: WidgetEdit, migrate = false) {
  const key = scope()
  const id = useAuthStore().userInfo?.id
  if (applying || !id || !key || key !== activeScope || !observed) return
  // A Pinia event between a widget edit and its debounced local save must
  // not read old widgets. A stale page can only stage its edited controls.
  const explicit = edit?.pages !== undefined && edit.bookmarks !== undefined && edit.fields !== undefined
  const snapshot = explicit ? observed : capture(id, edit?.preferences ?? observed.preferences.widgets)
  const changes: ChangedKeys = explicit
    ? { pageLayouts: [], bookmarkLayouts: [], widgets: [], panel: [], app: [], settings: [] }
    : changesSince(observed, snapshot)
  if (edit) {
    const { pages, bookmarks, fields } = edit
    // Explicit edits outrank this tab's baseline: after another tab toggles
    // a control, the user can deliberately set it back to its original value.
    if (pages) changes.pageLayouts = pages.filter(name => name.startsWith(`${id}:`))
    if (bookmarks) changes.bookmarkLayouts = bookmarks.filter(name => name.startsWith(`${id}:`))
    if (fields) changes.widgets = fields.filter(name => !['contentLayout', 'searchHistory', 'pendingWidgetCleanupIds', 'pageLayouts', 'bookmarkLayouts'].includes(name))
    changes.panel = mirrorKeys.filter(name => changes.widgets.includes(mirrors[name]))
    changes.settings = []
    changes.app = []
  }
  if (!migrate && !Object.values(changes).some(keys => keys.length)) return
  const next = edit && explicit
    ? applyWidgetEdit(observed, edit.preferences, changes)
    : mergeSettings(observed, snapshot, changes)
  if (tooLarge(JSON.stringify(next))) return syncFailed(new Error(SIZE_ERROR))
  observed = next
  unstored.set(key, combine(unstored.get(key) ?? null, { ...next, changes }))
  settingsSyncState.value = 'pending'
  void persistPending(key, id)
  clearTimeout(timer)
  timer = setTimeout(() => { void flushLatestSettings() }, 450)
}

export async function flushLatestSettings(): Promise<void> {
  const key = scope()
  const id = useAuthStore().userInfo?.id
  if (!key || !id || !await persistPending(key, id) || key !== scope() || !navigator.onLine) return
  if (activeFlush) return activeFlush
  const task = flushLatestSettingsInternal()
  activeFlush = task
  try { await task }
  finally {
    if (activeFlush === task) activeFlush = null
    if (settingsSyncState.value === 'pending' && navigator.onLine && scope() && (unstored.has(scope()) || getRuntime().storage.getItem(PREFIX + scope())))
      setTimeout(() => { void flushLatestSettings() }, 0)
  }
}

function acknowledge(key: string, id: number, bytes: string | null, sent: PendingSettings, latest: string | null) {
  const storage = getRuntime().storage
  const slot = PREFIX + key
  if (latest === bytes) {
    storage.removeItem(slot)
    return
  }
  // A second edit arrived during the POST. Retire the first edit's keys so
  // a later retry won't replay them over a newer remote change.
  const next = readPending(latest, id)
  if (!next) return
  const changed = changesSince(sent, next)
  for (const field of Object.keys(next.changes) as (keyof Groups)[]) {
    const accepted = new Set(sent.changes[field])
    next.changes[field] = next.changes[field].filter(name => !accepted.has(name) || changed[field].includes(name))
  }
  if (Object.values(next.changes).some(keys => keys.length)) storage.setItem(slot, JSON.stringify(next))
  else storage.removeItem(slot)
}

async function flushLatestSettingsInternal() {
  const key = scope()
  const runtime = getRuntime()
  const accountId = useAuthStore().userInfo?.id
  if (!key || !accountId) return
  const run = async () => {
    if (scope() !== key) return
    const slot = PREFIX + key
    const readLatest = () => withPendingSlot(key, accountId, async raw => raw)
    const bytes = await readLatest()
    if (scope() !== key) return
    const pending = readPending(bytes, accountId)
    if (!pending) {
      if (bytes) throw new Error('待同步设置格式无效，请重新保存设置')
      if (!unstored.has(key) && settingsSyncState.value === 'pending') settingsSyncState.value = 'synced'
      return
    }
    settingsSyncState.value = 'syncing'
    for (let attempt = 0; attempt < 3; attempt++) {
      const baseline = await getBootstrap()
      if (scope() !== key) return
      const latest = await readLatest()
      if (scope() !== key) return
      if (latest !== bytes || unstored.has(key)) {
        settingsSyncState.value = latest || unstored.has(key) ? 'pending' : 'synced'
        return
      }
      if (baseline.code !== 0 || baseline.data?.account.id !== accountId) throw new Error('无法读取当前账号的云端设置，稍后重试')
      setSyncRevision(baseline.data.revision, { authoritative: true })
      const current = scopedConfig(baseline.data.panel.config, accountId)
      const panel = overlayPending(current, pending)
      if (tooLarge(JSON.stringify(panel))) throw new Error(SIZE_ERROR)
      // Pin the revision used for the merge even if another mutation is queued.
      const result = await mutationPost('/panel/userConfig/set', { panel }, { queueOnFailure: false, checkedRevision: baseline.data.revision })
      if (scope() !== key) return
      if (result.code === 1502) continue
      if (result.code !== 0) throw new Error(result.msg || '设置同步失败')
      // A delayed bootstrap must see the actual merged state, not stale input.
      const { sharedPreferences: preferences, ...acceptedPanel } = panel
      const snapshot = { panel: acceptedPanel, preferences }
      const revision = getSyncRevision()
      await withPendingSlot(key, accountId, async (raw) => {
        if (scope() !== key) return
        runtime.storage.setItem(`${slot}:accepted`, JSON.stringify({ revision, snapshot, scoped: true }))
        acknowledge(key, accountId, bytes, pending, raw)
        await runtime.storage.flush?.()
      })
      if (scope() !== key) return
      settingsSyncState.value = unstored.has(key) || runtime.storage.getItem(slot) ? 'pending' : 'synced'
      settingsSyncError.value = ''
      clearSyncFailure()
      return
    }
    throw new Error('另一端正在修改设置，稍后自动同步最新选择')
  }
  try {
    await trackSyncActivity(async () => {
      if (navigator.locks) await navigator.locks.request(`panel-next-latest-settings:${key}`, run)
      else await run()
    })
  }
  catch (error) {
    if (scope() !== key) return
    syncFailed(error)
  }
}

/** Apply the newest account-scoped settings, never an older pending snapshot. */
export async function receiveSharedSettings(
  config: Panel.panelConfig,
  accountId: number,
  revision: Sync.Revision,
  isCurrent: () => boolean = () => true,
): Promise<Panel.panelConfig> {
  const key = scope()
  if (!key || useAuthStore().userInfo?.id !== accountId || !isCurrent()) return config
  const runtime = getRuntime()
  const { storage } = runtime
  return withWidgetLayoutLock(runtime.getServerOrigin(), async () => {
    if (scope() !== key || !isCurrent()) return config
    await storage.getFreshItem?.(EXTENSION_WIDGETS_KEY)
    if (scope() !== key || !isCurrent()) return config
    return withPendingSlot(key, accountId, async (raw) => {
      if (scope() !== key || !isCurrent()) return config
      await storage.getFreshItem?.(`${PREFIX}${key}:accepted`)
      if (scope() !== key || !isCurrent()) return config
      const effective = applySharedSettings(key, config, accountId, revision, raw)
      try { await storage.flush?.() }
      catch (error) { if (scope() === key) syncFailed(error) }
      return effective
    })
  })
}

function applySharedSettings(key: string, config: Panel.panelConfig, accountId: number, revision: Sync.Revision, raw: string | null) {
  const runtime = getRuntime()
  const durable = readPending(raw, accountId)
  const edit = unstored.get(key)
  const pending = edit ? combine(durable, edit) : durable
  let incoming = config
  try {
    const accepted = JSON.parse(runtime.storage.getItem(`${PREFIX}${key}:accepted`) || 'null')
    if (accepted?.snapshot && BigInt(accepted.revision) > BigInt(revision)) {
      incoming = { ...accepted.snapshot.panel, sharedPreferences: accepted.snapshot.preferences }
      if (!accepted.scoped) {
        // Old receipts captured unowned local strips. Only the actual account
        // response is a reliable source for these two legacy migration fields.
        incoming.widgets = config.widgets
        if (incoming.sharedPreferences?.widgets)
          incoming.sharedPreferences.widgets.contentLayout = config.sharedPreferences?.widgets?.contentLayout ?? { schemaVersion: 1, widgets: [] }
      }
    }
  }
  catch { /* Invalid receipts cannot prevent fresh cloud state. */ }
  const scoped = scopedConfig(incoming, accountId)
  const effective = pending ? overlayPending(scoped, pending) : scoped
  const shared = effective.sharedPreferences
  applying = true
  try {
    if (shared?.schemaVersion === 1) {
      const panel = usePanelState()
      const app = useAppStore()
      if ([0, 1, 2].includes(shared.networkMode)) panel.setNetworkMode(shared.networkMode)
      if (['auto', 'light', 'dark'].includes(shared.app?.theme)) app.setTheme(shared.app.theme)
      if (['zh-CN', 'en-US'].includes(shared.app?.language)) app.setLanguage(shared.app.language)
      if (shared.widgets && typeof shared.widgets === 'object') {
        const current = readExtensionWidgets()
        const widgets = {
          ...shared.widgets,
          pageLayouts: { ...partition(current.pageLayouts, accountId, false), ...shared.widgets.pageLayouts },
          bookmarkLayouts: { ...partition(current.bookmarkLayouts, accountId, false), ...shared.widgets.bookmarkLayouts },
          contentLayout: current.contentLayout,
          searchHistory: [],
          pendingWidgetCleanupIds: current.pendingWidgetCleanupIds,
        }
        runtime.storage.setItem(EXTENSION_WIDGETS_KEY, JSON.stringify(widgets))
      }
      const favoriteKey = wallpaperFavoritesKey(runtime.getServerOrigin(), accountId)
      if (Array.isArray(shared.favorites)) runtime.storage.setItem(favoriteKey, JSON.stringify(shared.favorites))
    }
    usePanelState().applyPanelConfig(effective)
    if (runtime.kind === 'extension') runtime.storage.setItem(EXTENSION_APPEARANCE_KEY, JSON.stringify(effective))
    activeScope = key
    observed = capture(accountId)
    settingsSyncState.value = pending ? 'pending' : 'synced'
  }
  finally { applying = false }
  // Migrate only this account's data. A concurrent first sync from another
  // device is authoritative for any fields the user hasn't actually edited.
  if (!shared && !pending) stageSettings(undefined, true)
  if (pending || unstored.has(key)) void flushLatestSettings()
  return effective
}

export async function initializeSharedSettings() {
  try { await migrateWidgetStorage(EXTENSION_WIDGETS_KEY) }
  catch (error) { syncFailed(error) }
  const storage = getRuntime().storage
  if (storage.getItem('PANEL_NEXT_EXTENSION_LAYOUT_HISTORY_V1') !== null) {
    storage.removeItem('PANEL_NEXT_EXTENSION_LAYOUT_HISTORY_V1')
    void storage.flush?.().catch(() => { settingsSyncState.value = 'error' })
  }
  onSettingsChanged((page) => {
    if (page) stageWidgetSettings(readExtensionWidgets(), [page], [], [])
    else scheduleSettingsSync()
  })
  usePanelState().$subscribe(scheduleSettingsSync, { detached: true, flush: 'sync' })
  useAppStore().$subscribe(scheduleSettingsSync, { detached: true, flush: 'sync' })
  window.addEventListener('online', () => { void flushLatestSettings() })
  setInterval(() => { void flushLatestSettings() }, 30_000)
}
