import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

function moduleFrom(file, imports = {}) {
  const code = fs.readFileSync(new URL(`../src/dashboard/${file}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  new Function('exports', 'require', outputText)(exports, key => imports[key])
  return exports
}

const { quickEntries, matchQuickEntries } = moduleFrom('quickFind', { './core': moduleFrom('core') })
const card = { title: 'GitHub', url: 'https://github.com/org?token=private', lanUrl: 'http://10.0.0.1/', description: '项目代码' }
const groups = [
  { id: 3, title: 'System', items: [card] },
  { id: 5, title: '个人', items: [{ title: 'GitHub Pages', url: 'https://example.org/' }] },
  { id: 8, title: '工作', items: [card, { ...card, title: 'Docs' }] },
  { id: 9, title: '系统', items: [card] },
]
const snapshot = structuredClone(groups)
const entries = quickEntries(groups, [{ action: 'backup', icon: 'save', title: '导入或导出书签', aliases: 'Chrome HTML' }])
const find = (query, category = 'all') => matchQuickEntries(entries, query, category)
assert.deepEqual(find('', 'group').map(entry => entry.target.id), [5, 8])
assert.deepEqual(find('ＧＩＴＨＵＢ').map(entry => entry.title), ['GitHub', 'GitHub Pages', 'Docs'])
assert.equal(find(' github  工作 ')[0].target.card, card)
assert.equal(find('10.0.0.1 代码', 'bookmark').length, 2)
assert.equal(find('工作', 'bookmark').length, 2)
assert.equal(find('docs')[0].detail, 'github.com')
assert.equal(find('HTML', 'action')[0].target.action, 'backup')
assert.equal(find('Chrome', 'bookmark').length, 0)
assert.equal(find('系统').length, 0)
assert.equal(find('unknown').length, 0)
assert.deepEqual(groups, snapshot)
console.log('Quick find passed: local group isolation, bilingual multi-field queries, ranking and actions.')
