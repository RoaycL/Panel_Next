import assert from 'node:assert/strict'
import fs from 'node:fs'
import process from 'node:process'
import ts from 'typescript'
import * as vue from 'vue'

const read = name => fs.readFileSync(new URL(`../src/widgets/builtin/${name}`, import.meta.url), 'utf8')
const compile = source => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const habit = {}
new Function('exports', compile(read('habit.ts')))(habit)
const { localDay, recentDays, streak, markDay, readDays } = habit

const originalZone = process.env.TZ
process.env.TZ = 'America/New_York'
for (const date of [new Date(2026, 2, 8), new Date(2026, 10, 1)]) {
  const tomorrow = new Date(date)
  tomorrow.setDate(date.getDate() + 1)
  assert.equal(localDay(tomorrow) - localDay(date), 1, 'local dates survive DST')
}
process.env.TZ = 'Asia/Taipei'
const today = localDay(new Date('2024-02-29T16:01:00Z'))
assert.deepEqual(recentDays(today, 'zh-CN', false).map(d => d.date), [24, 25, 26, 27, 28, 29, 1])
assert.equal(recentDays(localDay(new Date(2026, 0, 1)), 'en-US', true)[5].date, 31)
if (originalZone) process.env.TZ = originalZone
else delete process.env.TZ

const prior = readDays(Array.from({ length: 15 }, (_, i) => today - i - 1))
assert.equal(streak(prior, today), 15)
const current = markDay(prior, today, today, true)
assert.equal(streak(current, today), 16)
assert.equal(streak(current, today + 2), 0)
const gap = markDay(current, today, today - 6, false)
assert.equal(streak(gap, today), 6)
assert.equal(streak(markDay(gap, today, today - 6, true), today), 16)
for (const day of [today - 7, today + 1, NaN]) assert.equal(markDay(gap, today, day, true), gap)
assert.deepEqual(readDays([null, today, today, {}, 0.75]), new Set([today]))

// Exercise the actual widget setup with two independent views of private storage.
const listeners = new Set()
let raw = null
let reject = false
const storage = {
  read: () => JSON.parse(raw),
  write: async (key, value) => {
    if (reject) return false
    raw = JSON.stringify(value)
    listeners.forEach(handler => handler())
    return true
  },
  subscribe: (key, handler) => { listeners.add(handler); return () => listeners.delete(handler) },
}
const setup = read('HabitWidget.vue').split('<script setup lang="ts">')[1].split('</script>')[0]
function mount(context = { editMode: false }) {
  let dispose
  const modules = {
    'vue': { ...vue, onMounted: fn => fn(), onUnmounted: fn => { dispose = fn } },
    'vue-i18n': { useI18n: () => ({ locale: vue.ref('en-US'), t: key => key }) },
    '../context': { useWidgetContext: () => context, useWidgetStorage: () => storage },
    './habit': habit,
  }
  const init = new Function('exports', 'require', 'window', 'document', 'defineProps',
    `${compile(setup)  }\nreturn { today, toggle, completed, failed, total, run, heading }`)
  return { ...init({}, id => modules[id], { setTimeout() {}, clearTimeout() {} }, new EventTarget(), () => ({ title: '' })), dispose }
}
const a = mount()
const b = mount({ editMode: true })
assert.equal(a.heading.value, 'habitWidget.title')
await a.toggle(a.today.value)
assert.equal(b.completed.value, true)
await b.toggle(b.today.value)
assert.equal(a.completed.value, true, 'edits disabled in layout mode')
a.dispose()
const c = mount()
assert.equal(c.completed.value, true)
await c.toggle(c.today.value - 1)
assert.equal(b.run.value, 2)
await c.toggle(c.today.value)
assert.equal(b.total.value, 1)
reject = true
await c.toggle(c.today.value)
assert.ok(c.failed.value && !c.completed.value)
b.dispose()
c.dispose()
assert.equal(listeners.size, 0)
console.log('Habit check-ins, DST, streaks, persistence, cross-view updates, edit mode and write failures passed')
