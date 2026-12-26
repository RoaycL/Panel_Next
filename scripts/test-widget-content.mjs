import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import fs from 'node:fs'
import ts from 'typescript'
import { createRenderer, ref } from 'vue'
import { parse } from 'vue/compiler-sfc'

// Use the actual setup code, subscriptions, locks and Chrome adapter. The two
// tabs share durable data but get separate caches and delayed change events.
const read = file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const clean = source => source.replace(/^import .*$/gm, '')
function setup(name, file, fields) {
  const { descriptor } = parse(read(`widgets/builtin/${file}.vue`))
  return `export function ${name}() {\n${clean(descriptor.scriptSetup.content)}\nreturn { ${fields} }\n}`
}
const source = [
  `import { computed, inject, onMounted, onUnmounted, ref, shallowRef, watch } from '${import.meta.resolve('vue')}'
   const getRuntime = () => globalThis.runtime
   const useI18n = () => ({ locale: ref('en-US'), t: key => key })
   const defineProps = () => ({})
   const withDefaults = (_, defaults) => defaults`,
  ...['runtime/extension.ts', 'widgets/capabilities.ts', 'widgets/context.ts', 'widgets/builtin/useStoredWidgetValue.ts'].map(path => clean(read(path))),
  setup('notes', 'NotesWidget', 'content, status, saveNow, conflict, remote, resolve'),
  setup('todo', 'TodoWidget', 'items, draft, status, addItem, toggleItem, removeItem, saveNow'),
  setup('bell', 'play/BellWidget', 'count, tap, reset, saveNow'),
].join('\n')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const locks = new Map()
const manager = {
  request(name, task) {
    const next = (locks.get(name) ?? Promise.resolve()).then(task)
    locks.set(name, next.catch(() => {}))
    return next
  },
}
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: manager } })
globalThis.document = new EventTarget()
globalThis.window = Object.assign(new EventTarget(), { clearTimeout })

let writes = 0
const durable = new Map()
const reads = []
const area = {
  async get(key) {
    reads.push(key)
    return { [key]: durable.get(key) }
  },
  async set(items) {
    writes++
    for (const [key, value] of Object.entries(items)) durable.set(key, value)
  },
}
function tab() {
  let notify
  let origin = 'https://panel.test'
  const storage = new mod.ChromeStorageAdapter(area, { addListener(fn) { notify = fn } })
  storage.setOrigin(origin)
  return {
    storage,
    getServerOrigin: () => origin,
    switchServer() {
      origin = 'https://other.test'
      storage.setOrigin(origin)
    },
    deliver() {
      for (const [key, newValue] of durable)
        notify({ [key]: { newValue } }, 'local')
    },
  }
}
const renderer = createRenderer({
  createComment: () => ({}), insert() {}, remove() {}, parentNode: () => null, nextSibling: () => null,
})
const mounted = new Set()
function closeTabs() {
  for (const unmount of mounted) unmount()
  assert.equal(getEventListeners(document, 'visibilitychange').length, 0)
  assert.equal(getEventListeners(window, 'pagehide').length, 0)
}
function mount(runtime, setup, instanceId, visitor = ref(''), owner) {
  let api
  globalThis.runtime = runtime
  const app = renderer.createApp({
    setup() {
      api = setup()
      return () => null
    },
  })
  app.provide(mod.WIDGET_CONTEXT_KEY, { instanceId, surface: 'web', capabilities: ['storage'] })
  app.provide(mod.WEB_WIDGET_VISITOR, visitor)
  if (owner) app.provide(mod.WIDGET_STORAGE_OWNER, owner)
  app.mount({})
  const unmount = () => {
    app.unmount()
    mounted.delete(unmount)
  }
  mounted.add(unmount)
  return { ...api, unmount }
}

const a = tab()
const b = tab()
const noteA = mount(a, mod.notes, 'note')
const noteB = mount(b, mod.notes, 'note')
noteA.content.value = 'First version'
await noteA.saveNow()
// A focus/blur in a stale tab must not write even before its change event.
await noteB.saveNow()
assert.equal(writes, 1)
b.deliver()
assert.equal(noteB.content.value, 'First version')
await noteB.saveNow()
assert.equal(writes, 1, 'receiving a change must not echo it')

noteA.content.value = 'Alice'
noteB.content.value = 'Bob'
await Promise.all([noteA.saveNow(), noteB.saveNow()])
assert.equal(noteB.conflict.value, true)
assert.equal(noteB.remote.value, 'Alice')
assert.equal(noteB.content.value, 'Bob')
noteB.unmount()
const reloaded = tab()
reloaded.deliver()
const recovered = mount(reloaded, mod.notes, 'note')
assert.equal(recovered.content.value, 'Bob')
assert.equal(recovered.remote.value, 'Alice')
assert.equal(recovered.conflict.value, true)
await recovered.resolve(true)
assert.equal(recovered.conflict.value, false)
a.deliver()
assert.equal(noteA.content.value, 'Bob')
noteA.content.value = 'Next version'
recovered.content.value = 'Different draft'
await noteA.saveNow()
reloaded.deliver()
await recovered.saveNow()
assert.equal(recovered.conflict.value, true)
// A third change after review makes the old overwrite choice stale.
noteA.content.value = 'Later version'
await noteA.saveNow()
await recovered.resolve(true)
assert.equal(recovered.conflict.value, true)
assert.equal(recovered.remote.value, 'Later version')
assert.equal(recovered.content.value, 'Different draft')
await recovered.resolve(false)
assert.equal(recovered.content.value, 'Later version')
assert.equal(recovered.conflict.value, false)

closeTabs()

const todoA = mount(a, mod.todo, 'tasks')
const todoB = mount(b, mod.todo, 'tasks')
todoA.draft.value = 'A'
todoB.draft.value = 'B'
await Promise.all([todoA.addItem(), todoB.addItem()])
assert.deepEqual(todoB.items.value.map(item => item.text), ['A', 'B'])
const [one, two] = todoB.items.value
todoA.toggleItem(one.id)
todoB.toggleItem(one.id)
await Promise.all([todoA.saveNow(), todoB.saveNow()])
assert.equal(todoB.items.value[0].done, true, 'checking in both tabs is one change')
todoA.removeItem(two.id)
todoB.toggleItem(two.id)
await Promise.all([todoA.saveNow(), todoB.saveNow()])
assert.deepEqual(todoB.items.value.map(item => item.text), ['A'], 'a stale toggle must not resurrect a deleted task')

for (let i = 1; i < 29; i++) {
  todoB.draft.value = String(i)
  await todoB.addItem()
}
a.deliver()
todoA.draft.value = 'last slot'
todoB.draft.value = 'retain this'
await Promise.all([todoA.addItem(), todoB.addItem()])
assert.equal(todoB.items.value.length, 30)
assert.equal(todoB.draft.value, 'retain this')
assert.equal(todoB.status.value, 'error')
closeTabs()

const bellA = mount(a, mod.bell, 'counter')
const bellB = mount(b, mod.bell, 'counter')
for (let i = 0; i < 8; i++) bellA.tap()
bellB.tap()
await Promise.all([bellA.saveNow(), bellB.saveNow()])
assert.equal(bellB.count.value, 9)
bellA.reset()
await bellA.saveNow()
bellB.tap()
await bellB.saveNow()
assert.equal(bellB.count.value, 1, 'increments apply after a reset even with a stale cache')

closeTabs()

const choice = () => mod.useStoredWidgetValue('option', 'first', v => typeof v === 'string')
const choiceA = mount(a, choice, 'preference')
const choiceB = mount(b, choice, 'preference')
choiceA.value.value = 'other'
await choiceA.saveNow()
b.deliver()
assert.equal(choiceB.value.value, 'other')

const palette = () => mod.useStoredWidgetValue('palette', { index: 0, angle: 125 }, v => !!v && Number.isInteger(v.angle))
const paletteA = mount(a, palette, 'palette')
const paletteB = mount(b, palette, 'palette')
paletteA.change(last => ({ ...last, index: 3 }))
paletteB.change(last => ({ ...last, angle: 220 }))
await Promise.all([paletteA.saveNow(), paletteB.saveNow()])
assert.deepEqual(paletteB.value.value, { index: 3, angle: 220 })
closeTabs()

const visitor = ref('42')
const guest = mount(a, mod.notes, 'note', visitor)
assert.equal(guest.content.value, '')
guest.content.value = 'Guest draft'
visitor.value = ''
await guest.saveNow()
assert.equal(mount(a, mod.notes, 'note').content.value, 'Later version')
assert.equal(mount(a, mod.notes, 'note', ref('42')).content.value, 'Guest draft')

// A late save from a closing account must stay pinned to its old owner.
const owner = ref('7')
const scoped = mount(a, mod.notes, 'duplicate', undefined, owner)
scoped.content.value = 'private account 7'
owner.value = 'guest'
await scoped.saveNow()
const localGuest = mount(a, mod.notes, 'duplicate', undefined, owner)
assert.equal(localGuest.content.value, '')
localGuest.content.value = 'guest only'
await localGuest.saveNow()
b.deliver()
assert.equal(mount(b, mod.notes, 'duplicate', undefined, ref('8')).content.value, '')
assert.equal(mount(b, mod.notes, 'duplicate', ref('7'), ref('7')).content.value, '')
assert.equal(mount(b, mod.notes, 'duplicate', undefined, ref('7')).content.value, 'private account 7')
assert.equal(mount(b, mod.notes, 'duplicate', undefined, owner).content.value, 'guest only')
closeTabs()

// A plain HTTP browser may lack Web Locks and uses synchronous storage.
globalThis.navigator.locks = undefined
const web = { storage: { getItem: key => durable.get(key), setItem: (key, value) => durable.set(key, value) } }
const webA = mount(web, mod.bell, 'web')
const webB = mount(web, mod.bell, 'web')
webA.tap()
webB.tap()
await Promise.all([webA.saveNow(), webB.saveNow()])
assert.equal(webB.count.value, 2)
globalThis.navigator.locks = manager
closeTabs()

const old = tab()
const moving = mount(old, mod.notes, 'old origin')
moving.content.value = 'do not redirect'
const previousWrites = writes
const saving = moving.saveNow()
old.switchServer()
assert.equal(await saving, false)
assert.equal(moving.status.value, 'error')
assert.equal(writes, previousWrites)
assert.ok(reads.length && reads.every(key => typeof key === 'string'), 'refresh only the affected key')
closeTabs()
console.log('Widget content passed: cross-tab edits, durable conflicts, counters, delayed events and scope changes.')
