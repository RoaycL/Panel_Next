/** Use local calendar boundaries so weeks and days can span DST changes. */
export function timeProgress(now: Date) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const day = now.getDate()
  const monday = day - (now.getDay() + 6) % 7
  function period(key: string, start: Date, end: Date) {
    const elapsed = now.getTime() - start.getTime()
    const fraction = elapsed / (end.getTime() - start.getTime())
    return { key, start, end, percent: Math.floor(fraction * 1000) / 10 }
  }
  return [
    period('day', new Date(year, month, day), new Date(year, month, day + 1)),
    period('week', new Date(year, month, monday), new Date(year, month, monday + 7)),
    period('month', new Date(year, month, 1), new Date(year, month + 1, 1)),
    period('year', new Date(year, 0, 1), new Date(year + 1, 0, 1)),
  ]
}
