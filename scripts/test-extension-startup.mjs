import assert from 'node:assert/strict'
import fs from 'node:fs'
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const main = read('src/main.ts')
assert.doesNotMatch(main, /await useAuthStore\(\)\.(upgradeLegacyExtensionSession|refreshSession)/, 'network authentication must not block mounting')
assert.match(read('src/router/permission.ts'), /!cachedExtensionHome && authStore.authMode/)
const dashboard = read('src/views/extension/index.vue')
assert.match(dashboard, /await loadCachedSnapshot\(\)[\s\S]*requestAnimationFrame[\s\S]*await refreshBootstrap\(\)/)
assert.match(read('extension/newtab.html'), /prefers-color-scheme: dark/)
assert.match(read('src/components/common/ItemIcon/index.vue'), /getCachedIconImage\(source\)/)
assert.match(read('src/plugins/modalFocus.ts'), /flush: 'sync'/)
assert.match(read('src/api/sync.ts'), /timeout: 35000/)
const newtab = read('extension/newtab.html')
const bootIndex = newtab.indexOf('<script vite-ignore src="./boot-wallpaper.js"></script>')
assert.ok(bootIndex >= 0 && bootIndex < newtab.indexOf('</head>') && bootIndex < newtab.indexOf('src/main.ts'), 'Saved wallpaper paints from <head>, before the application module graph')
assert.doesNotMatch(newtab, /<script type="module" src="\.\/boot-wallpaper/, 'The boot paint must stay a classic, unbundled script')
const bootScript = read('extension/boot-wallpaper.js')
const bootKey = read('src/runtime/extension.ts').match(/const BOOT_WALLPAPER_KEY = '([^']+)'/)?.[1]
assert.ok(bootKey && bootScript.includes(`localStorage.getItem('${bootKey}')`), 'Boot script and runtime share the mirror key')
assert.match(read('vite.config.mts'), /'boot-wallpaper\.js'\]/)
assert.match(bootScript, /setAttribute\('data-boot-wallpaper', boot\.url\)/)
assert.match(read('src/runtime/extension.ts'), /root\.dataset\.bootWallpaper !== url\) \{\s*root\.style\.removeProperty\('background'\)/, 'A stale boot paint is dropped once the app shows another wallpaper')
assert.match(read('extension/newtab.html'), /data-panel-runtime="extension"/)
assert.match(read('extension/newtab.html'), /\[data-boot-wallpaper\] \.loading-wrap \{ visibility: hidden; \}/)
const beforeWallpaper = dashboard.slice(0, dashboard.indexOf('useLoadedWallpaper(requestedWallpaper)'))
assert.match(beforeWallpaper, /runtime\.kind === 'extension' && !authStore\.token[\s\S]*readExtensionAppearance\(\)[\s\S]*panelState\.applyPanelConfig\(appearance,/, 'Guest tabs restore the saved extension appearance before first paint')
assert.match(dashboard, /rememberBootWallpaper\(url, mask\)/)
console.log('Extension startup: cached-first paint, bounded authentication, icon read and focus safeguards passed')

// Exercise the real preload path, including events that beat an earlier read.
const ts = (await import('typescript')).default
const module = ts.transpileModule(read('src/runtime/extension.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const runtimeAPI = {}
const server = 'panelNext.runtime.serverOrigin'
const first = 'https://one.example'
const second = 'https://two.example'
const key = (origin, id = 'snapshot') => `panelNext.data.${encodeURIComponent(origin)}.${id}`
const disk = { [server]: first, [key(first)]: 'old', [key(second)]: 'x'.repeat(2 * 1024 * 1024), 'runtime.flag': 'yes' }
let signal
let afterRead
const reads = []
const local = {
  getKeys: async () => Object.keys(disk),
  async get(keys) {
    reads.push(keys)
    const result = keys === null ? { ...disk } : Object.fromEntries([keys].flat().filter(k => Object.hasOwn(disk, k)).map(k => [k, disk[k]]))
    if (keys !== server && afterRead) {
      const change = afterRead
      afterRead = undefined
      change()
    }
    return result
  },
  async set(data) {
    Object.assign(disk, data)
    signal(Object.fromEntries(Object.entries(data).map(([k, newValue]) => [k, { newValue }])), 'local')
  },
}
let permit = false
const chrome = {
  permissions: { contains: async () => permit, request: async () => permit, remove: async () => true },
  storage: { local, onChanged: { addListener(callback) { signal = callback } } },
}
const fetch = async () => ({ ok: true, json: async () => ({ code: 0, data: { loginCaptcha: false, register: false } }) })
new Function('exports', 'require', 'globalThis', 'window', 'fetch', module)(runtimeAPI, () => ({}), { chrome }, { setTimeout, clearTimeout }, fetch)
const runtime = runtimeAPI.createExtensionRuntime()
const storage = runtime.storage
afterRead = () => {
  disk[key(first)] = 'new'
  signal({ [key(first)]: { newValue: 'new' } }, 'local')
}
await runtime.ready()
assert.equal(storage.getItem('snapshot'), 'new')
assert.equal(storage.readRuntimeValue('runtime.flag'), 'yes')
assert.equal(storage.readRuntimeValue(key(second)), null)
assert.ok(!reads.flat().includes(null) && !reads.flat().includes(key(second)))
const beforeDenied = reads.length
await assert.rejects(runtime.configureServer(second), /未授予/)
assert.equal(reads.length, beforeDenied)
afterRead = () => {
  delete disk[key(first)]
  signal({ [key(first)]: { oldValue: 'new' } }, 'local')
}
await storage.sync()
assert.equal(storage.getItem('snapshot'), null)
permit = true
afterRead = () => { throw new Error('read failed') }
await assert.rejects(runtime.configureServer(second), /read failed/)
assert.equal(disk[server], first, 'A failed destination read must leave the current server unchanged')
assert.equal(runtime.getServerOrigin(), first)
await runtime.configureServer(second)
assert.equal(storage.getItem('snapshot')?.length, 2 * 1024 * 1024)
assert.equal(runtime.getServerOrigin(), second)
afterRead = () => {
  disk[server] = first
  disk[key(first)] = 'fresh'
  signal({ [server]: { newValue: first } }, 'local')
}
await storage.sync()
assert.equal(runtime.getServerOrigin(), first)
assert.equal(storage.getItem('snapshot'), 'fresh')
assert.equal(storage.readRuntimeValue(key(second)), null)
afterRead = () => storage.setItem('snapshot', 'local-write')
await storage.sync()
await storage.flush()
assert.equal(storage.getItem('snapshot'), 'local-write')
assert.equal(disk[key(first)], 'local-write')
delete local.getKeys
delete disk[key(first)]
await storage.sync()
assert.equal(reads.at(-1), null)
assert.equal(storage.getItem('snapshot'), null)
assert.equal(storage.readRuntimeValue(key(second)), null)
console.log('Scoped startup, early changes and deletes, server switching, denied permissions and legacy storage passed')
