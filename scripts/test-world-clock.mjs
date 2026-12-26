import assert from 'node:assert/strict'
import fs from 'node:fs'
import process from 'node:process'
import ts from 'typescript'

const read = file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const source = read('widgets/builtin/worldClock.ts')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { WORLD_CITIES, worldClockTime } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const at = (city, iso) => worldClockTime(city, new Date(iso))
const check = (city, iso, time, utc, day) => {
  const row = at(city, iso)
  assert.equal(row.time, time, `${city} at ${iso}`)
  assert.equal(row.utc, utc, `${city} at ${iso}`)
  if (day) assert.equal(row.relativeDay, day, `${city} at ${iso}`)
}

assert.ok(Object.isFrozen(WORLD_CITIES))
assert.equal(new Set(WORLD_CITIES).size, WORLD_CITIES.length)
for (const city of WORLD_CITIES) {
  assert.match(city, /^[a-z]+$/)
  const row = at(city, '2026-05-21T19:38:17Z')
  assert.match(row.time, /^(?:[01]\d|2[0-3]):[0-5]\d$/)
  assert.match(row.utc, /^UTC[+-]\d\d:[0-5]\d$/)
  assert.ok(row.minuteAngle >= 0 && row.minuteAngle < 360)
  assert.ok(row.hourAngle >= 0 && row.hourAngle < 360)
}

const previousZone = process.env.TZ
try {
  process.env.TZ = 'Asia/Taipei'
  check('taipei', '2026-12-31T16:00:00Z', '00:00', 'UTC+08:00', 'today')
  check('london', '2026-12-31T16:00:00Z', '16:00', 'UTC+00:00', 'yesterday')
  check('newyork', '2026-12-31T16:00:00Z', '11:00', 'UTC-05:00', 'yesterday')
  check('beijing', '2024-02-29T16:01:18Z', '00:01', 'UTC+08:00', 'today')
  check('tokyo', '2026-06-30T15:34:31Z', '00:34', 'UTC+09:00', 'tomorrow')
  check('kathmandu', '2026-06-30T18:15:13Z', '00:00', 'UTC+05:45', 'today')
  check('delhi', '2026-06-30T01:00:00Z', '06:30', 'UTC+05:30', 'today')
  // DST jumps forward once, then repeats the same wall time at two offsets.
  check('newyork', '2026-03-08T06:59:59Z', '01:59', 'UTC-05:00')
  check('newyork', '2026-03-08T07:00:00Z', '03:00', 'UTC-04:00')
  check('newyork', '2026-11-01T05:30:00Z', '01:30', 'UTC-04:00')
  check('newyork', '2026-11-01T06:30:00Z', '01:30', 'UTC-05:00')
  check('london', '2026-06-30T23:30:00Z', '00:30', 'UTC+01:00')
  check('sydney', '2026-01-15T13:00:00Z', '00:00', 'UTC+11:00')
  check('sydney', '2026-07-15T13:00:00Z', '23:00', 'UTC+10:00')
  const halfPast = at('singapore', '2026-06-30T05:30:59Z')
  assert.equal(halfPast.hourAngle, 45)
  assert.equal(halfPast.minuteAngle, 180)
  assert.equal(halfPast.day, true)
  assert.equal(at('singapore', '2026-06-30T13:30:59Z').day, false)

  process.env.TZ = 'America/Los_Angeles'
  check('taipei', '2027-01-01T01:25:00Z', '09:25', 'UTC+08:00', 'tomorrow')
  process.env.TZ = 'Etc/GMT+12'
  check('auckland', '2027-01-01T11:30:00Z', '00:30', 'UTC+13:00', 'afterTomorrow')
}
finally {
  if (previousZone === undefined) delete process.env.TZ
  else process.env.TZ = previousZone
}

const widget = read('widgets/builtin/WorldClockWidget.vue')
assert.match(widget, /useLocalMinute\(\)/)
assert.doesNotMatch(widget + source, /setInterval|setTimeout|localStorage|fetch\(|axios|chrome\./)
for (const language of ['en-US', 'zh-CN']) {
  const strings = JSON.parse(read(`locales/${language}.json`)).worldClockWidget
  for (const key of ['city1', 'city2', 'city3', 'yesterday', 'today', 'tomorrow', 'beforeYesterday', 'afterTomorrow'])
    assert.ok(strings?.[key], `${language} missing ${key}`)
  for (const city of WORLD_CITIES)
    assert.ok(strings.cities[city], `${language} missing ${city}`)
}
console.log(`World clock passed for ${WORLD_CITIES.length} cities, 24-hour midnight, DST, local date changes, fractional offsets and both locales.`)
