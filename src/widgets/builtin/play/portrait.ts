export const features = {
  background: ['#f8cb66', '#98dbc0', '#8abcf9', '#ff9fb6', '#baadfa', '#f4f3e9'],
  skin: ['#ffcca7', '#e9a171', '#b87751', '#834a37', '#ffe3c5', '#baf3de'],
  hair: [0, 1, 2, 3],
  expression: [0, 1, 2, 3],
  extra: [0, 1, 2, 3],
  shirt: ['#3557cf', '#22584a', '#ef6959', '#9a4ec7', '#f5b62e', '#2d3556'],
}
export type Feature = keyof typeof features
export const defaults = { background: 0, skin: 0, hair: 0, expression: 0, extra: 1, shirt: 0 }
export const styles = ['tiles', 'dots', 'petals'] as const
export type PatternStyle = typeof styles[number]
const palettes = [
  ['#202349', '#8f7dff', '#fbdb75', '#ff8374', '#aef2e1'],
  ['#073e50', '#4cd6ad', '#ffb678', '#ffe497', '#fff8e0'],
  ['#3d2250', '#ff83b0', '#f5b9ff', '#7ecbff', '#ffe9aa'],
  ['#7e273e', '#ffb34e', '#ec7366', '#ffecb8', '#bff2da'],
]

// Stable color and shape choices for a given text. Mirrored across both axes.
export function mosaic(seed: string) {
  let value = 37
  for (const ch of seed) value = (Math.imul(value, 131) + ch.codePointAt(0)!) >>> 0
  function pick(limit: number) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return Math.floor((value / 4294967296) * limit)
  }
  const palette = palettes[pick(palettes.length)]
  const corner = Array.from({ length: 16 }, () => ({ color: palette[1 + pick(4)], size: 7 + pick(7), angle: pick(2) * 90 }))
  const cells = Array.from({ length: 49 }, (_, i) => {
    const x = i % 7
    const y = Math.floor(i / 7)
    const cell = corner[Math.min(y, 6 - y) * 4 + Math.min(x, 6 - x)]
    return { ...cell, x: 22 + x * 26, y: 22 + y * 26, angle: (x > 3) !== (y > 3) ? 90 - cell.angle : cell.angle }
  })
  return { background: palette[0], cells }
}
