import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import process from 'node:process'
import relationship from 'relationship.js'
import ts from 'typescript'

async function load(name) {
  const source = fs.readFileSync(new URL(`../src/widgets/builtin/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}

const { dayIndex, upcoming, holidays, films } = await load('calendarCards')
const { chineseNumber, toLocalTime, toStamp, switchStampUnit } = await load('conversions')
const { waterDay, todayDrinks, waterState } = await load('water')
const { palettes, paletteCss } = await load('palettes')
const { photos, sentences, thoughts, photoUrl } = await load('postcards')
const { transformText } = await load('textTools')

const originalZone = process.env.TZ
try {
  process.env.TZ = 'Asia/Taipei'
  assert.equal(dayIndex(new Date(2024, 2, 1)) - dayIndex(new Date(2024, 1, 28, 23, 59)), 2)
  assert.deepEqual(upcoming(new Date(2026, 11, 31, 23, 59))[0], {
    start: '2027-01-01', end: '01-03', name: 'newyear', days: 1, length: 3, work: '',
  })
  assert.equal(upcoming(new Date(2027, 0, 1))[0].days, 0)
  assert.equal(upcoming(new Date(2027, 0, 3, 23, 59))[0].days, -2)
  const spring = upcoming(new Date(2027, 0, 4))[0]
  assert.equal(spring.name, 'spring')
  assert.equal(spring.end, '02-13')
  assert.ok(spring.work.includes('01/31'))
  const [lastStart, length] = holidays.at(-1)
  const beyond = new Date(`${lastStart}T00:00:00`)
  beyond.setDate(beyond.getDate() + length)
  assert.deepEqual(upcoming(beyond), [])

  const at = new Date(2026, 11, 31, 23).getTime()
  const midnight = new Date(2027, 0, 1).getTime()
  const config = { cup: 250, goal: 1500, interval: 30 }
  const first = { at, ml: 250 }
  const records = [null, {}, { at, ml: -10 }, { at, ml: 2001 }, { at, ml: 1.5 }, { at: String(at), ml: 200 }, first]
  assert.deepEqual(todayDrinks('bad data', at), [])
  assert.deepEqual(todayDrinks(records, midnight - 1), [first])
  assert.deepEqual(todayDrinks(records, midnight), [])
  assert.deepEqual(waterState([], config, midnight), { ml: 0, percent: 0, complete: false, due: false })
  const dueAt = at + 30 * 60000
  assert.equal(waterState([first], config, dueAt - 1).due, false)
  assert.deepEqual(waterState([first], config, dueAt), { ml: 250, percent: 16, complete: false, due: true })
  assert.equal(waterState([first], { ...config, interval: 0 }, dueAt).due, false)
  assert.equal(waterState([first, { ml: 250, at: dueAt }], config, dueAt).due, false)
  for (const ml of [1250, 1500]) {
    assert.deepEqual(waterState([first, { at, ml }], config, dueAt), {
      ml: ml + 250, percent: 100, complete: true, due: false,
    })
  }

  assert.equal(toLocalTime('0', false), '1970-01-01T08:00:00')
  assert.equal(toLocalTime(' -1 ', true), '1970-01-01T07:59:59.999')
  assert.equal(toStamp('1970-01-01T07:59:59.999', false), '-1')
  assert.equal(toStamp('1970-01-01T00:00:00.001Z', true), '1')
  assert.equal(toLocalTime(toStamp('2024-02-29T20:30:01.023', true), true), '2024-02-29T20:30:01.023')
  for (const bad of ['', '1e3', '123.5', '2026-01-01', '9999999999999999'])
    assert.equal(toLocalTime(bad, true), '')
  for (const bad of ['invalid', '2025-02-29T12:30', '2026-02-30T10:30', '2026-01-01T24:00'])
    assert.equal(toStamp(bad, false), '')
  assert.equal(toStamp('1970-01-01T08:00', true), '0')
  assert.equal(toStamp('1970-01-01T08:00:00.1', true), '100')
  assert.equal(toStamp('1970-01-01T08:00:00.01', true), '10')
  assert.equal(switchStampUnit('-1', true), '-1')
  assert.equal(switchStampUnit('1999', true), '1')
  for (const bad of ['', '1e3', '0.5', '9'.repeat(16)])
    assert.equal(switchStampUnit(bad, false), '')

  process.env.TZ = 'America/New_York'
  for (const [month, day, hours] of [[2, 8, 23], [10, 1, 25]]) {
    const start = new Date(2026, month, day)
    const next = new Date(2026, month, day + 1)
    assert.equal(next - start, hours * 3600000)
    assert.equal(dayIndex(next) - dayIndex(start), 1)
    assert.equal(waterDay(next.getTime() - 1), waterDay(start.getTime()))
    assert.notEqual(waterDay(next.getTime()), waterDay(start.getTime()))
  }
  assert.equal(toLocalTime('1772953199', false), '2026-03-08T01:59:59')
  assert.equal(toLocalTime('1772953200', false), '2026-03-08T03:00:00')
  assert.equal(toStamp('2026-03-08T02:30', false), '')
  // Both occurrences of 01:30 must retain their distinct timestamps when switching units.
  for (const seconds of ['1793511000', '1793514600']) {
    assert.equal(toLocalTime(seconds, false), '2026-11-01T01:30:00')
    const ms = switchStampUnit(seconds, false)
    assert.equal(ms, `${seconds}000`)
    assert.equal(switchStampUnit(ms, true), seconds)
  }
}
finally {
  if (originalZone === undefined) delete process.env.TZ
  else process.env.TZ = originalZone
}

for (const [input, number, money] of [
  ['-0', '零', '零元整'],
  [' 0012 ', '十二', '壹拾贰元整'],
  ['-0.05', '负零点零五', '负伍分'],
  ['0.20', '零点二零', '贰角'],
  ['10000.08', '一万点零八', '壹万元零捌分'],
  ['100010001.10', '一亿零一万零一点一零', '壹亿零壹万零壹元壹角'],
  ['1000000000000', '一万亿', '壹万亿元整'],
]) {
  assert.equal(chineseNumber(input, false), number, input)
  assert.equal(chineseNumber(input, true), money, input)
}
assert.equal(chineseNumber('9007199254740993.49', true), '玖仟零柒万亿壹仟玖佰玖拾贰亿伍仟肆佰柒拾肆万零玖佰玖拾叁元肆角玖分')
assert.equal(chineseNumber('1.00000001', false), '一点零零零零零零零一')
assert.equal(chineseNumber('1.001', true), null)
for (const bad of ['', '1,000', '0x10', '2e4', '1.2.3', '-', '1.000000001', '1'.repeat(17)])
  assert.equal(chineseNumber(bad, false), null)

for (const [text, sex, expected, reverse] of [
  ['爸爸的爸爸', 1, '爷爷', '孙子'], ['妈妈的妈妈', 0, '外婆', '外孙女'],
  ['丈夫的妈妈', 0, '婆婆', '儿媳'], ['妻子的妈妈', 1, '岳母', '女婿'],
]) {
  assert.ok(relationship({ text, sex, reverse: false }).includes(expected))
  assert.ok(relationship({ text, sex, reverse: true }).includes(reverse))
}

const sample = 'Panel Next · 你好\n🌿'
const encoded = await transformText('encode', sample, '')
assert.equal(encoded, Buffer.from(sample).toString('base64'))
assert.equal(await transformText('decode', encoded, ''), sample)
await assert.rejects(transformText('decode', '**', ''))
await assert.rejects(transformText('decode', '/w==', ''))
assert.equal(await transformText('sha256', sample, ''), createHash('sha256').update(sample).digest('hex'))
const passphrase = '测试用例 · round trip'
const encrypted = await transformText('encrypt', sample, passphrase)
assert.ok(encrypted.startsWith('PN1.'))
assert.equal(await transformText('decrypt', encrypted, passphrase), sample)

assert.ok(films.length && palettes.length && photos.length && thoughts.length && sentences.length)
for (const [zh, en, year, zhNote, enNote] of films) assert.ok(zh && en && Number.isInteger(year) && zhNote && enNote)
for (const [first, second] of [...thoughts, ...sentences]) assert.ok(first && second)
for (const [i, [zh, en, ...colors]] of palettes.entries()) {
  assert.ok(zh && en)
  assert.equal(colors.length, 3)
  for (const color of colors) assert.match(color, /^#[0-9a-f]{6}$/i)
  assert.equal(paletteCss(i, 135), `linear-gradient(135deg, ${colors.join(', ')})`)
}
for (const [i, [id, author, source]] of photos.entries()) {
  assert.ok(author && source)
  const url = new URL(photoUrl(i, 960))
  assert.equal(url.origin, 'https://images.unsplash.com')
  assert.equal(url.pathname, `/photo-${id}`)
  assert.equal(url.searchParams.get('w'), '960')
  assert.equal(url.searchParams.get('h'), '520')
  assert.equal(photoUrl(i + photos.length, 2400), photoUrl(i, 2400))
}
console.log('Daily widget tests passed')
