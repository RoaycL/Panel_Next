import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { createPinia, defineStore, setActivePinia } from 'pinia'

// Exercise the actual Pinia actions and request retry logic with two views of
// storage, as happens between chrome.storage.local.set and onChanged.
function load(source, modules) {
  const code = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  new Function('require', 'exports', code)(name => {
    assert.ok(Object.hasOwn(modules, name), `Unexpected dependency ${name}`)
    return modules[name]
  }, exports)
  return exports
}

let durable
let local
let origin = 'https://panel.example'
let rotate
let calls = 0
const runtime = {
  kind: 'extension',
  getServerOrigin: () => origin,
  getApiBaseUrl: () => `${origin  }/api`,
  storage: {
    async getFreshItem(key) {
      assert.equal(key, 'AUTH_TOKEN')
      local = durable
    },
    async flush() {},
  },
  async renewSession(request) {
    calls++
    assert.ok(!('refreshToken' in request))
    return rotate(request)
  },
}
const deps = {
  'pinia': { defineStore },
  'axios': { isAxiosError: error => error?.isAxiosError },
  '@/runtime': { getRuntime: () => runtime },
  '@/runtime/device': { getDeviceIdentity: () => ({ deviceId: 'fixture' }) },
  '@/enums/auth': { VisitMode: { VISIT_MODE_LOGIN: 0, VISIT_MODE_PUBLIC: 1 } },
  '@/widgets/networkState': { clearWidgetNetworkState: () => {} },
  '@/store/modules/app': { useAppStore: () => ({ language: 'zh-CN' }) },
  '@/utils/storage': {
    persistentStorage: {
      get: () => local,
      set: (_, value) => { durable = local = JSON.parse(JSON.stringify(value)) },
      remove: () => { durable = local = null },
    },
  },
}
deps['./helper'] = load('src/store/modules/auth/helper.ts', deps)
const { useAuthStore } = load('src/store/modules/auth/index.ts', deps)
const first = { token: 'a', authMode: 'device', refreshToken: 'r1', userInfo: { id: 7 }, visitMode: 0 }
const next = { ...first, token: 'b', refreshToken: 'r2' }

function tab(session = first) {
  setActivePinia(createPinia())
  calls = 0
  durable = local = structuredClone(session)
  return useAuthStore()
}

let store = tab()
rotate = () => 'unavailable'
assert.equal(await store.refreshSession(), false)
assert.deepEqual(durable, first)
rotate = () => { throw new Error('channel closed') }
assert.equal(await store.refreshSession(), false)
assert.equal(store.token, first.token)
calls = 0
rotate = () => { durable = next; return 'renewed' }
assert.deepEqual(await Promise.all([store.refreshSession(), store.refreshSession()]), [true, true])
assert.equal(calls, 1)
assert.equal(store.refreshToken, 'r2')

store = tab()
rotate = () => { durable = next; return 'rejected' }
assert.equal(await store.refreshSession(), true, 'old failures must not clear a later rotation')
assert.equal(store.token, 'b')
store = tab()
rotate = () => 'rejected'
assert.equal(await store.refreshSession(), false)
assert.equal(store.token, null)
assert.equal(durable, null)

store = tab()
rotate = async () => { await store.removeToken(store.captureSession()); return 'renewed' }
assert.equal(await store.refreshSession(), false)
assert.equal(durable, null, 'explicit sign out wins')
store = tab()
rotate = () => { durable = { ...next, userInfo: { id: 8 } }; return 'rejected' }
assert.equal(await store.refreshSession(), false)
assert.equal(durable.userInfo.id, 8)
store = tab()
rotate = () => { origin = 'https://other.example'; return 'rejected' }
assert.equal(await store.refreshSession(), false)
assert.deepEqual(durable, first)
origin = 'https://panel.example'
store = tab()
durable = next
store.setUserInfo({ id: 7, name: 'updated' })
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(durable.refreshToken, 'r2', 'profile updates must preserve newer credentials')
assert.equal(durable.userInfo.name, 'updated')

store = tab({ ...first, authMode: 'legacy', refreshToken: null })
rotate = ({ mode }) => {
  assert.equal(mode, 'legacy')
  durable = next
  return 'renewed'
}
assert.equal(await store.upgradeLegacyExtensionSession(), true)
assert.equal(store.authMode, 'device')
assert.equal(store.refreshToken, 'r2')

let send
const { post, HttpRequestError } = load('src/utils/request/index.ts', {
  ...deps,
  './axios': { post: async (url, data, config) => ({ data: await send(url, data, config.headers.token) }) },
  './apiMessage': { apiRespErrMsg: () => true },
  '@/locales': { t: key => key }, '@/router': {}, '@/runtime/passwordChange': {},
  '@/store': { useAuthStore, ...deps['@/store/modules/app'] },
})
for (const code of [1000, 1001, 1008, 1009]) {
  store = tab()
  let attempts = 0
  send = () => ({ code: attempts++ ? 0 : code })
  rotate = () => { durable = next; return 'renewed' }
  assert.equal((await post({ url: '/fixture' })).code, 0)
  assert.equal(calls, 1)
  assert.equal(store.token, 'b')
}
store = tab()
send = () => { store.userInfo = { id: 8 }; return { code: 1001 } }
assert.equal((await post({ url: '/fixture' })).code, 1001)
assert.equal(calls, 0, 'never replay an outgoing edit across accounts')
// Exercise both runtimes with explicit sign-ins, including re-login with the
// same server session ID on older deployments.
const session = {
  accessToken: 'login', refreshToken: 'login-refresh', user: { id: 7 }, sessionId: 'reused-on-old-server',
  accessExpiresAt: '2029-03-01T00:00:00Z', refreshExpiresAt: '2029-04-01T00:00:00Z',
}
const { signOut } = load('src/store/modules/auth/signOut.ts', {
  './index': { useAuthStore },
  '@/api': load('src/api/index.ts', { '@/utils/request': { post }, '@/runtime/device': {} }),
})
const { edit } = load('src/api/panel/itemIconGroup.ts', {
  '@/utils/request': { post },
  './mutation': load('src/api/panel/mutation.ts', {
    ...deps,
    '@/utils/request': { post, HttpRequestError },
    '@/store/modules/auth': { useAuthStore },
    '@/sync/revision': { getSyncRevision: () => '7', setSyncRevision() {} },
    '@/sync/bootstrapSnapshot': { isSyncRevision: value => typeof value === 'string' },
    '@/api/sync': {},
    '@/sync/offlineQueue': { generateIdempotencyKey: () => 'fixture' },
    '@/sync/changes': {},
    '@/sync/activity': { beginSyncActivity: () => () => {}, clearSyncFailure() {}, reportSyncFailure() {} },
  }),
})
const oldLogin = { ...first, loginId: 'old' }
const newLogin = { ...next, loginId: 'new' }
const otherAccount = { ...newLogin, userInfo: { id: 8 } }
const setOtherTab = (state) => {
  durable = structuredClone(state)
  if (runtime.kind === 'web') local = durable
}
const settle = () => deps['./helper'].withSessionLock(async () => {})

for (const kind of ['extension', 'web']) {
  runtime.kind = kind
  store = tab()
  assert.equal(await store.saveDeviceLogin(session, store.captureSession()), true)
  const original = store.captureSession()
  assert.ok(original.loginId)
  assert.equal(await store.saveDeviceLogin(session, original), true)
  assert.equal(store.isSessionCurrent(original), false)
  assert.notEqual(store.loginId, original.loginId)
  const latestLogin = store.loginId
  assert.equal(await store.saveDeviceLogin(session, original), false)
  assert.equal(await store.removeToken(original), false)
  assert.equal(durable.loginId, latestLogin)

  for (const replacement of [newLogin, otherAccount, null]) {
    store = tab(oldLogin)
    const seen = []
    send = (url, body, token) => {
      seen.push({ url, title: body.data.title, token })
      setOtherTab(replacement)
      return { code: 1001 }
    }
    await assert.rejects(edit({ title: 'old account' }), error => error.retryable === false)
    assert.deepEqual(seen, [{ url: '/panel/itemIconGroup/edit', title: 'old account', token: first.token }])
    assert.deepEqual(durable, replacement)

    store = tab(oldLogin)
    send = () => { setOtherTab(replacement); return { code: 0, data: { id: 7 } } }
    await assert.rejects(post({ url: '/user/getAuthInfo' }), error => error.retryable === false)
    assert.deepEqual(durable, replacement, 'old successful response must not be used after a switch')

    store = tab(oldLogin)
    assert.equal(await signOut(), 'login.sessionChanged')
    assert.deepEqual(durable, replacement, 'delayed logout must not clear another login')

    store = tab(oldLogin)
    setOtherTab(replacement)
    store.setUserInfo({ id: 7, name: 'late' })
    await settle()
    assert.deepEqual(durable, replacement, 'late profile save must not rewrite a replacement login')
  }

  store = tab(oldLogin)
  setOtherTab({ ...next, loginId: 'old' })
  store.setUserInfo({ id: 7, name: 'current' })
  await settle()
  assert.equal(durable.refreshToken, next.refreshToken)
  assert.equal(durable.userInfo.name, 'current')

  store = tab(oldLogin)
  send = () => { setOtherTab({ ...next, loginId: 'old' }); return { code: 0 } }
  assert.equal(await signOut(), null, 'a rotation while logout is in flight still belongs to this login')
  assert.equal(durable, null)

  store = tab(oldLogin)
  send = () => { origin = 'https://other.example'; return { code: 0 } }
  await assert.rejects(post({ url: '/fixture' }))
  assert.deepEqual(durable, oldLogin)
  origin = 'https://panel.example'
}

for (const replacement of [newLogin, otherAccount, null]) {
  for (const code of [0, 1001]) {
    store = tab(oldLogin)
    deps.axios.post = async () => {
      setOtherTab(replacement)
      return { data: { code, data: session } }
    }
    assert.equal(await store.refreshSession(), false)
    assert.deepEqual(durable, replacement, 'a late Web rotation or rejection must not change a later login')
  }
}
for (const code of [1000, 1001, 1008, 1009]) {
  store = tab(oldLogin)
  deps.axios.post = async () => {
    throw Object.assign(new Error('unavailable'), { isAxiosError: true, response: { status: 503, data: { code } } })
  }
  assert.equal(await store.refreshSession(), false)
  assert.deepEqual(durable, oldLogin)
}
store = tab(oldLogin)
deps.axios.post = async () => ({ data: { code: 0, data: { accessToken: 'partial' } } })
assert.equal(await store.refreshSession(), false)
assert.deepEqual(durable, oldLogin)
deps.axios.post = async () => ({ data: { code: 0, data: session } })
const retries = []
send = (_, __, token) => {
  retries.push(token)
  return { code: retries.length === 1 ? 1008 : 0 }
}
assert.equal((await post({ url: '/fixture' })).code, 0)
assert.deepEqual(retries, [first.token, session.accessToken])
assert.equal(durable.loginId, oldLogin.loginId)
deps.axios.post = async () => ({ data: { code: 1001 } })
assert.equal(await store.refreshSession(), false)
assert.equal(durable, null)

// Run the real Vue submit handlers through the adapter's failed-write rollback.
// No browser APIs or network are needed.
function handler(file, name, bindings) {
  const text = fs.readFileSync(file, 'utf8')
  const start = text.indexOf(`async function ${name}()`)
  assert.ok(start >= 0)
  const source = text.slice(start, text.indexOf('\n}', start) + 2)
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(bindings), `${js}\nreturn ${name}`)(...Object.values(bindings))
}

runtime.kind = 'extension'
const { ChromeStorageAdapter } = load('src/runtime/extension.ts', { './url': {} })
const { persistentStorage } = load('src/utils/storage/local.ts', { ...deps, '../crypto': {} })
deps['@/utils/storage'].persistentStorage = persistentStorage
const key = `panelNext.data.${encodeURIComponent(origin)}.AUTH_TOKEN`
const encode = data => JSON.stringify({ data, expire: null })
const values = { [key]: encode(oldLogin), 'panelNext.runtime.serverOrigin': origin }
const area = {
  async get() { return { ...values } },
  async set() { throw new Error('quota') },
  async remove() { throw new Error('unavailable') },
}
runtime.storage = new ChromeStorageAdapter(area, { addListener() {} })
runtime.storage.setOrigin(origin)
await runtime.storage.preload()
setActivePinia(createPinia())
store = useAuthStore()
const feedback = []
const record = key => feedback.push(key)
const bindings = { authStore: store, emit: record, ms: { error: record, warning: record, success: record }, t: key => key }
const submit = handler('src/views/login/index.vue', 'loginPost', {
  ...bindings, embedded: true, loading: { value: false }, form: { value: { username: 'fixture' } },
  login: async () => ({ code: 0, data: { ...session, user: { id: 8 } } }),
})
const leave = handler('src/views/extension/components/UserHubModal.vue', 'handleLogout', {
  ...bindings, signOut, visible: { value: true },
})
const warnings = []
const log = { error: console.error, warn: console.warn }
try {
  console.error = console.warn = (...args) => warnings.push(args.join(' '))
  await submit()
  assert.deepEqual(feedback.splice(0), ['login.sessionSaveWarning'])
  assert.equal(store.token, first.token)
  assert.equal(values[key], encode(oldLogin))
  send = () => ({ code: 0 })
  assert.equal(await leave(), false)
  assert.deepEqual(feedback.splice(0), ['login.sessionClearFailed'])
  assert.equal(store.token, first.token)
  assert.equal(values[key], encode(oldLogin))
  assert.doesNotMatch(warnings.join('\n'), /login-refresh|refreshToken/)
  send = () => { values[key] = encode(otherAccount); return { code: 0 } }
  assert.equal(await leave(), false)
  assert.deepEqual(feedback.splice(0), ['login.sessionChanged'])
  assert.equal(values[key], encode(otherAccount))
}
finally { Object.assign(console, log) }
console.log('Web and extension sessions: rotation, login changes, stale edits, logout, profile and failed writes passed.')
