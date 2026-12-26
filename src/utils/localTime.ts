/** Panel export and file timestamps use local wall time, not UTC. */
export function formatLocalTime(date: Date) {
  if (!Number.isFinite(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())]
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad)
  return `${day.join('-')} ${time.join(':')}`
}
