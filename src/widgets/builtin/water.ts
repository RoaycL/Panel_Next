export interface WaterConfig {
  goal: number
  cup: number
  interval: number
}

export interface Drink {
  ml: number
  at: number
}

export function waterDay(time: number) {
  const date = new Date(time)
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
}

export function todayDrinks(raw: unknown, time: number): Drink[] {
  if (!Array.isArray(raw)) return []
  const day = waterDay(time)
  return raw.filter(entry => entry && Number.isSafeInteger(entry.ml) && entry.ml > 0 && entry.ml <= 2000
    && Number.isSafeInteger(entry.at) && waterDay(entry.at) === day)
}

export function waterState(drinks: Drink[], config: WaterConfig, time: number) {
  const ml = drinks.reduce((sum, entry) => sum + entry.ml, 0)
  const complete = ml >= config.goal
  const percent = Math.min(100, Math.floor(ml * 100 / config.goal))
  const last = drinks.at(-1)
  const due = !complete && !!last && config.interval > 0 && time >= last.at + config.interval * 60000
  return { ml, percent, complete, due }
}
