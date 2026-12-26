import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/utils/browserBookmarks.ts', import.meta.url), 'utf8')
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const api = {}
new Function('exports', 'fetch', 'document', 'DOMParser', code)(api, () => assert.fail('Unexpected network request'), undefined, undefined)
const { parseBrowserBookmarks, planBrowserBookmarks, exportBrowserBookmarks, importBrowserBookmarks } = api

const input = parseBrowserBookmarks(`<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
<DT><H3 PERSONAL_TOOLBAR_FOLDER="true">书签栏</H3>
<DL><p>
<DT><H3>A &amp; B</H3>
<DL>
 <DT><A HREF="https://EXAMPLE.org" ICON="data:large">重复</A>
 <DT><A HREF='https://a.example/Path?x=1&amp;y=2#top' ADD_DATE="1">引号 &quot; &#x1f600;</A>
 <DT><a href=https://a.example/Path?x=1&amp;y=2#top>文件内重复</a>
 <DT><A HREF="https://a.example/path?x=1&amp;y=2#top">大小写</A>
 <DT><A HREF="https://a.example/Path?x=1&amp;y=2#other">哈希</A>
 <DT><A HREF="chrome://settings">设置</A>
 <DT><A HREF="file:///etc/foo">本地</A>
 <DT><A HREF="data:text/html,Hello">数据</A>
 <DT><A HREF="javascript:void(0)">脚本</A>
 <DT><A HREF="https://name:password@example.org">账号</A>
 <DT><A HREF="https://a.example/${'x'.repeat(1000)}">超长</A>
 <script>throw new Error('<a href="https://wrong.example">X</a>')</script>
 <!-- <a href="https://wrong.example">Y</a> -->
 <img src="https://wrong.example/image.png">
</DL>
<DT><A title="x > y" HREF="http://site.test"></A>
</DL></DL>`)
const existing = [{ id: 2, title: 'APP', sort: 1, items: [{ title: 'existing', url: 'https://example.org/', sort: 1 }] }]
const plan = planBrowserBookmarks(input, existing)
assert.equal(plan.pending.length, 4)
assert.equal(plan.duplicates, 2)
assert.equal(plan.ignored, 6)
assert.equal(plan.pending[0].folder, '书签栏 / A & B')
assert.equal(plan.pending[0].title, '引号 " 😀')
assert.equal(plan.pending[0].url, 'https://a.example/Path?x=1&y=2#top')
assert.equal(plan.pending[3].folder, '书签栏')
assert.equal(plan.pending[3].title, 'site.test')
assert.throws(() => parseBrowserBookmarks('ordinary text'))
assert.throws(() => parseBrowserBookmarks('<img src="https://x.invalid">'))

const exported = exportBrowserBookmarks([{
  title: '书签 <工具>',
  items: [
    { title: 'A <img> & B', url: 'https://a.example/p?x=1&y=2', lanUrl: 'http://secret.local', description: 'private' },
    { title: 'Invalid', url: 'file:///private' },
  ],
}, { title: '系统', items: [{ title: 'secret', url: 'https://secret.example' }] }])
assert.match(exported.html, /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/)
assert.doesNotMatch(exported.html, /secret|private|<img>|<工具>/)
assert.equal(exported.count, 1)
assert.equal(exported.skipped, 1)
assert.deepEqual(parseBrowserBookmarks(exported.html).entries, [{ folder: '书签 <工具>', title: 'A <img> & B', url: 'https://a.example/p?x=1&y=2' }])

// The server commits a batch but the reply is lost. A retry must reread
// cloud state, preserve the existing group and submit only the remaining URLs.
const approved = Array.from({ length: 57 }, (_, i) => ({ folder: '新组', url: `https://example.org/${i}`, title: String(i) }))
let revision = 9007199254740993n
let attempts = 0
const batches = []
const transport = {
  async read() { return { groups: structuredClone(existing), revision: String(revision) } },
  async group(title, sort, expected) {
    assert.equal(expected, String(revision++))
    existing.push({ id: 3, title, sort, items: [] })
    return 3
  },
  async add(items, expected) {
    assert.equal(expected, String(revision))
    batches.push(items.length)
    revision += BigInt(items.length)
    existing[1].items.push(...items)
    if (!attempts++) throw new Error('lost acknowledgement')
  },
}
await assert.rejects(importBrowserBookmarks(approved, transport, () => {}), /lost acknowledgement/)
const retry = await importBrowserBookmarks(approved, transport, () => {})
assert.deepEqual(retry, { written: 7, duplicates: 50 })
assert.deepEqual(batches, [50, 7])
assert.equal(existing.length, 2)
assert.equal(new Set(existing[1].items.map(item => item.url)).size, 57)
assert.equal(existing[1].items[56].sort, 57)
await assert.rejects(importBrowserBookmarks([{ folder: '新组', url: 'https://absent.example/', title: '未同步' }], { ...transport, async add() {} }, () => {}), /尚未同步/)
console.log('Browser bookmarks passed: local parsing, URL rules, folders, duplicates, HTML round trip, retries and incomplete imports.')
