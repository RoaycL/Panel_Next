export type Direction = 'left' | 'right' | 'up' | 'down'
export const directions: Direction[] = ['left', 'up', 'down', 'right']

export const gridWidth = 5
export const gridHeight = 4
export const starSlots = [7, 12]
export const starBonus = 64

export function spawn(cells: number[], random = Math.random) {
  const open = cells.flatMap((tile, i) => tile ? [] : [i])
  const result = [...cells]
  if (open.length) result[open[Math.floor(random() * open.length)]] = random() < 0.9 ? 2 : 4
  return result
}

// The two middle tiles can light either star on the first vertical swipe.
export function deal(random = Math.random) {
  const cells = Array.from({ length: gridWidth * gridHeight }, () => 0)
  for (const [i, value] of [2, 4, 4, 2].entries()) cells[i * gridWidth + 2] = value
  return spawn(spawn(cells, random), random)
}

// Process a row or column from its leading edge. Only a newly merged tile
// can light its destination, and the star stays lit when that tile moves.
export function slide(cells: number[], direction: Direction, lit: number[] = []) {
  const vertical = direction === 'up' || direction === 'down'
  const reverse = direction === 'down' || direction === 'right'
  const count = vertical ? gridWidth : gridHeight
  const length = vertical ? gridHeight : gridWidth
  let points = 0
  const stars = [...lit]
  const result = [...cells]
  for (let line = 0; line < count; line++) {
    const slots = Array.from({ length }, (_, offset) => {
      const i = reverse ? length - 1 - offset : offset
      return vertical ? i * gridWidth + line : line * gridWidth + i
    })
    const tiles = slots.map(slot => cells[slot]).filter(Boolean)
    let cursor = 0
    for (const slot of slots) {
      let value = tiles[cursor++] ?? 0
      if (value && tiles[cursor] === value) {
        cursor++
        value *= 2
        points += value
        if (starSlots.includes(slot) && !stars.includes(slot)) {
          stars.push(slot)
          points += starBonus
        }
      }
      result[slot] = value
    }
  }
  return { cells: result, points, stars, moved: result.some((tile, i) => tile !== cells[i]) }
}

export function hasMoves(cells: number[]) {
  return cells.includes(0) || directions.some(direction => slide(cells, direction).moved)
}

export function shuffle<T>(values: readonly T[], random = Math.random) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = result[j]
    result[j] = result[i]
    result[i] = swap
  }
  return result
}

export function beginRun() {
  return { x: 740, height: 0, velocity: 0, distance: 0, hit: false }
}
export type Run = ReturnType<typeof beginRun>

// ViewBox units. Split long frames to keep collisions consistent on low-end devices.
export function advanceRun(run: Run, seconds: number, random = Math.random) {
  while (seconds > 0 && !run.hit) {
    const dt = Math.min(seconds, 1 / 90)
    const dx = dt * Math.min(570, 290 + run.distance * 0.9)
    seconds -= dt
    run.distance += dx / 18
    run.x -= dx
    if (run.x < -55) run.x = 750 + random() * 235
    run.height = Math.max(0, run.height + run.velocity * dt - 950 * dt * dt)
    run.velocity = run.height > 0 ? run.velocity - 1900 * dt : 0
    run.hit = run.x < 151 && run.x + 42 > 89 && run.height < 39
  }
}

export function jump(run: Run) {
  if (run.height === 0 && !run.hit) run.velocity = 657
}

// Three prompts per axis. A majority vote selects each pole and one of eight roles.
export function personality(answers: number[]) {
  const axes = [0, 1, 2].map(i => answers[i] + answers[i + 3] + answers[i + 6] >= 2 ? 1 : 0)
  return { role: axes[0] * 4 + axes[1] * 2 + axes[2], traits: axes.map((side, i) => i * 2 + side) }
}
