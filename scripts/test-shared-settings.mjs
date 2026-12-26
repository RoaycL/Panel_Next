import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const values = new Map()
const auth = { token: 'device', userInfo: { id: 7 } }
const app = { theme: 'dark', language: 'zh-CN', setTheme(value) { this.theme = value }, setLanguage(value) { this.language = value }, $subscribe() {} }
const panel = { networkMode: 2, panelConfig: { maxWidthUnit: '%', backgroundImageSrc: '/day.jpg' }, setNetworkMode(value) { this.networkMode = value }, applyPanelConfig(value) { this.panelConfig = structuredClone(value) }, $subscribe() {} }
const defaults = { clock: true, search: true, searchHistory: ['private query'], pendingWidgetCleanupIds: ['local.cleanup'], pageLayouts: {}, contentLayout: { schemaVersion: 1, widgets: [] } }
let revision = '1'
let cloud = { maxWidthUnit: '%', backgroundImageSrc: '/day.jpg' }
let posts = 0
let offline = false
let origin = 'https://panel.test'
let hook
let onWrite
const runtime = { kind: 'extension', getServerOrigin: () => origin, storage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), flush: async () => {} } }
const fixture = {
  ref: value => ({ value }), getRuntime: () => runtime, useAuthStore: () => auth, useAppStore: () => app, usePanelState: () => panel,
  migrateWidgetStorage: async () => {},
  withWidgetLayoutLock: (_origin, task) => task(),
  EXTENSION_APPEARANCE_KEY: 'appearance', EXTENSION_WIDGETS_KEY: 'widgets',
  readExtensionWidgets: () => JSON.parse(values.get('widgets') || JSON.stringify(defaults)),
  wallpaperFavoritesKey: (_origin, id) => `favorites:${id}`,
  readWallpaperFavorites: (_storage, key) => JSON.parse(values.get(key) || '[]'),
  onSettingsChanged: listener => { hook = listener },
  getSyncRevision: () => revision, setSyncRevision: value => { revision = value },
  getBootstrap: async () => { if (offline) throw new Error('offline'); return { code: 0, data: { revision, account: { id: auth.userInfo.id }, panel: { config: structuredClone(cloud) } } } },
  mutationPost: async (_url, body, options) => {
    assert.equal(options.queueOnFailure, false, 'Latest settings must not create historic mutation versions')
    assert.equal(options.checkedRevision, revision)
    posts++
    if (onWrite) {
      const intercept = onWrite
      onWrite = undefined
      const result = await intercept(body.panel)
      if (result) return result
    }
    cloud = structuredClone(body.panel)
    revision = String(BigInt(revision) + 1n)
    return { code: 0 }
  },
  trackSyncActivity: task => task(), reportSyncFailure: () => {}, clearSyncFailure: () => {},
  navigator: { onLine: true }, window: { addEventListener() {} }, setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1,
}
globalThis.sharedFixture = fixture
const source = fs.readFileSync('src/runtime/sharedSettings.ts', 'utf8').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
const js = ts.transpileModule(`const { ${Object.keys(fixture).join(', ')} } = globalThis.sharedFixture;\n${source}`, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
let moduleId = 0
const loadApi = () => import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}#${moduleId++}`)
const api = await loadApi()
await api.initializeSharedSettings()
const initialPreferences = { schemaVersion: 1, networkMode: 2, app: { theme: 'dark', language: 'zh-CN' }, widgets: defaults, favorites: [] }
await api.receiveSharedSettings({ ...cloud, sharedPreferences: initialPreferences }, 7, '1')
panel.networkMode = 0
panel.panelConfig.backgroundImageSrc = '/new.jpg'
values.set('widgets', JSON.stringify({ ...defaults, clock: false, sidebarAutoHide: false, clockHourCycle: '12' }))
api.stageWidgetSettings(fixture.readExtensionWidgets())
values.set('favorites:7', JSON.stringify([{ url: '/liked.jpg', title: 'Liked' }]))
hook()
assert.equal(api.settingsSyncState.value, 'pending')
const pendingKeys = [...values.keys()].filter(key => key.startsWith('PANEL_NEXT_LATEST_SETTINGS_V1:') && !key.endsWith(':accepted'))
assert.equal(pendingKeys.length, 1)
const staged = JSON.parse(values.get(pendingKeys[0]))
assert.deepEqual(staged.preferences.widgets.searchHistory, [])
assert.deepEqual(staged.preferences.widgets.pendingWidgetCleanupIds, [])
// Refreshing during the debounce cannot undo the local pending state.
const kept = await api.receiveSharedSettings({ ...cloud, sharedPreferences: initialPreferences }, 7, '1')
assert.equal(kept.backgroundImageSrc, '/new.jpg')
assert.equal(panel.networkMode, 0)
await api.flushLatestSettings()
assert.equal(posts, 1)
assert.equal(cloud.sharedPreferences.widgets.clock, false)
assert.equal(cloud.sharedPreferences.widgets.sidebarAutoHide, false)
assert.equal(cloud.sharedPreferences.widgets.clockHourCycle, '12')
assert.equal(cloud.sharedPreferences.favorites[0].url, '/liked.jpg')
assert.equal(api.settingsSyncState.value, 'synced')
assert.equal(values.has(pendingKeys[0]), false)
// A stale cached bootstrap cannot undo an accepted settings save.
assert.equal((await api.receiveSharedSettings({ ...cloud, backgroundImageSrc: '/stale.jpg' }, 7, '1')).backgroundImageSrc, '/new.jpg')
// Offline modifications replace one pending slot; reconnect sends only newest.
offline = true
panel.panelConfig.backgroundImageSrc = '/offline-a.jpg'; hook(); await api.flushLatestSettings()
panel.panelConfig.backgroundImageSrc = '/offline-b.jpg'; hook(); await api.flushLatestSettings()
assert.equal(JSON.parse(values.get(pendingKeys[0])).panel.backgroundImageSrc, '/offline-b.jpg')
offline = false
await api.flushLatestSettings()
assert.equal(cloud.backgroundImageSrc, '/offline-b.jpg')
const fresh = { ...cloud, sharedPreferences: { ...cloud.sharedPreferences, networkMode: 1, app: { theme: 'light', language: 'en-US' } } }
await api.receiveSharedSettings(fresh, 7, String(BigInt(revision) + 1n))
assert.equal(panel.networkMode, 1); assert.equal(app.theme, 'light'); assert.equal(app.language, 'en-US')
const beforePosts = posts
hook(); await api.flushLatestSettings()
assert.equal(posts, beforePosts, 'Applying remote settings must not echo them back')
// Scope changes cannot send another account/server pending state.
panel.panelConfig.backgroundImageSrc = '/pending-private.jpg'; hook()
auth.userInfo.id = 8
await api.flushLatestSettings()
assert.equal(posts, beforePosts)
const originalOrigin = origin
origin = 'https://other.test'
await api.flushLatestSettings()
assert.equal(posts, beforePosts)
auth.token = ''
hook(); await api.flushLatestSettings()
assert.equal(posts, beforePosts)
origin = originalOrigin
auth.token = 'device'
console.log('Latest settings, all preference fields, offline coalescing, stale cache protection, echo suppression and scope isolation passed.')

// Account 8 opens a legacy server in a browser with unrelated offline pages.
const page = menu => ({
  contentLayout: { schemaVersion: 1, widgets: [{ id: 'meal', type: 'core.meal', config: { menu } }] },
  itemOrder: ['widget:meal'],
})
const size = columns => ({ columns, rows: 1 })
const widgetState = () => JSON.parse(values.get('widgets'))
const serverWidgets = () => cloud.sharedPreferences.widgets
const sharedSlot = `PANEL_NEXT_LATEST_SETTINGS_V1:${encodeURIComponent(origin)}:8`
const guest = page('guest')
const other = page('other account')
const own = page('my page')
const localLegacy = page('unscoped local legacy').contentLayout
const mixed = {
  ...defaults,
  contentLayout: localLegacy,
  pageLayouts: { '7:99': other, 'guest:1': guest, '8:2': own, '80:2': other },
  bookmarkLayouts: { '7:123': size(1), 'guest:101': size(1), '8:20': size(1), '80:20': size(1) },
}
values.set('widgets', JSON.stringify(mixed))
cloud = { maxWidthUnit: 'px' }
await api.receiveSharedSettings(cloud, 8, revision)
await api.flushLatestSettings()
assert.deepEqual(serverWidgets().pageLayouts, { '8:2': own })
assert.deepEqual(serverWidgets().bookmarkLayouts, { '8:20': size(1) })
assert.deepEqual(serverWidgets().contentLayout.widgets, [])
assert.deepEqual(serverWidgets().searchHistory, [])
assert.deepEqual(serverWidgets().pendingWidgetCleanupIds, [])

// A polluted older server must never overwrite a different local partition.
const cloudLegacy = page('account legacy').contentLayout
const polluted = {
  ...cloud,
  sharedPreferences: {
    ...cloud.sharedPreferences, widgets: {
      ...mixed, contentLayout: cloudLegacy,
      pageLayouts: { 'guest:1': other, '7:99': guest, '8:3': own },
      bookmarkLayouts: { 'guest:101': size(2), '7:123': size(2), '8:30': size(1) },
    },
  },
}
const clean = await api.receiveSharedSettings(polluted, 8, revision)
assert.deepEqual(clean.sharedPreferences.widgets.pageLayouts, { '8:3': own })
assert.deepEqual(clean.sharedPreferences.widgets.bookmarkLayouts, { '8:30': size(1) })
assert.deepEqual(clean.sharedPreferences.widgets.contentLayout, cloudLegacy)
assert.deepEqual(widgetState().pageLayouts, { '7:99': other, 'guest:1': guest, '8:3': own, '80:2': other })
assert.deepEqual(widgetState().bookmarkLayouts, { '7:123': size(1), 'guest:101': size(1), '8:30': size(1), '80:20': size(1) })
assert.deepEqual(widgetState().contentLayout, localLegacy)
assert.deepEqual(widgetState().searchHistory, [])
assert.deepEqual(widgetState().pendingWidgetCleanupIds, defaults.pendingWidgetCleanupIds)
assert.equal(values.has(sharedSlot), false)
cloud = polluted

// A clock toggle shouldn't replace remote pages. Re-read and rebase after
// a 1502, including any changes made between the failed POST and the retry.
const beforeRetry = posts
api.stageWidgetSettings({ ...widgetState(), clock: false })
assert.deepEqual(Object.keys(JSON.parse(values.get(sharedSlot)).preferences.widgets.pageLayouts), ['8:3'])
serverWidgets().pageLayouts['8:4'] = page('remote page')
serverWidgets().pageLayouts['8:3'] = page('remote edit')
serverWidgets().bookmarkLayouts['8:30'] = size(2)
cloud.sharedPreferences.app.language = 'zh-CN'
cloud.backgroundImageSrc = '/another-device.jpg'
onWrite = (proposed) => {
  assert.deepEqual(proposed.sharedPreferences.widgets.pageLayouts['8:4'], page('remote page'))
  serverWidgets().pageLayouts['8:5'] = page('created during retry')
  delete serverWidgets().pageLayouts['8:3']
  serverWidgets().sidebarAutoHide = false
  revision = String(BigInt(revision) + 1n)
  return { code: 1502 }
}
await api.flushLatestSettings()
assert.equal(posts, beforeRetry + 2)
assert.deepEqual(serverWidgets().pageLayouts, { '8:4': page('remote page'), '8:5': page('created during retry') })
assert.deepEqual(serverWidgets().bookmarkLayouts, { '8:30': size(2) })
assert.equal(serverWidgets().clock, false)
assert.equal(serverWidgets().sidebarAutoHide, false)
assert.equal(cloud.sharedPreferences.app.language, 'zh-CN')
assert.equal(cloud.backgroundImageSrc, '/another-device.jpg')
assert.equal(cloud.clockShow, false)
assert.equal(values.has(sharedSlot), false)
assert.deepEqual((await api.receiveSharedSettings({}, 8, '1')).sharedPreferences.widgets.pageLayouts, serverWidgets().pageLayouts)

// Disconnect, remove a page, change a second one and resize an icon. A fresh
// module with only durable data must merge the intent with new cloud fields.
fixture.navigator.onLine = false
const edited = widgetState()
delete edited.pageLayouts['8:4']
edited.pageLayouts['8:5'] = page('edited locally')
edited.bookmarkLayouts['8:30'] = size(1)
api.stageWidgetSettings(edited)
panel.panelConfig.logoText = 'local title'
// The panel subscription fires before the debounced widget save.
hook()
assert.deepEqual(JSON.parse(values.get(sharedSlot)).preferences.widgets.pageLayouts, { '8:5': page('edited locally') })
values.set('widgets', JSON.stringify(edited))
hook()
await api.flushLatestSettings()
serverWidgets().pageLayouts['8:6'] = page('created while offline')
serverWidgets().bookmarkLayouts['8:60'] = size(2)
cloud.backgroundImageSrc = '/other-wallpaper.jpg'
cloud.sharedPreferences.app.theme = 'light'
revision = String(BigInt(revision) + 1n)
const restarted = await loadApi()
const merged = await restarted.receiveSharedSettings(cloud, 8, revision)
assert.equal(merged.logoText, 'local title')
assert.equal(merged.backgroundImageSrc, '/other-wallpaper.jpg')
assert.deepEqual(merged.sharedPreferences.widgets.pageLayouts, { '8:5': page('edited locally'), '8:6': page('created while offline') })
assert.deepEqual(merged.sharedPreferences.widgets.bookmarkLayouts, { '8:30': size(1), '8:60': size(2) })
fixture.navigator.onLine = true
await restarted.flushLatestSettings()
assert.deepEqual(serverWidgets().pageLayouts, merged.sharedPreferences.widgets.pageLayouts)
assert.deepEqual(serverWidgets().bookmarkLayouts, merged.sharedPreferences.widgets.bookmarkLayouts)
assert.equal(cloud.logoText, 'local title')
assert.equal(cloud.backgroundImageSrc, '/other-wallpaper.jpg')
assert.equal(values.has(sharedSlot), false)

// An edit made while a request is in flight survives completion of that request.
restarted.stageWidgetSettings({ ...widgetState(), clock: true })
onWrite = () => { restarted.stageWidgetSettings({ ...widgetState(), clock: false }) }
await restarted.flushLatestSettings()
assert.equal(serverWidgets().clock, true)
assert.equal(JSON.parse(values.get(sharedSlot)).preferences.widgets.clock, false)
await restarted.flushLatestSettings()
assert.equal(serverWidgets().clock, false)
assert.equal(values.has(sharedSlot), false)

// The first request succeeds, then a second device changes that field while
// our separate local title edit is still pending.
restarted.stageWidgetSettings({ ...widgetState(), clock: true })
onWrite = () => {
  panel.panelConfig.logoText = 'next local title'
  restarted.scheduleSettingsSync()
}
await restarted.flushLatestSettings()
serverWidgets().clock = false
cloud.clockShow = false
revision = String(BigInt(revision) + 1n)
await restarted.flushLatestSettings()
assert.equal(serverWidgets().clock, false)
assert.equal(cloud.clockShow, false)
assert.equal(cloud.logoText, 'next local title')
assert.equal(values.has(sharedSlot), false)

// Old pending slots have no dirty-key metadata. Preserve explicit account
// edits but do not infer deletion of an independently created cloud page.
values.set(sharedSlot, JSON.stringify({ panel: { widgets: localLegacy }, preferences: { ...initialPreferences, widgets: mixed } }))
await restarted.flushLatestSettings()
assert.equal(cloud.widgets, undefined)
assert.deepEqual(serverWidgets().pageLayouts, { '8:2': own, '8:5': page('edited locally'), '8:6': page('created while offline') })
assert.deepEqual(serverWidgets().bookmarkLayouts, { '8:20': size(1), '8:30': size(1), '8:60': size(2) })
assert.equal(values.has(sharedSlot), false)
console.log('Account/guest partitions, legacy migration, three-way setting and layout merges, offline restart, revision retries and in-flight edits passed.')

// An old receipt can supply newer scoped preferences, never a locally sourced
// unkeyed strip left by another user on this device.
values.set(`${sharedSlot}:accepted`, JSON.stringify({
  revision, snapshot: { panel: { widgets: localLegacy }, preferences: { ...initialPreferences, widgets: mixed } },
}))
const receipt = await restarted.receiveSharedSettings({ widgets: cloudLegacy }, 8, '0')
assert.deepEqual(receipt.widgets, cloudLegacy)
assert.deepEqual(receipt.sharedPreferences.widgets.contentLayout.widgets, [])
assert.deepEqual(receipt.sharedPreferences.widgets.pageLayouts, { '8:2': own })
// Two independent modules, the actual extension adapter, and no onChanged
// delivery. A lock handoff must see the other tab's durable changes anyway.
const adapterSource = fs.readFileSync('src/runtime/extension.ts', 'utf8').replace(/^import .*$/gm, '')
const adapterJs = ts.transpileModule(adapterSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { ChromeStorageAdapter } = await import(`data:text/javascript;base64,${Buffer.from(adapterJs).toString('base64')}`)
const locks = new Map()
const manager = {
  request(name, task) {
    const work = (locks.get(name) || Promise.resolve()).then(task)
    locks.set(name, work.catch(() => {}))
    return work
  },
}
const disk = {}
let failNextWrite = false
const area = {
  get: async key => ({ [key]: disk[key] }),
  set: async (pairs) => {
    if (failNextWrite) {
      failNextWrite = false
      throw new Error('disk full')
    }
    Object.assign(disk, pairs)
  },
  remove: async (keys) => { for (const key of [keys].flat()) delete disk[key] },
}
cloud = { maxWidthUnit: '%', sharedPreferences: structuredClone(initialPreferences) }
async function makeTab() {
  const storage = new ChromeStorageAdapter(area, { addListener() {} })
  storage.setOrigin(origin)
  const tabPanel = { ...panel }
  const tabApp = { ...app }
  const navigator = { onLine: false, locks: manager }
  const widgets = () => JSON.parse(storage.getItem('widgets') || JSON.stringify(defaults))
  globalThis.sharedFixture = {
    ...fixture, navigator, getRuntime: () => ({ ...runtime, storage }),
    usePanelState: () => tabPanel, useAppStore: () => tabApp, readExtensionWidgets: widgets,
    withWidgetLayoutLock: (origin, task) => manager.request(`panel-next-layout:${origin}`, task),
  }
  const api = await loadApi()
  const apply = () => api.receiveSharedSettings(cloud, auth.userInfo.id, revision)
  await apply()
  return { api, navigator, widgets, storage, panel: tabPanel, app: tabApp, apply }
}
const left = await makeTab()
const right = await makeTab()
left.panel.networkMode = 1
left.api.scheduleSettingsSync()
left.api.stageWidgetSettings({ ...left.widgets(), clock: false }, [], [], ['clock'])
right.app.theme = 'light'
right.api.scheduleSettingsSync()
right.api.stageWidgetSettings({ ...right.widgets(), sidebarDensity: 'compact', search: false }, [], [], ['sidebarDensity'])
await Promise.all([left.api.flushLatestSettings(), right.api.flushLatestSettings()])
const offlineTab = await makeTab()
assert.equal(offlineTab.panel.networkMode, 1)
assert.equal(offlineTab.app.theme, 'light')
assert.equal(offlineTab.widgets().clock, false)
assert.equal(offlineTab.widgets().sidebarDensity, 'compact')
assert.equal(offlineTab.widgets().search, true, 'an unedited control must not enter pending')
await left.apply()
assert.equal(left.widgets().sidebarDensity, 'compact', 'bootstrap reads fresh pending before applying a stale snapshot')

// While A uploads, B must save offline without waiting for A's network lock.
left.navigator.onLine = true
onWrite = async () => {
  right.panel.panelConfig.logoText = 'during upload'
  right.api.scheduleSettingsSync()
  await right.api.flushLatestSettings()
}
await left.api.flushLatestSettings()
assert.equal(serverWidgets().clock, false)
assert.equal(cloud.sharedPreferences.networkMode, 1)
assert.equal(cloud.sharedPreferences.app.theme, 'light')
assert.equal(serverWidgets().sidebarDensity, 'compact')
assert.equal(cloud.logoText, undefined)
const remaining = JSON.parse(await left.storage.getFreshItem(sharedSlot))
assert.deepEqual(remaining.changes.panel, ['logoText'])
assert.deepEqual(remaining.changes.widgets, [])
await Promise.all([left.api.flushLatestSettings(), offlineTab.api.flushLatestSettings()])
assert.equal(cloud.logoText, 'during upload')
assert.equal(await right.storage.getFreshItem(sharedSlot), null)

// A storage event has changed the visible clock to false, but right's
// original baseline was true. Explicitly turning it back on must win.
right.api.stageWidgetSettings({ ...right.widgets(), clock: true }, [], [], ['clock'])
await right.api.flushLatestSettings()
await left.api.flushLatestSettings()
assert.equal(serverWidgets().clock, true)
assert.equal(cloud.clockShow, true)
assert.equal(await right.storage.getFreshItem(sharedSlot), null)

// A failed asynchronous stage must be visible. Keep the failed edit in
// memory for retry, even after briefly switching to another identity.
failNextWrite = true
const original = console.error
console.error = () => {}
try {
  right.api.stageWidgetSettings({ ...right.widgets(), search: false }, [], [], ['search'])
  await right.api.flushLatestSettings()
}
finally { console.error = original }
assert.equal(right.api.settingsSyncState.value, 'error')
assert.match(right.api.settingsSyncError.value, /disk full/)
const sentCount = posts
auth.userInfo.id = 9
right.navigator.onLine = true
await right.api.flushLatestSettings()
assert.equal(posts, sentCount)
assert.equal(await right.storage.getFreshItem(sharedSlot.replace(/:8$/, ':9')), null)
auth.userInfo.id = 8
await right.api.flushLatestSettings()
assert.equal(serverWidgets().search, false)
assert.equal(right.api.settingsSyncState.value, 'synced')
assert.equal(await right.storage.getFreshItem(sharedSlot), null)
console.log('Independent offline adapters, stale bootstrap, concurrent POST/acknowledgement, storage failure and account switch passed.')
// A masked edit never enumerates stale reactive layouts. Unrelated old
// settings and private fields must not be forwarded to the pending slot.
right.navigator.onLine = false
const staleControls = {
  clockSeconds: true, clock: false, searchHistory: ['private'],
  get pageLayouts() { throw new Error('read unrelated page data') },
  get bookmarkLayouts() { throw new Error('read unrelated bookmark data') },
}
right.api.stageWidgetSettings(staleControls, [], [], ['clockSeconds', 'searchHistory'])
await right.api.flushLatestSettings()
const scalar = JSON.parse(await right.storage.getFreshItem(sharedSlot))
assert.deepEqual(scalar.changes.widgets, ['clockSeconds'])
assert.deepEqual(scalar.changes.panel, ['clockShowSecond'])
assert.equal(scalar.panel.clockShowSecond, true)
assert.deepEqual(scalar.preferences.widgets.searchHistory, [])

// Wait for a lock handoff and mutate the original Vue model before it
// resolves. Only the explicitly captured values can be committed.
const local = right.widgets()
local.pageLayouts = { '8:11': page('first'), '7:22': other }
local.bookmarkLayouts = { '8:120': size(2), 'guest:1': size(1) }
right.api.stageWidgetSettings(local, ['8:11', '7:22'], ['8:120', 'guest:1'], [])
local.pageLayouts['8:11'].contentLayout.widgets[0].config.menu = 'uncommitted'
local.bookmarkLayouts['8:120'].columns = 1
await right.api.flushLatestSettings()
const changed = JSON.parse(await right.storage.getFreshItem(sharedSlot))
assert.deepEqual(changed.changes.pageLayouts, ['8:11'])
assert.deepEqual(changed.changes.bookmarkLayouts, ['8:120'])
assert.deepEqual(changed.preferences.widgets.pageLayouts['8:11'], page('first'))
assert.deepEqual(changed.preferences.widgets.bookmarkLayouts['8:120'], size(2))
await left.api.flushLatestSettings()
assert.deepEqual(serverWidgets().pageLayouts['8:11'], page('first'))
assert.deepEqual(serverWidgets().bookmarkLayouts['8:120'], size(2))
delete local.pageLayouts['8:11']
delete local.bookmarkLayouts['8:120']
right.api.stageWidgetSettings(local, ['8:11'], ['8:120'], [])
await right.api.flushLatestSettings()
await left.api.flushLatestSettings()
assert.equal(serverWidgets().pageLayouts['8:11'], undefined)
assert.equal(serverWidgets().bookmarkLayouts['8:120'], undefined)

// A replacement login can have the same account and server. Invalidate the
// refresh while it waits for the layout lock, or during the last storage read.
for (const boundary of ['layout', 'receipt']) {
  let current = true
  const before = structuredClone(disk)
  const read = right.storage.getFreshItem.bind(right.storage)
  let reads = 0
  right.storage.getFreshItem = async (key) => {
    reads++
    if (key.endsWith(':accepted')) current = false
    return read(key)
  }
  const update = right.api.receiveSharedSettings({ ...cloud, logoText: 'stale response' }, 8, revision, () => current)
  if (boundary === 'layout') current = false
  await update
  right.storage.getFreshItem = read
  assert.equal(reads === 0, boundary === 'layout')
  assert.deepEqual(disk, before)
  assert.notEqual(right.panel.panelConfig.logoText, 'stale response')
}
console.log('Explicit setting isolation, detached page edits, deletions and obsolete login rejection passed.')
delete globalThis.sharedFixture
