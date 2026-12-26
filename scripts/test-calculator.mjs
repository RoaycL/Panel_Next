import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const read = name => fs.readFileSync(new URL(`../src/widgets/builtin/${name}`, import.meta.url), 'utf8')
const source = read('calculator.ts')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { calculate, calculatorKey, pressCalculator } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const run = keys => [...keys].reduce((state, key) => pressCalculator(state, calculatorKey(key) ?? key), { expression: '' })
for (const [keys, expected] of [
  ['2+3×4=', '14'], ['10-2*3/4=', '8.5'], ['36/3/2=', '6'], ['2--3=', '5'],
  ['0.1+0.2=', '0.3'], ['.1+.2-.3=', '0'], ['1/3*3=', '1'], ['1/6=', '0.1666666666667'],
  ['-0.75÷-.5=', '1.5'], ['7*-2=', '-14'], ['-1/-2=', '0.5'], ['0/-1=', '0'],
  ['5±*2=', '-10'], ['3+2±=', '1'], ['3+±2=', '1'], ['0003,4.5=', '3.45'],
  ['8+*4=', '32'], ['1+4=×2=', '10'], ['1+4=8', '8'], ['2+2==', '4'],
  ['34⌫5=', '35'], ['12+3c9=', '9'], ['4/0=6=', '6'], ['1/0=⌫2=', '0.5'],
  ['12345678901234+1=', '12345678901235'], ['90000000000000-89999999999999=', '1'],
]) {
  const state = run(keys)
  assert.equal(state.error, undefined, keys)
  assert.equal(state.expression, expected, keys)
}
for (const invalid of ['', '-', '.', '1+2*', '1..2', '2**3', 'NaN', '2+Infinity', '1;2', '0x12', '1e+2', '(3)', 'alert(1)'])
  assert.equal(calculate(invalid).error, 'invalid', invalid)
for (const outOfRange of ['9'.repeat(15), '99999999999999+1', '0.0000000000001/10', `${'1+'.repeat(80)}1`])
  assert.equal(calculate(outOfRange).error, 'range')
assert.equal(run('123456789012345=').error, 'range')
assert.equal(run('2/-0.0=').error, 'divisionByZero')
assert.equal(run('2/=').error, 'invalid')
assert.equal(run('1+2=').previous, '1+2')
assert.equal(run('1+2=c').expression, '')
assert.equal(calculatorKey('Enter'), '=')
assert.equal(calculatorKey('Backspace'), '⌫')
assert.equal(calculatorKey('Delete'), 'AC')
assert.equal(calculatorKey('/'), '/')
for (const key of ['Escape', 'Tab', 'k', '1+1', ' ']) assert.equal(calculatorKey(key), null)
const widget = read('CalculatorWidget.vue')
assert.doesNotMatch(source + widget, /\beval\s*\(|\bFunction\s*\(|localStorage|fetch\(|document\.addEventListener|window\.addEventListener/)
assert.match(widget, /@keydown="handleKey"/)
console.log('Calculator arithmetic, input handling, limits and recovery passed.')
