import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

// Loads a source file with its imports replaced by the given fixture names.
async function load(file, fixture, key) {
  const source = fs.readFileSync(file, 'utf8').replace(/^import[\s\S]*?from ['"][^'"]+['"]\n/gm, '')
  globalThis[key] = fixture
  const js = ts.transpileModule(`const { ${Object.keys(fixture).join(', ')} } = globalThis.${key};\n${source}`, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
}

// The revision cursor never moves backwards for the same account.
let accountId = 1
const revisionApi = await load('src/sync/revision.ts', {
  isSyncRevision: value => typeof value === 'string' && /^\d+$/.test(value),
  getRuntime: () => ({ getServerOrigin: () => 'https://panel.test' }),
  useAuthStore: () => ({ userInfo: { id: accountId } }),
}, 'revisionFixture')
revisionApi.setSyncRevision('10')
revisionApi.setSyncRevision('7')
assert.equal(revisionApi.getSyncRevision(), '10', 'A stale bootstrap must not roll the cursor back')
revisionApi.setSyncRevision('12')
assert.equal(revisionApi.getSyncRevision(), '12')
revisionApi.setSyncRevision('4', { authoritative: true })
assert.equal(revisionApi.getSyncRevision(), '4', 'A revision read right before a write may reset a restored server')
revisionApi.setSyncRevision('12')
accountId = 2
revisionApi.setSyncRevision('3')
assert.equal(revisionApi.getSyncRevision(), '3', 'Another account starts from its own revision')

// mutationPost: serialized writes, rebase over unrelated changes, real conflicts stay conflicts.
let serverRevision = 5
let clientRevision = '5'
let inFlight = 0
let maxInFlight = 0
let conflicts = 0
const sent = []
let changes = []
let runtimeKind = 'web'
let userId = 1
let loginId = 1
const isSessionCurrent = scope => scope.accountId === userId && scope.loginId === loginId
let enqueued = 0
let failures = 0
let releaseLock = null
let lockHeld = null
class HttpRequestError extends Error {
  constructor(message, retryable) { super(message); this.retryable = retryable }
}
const fixture = {
  HttpRequestError,
  getSyncRevision: () => { if (clientRevision === null) throw new Error('unset'); return clientRevision },
  setSyncRevision: (value) => { clientRevision = value },
  clearSyncRevision: () => { clientRevision = null },
  notifySyncConflict: () => { conflicts++ },
  isSyncRevision: value => typeof value === 'string' && /^\d+$/.test(value),
  getBootstrap: async () => ({ code: 0, data: { revision: String(serverRevision) } }),
  getRuntime: () => ({ kind: runtimeKind, getServerOrigin: () => 'https://panel.test' }),
  useAuthStore: () => ({
    userInfo: { id: userId },
    captureSession: () => ({ accountId: userId, loginId, origin: 'https://panel.test', signedIn: true }),
    isSessionCurrent,
    checkSession: async scope => isSessionCurrent(scope),
  }),
  enqueueOfflineMutation: async () => { if (lockHeld) await lockHeld; enqueued++ },
  fetchChangesSince: async since => ({ hasMore: false, fromRevision: since, currentRevision: String(serverRevision), changes: changes.filter(change => Number(change.revision) > Number(since)) }),
  beginSyncActivity: () => () => {},
  clearSyncFailure: () => {},
  reportSyncFailure: () => { failures++ },
  post: async ({ url, data }) => {
    if (data.data?.offline)
      throw new HttpRequestError('offline', true)
    inFlight++
    maxInFlight = Math.max(maxInFlight, inFlight)
    await new Promise(resolve => setTimeout(resolve, 5))
    inFlight--
    sent.push({ url, expectedRevision: data.expectedRevision })
    if (data.expectedRevision !== String(serverRevision))
      return { code: 1502, msg: 'conflict' }
    serverRevision++
    return { code: 0, data: { revision: String(serverRevision), result: url } }
  },
}
const { mutationPost } = await load('src/api/panel/mutation.ts', fixture, 'mutationFixture')

// Two writes from one page at once: both succeed, never in flight together.
const [first, second] = await Promise.all([
  mutationPost('/panel/userConfig/set', { panel: { a: 1 } }),
  mutationPost('/panel/itemIcon/edit', { id: 3, title: 'x' }),
])
assert.equal(first.code, 0)
assert.equal(second.code, 0)
assert.equal(maxInFlight, 1, 'Writes from one page must be sent one at a time')
assert.equal(conflicts, 0)

// Another tab changed a different item: retried on the new revision silently.
serverRevision++
changes = [{ revision: String(serverRevision), resourceType: 'item', resourceId: '9', operation: 'upsert', data: { itemIconGroupId: 2 } }]
const rebased = await mutationPost('/panel/itemIcon/edit', { id: 3, title: 'y' })
assert.equal(rebased.code, 0, 'A change to another item is not a conflict')
assert.equal(conflicts, 0)

// Another device changed the same item: still a conflict.
serverRevision++
changes = [{ revision: String(serverRevision), resourceType: 'item', resourceId: '3', operation: 'upsert', data: { itemIconGroupId: 2 } }]
const conflicted = await mutationPost('/panel/itemIcon/edit', { id: 3, title: 'z' })
assert.equal(conflicted.code, 1502, 'A change to the same item stays a conflict')
assert.equal(conflicts, 1)

// Deleting several items: a remote edit to any of them is a conflict.
serverRevision++
changes = [{ revision: String(serverRevision), resourceType: 'item', resourceId: '2', operation: 'upsert', data: { itemIconGroupId: 2 } }]
clientRevision = String(serverRevision - 1)
failures = 0
const multiDelete = await mutationPost('/panel/itemIcon/deletes', { ids: [1, 2] })
assert.equal(multiDelete.code, 1502, 'A change to any deleted id stays a conflict')
assert.equal(failures, 1, 'A failed write turns the indicator red')

// A write waiting in line is not sent after the account changes.
clientRevision = String(serverRevision)
const slow = mutationPost('/panel/itemIcon/edit', { id: 5, title: 'a' })
const switched = mutationPost('/panel/itemIcon/edit', { id: 6, title: 'b' }).then(() => null, error => error)
await new Promise(resolve => setTimeout(resolve, 1)) // the first write is now in flight
userId = 2
await assert.rejects(slow, /账号或服务器已切换/, 'An old response cannot move a new account cursor')
assert.match((await switched)?.message ?? '', /账号或服务器已切换/, 'A queued write is dropped after an account switch')
userId = 1

// Saving to the offline queue happens outside the write line, so a replay
// that holds the queue lock and writes cannot deadlock with it.
runtimeKind = 'extension'
lockHeld = new Promise((resolve) => { releaseLock = resolve })
const offline = mutationPost('/panel/itemIcon/edit', { id: 7, offline: true })
await new Promise(resolve => setTimeout(resolve, 20))
const replay = mutationPost('/panel/itemIcon/edit', { id: 8, title: 'replayed' }, { queueOnFailure: false })
assert.equal((await Promise.race([replay, new Promise(resolve => setTimeout(() => resolve({ code: 'stuck' }), 500))])).code, 0, 'A replay write is not stuck behind a write waiting for the queue lock')
let laterSent = false
const later = mutationPost('/panel/itemIcon/edit', { id: 9, title: 'newer' }).then((result) => { laterSent = true; return result })
await new Promise(resolve => setTimeout(resolve, 20))
assert.equal(laterSent, false, 'A newer write waits until the older one is saved to the offline queue')
releaseLock()
assert.equal((await offline).queued, true)
assert.equal((await later).code, 0)
assert.equal(enqueued, 1)

console.log('Sync revision is monotonic per account; writes are serialized and only same-resource changes conflict.')

// A group delete can also delete newly added children. Even a single child
// insertion must prevent the usual automatic retry with a refreshed revision.
serverRevision++
clientRevision = String(serverRevision - 1)
changes = [{ revision: String(serverRevision), resourceType: 'item', resourceId: '9', operation: 'upsert', data: { itemIconGroupId: 2 } }]
const beforeDelete = sent.length
const deleteGroup = await mutationPost('/panel/itemIconGroup/deletes', { ids: [2] }, { queueOnFailure: false })
assert.equal(deleteGroup.code, 1502)
assert.equal(sent.length, beforeDelete + 1)

// Use the real queue, API wrappers and replay path. A lost response occurs
// after the server committed but before the client received its resource id.
const storage = new Map()
const getRuntime = () => ({
  kind: 'extension',
  getServerOrigin: () => 'https://panel.test',
  storage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
})
const queue = await load('src/sync/offlineQueue.ts', { getRuntime }, 'createQueue')
const resolver = await load('src/sync/conflictResolver.ts', {}, 'createResolver')
const calls = []
const remote = { account: { id: 1 }, panel: { groups: [], config: {} }, revision: '20' }
clientRevision = '19'
const createFixture = {
  ...fixture,
  getRuntime,
  ...queue,
  ...resolver,
  getBootstrap: async () => ({ code: 0, data: remote }),
  fetchChangesSince: async () => ({ hasMore: false, currentRevision: remote.revision, changes: [] }),
  post: async ({ url, data }) => {
    calls.push({ url, ...data })
    if (data.expectedRevision !== remote.revision) return { code: 1502 }
    if (calls.length === 2) {
      remote.revision = '21'
      throw new HttpRequestError('Response lost after commit', true)
    }
    return { code: 0, data: { revision: remote.revision, result: { id: 1 } } }
  },
}
const createApi = await load('src/api/panel/mutation.ts', createFixture, 'createApi')
const items = await load('src/api/panel/itemIcon.ts', createApi, 'createItem')
const groups = await load('src/api/panel/itemIconGroup.ts', createApi, 'createGroup')
const { replayOfflineQueue } = await load('src/sync/offlineReplay.ts', {
  ...createFixture,
  editItem: items.edit,
  editGroup: groups.edit,
  deleteGroups: groups.deletes,
  enqueueAppearanceSave: task => task(),
}, 'createReplay')
for (const [api, payload] of [[items, { title: 'Site', url: 'https://example.org', itemIconGroupId: 1 }], [groups, { title: 'Links' }]]) {
  calls.length = 0
  clientRevision = '19'
  remote.revision = '20'
  assert.equal((await api.edit(payload)).queued, true)
  const key = queue.readOfflineQueue(1)[0].idempotencyKey
  assert.ok(key)
  assert.equal((await replayOfflineQueue(1)).succeeded, 1)
  assert.equal(queue.readOfflineQueue(1).length, 0)
  assert.deepEqual(calls.map(call => call.expectedRevision), ['19', '20', '21'])
  assert.ok(calls.every(call => call.idempotencyKey === key), 'Retry and offline replay must preserve the first key')
  await api.edit(payload)
  assert.notEqual(calls.at(-1).idempotencyKey, key, 'A new intent can add the same bookmark')
}

remote.panel.groups = [{ id: 2, title: 'Links', revision: '10', items: [{ id: 3, title: 'New', revision: '21' }] }]
await queue.enqueueOfflineMutation(1, { action: 'group.delete', resourceType: 'group', payload: { ids: [1, 2] }, baseRevision: '20' })
calls.length = 0
const kept = await replayOfflineQueue(1, async (conflict) => {
  assert.equal(conflict.resourceId, 2)
  return 'keep_remote'
})
assert.equal(kept.conflicts.length, 1)
assert.equal(calls.length, 0, 'A new bookmark under the second group must protect the whole queued delete')
console.log('Creation keys survive retry and offline replay. Group deletion detects changed children.')

// The same account can sign in again while an old write waits for the
// bootstrap, a conflict read or the replay lock. No old intent may follow it.
for (const stage of ['bootstrap', 'rebase', 'offline']) {
  let requests = 0
  const updates = []
  const inQueue = Promise.withResolvers()
  const releaseQueue = Promise.withResolvers()
  const guardedQueue = await load('src/sync/offlineQueue.ts', {
    getRuntime,
    navigator: { locks: { async request(_name, task) {
      inQueue.resolve()
      await releaseQueue.promise
      return task()
    } } },
  }, `guardedQueue_${stage}`)
  const guarded = await load('src/api/panel/mutation.ts', {
    ...fixture, ...guardedQueue, getRuntime,
    getSyncRevision() {
      if (stage === 'bootstrap') throw new Error('no cursor')
      return '4'
    },
    setSyncRevision: value => updates.push(value),
    clearSyncRevision: () => updates.push(null),
    getBootstrap: async () => { loginId++; return { code: 0, data: { revision: '5' } } },
    fetchChangesSince: async () => { loginId++; return { currentRevision: '5', changes: [] } },
    async post() {
      requests++
      if (stage === 'offline') throw new HttpRequestError('offline', true)
      return { code: 1502 }
    },
  }, `guardedMutation_${stage}`)
  const before = guardedQueue.readOfflineQueue(userId)
  const write = guarded.mutationPost('/panel/itemIcon/edit', { id: 7, title: stage })
  if (stage === 'offline') {
    await inQueue.promise
    loginId++
    releaseQueue.resolve()
  }
  await assert.rejects(write, error => error instanceof HttpRequestError && !error.retryable)
  assert.equal(requests, stage === 'bootstrap' ? 0 : 1)
  assert.deepEqual(updates, [], 'replacement login must keep its cursor')
  assert.deepEqual(guardedQueue.readOfflineQueue(userId), before)
}
console.log('A replacement login blocks old bootstrap continuations, revision retries and delayed queue saves.')
