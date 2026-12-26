import assert from 'node:assert/strict'
import fs from 'node:fs'
import process from 'node:process'
import ts from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

const read = name => fs.readFileSync(new URL(`../src/widgets/builtin/${name}`, import.meta.url), 'utf8')
function load(code, imports = {}) {
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const result = {}
  new Function('exports', 'require', outputText)(result, name => name === 'vue' ? vue : imports[name])
  return result
}

const poetry = load(read('poetry.ts'))
const { poems, dailyPoemIndex, poemIndex } = poetry
assert.ok(poems.length >= 12)
assert.equal(new Set(poems.map(p => p.title)).size, poems.length)
for (const poem of poems) {
  assert.ok(poem.author && poem.title)
  assert.equal(poem.lines.length, 4)
  assert.ok(poem.excerpt === 0 || poem.excerpt === 2)
  for (const line of poem.lines)
    assert.match(line, /^\p{Script=Han}{5}[，。？]$/u)
}
assert.equal(poemIndex(-1), poems.length - 1)
assert.equal(poemIndex(poems.length), 0)
const zone = process.env.TZ
process.env.TZ = 'America/New_York'
for (const date of [new Date(2026, 2, 8), new Date(2026, 10, 1), new Date(2026, 11, 31)]) {
  const evening = new Date(date)
  evening.setHours(23, 59)
  assert.equal(dailyPoemIndex(date), dailyPoemIndex(evening))
  evening.setMinutes(60)
  assert.equal(dailyPoemIndex(evening), poemIndex(dailyPoemIndex(date) + 1))
}
if (zone) process.env.TZ = zone
else delete process.env.TZ

const context = vue.reactive({ resolvedMode: 'light', editMode: false })
const now = vue.ref(new Date(2026, 11, 26))
const imports = {
  'vue-i18n': { useI18n: () => ({ t: key => key }) },
  '../context': { useWidgetContext: () => context },
  './useLocalMinute': { useLocalMinute: () => now },
  './poetry': poetry,
}
function component(filename) {
  const { descriptor, errors } = parse(read(filename), { filename })
  assert.deepEqual(errors, [])
  const { content } = compileScript(descriptor, { inlineTemplate: true, id: filename })
  return load(content, imports).default
}
imports['./InkLandscape.vue'] = { __esModule: true, default: component('InkLandscape.vue') }
const card = component('PoetryWidget.vue')
const regular = await renderToString(vue.h(card))
const current = poems[dailyPoemIndex(now.value)]
assert.ok(regular.includes(current.title) && regular.includes(current.author))
assert.equal(current.lines.filter(line => regular.includes(line)).length, 2)
assert.match(regular, /poetryWidget.next/)
context.editMode = true
context.resolvedMode = 'dark'
const expanded = await renderToString(vue.h(card, { expanded: true }))
assert.equal(current.lines.filter(line => expanded.includes(line)).length, 4)
assert.doesNotMatch(expanded, /<button/)
assert.match(expanded, /moonlit/)
const pair = await renderToString(vue.h('div', [vue.h(card), vue.h(card)]))
const ids = [...pair.matchAll(/ id="([^"]+)"/g)].map(match => match[1])
assert.ok(ids.length > 0 && new Set(ids).size === ids.length, 'paint servers must be scoped per card')
console.log('Daily poetry: local midnight, verse structure, wraparound, compact, expanded, edit and multi-instance renders passed')
