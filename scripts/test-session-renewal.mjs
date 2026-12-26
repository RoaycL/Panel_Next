import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createSessionRenewal } from '../extension/session-renewal.mjs'

const defaultOrigin = 'https://next.roayc.com'
const customOrigin = 'http://localhost:9300'
const serverKey = 'panelNext.runtime.serverOrigin'
const keyFor = origin => `panelNext.data.${encodeURIComponent(origin)}.AUTH_TOKEN`
const sender = { id: 'test-id', origin: 'chrome-extension://test-id', url: 'chrome-extension://test-id/newtab.html#/dashboard', frameId: 0 }
const device = { deviceId: 'local-id', deviceName: 'Chrome Extension', clientType: 'chrome_extension' }
const message = { type: 'panel-next-renew-session', mode: 'device', device, accessToken: 'previous', origin: defaultOrigin, language: 'zh-CN' }
const original = { token: 'previous', refreshToken: 'first', authMode: 'device', userInfo: { id: 10 }, visitMode: 0 }
const pair = { accessToken: 'second-access', refreshToken: 'second-refresh', accessExpiresAt: '2027-03-01T00:00:00Z', refreshExpiresAt: '9999-12-31T23:59:59Z' }
const encode = data => JSON.stringify({ data, expire: null })
const response = (code = 0, data = pair, status = 200) => ({ ok: status === 200, status, json: async () => ({ code, data }) })
const tick = () => new Promise(resolve => setImmediate(resolve))

function fixture() {
  const key = keyFor(defaultOrigin)
  const values = { [key]: encode(original) }
  const requests = []
  const writes = []
  const lockNames = []
  const storage = {
    async get(keys) { return Object.fromEntries(keys.map(k => [k, values[k]])) },
    async set(changes) { writes.push(changes); Object.assign(values, changes) },
  }
  const locks = { async request(name, callback) { lockNames.push(name); return callback() } }
  const f = { key, values, requests, writes, lockNames, storage, locks, reply: () => response() }
  f.fetcher = async (url, options) => {
    requests.push({ url, options })
    return f.reply(options)
  }
  const handle = createSessionRenewal({ storage, locks, fetcher: f.fetcher, extensionId: sender.id })
  f.send = (patch = {}, from = sender) => handle({ ...message, ...patch }, from)
  return f
}

// Simultaneous tabs join one request. Only the durable token goes on the wire.
{
  const f = fixture()
  const first = f.send({ refreshToken: 'ignored', device: { ...device, extra: 'ignored' } })
  const second = f.send()
  assert.deepEqual(await Promise.all([first, second]), [{ status: 'renewed' }, { status: 'renewed' }])
  assert.equal(f.requests.length, 1)
  const { url, options } = f.requests[0]
  assert.equal(url, `${defaultOrigin}/api/v1/sessions/refresh`)
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.cache, 'no-store')
  assert.equal(options.headers.lang, 'zh-CN')
  assert.equal(options.headers.Authorization, undefined)
  assert.deepEqual(JSON.parse(options.body), { ...device, refreshToken: original.refreshToken })
  assert.deepEqual(f.lockNames, [`panel-next-extension-session:${defaultOrigin}`])
  assert.deepEqual(JSON.parse(f.values[f.key]), { data: { ...original, token: pair.accessToken, refreshToken: pair.refreshToken, accessExpiresAt: pair.accessExpiresAt, refreshExpiresAt: pair.refreshExpiresAt }, expire: null })
  assert.deepEqual(await f.send(), { status: 'changed' })
  assert.equal(f.requests.length, 1)
  assert.equal(f.writes.length, 1)
}

// Login generations distinguish explicit re-authentication from token rotation.
{
  const f = fixture()
  f.values[f.key] = encode({ ...original, loginId: 'current' })
  assert.deepEqual(await f.send({ loginId: 'previous' }), { status: 'changed' })
  assert.equal(f.requests.length, 0)
  assert.deepEqual(await f.send({ loginId: 'current' }), { status: 'renewed' })
  assert.equal(JSON.parse(f.values[f.key]).data.loginId, 'current')
  assert.equal(JSON.parse(f.requests[0].options.body).loginId, undefined)
}

// Pre-device builds saved no authMode. Upgrade the selected server only.
{
  const f = fixture()
  const user = { id: 10, name: 'Updated' }
  f.values[serverKey] = customOrigin
  f.values[keyFor(customOrigin)] = encode({ token: message.accessToken, userInfo: original.userInfo })
  f.reply = () => response(0, { ...pair, user })
  assert.deepEqual(await f.send({ origin: customOrigin, mode: 'legacy' }), { status: 'renewed' })
  const { url, options } = f.requests[0]
  assert.equal(url, `${customOrigin}/api/v1/sessions/upgrade`)
  assert.equal(options.headers.Authorization, 'Bearer previous')
  assert.equal(options.headers.token, 'previous')
  assert.equal(options.headers['X-Panel-API-Version'], '1')
  assert.deepEqual(JSON.parse(options.body), device)
  const { data } = JSON.parse(f.values[keyFor(customOrigin)])
  assert.deepEqual(data.userInfo, user)
  assert.equal(data.authMode, 'device')
  assert.equal(data.visitMode, 0)
  assert.equal(data.token, pair.accessToken)
  assert.equal(f.values[f.key], encode(original))
}

// No untrusted sender, arbitrary address or stale snapshot can spend a token.
{
  const f = fixture()
  for (const patch of [{ id: 'elsewhere' }, { url: 'https://example.com' }, { url: 'chrome-extension://test-id/other.html' }, { origin: 'https://example.com' }, { frameId: 4 }])
    assert.deepEqual(await f.send({}, { ...sender, ...patch }), { status: 'unavailable' })
  for (const origin of ['file:///local', 'http://user:pass@example.test', 'https://example.test/path', 'https://example.test?url=extra', 'invalid']) {
    f.values[serverKey] = origin
    f.values[keyFor(origin)] = encode(original)
    assert.deepEqual(await f.send({ origin }), { status: 'unavailable' })
  }
  f.values[serverKey] = customOrigin
  assert.deepEqual(await f.send(), { status: 'changed' })
  delete f.values[serverKey]
  assert.deepEqual(await f.send({ mode: 'legacy' }), { status: 'changed' })
  assert.deepEqual(await f.send({ accessToken: 'other' }), { status: 'changed' })
  assert.deepEqual(await f.send({ device: { ...device, clientType: 'web' } }), { status: 'unavailable' })
  assert.equal(f.requests.length, 0)
  assert.equal(f.writes.length, 0)
}

// The final read is inside the page's login/logout lock, even on rejection.
for (const code of [0, 1001]) {
  for (const change of [
    f => { delete f.values[f.key] },
    f => { f.values[serverKey] = customOrigin },
    f => { f.values[f.key] = encode({ ...original, loginId: 'new-sign-in' }) },
    f => { f.values[f.key] = encode({ ...original, userInfo: { id: 11 } }) },
    f => { f.values[f.key] = encode({ ...original, token: 'new-login' }) },
    f => { f.values[f.key] = encode({ ...original, refreshToken: 'new-refresh' }) },
    f => { f.values[f.key] = encode({ ...original, authMode: 'legacy' }) },
  ]) {
    const f = fixture()
    f.reply = () => response(code)
    f.locks.request = async (name, commit) => {
      if (name === `panel-next-extension-session:${defaultOrigin}`) change(f)
      return commit()
    }
    assert.deepEqual(await f.send(), { status: 'changed' })
    assert.equal(f.writes.length, 0)
  }
}

// A new login waits for the old request, while another server is independent.
{
  const f = fixture()
  const gate = Promise.withResolvers()
  f.reply = () => gate.promise
  const stale = f.send()
  await tick()
  assert.equal(f.lockNames.length, 0)
  f.values[f.key] = encode({ ...original, token: 'different', refreshToken: 'current' })
  const next = f.send({ accessToken: 'different' })
  f.values[serverKey] = customOrigin
  f.values[keyFor(customOrigin)] = encode(original)
  f.reply = () => response()
  assert.deepEqual(await f.send({ origin: customOrigin }), { status: 'renewed' })
  assert.equal(f.requests.length, 2)
  assert.equal(f.requests[1].url, `${customOrigin}/api/v1/sessions/refresh`)
  delete f.values[serverKey]
  gate.resolve(response())
  assert.deepEqual(await stale, { status: 'changed' })
  assert.deepEqual(await next, { status: 'renewed' })
  assert.equal(JSON.parse(f.requests[2].options.body).refreshToken, 'current')
}

for (const mode of ['legacy', 'device']) {
  const f = fixture()
  if (mode === 'legacy') f.values[f.key] = encode({ token: message.accessToken, authMode: mode })
  const initial = f.values[f.key]
  for (const code of [1000, 1001, 1008, 1009, 1200]) {
    f.reply = () => response(code)
    const rejected = code === 1001 || (mode === 'legacy' && code === 1009)
    assert.deepEqual(await f.send({ mode }), { status: rejected ? 'rejected' : 'unavailable' })
  }
  for (const bad of [
    () => response(1001, null, 503), () => response(1001, null, 429),
    () => response(0, { ...pair, refreshToken: '' }), () => response(0, { ...pair, accessExpiresAt: null }),
    () => { throw new Error('offline') }, () => ({ ok: true, json() { throw new Error('bad JSON') } }),
    ...(mode === 'legacy' ? [() => response(0, pair)] : []),
  ]) {
    f.reply = bad
    assert.deepEqual(await f.send({ mode }), { status: 'unavailable' })
  }
  assert.equal(f.writes.length, 0)
  assert.equal(f.values[f.key], initial)
}

{
  const f = fixture()
  const savedTimer = globalThis.setTimeout
  let timeout
  try {
    globalThis.setTimeout = (callback, ms) => { timeout = ms; return savedTimer(callback, 0) }
    f.reply = ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
    assert.deepEqual(await f.send(), { status: 'unavailable' })
    assert.equal(timeout, 8000)
  }
  finally { globalThis.setTimeout = savedTimer }
  f.reply = () => response()
  f.storage.set = async () => { throw new Error('quota') }
  assert.deepEqual(await f.send(), { status: 'unavailable' })
  assert.equal(f.values[f.key], encode(original))
}

// Exercise the real listener. A disconnected response port must not undo a write.
{
  const f = fixture()
  const saved = { chrome: globalThis.chrome, fetch: globalThis.fetch }
  const event = { addListener() {} }
  let listener
  globalThis.chrome = {
    runtime: { id: sender.id, getManifest: () => ({ version: '0.0.1' }), onStartup: event, onInstalled: event, onMessage: { addListener(fn) { listener = fn } } },
    alarms: { get: async () => null, create() {}, onAlarm: event },
    storage: { local: f.storage },
  }
  globalThis.fetch = f.fetcher
  try {
    const worker = fs.readFileSync(new URL('../extension/service-worker.js', import.meta.url), 'utf8')
      .replace(/'\.\/(update-check|session-renewal)\.mjs'/g, (_, name) => JSON.stringify(new URL(`../extension/${name}.mjs`, import.meta.url).href))
    await import(`data:text/javascript;base64,${Buffer.from(worker).toString('base64')}`)
    const result = Promise.withResolvers()
    assert.equal(listener(message, sender, value => { result.resolve(value); throw new Error('closed tab') }), true)
    assert.deepEqual(await result.promise, { status: 'renewed' })
    assert.equal(JSON.parse(f.values[f.key]).data.refreshToken, pair.refreshToken)
    await tick()
  }
  finally { Object.assign(globalThis, saved) }
}
console.log('Session renewal: worker, rotation, upgrade, tab closure, isolation, ordering and outage tests passed')
