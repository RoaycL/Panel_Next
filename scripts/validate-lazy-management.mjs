import assert from 'node:assert/strict'
import fs from 'node:fs'

const loader = fs.readFileSync(new URL('../src/components/common/AppLoader/index.vue', import.meta.url), 'utf8')
const editor = fs.readFileSync(new URL('../src/views/home/components/EditItem/index.vue', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8')
const extension = fs.readFileSync(new URL('../src/views/extension/index.vue', import.meta.url), 'utf8')
const themeBarrel = fs.readFileSync(new URL('../src/themes/index.ts', import.meta.url), 'utf8')
const storage = fs.readFileSync(new URL('../src/utils/storage/local.ts', import.meta.url), 'utf8')

assert.match(extension, /defineAsyncComponent\(\(\) => import\('\.\/components\/UserHubModal\.vue'\)\)/)
assert.match(extension, /defineAsyncComponent\(\(\) => import\('@\/views\/home\/components\/EditItem\/index\.vue'\)\)/)
assert.match(loader, /import\(`\.\.\/\.\.\/apps\/\$\{props\.componentName\}\/index\.vue`\)/)
assert.match(editor, /watch\(\[\(\) => props\.visible, \(\) => props\.itemInfo\],[\s\S]*\{ immediate: true \}\)/)
assert.doesNotMatch(themeBarrel, /\.vue['"]/)
assert.match(app, /import ThemeProvider from '@\/themes\/ThemeProvider\.vue'/)
assert.match(app, /import NaiveProvider from '@\/components\/common\/NaiveProvider\/index\.vue'/)
assert.doesNotMatch(app, /from '@\/(?:themes|components\/common)'/)
assert.doesNotMatch(extension, /from '@\/(?:widgets|components\/common)'/)
assert.match(extension, /defineAsyncComponent\(\(\) => import\('@\/widgets\/WidgetSettingsModal\.vue'\)\)/)
assert.match(extension, /defineAsyncComponent\(\(\) => import\('@\/components\/common\/ConflictResolverModal\/index\.vue'\)\)/)
assert.match(extension, /defineAsyncComponent\(\(\) => import\('@\/components\/common\/OfflineQueueManager\/index\.vue'\)\)/)
assert.doesNotMatch(storage, /crypto-js|from '.*crypto'/)

console.log('Validated lazy dashboard editors, entry import boundaries, and management application chunks')
