import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const read = file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const source = read('widgets/builtin/focusTimer.ts')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { changeTimer, completedToday, formatTimer, isFocusTimer, newTimer, remainingMs, settleTimer } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const config = { focusMinutes: 25, breakMinutes: 5 }
const now = new Date(2026, 9, 18, 11).getTime()
const restore = timer => {
  const stored = JSON.parse(JSON.stringify(timer))
  assert.ok(isFocusTimer(stored))
  return stored
}
const initial = restore(newTimer())
assert.equal(formatTimer(remainingMs(initial, config, now)), '25:00')
const running = restore(changeTimer(initial, 'toggle', config, now))
assert.equal(running.deadline, now + 25 * 60000)
assert.equal(formatTimer(remainingMs(running, config, now + 12003)), '24:48')
const paused = restore(changeTimer(running, 'toggle', config, now + 12003))
assert.equal(paused.status, 'paused')
assert.equal(remainingMs(paused, config, now + 50000), 25 * 60000 - 12003)
const resumed = restore(changeTimer(paused, 'toggle', config, now + 50000))
assert.equal(resumed.deadline, running.deadline + 50000 - 12003)
assert.equal(settleTimer(resumed, resumed.deadline - 1), resumed)
const done = restore(settleTimer(resumed, resumed.deadline + 10 * 60000))
assert.equal(done.status, 'done')
assert.equal(done.completed, 1)
assert.equal(settleTimer(done, now + 3600000), done)
assert.deepEqual(settleTimer(restore(resumed), resumed.deadline), done, 'two tabs resolve one finish identically')
assert.deepEqual(changeTimer(resumed, 'toggle', config, resumed.deadline), done)
const rest = changeTimer(done, 'toggle', config, now + 3600000)
assert.equal(rest.phase, 'break')
assert.equal(formatTimer(remainingMs(rest, config, now + 3600000)), '05:00')
const rested = settleTimer(rest, rest.deadline)
assert.equal(rested.completed, 1)
const second = changeTimer(rested, 'toggle', config, rest.deadline)
assert.equal(second.phase, 'focus')
assert.equal(settleTimer(second, second.deadline).completed, 2)
const skipped = changeTimer(running, 'skip', config, now + 1000)
assert.equal(skipped.phase, 'break')
assert.equal(skipped.status, 'ready')
assert.equal(skipped.completed, 0)
const custom = { focusMinutes: 120, breakMinutes: 2 }
assert.equal(formatTimer(remainingMs(running, custom, now)), '25:00')
assert.equal(formatTimer(remainingMs(changeTimer(running, 'reset', custom, now), custom, now)), '120:00')
const late = new Date(2026, 9, 18, 23, 20).getTime()
const overnight = restore(changeTimer(initial, 'toggle', config, late))
const afterMidnight = late + 60 * 60000
const lateDone = settleTimer(overnight, afterMidnight)
assert.equal(completedToday(lateDone, late), 1)
assert.equal(completedToday(lateDone, afterMidnight), 0)
for (const bad of [null, {}, { ...running, deadline: 0 }, { ...running, remaining: -1 }, { ...paused, completed: -1 }])
  assert.equal(isFocusTimer(bad), false)

const widget = read('widgets/builtin/FocusWidget.vue')
assert.doesNotMatch(widget, /setInterval|localStorage|fetch\(|axios|chrome\./)
assert.match(widget, /document\.hidden/)
assert.match(widget, /storage\.subscribe/)
assert.match(read('widgets/builtins.ts'), /type: 'core\.focus'[\s\S]*?capabilities: \['storage'\][\s\S]*?FocusWidget\.vue/)
for (const language of ['en-US', 'zh-CN']) {
  const strings = JSON.parse(read(`locales/${language}.json`))
  assert.ok(strings.widgetLayout.types.core.focus && strings.widgetGallery.descriptions.focus)
  for (const [, key] of widget.matchAll(/t\('focusTimer\.(\w+)'/g))
    assert.ok(strings.focusTimer[key], key)
}
console.log('Focus timer: persisted actions, deadline recovery, one-time completion, local midnight and settings passed')
