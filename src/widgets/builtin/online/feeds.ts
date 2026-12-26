export const tickers = {
  sse: 'sh000001', szse: 'sz399001', csi: 'sh000300', chinext: 'sz399006', hsi: 'hkHSI',
  nasdaq: 'us.IXIC', sp: 'us.INX', dow: 'us.DJI', moutai: 'sh600519', catl: 'sz300750', tencent: 'hk00700',
} as const
export type Market = keyof typeof tickers
export const isMarket = (id: unknown): id is Market => typeof id === 'string' && Object.hasOwn(tickers, id)
export const quoteURL = (id: Market) => `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${tickers[id]},day,,,22,qfq`

interface Candle { date: string, open: number, close: number, high: number, low: number }
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

export function dailyPrices(value: unknown, id: Market): Candle[] | null {
  const quote = record(record(record(value).data)[tickers[id]])
  // Cached entries only contain validated daily prices, never the full feed.
  const entries = Array.isArray(value) ? value : quote.qfqday ?? quote.day
  if (!Array.isArray(entries)) return null
  const days = new Map<string, Candle>()
  for (const item of entries) {
    const row = record(item)
    const [date, ...prices] = Array.isArray(item) ? item : [row.date, row.open, row.close, row.high, row.low]
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))
      || new Date(date).toISOString().slice(0, 10) !== date) continue
    const [open, close, high, low] = prices.slice(0, 4).map(value => typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN)
    if (![open, close, high, low].every(value => Number.isFinite(value) && value > 0)
      || high < Math.max(open, close) || low > Math.min(open, close)) continue
    days.set(date, { date, open, close, high, low })
  }
  return days.size ? [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-22) : null
}

export function dailyChart(prices: Candle[]) {
  const latest = prices.at(-1)
  const previous = prices.at(-2)
  if (!latest || !previous) return null
  const values = prices.map(row => row.close)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const points = values.map((value, i) => {
    const y = high === low ? 30 : 55 - (value - low) / (high - low) * 50
    return `${(100 * i / (values.length - 1)).toFixed(2)},${y.toFixed(2)}`
  }).join(' ')
  return { points, change: (latest.close - previous.close) / previous.close }
}

export const leagues = { nba: 'basketball/nba', epl: 'soccer/eng.1', laliga: 'soccer/esp.1', nhl: 'hockey/nhl', nfl: 'football/nfl' } as const
export type League = keyof typeof leagues
export const isLeague = (id: unknown): id is League => typeof id === 'string' && Object.hasOwn(leagues, id)
const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
})

// ESPN scoreboard dates are Eastern days. Shift calendar dates, not instants,
// so a DST change cannot skip or duplicate a match day.
export function matchDay(now: Date, offset: number) {
  const parts = eastern.formatToParts(now)
  const get = (part: string) => Number(parts.find(token => token.type === part)?.value)
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day') + offset)).toISOString().slice(0, 10)
}
export const scoreboardURL = (league: League, date: string) =>
  `https://site.web.api.espn.com/apis/site/v2/sports/${leagues[league]}/scoreboard?dates=${date.replaceAll('-', '')}`

interface Team { code: string, name: string, score: number | null }
interface Game { date: string, state: 'pre' | 'live' | 'post' | 'other', home: Team, away: Team }

function parseTeam(input: unknown): Team | null {
  const entry = record(input)
  const team = record(entry.team)
  const code = team.abbreviation ?? entry.code
  const name = team.shortDisplayName ?? entry.name ?? code
  if (typeof code !== 'string' || !code || typeof name !== 'string') return null
  const score = /^(?:0|[1-9]\d{0,2})$/.test(String(entry.score)) ? Number(entry.score) : null
  return { code: code.slice(0, 6), name: name.slice(0, 60), score }
}

export function fixtures(input: unknown): Game[] | null {
  const cached = Array.isArray(input)
  const events = cached ? input : record(input).events
  if (!Array.isArray(events)) return null
  const games: Game[] = []
  for (const entry of events) {
    const row = record(entry)
    if (typeof row.date !== 'string' || !Number.isFinite(Date.parse(row.date))) continue
    const competition = Array.isArray(row.competitions) ? record(row.competitions[0]) : {}
    const sides = competition.competitors
    const team = (side: string) => parseTeam(Array.isArray(sides) ? sides.find(s => s?.homeAway === side) : row[side])
    const home = team('home')
    const away = team('away')
    if (!home || !away) continue
    const status = record(record(row.status).type)
    const rawState = cached ? row.state : status.state
    let state: Game['state'] = 'other'
    if (rawState === 'pre' || rawState === 'post') state = rawState
    if (rawState === 'in' || rawState === 'live') state = 'live'
    if (/CANCEL|POSTPON|DELAY|SUSPEND|ABANDON/.test(String(status.name))) state = 'other'
    games.push({ date: row.date, home, away, state })
  }
  if (events.length && !games.length) return null
  return games.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 50)
}

export const newsURL = 'https://www.mmobomb.com/api1/latestnews'
interface Story { title: string, summary: string, url: string }

export function stories(input: unknown): Story[] | null {
  if (!Array.isArray(input)) return null
  const items = new Map<string, Story>()
  for (const row of input) {
    const url = row?.article_url ?? row?.url
    if (typeof row?.title !== 'string' || !row.title.trim() || typeof url !== 'string'
      || !/^https:\/\/www\.mmobomb\.com\/news\/[\w-]+\/?$/.test(url)) continue
    const summary = row.short_description ?? row.summary
    items.set(url, { title: row.title.trim().slice(0, 250), summary: typeof summary === 'string' ? summary.trim().slice(0, 400) : '', url })
    if (items.size === 20) break
  }
  return items.size ? [...items.values()] : null
}
