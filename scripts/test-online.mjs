import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'

function load(file, dependencies = {}, env = {}) {
  const source = fs.readFileSync(new URL(`../src/widgets/builtin/online/${file}.ts`, import.meta.url), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  new Function('exports', 'require', ...Object.keys(env), code)(exports, (name) => {
    assert.ok(Object.hasOwn(dependencies, name), name)
    return dependencies[name]
  }, ...Object.values(env))
  return exports
}

const feeds = load('feeds')
assert.ok(feeds.isMarket('sse') && feeds.isLeague('nba'))
assert.ok(!feeds.isMarket('constructor') && !feeds.isLeague('constructor'))
assert.match(feeds.quoteURL('hsi'), /param=hkHSI,day,,,22,qfq$/)
const rows = [
  ['2026-05-05', '10', '11', '12', '9'], ['2026-05-04', '11', '10', '11', '9'],
  ['2026-05-06', '2', '11', '10', '3'], ['2026-05-07', '', null], ['2026-02-30', '10', '11', '12', '9'],
]
const candles = feeds.dailyPrices({ data: { sh000001: { day: rows } } }, 'sse')
assert.equal(candles.length, 2)
assert.deepEqual(feeds.dailyPrices({ data: { sh600519: { qfqday: rows } } }, 'moutai'), candles)
assert.deepEqual(feeds.dailyPrices(candles, 'sse'), candles)
assert.equal(feeds.dailyPrices({ data: { sh000001: { day: rows } } }, 'hsi'), null)
assert.equal(feeds.dailyChart(candles).change, .1)
assert.equal(feeds.dailyChart(candles).points, '0.00,55.00 100.00,5.00')
assert.equal(feeds.dailyChart([candles[0]]), null)
assert.equal(feeds.dailyChart([candles[0], candles[0]]).points, '0.00,30.00 100.00,30.00')

// Midnight in UTC is still the previous ESPN match day. Check the DST boundary too.
const when = new Date('2026-03-09T03:50:00Z')
assert.equal(feeds.matchDay(when, 0), '2026-03-08')
assert.equal(feeds.matchDay(when, 1), '2026-03-09')
assert.match(feeds.scoreboardURL('epl', '2026-03-09'), /soccer\/eng\.1\/scoreboard\?dates=20260309$/)
const sides = [
  { homeAway: 'away', score: '0', team: { abbreviation: 'A' } },
  { homeAway: 'home', score: '3', team: { abbreviation: 'B' } },
]
const match = { date: when.toISOString(), status: { type: { state: 'post' } }, competitions: [{ competitors: sides }] }
const games = feeds.fixtures({ events: [match] })
assert.equal(games[0].home.score, 3)
assert.equal(games[0].away.score, 0)
assert.deepEqual(feeds.fixtures(games), games)
assert.equal(feeds.fixtures({ events: [{ ...match, status: { type: { state: 'pre', name: 'STATUS_POSTPONED' } } }] })[0].state, 'other')
assert.deepEqual(feeds.fixtures({ events: [] }), [])
assert.equal(feeds.fixtures({ events: [null, {}] }), null)
const article = { title: 'Headline', short_description: 'Summary', article_url: 'https://www.mmobomb.com/news/test', article_content: '<b>ignored</b>' }
const news = feeds.stories([article, article, { ...article, article_url: 'https://example.org/' }, { ...article, article_url: 'javascript:1' }])
assert.deepEqual(news, [{ title: 'Headline', summary: 'Summary', url: article.article_url }])
assert.deepEqual(feeds.stories(news), news)
assert.equal(feeds.stories([]), null)

let bytes
let clock = 0
const requests = []
const tools = load('tools', {}, {
  performance: { now: () => clock },
  async fetch(url, options) {
    requests.push({ url, options })
    clock += 1000
    return new Response(new Uint8Array(bytes))
  },
})
assert.equal(tools.ipURL, 'https://api64.ipify.org?format=json')
for (const ip of ['192.0.2.1', '2001:db8::3']) assert.equal(tools.parseAddress({ ip }), ip)
for (const ip of ['999.2.3.4', '1.2.3', ':::', 'bad::ip', 'not an address', null]) assert.equal(tools.parseAddress({ ip }), null)
assert.equal(tools.byteLength('你好'), 6)
const url = new URL(tools.translationURL('zh', 'en', '中文 & hi?'))
assert.equal(url.origin, 'https://api.mymemory.translated.net')
assert.deepEqual([...url.searchParams], [['q', '中文 & hi?'], ['langpair', 'zh-CN|en']])
assert.equal(tools.translationURL('en', 'en', 'Text'), null)
assert.equal(tools.translationURL('en', 'zh', ' '), null)
assert.equal(tools.translationURL('en', 'zh', '中'.repeat(167)), null)
assert.ok(tools.translationURL('en', 'zh', 'x'.repeat(500)))
assert.deepEqual(tools.translation({ responseStatus: 200, responseData: { translatedText: 'Text' } }), { text: 'Text', quota: false })
assert.equal(tools.translation({ responseStatus: 429 }).quota, true)
assert.equal(tools.translation({ responseStatus: 500 }), null)

const signal = new AbortController().signal
bytes = 2_000_000
assert.equal(requests.length, 0)
assert.equal(await tools.measureDownload(signal, fraction => assert.equal(fraction, 1)), 16)
assert.equal(requests[0].url, 'https://speed.cloudflare.com/__down?bytes=2000000')
assert.equal(requests[0].options.credentials, 'omit')
assert.equal(requests[0].options.cache, 'no-store')
assert.equal(requests[0].options.signal, signal)
bytes = 32
await assert.rejects(tools.measureDownload(signal, () => {}), /Incomplete/)
bytes = 2_000_001
await assert.rejects(tools.measureDownload(signal, () => {}), /quota/)
await assert.rejects(tools.measureDownload(AbortSignal.abort(), () => {}), { name: 'AbortError' })

// Manual actions never start on their own, and a late response cannot undo a stop.
const context = vue.reactive({ editMode: false })
const doc = Object.assign(new EventTarget(), { hidden: false })
const disposers = []
const transfers = []
let cache
const storage = {
  read: () => cache,
  async write(key, entry) {
    cache = entry
    return true
  },
}
const network = { get: (url, options) => new Promise(resolve => transfers.push({ url, options, resolve })) }
const timers = new Set()
const win = Object.assign(new EventTarget(), {
  setTimeout(fn) {
    timers.add(fn)
    return fn
  },
  clearTimeout: fn => timers.delete(fn),
})
const { useOnlineAction, usePublicFeed } = load('useOnline', {
  'vue': { ...vue, onMounted: fn => fn(), onUnmounted: fn => disposers.push(fn) },
  '../../context': { useWidgetContext: () => context, useWidgetStorage: () => storage },
  '../../network': { useWidgetNetwork: () => network },
  './online.css': {},
}, { document: doc, window: win, navigator: { onLine: true } })
const manual = useOnlineAction()
let attempts = 0
const task = async () => ++attempts
const accepted = []
const accept = value => accepted.push(value)
doc.hidden = true
doc.dispatchEvent(new Event('visibilitychange'))
await manual.run(task, accept)
doc.hidden = false
doc.dispatchEvent(new Event('visibilitychange'))
context.editMode = true
await manual.run(task, accept)
context.editMode = false
await vue.nextTick()
assert.equal(attempts, 0)
const pending = manual.run(task, accept)
manual.cancel()
await pending
assert.deepEqual(accepted, [])
await manual.run(task, accept)
assert.deepEqual(accepted, [2])
const aborted = manual.run(task, accept)
doc.hidden = true
doc.dispatchEvent(new Event('visibilitychange'))
await aborted
assert.deepEqual(accepted, [2])
// Switching feeds must not apply the old source's late response or overwrite
// a previous successful snapshot with a malformed payload.
const feedURL = vue.ref('first')
const feed = usePublicFeed(() => feedURL.value, feeds.stories, 10)
assert.equal(transfers.length, 0)
doc.hidden = false
doc.dispatchEvent(new Event('visibilitychange'))
assert.equal(transfers.length, 1)
feedURL.value = 'second'
assert.equal(transfers[0].options.signal.aborted, true)
assert.equal(transfers[1].url, 'second')
transfers[1].resolve([article])
transfers[0].resolve([])
await new Promise(resolve => setImmediate(resolve))
assert.equal(cache.target, 'second')
assert.deepEqual(cache.data, news)
assert.deepEqual(feed.data.value, news)
assert.equal(timers.size, 1)
const retry = feed.refresh()
transfers[2].resolve(null)
await retry
assert.equal(feed.failed.value, true)
assert.deepEqual(feed.data.value, news)
assert.deepEqual(cache.data, news)
feedURL.value = 'third'
assert.equal(feed.data.value, null)
const stillPending = transfers[3]
for (const dispose of disposers) dispose()
assert.equal(stillPending.options.signal.aborted, true)
stillPending.resolve([article])
await new Promise(resolve => setImmediate(resolve))
assert.equal(timers.size, 0)
assert.equal(cache.target, 'second')
console.log('Online widgets passed. Checked quotes, dates, scores, news, addresses, translation limits, bounded transfers and cancellation.')
