const zones = {
  taipei: 'Asia/Taipei',
  beijing: 'Asia/Shanghai',
  shanghai: 'Asia/Shanghai',
  hongkong: 'Asia/Hong_Kong',
  tokyo: 'Asia/Tokyo',
  seoul: 'Asia/Seoul',
  singapore: 'Asia/Singapore',
  kualalumpur: 'Asia/Kuala_Lumpur',
  manila: 'Asia/Manila',
  bangkok: 'Asia/Bangkok',
  jakarta: 'Asia/Jakarta',
  hanoi: 'Asia/Ho_Chi_Minh',
  delhi: 'Asia/Kolkata',
  mumbai: 'Asia/Kolkata',
  kathmandu: 'Asia/Kathmandu',
  dubai: 'Asia/Dubai',
  riyadh: 'Asia/Riyadh',
  istanbul: 'Europe/Istanbul',
  london: 'Europe/London',
  paris: 'Europe/Paris',
  berlin: 'Europe/Berlin',
  zurich: 'Europe/Zurich',
  amsterdam: 'Europe/Amsterdam',
  madrid: 'Europe/Madrid',
  rome: 'Europe/Rome',
  stockholm: 'Europe/Stockholm',
  moscow: 'Europe/Moscow',
  newyork: 'America/New_York',
  toronto: 'America/Toronto',
  chicago: 'America/Chicago',
  denver: 'America/Denver',
  losangeles: 'America/Los_Angeles',
  sanfrancisco: 'America/Los_Angeles',
  vancouver: 'America/Vancouver',
  mexicocity: 'America/Mexico_City',
  honolulu: 'Pacific/Honolulu',
  saopaulo: 'America/Sao_Paulo',
  buenosaires: 'America/Argentina/Buenos_Aires',
  sydney: 'Australia/Sydney',
  melbourne: 'Australia/Melbourne',
  perth: 'Australia/Perth',
  auckland: 'Pacific/Auckland',
  cairo: 'Africa/Cairo',
  nairobi: 'Africa/Nairobi',
  johannesburg: 'Africa/Johannesburg',
} as const

export type WorldCity = keyof typeof zones
export const WORLD_CITIES = Object.freeze(Object.keys(zones) as WorldCity[])

export interface WorldClockConfig {
  city1: WorldCity
  city2: WorldCity
  city3: WorldCity
}

// IANA rules choose the offset for the instant, including both occurrences
// of the repeated hour when daylight saving ends.
const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(zone: string) {
  let cached = formatters.get(zone)
  if (!cached) {
    cached = new Intl.DateTimeFormat('en-GB', {
      calendar: 'gregory', numberingSystem: 'latn', timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    })
    formatters.set(zone, cached)
  }
  return cached
}

const relativeDays = ['beforeYesterday', 'yesterday', 'today', 'tomorrow', 'afterTomorrow'] as const

export function worldClockTime(city: WorldCity, now: Date) {
  const fields: Record<string, string> = {}
  for (const part of formatter(zones[city]).formatToParts(now)) {
    if (part.type !== 'literal') fields[part.type] = part.value
  }

  // Compare calendar dates, not elapsed local hours: a DST date may have
  // 23 or 25 hours, and cities across the date line can be two days apart.
  const cityDay = Date.UTC(Number(fields.year), Number(fields.month) - 1, Number(fields.day))
  const localDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const dayDifference = (cityDay - localDay) / 86_400_000
  const hour = Number(fields.hour)
  const minute = Number(fields.minute)
  const offset = cityDay / 60000 + hour * 60 + minute - Math.floor(now.getTime() / 60000)
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0')
  const sign = offset < 0 ? '-' : '+'
  return {
    city,
    cityDay,
    time: `${fields.hour}:${fields.minute}`,
    relativeDay: relativeDays[dayDifference + 2],
    utc: `UTC${sign}${hours}:${minutes}`,
    day: hour >= 6 && hour < 18,
    hourAngle: (hour % 12) * 30 + minute / 2,
    minuteAngle: minute * 6,
  }
}
