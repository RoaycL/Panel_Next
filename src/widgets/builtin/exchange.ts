export const currencies = {
  USD: '$', CNY: '¥', TWD: 'NT$', HKD: 'HK$', JPY: '¥', EUR: '€',
  GBP: '£', SGD: 'S$', AUD: 'A$', CAD: 'C$', KRW: '₩', CHF: 'Fr',
} as const

export type Currency = keyof typeof currencies
export const currencyCodes = Object.keys(currencies) as Currency[]
export const refreshInterval = 4 * 60 * 60 * 1000
export interface CurrencyPair { from: Currency, to: Currency }
export interface DailyRates { date: string, rates: Partial<Record<Currency, number>> }
export interface ExchangeSnapshot { savedAt: number, days: DailyRates[] }
interface Point { date: string, rate: number }

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && Object.hasOwn(currencies, value)
}

export function readPair(value: unknown): CurrencyPair {
  const pair = value as Partial<CurrencyPair> | null
  return isCurrency(pair?.from) && isCurrency(pair?.to) && pair.from !== pair.to
    ? { from: pair.from, to: pair.to }
    : { from: 'USD', to: 'CNY' }
}

// One public time series serves every pair. No amount or user selection
// becomes part of a request.
export function ratesURL(now: number) {
  const from = new Date(now - 14 * 86_400_000).toISOString().slice(0, 10)
  const quotes = currencyCodes.filter(code => code !== 'USD').join(',').toLowerCase()
  return `https://api.frankfurter.dev/v2/rates?base=usd&quotes=${quotes}&from=${from}`
}

function isDate(value: unknown, today: string): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value <= today && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value
}

function validRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function parseRates(data: unknown, now: number): ExchangeSnapshot | null {
  if (!Array.isArray(data)) return null
  const today = new Date(now).toISOString().slice(0, 10)
  const byDate = new Map<string, DailyRates>()
  for (const row of data) {
    if (row?.base !== 'USD' || !isCurrency(row.quote) || row.quote === 'USD'
      || !isDate(row.date, today) || !validRate(row.rate)) continue
    const day: DailyRates = byDate.get(row.date) ?? { date: row.date, rates: { USD: 1 } }
    day.rates[row.quote as Currency] = row.rate
    byDate.set(row.date, day)
  }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-15)
  return days.length ? { savedAt: now, days } : null
}

export function readSnapshot(value: unknown, now: number): ExchangeSnapshot | null {
  const data = value as Partial<ExchangeSnapshot> | null
  if (!data || !validRate(data.savedAt) || data.savedAt > now || !Array.isArray(data.days) || data.days.length > 15)
    return null
  const rows = data.days.flatMap(day => currencyCodes.map(quote => ({
    date: day?.date, base: 'USD', quote, rate: day?.rates?.[quote],
  })))
  return parseRates(rows, data.savedAt)
}

export function exchangeSeries(snapshot: ExchangeSnapshot | null, pair: CurrencyPair): Point[] {
  const points: Point[] = []
  for (const { date, rates } of snapshot?.days ?? []) {
    // Never divide quotes observed on different days.
    const from = rates[pair.from]
    const to = rates[pair.to]
    if (from && to && validRate(to / from))
      points.push({ date, rate: to / from })
  }
  return points
}

export function convertAmount(input: string, rate: number) {
  const text = input.trim()
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || !validRate(rate)) return null
  const amount = Number(text) * rate
  return Number.isFinite(amount) ? amount : null
}

export function exchangeChart(points: Point[]) {
  if (points.length < 2) return null
  const first = points[0]
  const last = points[points.length - 1]
  const start = Date.parse(first.date)
  const duration = Date.parse(last.date) - start
  if (duration <= 0) return null
  const rates = points.map(point => point.rate)
  const high = Math.max(...rates)
  const low = Math.min(...rates)
  const line = points.map(({ date, rate }) => {
    const x = 100 * (Date.parse(date) - start) / duration
    const y = high === low ? 20 : 36 - 32 * (rate - low) / (high - low)
    return `${x.toFixed(2)},${y.toFixed(2)}`
  }).join(' ')
  return { line, start: first.date, end: last.date, change: last.rate / first.rate - 1 }
}
