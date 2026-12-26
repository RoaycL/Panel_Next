const dayMs = 86_400_000

// Use consecutive numbers for local calendar dates. The time between two
// local midnights can be 23 or 25 hours around daylight saving transitions.
export function localDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs
}

export function recentDays(today: number, locale: string, expanded: boolean) {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: expanded ? 'short' : 'narrow', timeZone: 'UTC' })
  const label = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })
  return Array.from({ length: 7 }, (_, index) => {
    const day = today - 6 + index
    const date = new Date(day * dayMs)
    return { day, weekday: weekday.format(date), date: date.getUTCDate(), label: label.format(date) }
  })
}

export function readDays(raw: unknown): Set<number> {
  if (!Array.isArray(raw))
    return new Set()
  return new Set(raw.filter(day => Number.isSafeInteger(day) && Math.abs(day) <= 100_000_000))
}

export function streak(days: ReadonlySet<number>, today: number) {
  const end = days.has(today) ? today : today - 1
  let count = 0
  while (days.has(end - count)) count++
  return count
}

export function markDay(days: ReadonlySet<number>, today: number, day: number, checked: boolean) {
  if (!Number.isInteger(day) || day < today - 6 || day > today)
    return days
  const next = new Set(days)
  if (checked) next.add(day)
  else next.delete(day)
  return next
}
