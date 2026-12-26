import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/widgets/builtin/meal.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { mealTypes, menuChoices, nextMeal, parseMenu } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const builtIn = menuChoices('all', [])
assert.ok(builtIn.length >= 16)
assert.equal(new Set(builtIn.map(d => d.name)).size, builtIn.length)
for (const kind of mealTypes) {
  const choices = menuChoices(kind, [])
  assert.ok(choices.length >= 2)
  assert.deepEqual(choices, builtIn.filter(d => d.kind === kind))
}

const custom = parseMenu(' 清汤面，Pizza, ,清汤面、鸡肉沙拉；煲仔饭\n')
assert.deepEqual(custom, [
  { name: '清汤面', kind: 'noodles' }, { name: 'Pizza', kind: 'pizza' },
  { name: '鸡肉沙拉', kind: 'salad' }, { name: '煲仔饭', kind: 'rice' },
])
assert.deepEqual(menuChoices('menu', custom), custom)
assert.deepEqual(menuChoices('all', custom), builtIn)
assert.deepEqual(menuChoices('menu', parseMenu(' ，, ')), builtIn)
assert.deepEqual(parseMenu(), [])
assert.equal(parseMenu('a'.repeat(320))[0].name.length, 300)
assert.equal(nextMeal(0, 1), 0)
for (const count of [2, custom.length, builtIn.length]) {
  for (let current = 0; current < count; current++) {
    const draws = Array.from({ length: count - 1 }, (_, i) => nextMeal(current, count, (i + 0.5) / (count - 1)))
    assert.equal(new Set(draws).size, count - 1)
    assert.ok(draws.every(index => index >= 0 && index < count && index !== current))
  }
}
console.log('Meal widget tests passed')
