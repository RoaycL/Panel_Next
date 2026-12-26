import assert from 'node:assert/strict'
import fs from 'node:fs'
import { posix as path } from 'node:path'
import process from 'node:process'
import ts from 'typescript'
import * as vue from 'vue'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as i18n from 'vue-i18n'

const read = file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')

// Keep one module cache so the real builtins, registry and gallery use the same definitions.
// Isolate HTTP, the outer modal, the icon service and third-party package management.
const modules = new Map(Object.entries({
  'vue': vue,
  'vue-i18n': i18n,
  'naive-ui': { NModal: 'div' },
  '@/utils/request': { get: () => assert.fail('Gallery must not make requests') },
  '@/packages/manager': { packageRevision: vue.ref(0) },
  '@/packages/PackageCenterPanel.vue': { __esModule: true, default: () => null },
  '@/components/common/SvgIcon/index.vue': { __esModule: true, default: () => vue.h('svg') },
}))
function load(file) {
  if (modules.has(file))
    return modules.get(file)
  let source = read(file)
  if (file.endsWith('.vue')) {
    const { descriptor, errors } = parse(source, { filename: file })
    assert.deepEqual(errors, [], file)
    if (descriptor.scriptSetup) {
      source = compileScript(descriptor, { id: file, inlineTemplate: true }).content
    }
    else {
      const template = compileTemplate({ filename: file, id: file, source: descriptor.template.content })
      assert.deepEqual(template.errors, [], file)
      source = `${template.code}\nexport default { render }`
    }
  }
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const result = {}
  modules.set(file, result)
  new Function('exports', 'require', outputText)(result, (name) => {
    if (modules.has(name))
      return modules.get(name)
    if (name.endsWith('.css'))
      return {}
    const relative = name.startsWith('@/') ? name.slice(2) : path.join(path.dirname(file), name)
    return load(path.extname(relative) ? relative : `${relative}.ts`)
  })
  return result
}
const { units, convertUnit } = load('widgets/builtin/unitConversion.ts')
const { timeProgress } = load('widgets/builtin/timeProgress.ts')
const { galleryMeta, galleryQuery, galleryOrder } = load('dashboard/widgetCatalog.ts')

for (const [category, choices] of Object.entries(units)) {
  for (const from of Object.keys(choices)) {
    for (const to of Object.keys(choices)) {
      const converted = convertUnit('123.45', category, from, to)
      const reverse = convertUnit(converted, category, to, from)
      assert.ok(Math.abs(Number(reverse) - 123.45) < 1e-7, `${from} to ${to}`)
    }
  }
}
assert.equal(convertUnit('32', 'temperature', '°F', '°C'), '0')
assert.equal(convertUnit('-40', 'temperature', '°C', '°F'), '-40')
assert.equal(convertUnit('273.15', 'temperature', 'K', '°C'), '0')
assert.equal(convertUnit('1', 'data', 'GiB', 'MB'), '1073.741824')
assert.equal(convertUnit('1.2e-3', 'length', 'km', 'm'), '1.2')
assert.equal(convertUnit('', 'length', 'km', 'm'), '')
for (const bad of ['0x14', '1,2', '-', '1.2.3', 'Infinity', '1e320', '4km'])
  assert.equal(convertUnit(bad, 'length', 'km', 'm'), null)

const originalZone = process.env.TZ
try {
  process.env.TZ = 'Asia/Taipei'
  assert.deepEqual(timeProgress(new Date(2024, 0, 1)).map(item => item.percent), [0, 0, 0, 0])
  const leap = timeProgress(new Date(2024, 1, 29, 12))
  assert.equal(leap[0].percent, 50)
  assert.equal(leap[1].percent, 50)
  assert.equal(leap[2].percent, 98.2)
  assert.equal(leap[3].percent, 16.2)
  assert.deepEqual(timeProgress(new Date(2023, 11, 31, 23, 59)).map(item => item.percent), [99.9, 99.9, 99.9, 99.9])
  process.env.TZ = 'America/New_York'
  for (const [month, day, hours] of [[2, 8, 23], [10, 1, 25]]) {
    const [today] = timeProgress(new Date(2026, month, day, 12))
    assert.equal(today.end - today.start, hours * 3600000)
  }
}
finally {
  if (originalZone === undefined) delete process.env.TZ
  else process.env.TZ = originalZone
}

assert.equal(galleryQuery(' ＱＲ '), 'qr')
assert.equal(galleryQuery('习惯'), '习惯')
assert.equal(galleryQuery('小组件'), '')
load('widgets/builtins.ts')
const { widgetRegistry, serializeWidgetLayout } = load('widgets/registry.ts')
const definitions = widgetRegistry.list()
assert.equal(definitions.length, 52)
assert.equal(galleryOrder.length, 50)
assert.deepEqual(new Set(definitions.map(d => d.type)), new Set(['core.clock', 'core.search', ...galleryOrder]))
const instances = definitions.map(({ type, currentVersion, size, meta, configSchema, defaultConfig }, i) => {
  assert.equal(meta.title, `widgetLayout.types.${type}`)
  const instance = widgetRegistry.create(type, `test.${type}`, { column: i % 12, row: Math.floor(i / 12) })
  assert.equal(instance.version, currentVersion)
  assert.deepEqual(instance.size, size.default)
  assert.deepEqual(instance.config, configSchema.parse(defaultConfig()))
  return instance
})
const wire = JSON.parse(JSON.stringify(serializeWidgetLayout(instances)))
const restored = widgetRegistry.loadLayout(wire)
assert.deepEqual(restored.issues, [])
assert.deepEqual(restored.droppedWidgetIds, [])
assert.deepEqual(restored.quarantinedWidgets, [])
assert.equal(restored.layout.widgets.length, 52)
assert.deepEqual(JSON.parse(JSON.stringify(restored.layout)), wire)

const previews = new Map()
for (const group of ['daily', 'play', 'online', 'media']) {
  const folder = group === 'daily' ? '' : `${group}/`
  const widgets = load(`widgets/builtin/${folder}definitions.ts`)[`${group}Widgets`]
  assert.ok(widgets.length, group)
  for (const { type } of widgets)
    previews.set(type, group)
}
assert.equal(previews.size, 35)
const Gallery = load('views/extension/components/WidgetGalleryModal.vue').default
for (const lang of ['zh-CN', 'en-US']) {
  const msg = JSON.parse(read(`locales/${lang}.json`))
  for (const key of Object.keys(units)) assert.ok(msg.converterWidget.categories[key])
  for (const { meta, configSchema } of definitions) {
    const fields = Object.values(configSchema.fields ?? {})
    const keys = [meta.title, ...fields.flatMap(field => [field.label, field.description])]
    for (const key of keys.filter(Boolean))
      assert.ok(key.split('.').reduce((value, part) => value?.[part], msg)?.trim(), `Missing ${lang} translation for ${key}`)
  }
  const app = vue.createSSRApp(Gallery, { show: true, embedded: true })
  app.use(i18n.createI18n({
    legacy: false, locale: lang, fallbackLocale: false, messages: { [lang]: msg },
    missing: (_, key) => assert.fail(`Missing ${lang} translation: ${key}`),
  }))
  const rendered = new Map()
  app.mixin({
    created() {
      const name = this.$options.__name
      if (name?.endsWith('Preview'))
        rendered.set(this.$props.type, name)
    },
  })
  const html = await renderToString(app)
  assert.equal(rendered.size, previews.size)
  const cards = [...html.matchAll(/<article [^>]*data-type="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)]
  assert.deepEqual(cards.map(match => match[1]), galleryOrder)
  for (const [, type, card] of cards) {
    const { category, icon, keywords, preview } = galleryMeta[type]
    const name = type.slice(5)
    const title = msg.widgetLayout.types.core[name]
    assert.ok(title?.trim() && msg.widgetGallery.descriptions[name]?.trim(), `${type} in ${lang}`)
    assert.ok(msg.widgetGallery.categories[category]?.trim() && icon.trim() && keywords.trim(), type)
    assert.ok(card.includes(`<h3>${title}</h3>`), `${type} gallery title in ${lang}`)
    assert.equal(preview, previews.get(type), `Preview group for ${type}`)
    if (preview)
      assert.equal(rendered.get(type), `${preview[0].toUpperCase()}${preview.slice(1)}Preview`, type)
    assert.doesNotMatch(card, /class="preview-generic"/, `Unexpected generic preview for ${type}`)
    const search = galleryQuery(title)
    assert.ok(search && keywords.toLowerCase().includes(search), `Missing quick find entry for ${name} in ${lang}`)
  }
}
console.log('Widget tools passed: unit conversion, DST, 52 builtin defaults and layout round trip, 50 gallery previews and translations in both locales.')
