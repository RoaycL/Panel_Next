import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

async function load(name) {
  const source = fs.readFileSync(new URL(`../src/widgets/builtin/play/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const { beginRun, advanceRun, jump, deal, slide, hasMoves, spawn, shuffle, personality } = await load('logic')
const { features, defaults, mosaic } = await load('portrait')
const { checkInput, dictionary } = await load('practice')

const idle = beginRun()
advanceRun(idle, 3)
assert.ok(idle.hit)
const runner = beginRun()
advanceRun(runner, 1.75)
jump(runner)
advanceRun(runner, .22)
assert.ok(runner.height > 60)
const velocity = runner.velocity
jump(runner)
assert.equal(runner.velocity, velocity)
advanceRun(runner, .6, () => .25)
assert.equal(runner.height, 0)
assert.equal(runner.hit, false)
assert.ok(runner.x > 600)
advanceRun(runner, 4)
assert.ok(runner.hit)

// A newly formed tile cannot absorb another neighbor on the same turn.
const line = (...tiles) => [...tiles, ...Array.from({ length: 20 - tiles.length }, () => 0)]
const start = line(2, 2, 4, 4)
assert.deepEqual(slide(start, 'left'), { cells: line(4, 8), points: 12, stars: [], moved: true })
assert.deepEqual(slide(start, 'right').cells, line(0, 0, 0, 4, 8))
assert.deepEqual(slide(line(4, 2, 2), 'right').cells, line(0, 0, 0, 4, 4))
assert.deepEqual(slide(line(2, 2, 2, 2), 'left').cells, line(4, 4))
const column = line(0, 2, 0, 0, 0, 0, 2)
assert.deepEqual(slide(column, 'up').cells, line(0, 4))
assert.equal(slide(column, 'down').cells[16], 4)
assert.equal(slide(line(2, 4), 'left').moved, false)
assert.equal(slide(line(2048, 2048), 'left').cells[0], 4096)
assert.deepEqual(spawn(start, () => 0), line(2, 2, 4, 4, 2))
assert.equal(spawn(start, () => .99)[19], 4)
const full = Array.from({ length: 20 }, (_, i) => i % 2 ? 2 : 4)
assert.equal(hasMoves(full), false)
assert.equal(hasMoves([2, ...full.slice(1)]), true)
assert.deepEqual(spawn(full), full)

// Either first vertical swipe lights one star. Moving onto one without a merge does not.
const opening = deal(() => 0)
assert.equal(opening.length, 20)
assert.deepEqual(slide(opening, 'up').stars, [7])
assert.deepEqual(slide(opening, 'down').stars, [12])
assert.equal(slide(opening, 'up').points, 72)
const shift = slide(line(0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2), 'up')
assert.equal(shift.cells[7], 2)
assert.deepEqual(shift.stars, [])
const twin = line(0, 0, 0, 0, 0, 2, 4, 8, 8, 0, 4, 2, 4, 4, 0)
const both = slide(twin, 'left')
assert.deepEqual(both.stars, [7, 12])
assert.equal(both.points, 24 + 2 * 64)
assert.equal(slide(twin, 'left', [12]).points, 24 + 64)
assert.equal(slide(twin, 'left', both.stars).points, 24)
assert.deepEqual(slide(both.cells, 'up', both.stars).stars, both.stars)

const cards = [0, 0, 1, 1, 2, 2]
const shuffled = shuffle(cards, () => 0)
assert.notDeepEqual(shuffled, cards)
assert.deepEqual(shuffled.sort(), cards)
assert.ok(Object.keys(dictionary).length >= 50)
assert.deepEqual(checkInput('rain', 'ra', 'ran'), { attempted: 1, correct: 0, complete: false })
assert.deepEqual(checkInput('rain', 'ran', 'ra'), { attempted: 0, correct: 0, complete: false })
assert.deepEqual(checkInput('rain', 'ra', 'rain'), { attempted: 2, correct: 2, complete: true })
const roles = new Set()
for (let bits = 0; bits < 8; bits++) {
  const selected = [bits >> 2, bits >> 1 & 1, bits & 1]
  const result = personality([...selected, ...selected, ...selected.map(x => 1 - x)])
  assert.equal(result.role, bits)
  assert.deepEqual(result.traits, selected.map((side, i) => 2 * i + side))
  roles.add(result.role)
}
assert.equal(roles.size, 8)

for (const [key, values] of Object.entries(features))
  assert.ok(values.length >= 2 && values[defaults[key]] !== undefined)
const art = mosaic('小岛')
assert.deepEqual(mosaic('小岛'), art)
assert.notDeepEqual(mosaic('岛屿'), art)
for (let i = 0; i < art.cells.length; i++) {
  const cell = art.cells[i]
  const opposite = art.cells[48 - i]
  assert.equal(cell.color, opposite.color)
  assert.equal(cell.size, opposite.size)
  assert.equal(cell.x + opposite.x, 200)
  assert.equal(cell.y + opposite.y, 200)
}
console.log('Play widget tests passed')
