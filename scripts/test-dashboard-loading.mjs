import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { computed, ref } from 'vue'

const read = file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const dashboard = read('views/extension/index.vue')

// Run production TS with explicitly supplied transports, storage and router.
function load(source, imports = {}, globals = {}) {
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  new Function('exports', 'require', ...Object.keys(globals), code)(exports, (id) => {
    assert.ok(Object.hasOwn(imports, id), `Unexpected import ${id}`)
    return imports[id]
  }, ...Object.values(globals))
  return exports
}
function fromView(names, globals) {
  const functions = names.map(name => {
    const match = dashboard.match(new RegExp(`(?:async )?function ${name}\\b[\\s\\S]*?\\n\\}`))
    assert.ok(match, `Missing ${name}`)
    return `export ${match[0]}`
  })
  return load(functions.join('\n'), {}, globals)
}

const { mountOnFirstOpen } = fromView(['mountOnFirstOpen'], { computed })
const show = ref(false)
const mounted = mountOnFirstOpen(show)
assert.equal(mounted.value, false)
show.value = true
assert.equal(mounted.value, true)
show.value = false
assert.equal(mounted.value, true, 'closing keeps the dialog instance and transition alive')
for (const name of ['UserHubModal', 'IconGalleryModal', 'WidgetSettingsModal', 'WallpaperLibraryModal', 'ConflictResolverModal', 'OfflineQueueManager']) {
  const flag = dashboard.match(new RegExp(`<${name}\\s+v-if="(\\w+)"`))?.[1]
  assert.ok(flag && dashboard.includes(`const ${flag} = mountOnFirstOpen(`), name)
}


// Only the bookmark container should own Enter / Space. Text controls, native
// widget buttons, repeated key events and IME confirmations keep their behavior.
assert.match(dashboard, /@keydown\.self="handleCanvasKeydown/)
{
  const calls = []
  const { handleCanvasKeydown } = fromView(['handleCanvasKeydown'], {
    handleCardClick: card => calls.push(card.id),
    openCardContextMenuFromKeyboard: event => calls.push(event.key),
    openWidgetContextMenuFromKeyboard: event => { if (event.key === 'F10') calls.push('widget-menu') },
  })
  const target = {}
  const bookmark = { kind: 'bookmark', card: { id: 123 } }
  const widget = { kind: 'widget', group: { members: [{}] } }
  function keydown(key, item, extra = {}) {
    let prevented = false
    handleCanvasKeydown({ key, target, currentTarget: target, preventDefault() { prevented = true }, ...extra }, item)
    return prevented
  }
  for (const key of [' ', 'Enter']) {
    assert.equal(keydown(key, widget, { target: {} }), false)
    assert.equal(keydown(key, widget), false)
    for (const extra of [{ target: {} }, { isComposing: true }, { defaultPrevented: true }])
      assert.equal(keydown(key, bookmark, extra), false)
    assert.equal(keydown(key, bookmark), true)
    assert.equal(keydown(key, bookmark, { repeat: true }), true)
  }
  keydown('F10', widget, { shiftKey: true })
  keydown('ContextMenu', bookmark)
  assert.deepEqual(calls, [123, 123, 'widget-menu', 'ContextMenu'])
}

// Migrate only the current account's server layout. Local legacy content may
// be claimed once by the guest even if a signed-in account arrived first.
{
  const strip = id => ({ schemaVersion: 1, widgets: [{ id }] })
  const widgetPreferences = ref({ contentLayout: strip('local'), pageLayouts: {} })
  const views = []
  const dirtyPageLayoutKeys = new Set()
  const view = fromView(['adoptLegacyWebWidgets', 'openPageLayout'], {
    widgetPreferences, authStore: { userInfo: { id: 7 } }, signedIn: ref(true),
    isWebRuntime: false, dirtyPreferenceKeys: new Set(), dirtyPageLayoutKeys, canArrangeDashboard: ref(true),
    scheduleSaveExtensionWidgets: () => {}, emptyPageLayout: () => ({ contentLayout: strip(null) }),
    loadExtensionWidgetLayout: layout => views.push(layout.widgets[0].id),
  })
  const cloud = { sharedPreferences: { widgets: { contentLayout: strip('remote') } } }
  view.openPageLayout('7:1')
  view.openPageLayout('8:1', cloud)
  view.openPageLayout('7:1', cloud)
  view.openPageLayout('7:2', cloud)
  view.openPageLayout('guest:1')
  view.openPageLayout('guest:2')
  assert.deepEqual(views, [null, null, 'remote', null, 'local', null])
  assert.deepEqual([...dirtyPageLayoutKeys], ['7:1', 'guest:1'])
  assert.deepEqual(widgetPreferences.value.contentLayout.widgets, [])
}

const expiry = load(read('store/modules/auth/expiry.ts'))
const session = {
  accessExpiresAt: new Date(Date.now() + 900_000).toISOString(),
  refreshExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
}
assert.equal(expiry.needsSessionRefresh(session, 'web'), false)
assert.equal(expiry.needsSessionRefresh(session, 'extension'), true)
assert.equal(expiry.needsSessionRefresh({ ...session, refreshExpiresAt: '9999-12-31T23:59:59Z' }, 'extension'), false)
assert.equal(expiry.needsSessionRefresh({ ...session, accessExpiresAt: null }, 'web'), true)
assert.equal(expiry.needsSessionRefresh(session, 'web', Date.now() + 850_000), true)

const publicAccount = { visitMode: 1, user: { id: 7 } }
async function navigate(runtime, reply, token = null) {
  let probes = 0
  let guard
  const api = load(read('api/system/user.ts'), {
    '@/utils/request': {},
    '@/utils/request/axios': {
      async post(url) {
        assert.equal(url, '/user/getAuthInfo')
        probes++
        if (!reply) throw new Error('offline')
        return { data: reply }
      },
    },
    '@/enums/auth': load(read('enums/auth/index.ts')),
  })
  const { setupPageGuard } = load(read('router/permission.ts'), {
    '@/store': { useAuthStore: () => ({ ...session, token, authMode: 'device' }) },
    '@/store/modules/user': { useUserStore: () => ({ userInfo: {} }) },
    '@/runtime/extensionLogin': {},
    '@/store/modules/auth/expiry': expiry,
    '@/api/system/user': api,
  }, { __PANEL_RUNTIME__: runtime })
  setupPageGuard({ beforeEach: fn => { guard = fn } })
  const to = { name: 'Home', path: '/', meta: {} }
  const destinations = []
  await guard(to, {}, next => destinations.push(next))
  assert.equal(destinations.length, 1)
  assert.equal(probes, runtime === 'web' && !token ? 1 : 0)
  return [destinations[0], to.meta.publicAccount]
}
assert.deepEqual(await navigate('web', { code: 1001 }), [{ name: 'login', replace: true }, undefined])
assert.deepEqual(await navigate('web', { code: 0, data: publicAccount }), [undefined, publicAccount])
for (const args of [['web', null], ['web', { code: 1200 }], ['extension', null], ['web', null, 'signed-in']])
  assert.deepEqual(await navigate(...args), [undefined, undefined])

for (const legacy of [false, true]) {
  const groups = ref([])
  let requests = 0
  const view = fromView(['listPayload', 'loadDirectFromApi'], {
    groups, groupsReady: ref(false), sortDashboardGroups: list => list,
    getGroupList: async include => {
      assert.equal(include, true)
      return { code: 0, data: { list: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, items: legacy ? undefined : [] })) } }
    },
    getListByGroupId: async () => { requests++; return { code: 0, data: [] } },
  })
  assert.equal(await view.loadDirectFromApi(), true)
  assert.equal(groups.value.length, 20)
  assert.equal(requests, legacy ? 20 : 0)
}

const validators = load(read('sync/bootstrapSnapshot.ts'))
const retry = load(read('sync/retry.ts'), {}, { window: { setTimeout: fn => fn() } })
const origin = 'https://example.invalid'
const prior = {
  schemaVersion: 1, revision: '1', generatedAt: '2026-11-01T00:00:00Z',
  account: { id: 7, username: 'example', name: 'Name', headImage: '', role: 2, mail: '', status: 1 },
  panel: { revision: '1', config: {}, searchEngine: {}, groups: [] },
}
for (const [scenario, status, calls, expectedCache] of [
  ['normal', 'saved', 1, '2'],
  ['oversize', 'too-large', 1, '1'],
  ['quota', 'write-failed', 1, '1'],
  ['scope', 'invalid', 1, '1'],
  ['offline', 'network', 3, '1'],
  ['password', 'blocked', 1, '1'],
  ['legacy', 'legacy', 1, '1'],
  ['web', 'live', 1, '1'],
]) {
  const data = structuredClone(prior)
  data.revision = '2'
  if (scenario === 'oversize')
    data.panel.config.extra = 'x'.repeat(validators.MAX_BOOTSTRAP_SNAPSHOT_BYTES)
  if (scenario === 'scope') data.account.id = 8
  let raw = validators.serializeBootstrapSnapshot(prior, origin, 7)
  const runtime = {
    kind: scenario === 'web' ? 'web' : 'extension',
    getServerOrigin: () => origin,
    storage: {
      getItem: () => raw, setItem: (_, value) => { raw = value },
      flush: async () => { if (scenario === 'quota') throw new Error('storage error') },
    },
  }
  let requests = 0
  const passwordChangeRequired = ref(false)
  const cache = load(read('sync/bootstrapCache.ts'), {
    '@/runtime': { getRuntime: () => runtime },
    './bootstrapSnapshot': validators, './retry': retry, './revision': { knownSyncRevision: () => null },
    '@/api/sync': { getBootstrap: async () => {
      requests++
      if (scenario === 'offline') throw new Error('unreachable')
      if (scenario === 'legacy') throw Object.assign(new Error('not found'), { retryable: false, status: 404 })
      if (scenario === 'password') {
        passwordChangeRequired.value = true
        return { code: 1010 }
      }
      return { code: 0, data }
    } },
  })
  let outcome
  let applied
  let direct = 0
  let restored = 0
  const snapshotWarning = ref('')
  const view = fromView(['refreshBootstrap', 'refreshDashboardOnce'], {
    runtime, snapshotWarning, passwordChangeRequired, verifiedRevision: null, isDisposed: false, refreshInFlight: null, refreshRequested: false,
    publicAccountId: undefined, extensionSyncStatus: ref('idle'), beginSyncActivity: () => () => {},
    needsSessionRefresh: expiry.needsSessionRefresh,
    authStore: {
      ...session, captureSession: () => ({ accountId: 7, signedIn: true }), isSessionCurrent: () => true, token: 'stub', authMode: 'device', userInfo: { id: 7 }, upgradeLegacyExtensionSession: async () => {},
      refreshExpiresAt: runtime.kind === 'web' ? session.refreshExpiresAt : '9999-12-31T23:59:59Z',
    },
    refreshBootstrapSnapshot: async id => { outcome = await cache.refreshBootstrapSnapshot(id); return outcome },
    applyBootstrapData: async response => { applied = response; return true },
    loadCachedSnapshot: async () => { restored++ },
    loadDirectFromApi: async () => { direct++; return true },
  })
  await view.refreshBootstrap()
  assert.equal(requests, calls, scenario)
  assert.equal(outcome.status, status, scenario)
  assert.equal(applied, ['normal', 'oversize', 'quota', 'web'].includes(scenario) ? data : undefined, scenario)
  assert.equal(Boolean(snapshotWarning.value), ['oversize', 'quota'].includes(scenario), scenario)
  assert.equal(direct, scenario === 'legacy' ? 1 : 0, scenario)
  assert.equal(restored, ['scope', 'offline'].includes(scenario) ? 1 : 0, scenario)
  assert.equal(validators.parseBootstrapSnapshot(raw, origin, 7).cursorRevision, expectedCache, scenario)
}
// Logout and even a new login for the same account must invalidate a
// bootstrap that is still waiting for the last page write to complete.
for (const loginId of [null, 'second-login']) {
  let finish
  const write = new Promise((resolve) => { finish = resolve })
  const scope = { accountId: 7, signedIn: true, loginId: 'first-login' }
  let active = scope.loginId
  let applied = 0
  const view = fromView(['applyBootstrapData'], {
    authStore: { captureSession: () => scope, isSessionCurrent: saved => saved.loginId === active },
    isDisposed: false, isWidgetLayoutDirty: ref(true), persistExtensionWidgets: () => write,
    createDashboardState: () => { applied++ },
  })
  const job = view.applyBootstrapData({ account: { id: 7 } })
  active = loginId
  finish(true)
  assert.equal(await job, false)
  assert.equal(applied, 0)
}

// A burst of 50 focus/network events still needs only one trailing refresh.
{
  let release
  let runs = 0
  const first = new Promise((resolve) => { release = resolve })
  const view = fromView(['refreshBootstrap'], {
    isDisposed: false, passwordChangeRequired: ref(false),
    refreshInFlight: null, refreshRequested: false,
    refreshDashboardOnce: async () => { if (++runs === 1) await first },
  })
  const pending = Array.from({ length: 50 }, () => view.refreshBootstrap())
  assert.equal(runs, 1)
  release()
  await Promise.all(pending)
  assert.equal(runs, 2)
}

// Stale keys from another page cannot duplicate a card or suppress a new one.
{
  const { orderedCanvasItems } = fromView(['orderedCanvasItems'], {})
  const items = ['a', 'b', 'c'].map(key => ({ key }))
  assert.deepEqual(orderedCanvasItems(items, ['b', 'old', 'b']), [items[1], items[0], items[2]])
}

// Switching to a page that reuses the same widget ID during local flush must
// neither delete it nor send the prior page's order to the server.
for (const fn of ['executeRemoveExtensionWidget', 'handleBookmarkDragEnd']) {
  let release
  const write = new Promise((resolve) => { release = resolve })
  let actions = 0
  const readyPageLayoutKey = ref('1:1')
  const authStore = { captureSession: () => ({}), isSessionCurrent: () => readyPageLayoutKey.value === '1:1' }
  const view = fromView([fn], {
    readyPageLayoutKey, authStore, loadedWidgetPageKey: '1:1', isDisposed: false,
    isRemovingWidget: ref(false), isWidgetLayoutDirty: ref(true), persistExtensionWidgets: () => write,
    removeExtensionWidgetFlow: () => { actions++ }, saveItemSort: () => { actions++ },
    suppressCardClickAfterDrag() {}, widgetSaveGeneration: 1, activeGroupRecord: ref({ items: [{ id: 2 }] }),
    bookmarkDrag: { page: '1:1', scope: {}, items: [{ id: 1 }], order: [] },
  })
  const pending = view[fn]('same-id')
  readyPageLayoutKey.value = 'guest:1'
  release(true)
  await pending
  assert.equal(actions, 0)
}

// Two extension pages receive replies in the opposite order. The adapter's
// in-memory copy may still be old when the cross-tab lock changes hands.
{
  const base = '9007199254740992'
  const newer = '9007199254740993'
  const snapshot = revision => ({ ...structuredClone(prior), revision })
  const encode = revision => validators.serializeBootstrapSnapshot(snapshot(revision), origin, 7)
  let durable = encode(base)
  let local = durable
  let writes = 0
  let cursor = base
  let reply
  const requested = []
  const runtime = {
    kind: 'extension', getServerOrigin: () => origin,
    storage: {
      getItem: () => local,
      async getFreshItem() { local = durable; return local },
      setItem(_, value) { local = durable = value; writes++ },
    },
  }
  const cache = load(read('sync/bootstrapCache.ts'), {
    '@/runtime': { getRuntime: () => runtime }, './bootstrapSnapshot': validators, './retry': retry,
    './revision': { knownSyncRevision: () => cursor },
    '@/api/sync': { getBootstrap: async (ifRevision) => {
      requested.push(ifRevision)
      return { code: 0, data: await reply(ifRevision) }
    } },
  })
  let release
  reply = () => new Promise((resolve) => { release = resolve })
  const pending = cache.refreshBootstrapSnapshot(7)
  durable = encode(newer)
  release(snapshot(base))
  assert.equal((await pending).status, 'superseded')
  assert.equal(cache.readBootstrapRevisionCursor(7), newer)
  assert.equal(writes, 0)

  cursor = newer
  const { schemaVersion, generatedAt, account } = prior
  const unchanged = revision => ({ schemaVersion, generatedAt, account, revision, unchanged: true })
  reply = () => unchanged(newer)
  assert.equal((await cache.refreshBootstrapSnapshot(7)).status, 'invalid', 'never accept partial data on startup')
  reply = () => unchanged(base)
  assert.equal((await cache.refreshBootstrapSnapshot(7, () => true, newer)).status, 'invalid', 'wrong revision')

  // A foreground check must update a profile independently of the panel.
  let applied = 0
  const authStore = {
    token: 'test', authMode: 'device', userInfo: { ...account }, isSessionCurrent: () => true,
    captureSession: () => ({ signedIn: true, accountId: 7 }), upgradeLegacyExtensionSession: async () => {},
    setUserInfo(user) { this.userInfo = user },
  }
  const status = ref('idle')
  const view = fromView(['refreshBootstrap', 'refreshDashboardOnce'], {
    ...cache, runtime, authStore, groups: ref([{}]), syncRevision: ref(newer), verifiedRevision: newer,
    knownSyncRevision: () => cursor, refreshRequested: null, refreshInFlight: null, publicAccountId: undefined,
    isDisposed: false, passwordChangeRequired: ref(false), needsSessionRefresh: () => false,
    extensionSyncStatus: status, snapshotWarning: ref(''), beginSyncActivity: () => () => {},
    userStore: { updateUserInfo() {} }, async applyBootstrapData() { applied++; return true },
  })
  requested.length = 0
  reply = revision => unchanged(revision)
  for (let i = 0; i < 10; i++) await view.refreshBootstrap(true)
  assert.deepEqual(requested, Array.from({ length: 10 }, () => newer))
  assert.equal(writes, 0)
  assert.equal(applied, 0)
  assert.equal(status.value, 'online')
  reply = revision => ({ ...unchanged(revision), account: { ...account, name: 'New' } })
  await view.refreshBootstrap(true)
  assert.equal(authStore.userInfo.name, 'New')
  assert.equal(cache.readBootstrapSnapshot(7).data.account.name, 'New')
  assert.equal(applied, 0)
  assert.equal(writes, 1)
  // Old servers may ignore ifRevision. Still accept real content changes.
  reply = () => ({ ...snapshot(newer), panel: { ...prior.panel, config: { logoText: 'changed' } } })
  await view.refreshBootstrap(true)
  assert.equal(applied, 1)
  assert.equal(cache.readBootstrapSnapshot(7).data.panel.config.logoText, 'changed')

  // A server restored from backup needs a second, independent confirmation.
  reply = revision => revision ? snapshot(newer) : snapshot('3')
  assert.equal((await cache.refreshBootstrapSnapshot(7)).status, 'superseded')
  assert.equal(cache.readBootstrapRevisionCursor(7), newer)
  reply = revision => revision ? unchanged(revision) : snapshot('3')
  const reset = await cache.refreshBootstrapSnapshot(7)
  assert.equal(reset.resetFrom, newer)
  assert.equal(cache.readBootstrapRevisionCursor(7), '3')
}

// A newer cursor can arrive while waiting for the shared settings lock.
{
  let release
  const wait = new Promise((resolve) => { release = resolve })
  const syncRevision = ref('8')
  let stillValid
  const view = fromView(['applyBootstrapData'], {
    authStore: { captureSession: () => ({ signedIn: true, accountId: 7 }), isSessionCurrent: () => true },
    isDisposed: false, isWidgetLayoutDirty: ref(false), syncRevision, knownSyncRevision: () => syncRevision.value,
    createDashboardState: data => data,
    receiveSharedSettings: async (_, id, revision, current) => { stillValid = current; await wait },
  })
  const pending = view.applyBootstrapData({ account: { id: 7 }, revision: '8' })
  syncRevision.value = '9'
  assert.equal(stillValid(), false)
  release()
  assert.equal(await pending, false)
  assert.equal(syncRevision.value, '9')
}

console.log('Dashboard loading: modal lifecycle, guest routing, Web session expiry, batched groups, concurrent and conditional snapshots, bounded retries and restore passed')
