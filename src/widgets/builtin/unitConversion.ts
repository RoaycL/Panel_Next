// Scale relative to a base unit. Temperatures also need an offset.
export const units = {
  length: { km: 1000, m: 1, mm: 0.001, cm: 0.01, ft: 0.3048, in: 0.0254, yd: 0.9144, mi: 1609.344 },
  mass: { kg: 1, lb: 0.45359237, g: 0.001, mg: 0.000001, oz: 0.028349523125, t: 1000 },
  temperature: { '°C': 1, '°F': 5 / 9, 'K': 1 },
  area: { 'm²': 1, 'ft²': 0.09290304, 'km²': 1000000, 'ha': 10000, 'acre': 4046.8564224 },
  volume: { L: 1, mL: 0.001, 'm³': 1000, 'US gal': 3.785411784, 'US fl oz': 0.0295735295625 },
  speed: { 'km/h': 1, 'mph': 1.609344, 'm/s': 3.6, 'kn': 1.852 },
  data: { GB: 1e9, GiB: 2 ** 30, MB: 1e6, MiB: 2 ** 20, kB: 1000, KiB: 1024, B: 1, TB: 1e12, TiB: 2 ** 40 },
  time: { h: 3600, min: 60, s: 1, ms: 0.001, d: 86400 },
} satisfies Record<string, Record<string, number>>

export type UnitCategory = keyof typeof units

function offset(unit: string) {
  return unit === '°F' ? 32 : unit === 'K' ? 273.15 : 0
}

export function convertUnit(input: string, category: UnitCategory, from: string, to: string): string | null {
  const value = input.trim()
  if (!value) return ''
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return null
  const factors: Record<string, number> = units[category]
  if (!Object.hasOwn(factors, from) || !Object.hasOwn(factors, to)) return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  const scaled = (number - offset(from)) * (factors[from] / factors[to])
  const result = from === to ? number : scaled + offset(to)
  if (!Number.isFinite(result)) return null
  // Cancellation around 0 °F and 0 K can leave a tiny rounding residue.
  if (Math.abs(result) <= Number.EPSILON * Math.abs(scaled)) return '0'
  return String(Number(result.toPrecision(12)))
}
