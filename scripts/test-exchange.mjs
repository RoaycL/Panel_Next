import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'

const read = file => fs.readFileSync(new URL(`../src/widgets/builtin/${file}`, import.meta.url), 'utf8')
function compile(source, imports = {}, env = {}) {
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const out = {}
  new Function('exports', 'require', ...Object.keys(env), code)(out, (name) => {
    assert.ok(Object.hasOwn(imports, name), name)
    return imports[name]
  }, ...Object.values(env))
  return out
}

const fx = compile(read('exchange.ts'))
const now = Date.parse('2026-04-02T01:00:00Z')
const url = new URL(fx.ratesURL(now))
assert.equal(url.origin + url.pathname, 'https://api.frankfurter.dev/v2/rates')
assert.deepEqual([...url.searchParams.keys()], ['base', 'quotes', 'from'])
assert.equal(url.searchParams.get('base'), 'usd')
assert.equal(url.searchParams.get('from'), '2026-03-19')
for (const code of ['cny', 'twd', 'hkd', 'jpy', 'eur']) assert.ok(url.searchParams.get('quotes').split(',').includes(code))
assert.deepEqual(fx.readPair({ from: 'USD', to: 'USD' }), { from: 'USD', to: 'CNY' })
assert.deepEqual(fx.readPair({ from: 'TWD', to: 'EUR' }), { from: 'TWD', to: 'EUR' })
assert.ok(!fx.isCurrency('constructor'))

// Synthetic rates are confined to this deterministic test fixture.
const row = (date, quote, rate) => ({ base: 'USD', date, quote, rate })
const rows = [
  row('2026-04-02', 'CNY', 8), row('2026-04-02', 'TWD', 32),
  row('2026-03-29', 'CNY', 6), row('2026-03-29', 'TWD', 30),
  row('2026-04-01', 'CNY', 7), row('2026-03-31', 'TWD', 31),
]
const snapshot = fx.parseRates(rows, now)
assert.deepEqual(fx.readSnapshot(JSON.parse(JSON.stringify(snapshot)), now), snapshot)
assert.equal(fx.readSnapshot(snapshot, now - 1), null)
assert.equal(fx.readSnapshot({ savedAt: now, days: [null, {}] }, now), null)
assert.equal(fx.parseRates([null, row('2026-03-30', 'ZZZ', 2), row('2026-02-30', 'CNY', 12),
  row('2026-05-01', 'CNY', 2), row('2026-04-01', 'CNY', -1), row('2026-04-01', 'CNY', Infinity),
  { date: '2026-04-01', quote: 'JPY', rate: 32, base: 'TWD' }], now), null)
assert.deepEqual(fx.exchangeSeries(snapshot, { from: 'CNY', to: 'TWD' }), [
  { date: '2026-03-29', rate: 5 }, { date: '2026-04-02', rate: 4 },
])
assert.equal(fx.exchangeSeries(snapshot, { from: 'TWD', to: 'CNY' }).at(-1).rate, 0.25)
assert.equal(fx.exchangeSeries(snapshot, { from: 'CNY', to: 'USD' }).at(-1).rate, 0.125)
assert.deepEqual(fx.exchangeSeries(snapshot, { from: 'JPY', to: 'USD' }), [])
const points = fx.exchangeSeries(snapshot, { from: 'USD', to: 'CNY' })
assert.equal(fx.exchangeChart(points).line, '0.00,36.00 75.00,20.00 100.00,4.00')
assert.equal(fx.exchangeChart(points.map(point => ({ ...point, rate: 2 }))).change, 0)
assert.equal(fx.exchangeChart(points.slice(0, 1)), null)
assert.equal(fx.convertAmount('0', 8), 0)
assert.equal(fx.convertAmount('.125', 8), 1)
assert.equal(fx.convertAmount('10.5', 8), 84)
for (const invalid of ['', '1e8', '1..3', '-2', '1,5', 'NaN', 'Infinity', '0x15']) assert.equal(fx.convertAmount(invalid, 8), null)

// Exercise production widget actions with deterministic host/network stubs.
const state = new Map()
const context = vue.reactive({ editMode: false })
const storage = { read: key => state.get(key), async write(key, value) { state.set(key, value); return true } }
const calls = []
let reply = async () => rows
let dispose
const network = { get(path, options) { calls.push({ path, options }); return reply() } }
const doc = { hidden: false, removeEventListener() {} }
const widget = read('ExchangeWidget.vue').split('<script setup lang="ts">')[1].split('</script>')[0]
const setup = () => compile(`${widget}\nexport { pair, amount, result, status, swap, refresh, resume, select, latest, chart }`, {
  'vue': { ...vue, onMounted() {}, onUnmounted(fn) { dispose = fn }, useId: () => 'gradient' },
  'vue-i18n': { useI18n: () => ({ locale: vue.ref('en-US'), t: key => key }) },
  '../context': { useWidgetContext: () => context, useWidgetStorage: () => storage },
  '../network': { useWidgetNetwork: () => network },
  './exchange': fx,
}, {
  defineProps() {},
  Date: class extends Date { static now() { return now } },
  document: doc, navigator: { onLine: true },
  window: { setTimeout() {}, clearTimeout() {}, removeEventListener() {} },
})
const app = setup()
reply = async () => { throw new Error('offline') }
await app.refresh()
assert.equal(app.result.value, '—')
assert.equal(app.chart.value, null)
assert.equal(app.status.value, 'exchangeWidget.error')
reply = async () => rows
await app.refresh()
assert.equal(app.result.value, '800.00')
app.amount.value = '1234567.5'
app.swap()
assert.equal(app.result.value, '154,320.94')
app.select('to', { target: { value: 'TWD' } })
assert.equal(app.result.value, '4,938,270.00')
assert.equal(calls.length, 2)
assert.ok(calls.every(({ path, options }) => path === fx.ratesURL(now) && !options.data))
assert.doesNotMatch(JSON.stringify([...state]), /1234567/)
reply = async () => []
await app.refresh()
assert.equal(app.status.value, 'exchangeWidget.cached')
assert.equal(app.latest.value.date, '2026-04-02')
dispose()
const restored = setup()
restored.resume()
assert.equal(calls.length, 3)
assert.equal(restored.result.value, '400.00')
assert.deepEqual(restored.pair.value, { from: 'CNY', to: 'TWD' })
context.editMode = true
await restored.refresh()
restored.swap()
assert.equal(calls.length, 3)
assert.deepEqual(restored.pair.value, { from: 'CNY', to: 'TWD' })
dispose()
console.log('Exchange passed: URL privacy, rates, cross conversions, real date spacing, offline, retry, cache, currency selection and edit mode.')
