import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const read = path => fs.readFileSync(new URL(`../src/${  path}`, import.meta.url), 'utf8')
function load(source, deps = {}, globals = {}) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  })
  const out = {}
  new Function('exports', 'require', ...Object.keys(globals), outputText)(out, name => deps[name] ?? require(name), ...Object.values(globals))
  return out
}

// Compare all menus with the independent single-action validator. Hidden
// members still consume capacity. A hidden first member cannot label a stack.
const { buildStackMenus, canStackWidgets, applyWidgetDisplayOrder } = load(read('widgets/stack.ts'), { './types': { MAX_WIDGET_STACK_SIZE: 10 } })
const items = Array.from({ length: 100 }, (_, i) => ({
  id: `w${  i}`, type: `title${  i}`, size: { columns: i < 18 ? 2 : i % 3 + 1, rows: 2 },
  stack: i < 10 ? { id: 'full', order: i } : i < 14 ? { id: 'part', order: i - 10 } : undefined,
  hidden: i === 10 || i % 13 === 0,
}))
const singles = items.slice(14, 17)
const originalOrder = [...singles]
assert.equal(applyWidgetDisplayOrder(singles, ['w14', 'w14', 'w16']), false)
assert.deepEqual(singles, originalOrder)
const menus = buildStackMenus(items, title => title)
for (const item of items) {
  const seen = new Set()
  const expected = []
  if (!item.stack && !item.hidden) {
    for (const target of items) {
      const key = target.stack?.id ?? target.id
      if (seen.has(key) || !canStackWidgets(items, item.id, target.id)) continue
      seen.add(key)
      expected.push({ key: target.id, label: target.type + (target.stack ? ' (4)' : '') })
    }
  }
  assert.deepEqual(menus.get(item.id) ?? [], expected)
}

const records = new Map()
const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value), removeItem: key => records.delete(key) }
const { persistentStorage: store } = load(read('utils/storage/local.ts'), { '@/runtime': { getRuntime: () => ({ storage }) } })
store.set('clock', false)
assert.equal(store.get('clock'), false)
assert.throws(() => store.set('clock', undefined), /remove/)
assert.equal(store.get('clock'), false)
records.set('old', JSON.stringify({ data: 'old', expire: 1 }))
assert.equal(store.get('old'), null)
assert.equal(records.has('old'), false)
records.set('interrupted', '{"data":')
assert.equal(store.get('interrupted'), null)
assert.equal(records.has('interrupted'), true, 'failed reads must not erase a recoverable record')

const time = load(read('utils/localTime.ts'))
assert.equal(time.formatLocalTime(new Date(2024, 1, 29, 0, 5, 9)), '2024-02-29 00:05:09')
assert.equal(time.formatLocalTime(new Date(NaN)), '—')
const file = load(read('utils/jsonImportExport/index.ts'), { '../localTime': time })
for (const broken of ['null', '{}', '{"version":1.2}', '[1]', 'text'])
  assert.throws(() => file.importJsonString(broken), file.FormatError)

const component = read('components/apps/ImportExport/index.vue')
const source = component.slice(component.indexOf('async function importIcons'), component.indexOf('onMounted(')).replaceAll('async function', 'export async function')
const groupList = [{ id: 7, title: 'first', sort: 0 }, { id: 8, title: 'second', sort: 1 }]
const child = { title: 'zero', sort: 0, openMethod: 0, icon: null, url: '' }
let failed = false
let lookups = 0
let confirmed = false
const batchSizes = []
const transfer = load(source, {}, {
  async getGroupList(includeItems) {
    assert.equal(includeItems, true)
    return { code: 0, data: { list: groupList } }
  },
  async getListByGroupId(id) {
    lookups++
    if (id === 7) await new Promise(resolve => setTimeout(resolve, 5))
    if (failed && id === 8) return { code: 1 }
    return { code: 0, data: { list: [child] } }
  },
  async addGroup(_, allowQueue) {
    assert.equal(allowQueue, false)
    return { code: 0, data: confirmed ? { id: 9 } : {} }
  },
  async addMultipleIcons(batch) {
    batchSizes.push(batch.length)
    assert.ok(batch.every(item => item.itemIconGroupId === 9 && item.sort === 0))
    return { code: 0 }
  },
})
const current = () => true
const groups = await transfer.exportIcons(current)
assert.deepEqual(groups.map(group => group.title), ['first', 'second'])
assert.equal(groups[0].sort, 0)
assert.equal(groups[0].children[0].sort, 0)
assert.equal(groups[0].children[0].openMethod, 0)
failed = true
await assert.rejects(transfer.exportIcons(current), /第 2 组/)
await assert.rejects(transfer.exportIcons(() => false), /取消导出/)
for (const group of groupList) group.items = [child]
lookups = 0
assert.deepEqual(await transfer.exportIcons(current), groups)
assert.equal(lookups, 0)
const fileData = file.exportJson('test').addIconsData(groups).string()
const restored = file.importJsonString(fileData)
assert.ok(restored.isPassCheckMd5())
assert.deepEqual(restored.geticons(), groups)
assert.throws(() => file.importJsonString(JSON.stringify({ ...restored.jsonStruct, icons: [null] })), /icons\[0\]/)
await assert.rejects(transfer.importIcons(groups, current), /第 1 组/)
assert.deepEqual(batchSizes, [])
confirmed = true
await transfer.importIcons([{ ...groups[0], children: Array.from({ length: 101 }, () => child) }], current)
assert.deepEqual(batchSizes, [50, 50, 1])
console.log('Dashboard integrity: full and hidden stacks, legacy records, timestamps, export order, partial failures and batch boundaries passed')
