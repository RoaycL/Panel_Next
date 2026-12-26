import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync('src/runtime/searchHistory.ts', 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { addSearchHistory, normalizeSearchHistory, searchHistoryKey, readLocalHistory, writeLocalHistory, preserveUnassignedHistory } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
assert.deepEqual(normalizeSearchHistory([' test ', 'test', '', 42, 'x'.repeat(201)]), ['test'])
assert.deepEqual(addSearchHistory(['one', 'two'], ' two '), ['two', 'one'])
assert.equal(normalizeSearchHistory(Array.from({ length: 20 }, (_, i) => `${i}`)).length, 10)
assert.deepEqual(normalizeSearchHistory(null), [])

const records = new Map()
const store = {
  getItem: key => records.get(key) ?? null,
  setItem: (key, value) => records.set(key, value),
  removeItem: key => records.delete(key),
}
const origin = 'https://one.example'
const alice = searchHistoryKey(origin, 7, true)
const bob = searchHistoryKey(origin, 8, true)
const guest = searchHistoryKey(origin, undefined, false)
const publicPage = searchHistoryKey(origin, 7, false)
const otherServer = searchHistoryKey('https://two.example', 7, true)
const desk = searchHistoryKey(origin, 7, true, 'desk')
const owners = [alice, bob, guest, publicPage, otherServer, desk]
assert.equal(new Set(owners).size, owners.length)
await preserveUnassignedHistory(store, origin, ['old mixed queries'])
await preserveUnassignedHistory(store, origin, ['different tab'])
assert.deepEqual([...records.values()], ['["old mixed queries"]'])
for (const key of owners) assert.deepEqual(readLocalHistory(store, key), [])
await writeLocalHistory(store, alice, [' private ', 'private'])
await writeLocalHistory(store, bob, ['second'])
assert.deepEqual(readLocalHistory(store, alice), ['private'])
for (const key of owners.slice(2)) assert.deepEqual(readLocalHistory(store, key), [])
await writeLocalHistory(store, alice, [])
assert.equal(records.has(alice), false)
assert.deepEqual(readLocalHistory(store, bob), ['second'])
store.setItem(guest, '{')
assert.deepEqual(readLocalHistory(store, guest), [])
for (const file of ['src/views/extension/index.vue', 'src/components/deskModule/SearchBox/index.vue']) {
  const view = fs.readFileSync(file, 'utf8')
  assert.doesNotMatch(view, /<datalist|:list=/)
  assert.match(view, /autocomplete="off"/)
  assert.match(view, /SearchHistoryPanel/)
  assert.match(view, /isComposing/)
  assert.match(view, /border: 0 !important/)
}
assert.match(fs.readFileSync('src/views/extension/components/UserHubModal.vue', 'utf8'), /保留搜索历史/)
assert.ok(fs.existsSync('src/assets/svg-icons/panel-next-timer.svg'))
console.log('Search history normalization, deduplication, limits, custom dropdown, input reset and IME guards passed.')
