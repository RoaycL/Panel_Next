import path from 'node:path'
import fs from 'node:fs'
import process from 'node:process'
import { gzipSync } from 'node:zlib'
import type { PluginOption } from 'vite'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// Static repository assets only. Both entry points can paint <use> icons
// before JS mounts, without a runtime registry or injected script.
function localIcons(): PluginOption {
  const dir = path.resolve('src/assets/svg-icons')
  return {
    name: 'panel-local-icons',
    transformIndexHtml() {
      const symbols = fs.readdirSync(dir).filter(name => name.endsWith('.svg')).sort().map((name) => {
        const svg = fs.readFileSync(path.join(dir, name), 'utf8').trim()
        const root = /^<svg\b([^>]*)>([\s\S]*)<\/svg>$/.exec(svg)
        if (!root || !/\bviewBox=/.test(root[1]) || !/^[\w.-]+\.svg$/.test(name))
          throw new Error(`Invalid local SVG or missing viewBox in ${name}`)
        const attrs = root[1].replace(/\s(?:width|height|xmlns)="[^"]*"/g, '')
        return `<symbol id="${name.slice(0, -4)}"${attrs}>${root[2].replaceAll('stroke="#888888"', 'stroke="currentColor"')}</symbol>`
      })
      return [{ tag: 'svg', attrs: { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' }, children: symbols.join(''), injectTo: 'body-prepend' }]
    },
  }
}

function extensionManifestPlugin(): PluginOption {
  return {
    name: 'panel-next-extension-manifest',
    apply: 'build',
    generateBundle() {
      const [, version] = fs.readFileSync(path.resolve(process.cwd(), 'service/assets/version'), 'utf8').trim().split('|')
      const versionPolicy = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'version-policy.json'), 'utf8'))
      const manifest = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'extension/manifest.json'), 'utf8'))
      manifest.version = version
      manifest.version_name = `${version} ${versionPolicy.label}`
      for (const fileName of ['service-worker.js', 'update-check.mjs', 'session-renewal.mjs', 'boot-wallpaper.js']) {
        this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(path.resolve(process.cwd(), 'extension', fileName), 'utf8') })
      }
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: `${JSON.stringify(manifest, null, 2)}\n`,
      })
    },
  }
}

// Only Web is served over HTTP. Keep compressed variants out of the extension.
function precompressWebAssets(): PluginOption {
  return {
    name: 'panel-next-web-gzip',
    apply: 'build',
    enforce: 'post',
    // Vite finishes rewriting preload references after generateBundle.
    writeBundle({ dir }, bundle) {
      if (!dir)
        return
      for (const entry of Object.values(bundle)) {
        if (!/^assets\/.+\.(?:js|css)$/.test(entry.fileName))
          continue
        const file = path.join(dir, entry.fileName)
        const source = fs.readFileSync(file)
        const compressed = gzipSync(source)
        if (compressed.length < source.length)
          fs.writeFileSync(`${file}.gz`, compressed)
      }
    },
  }
}

function setupPlugins(env: ImportMetaEnv, extension: boolean): PluginOption[] {
  return [
    vue(),
    !extension && env.VITE_GLOB_APP_PWA === 'true' && VitePWA({
      injectRegister: 'auto',
      manifest: {
        name: 'Panel Next',
        short_name: 'Panel Next',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
    localIcons(),
    extension ? extensionManifestPlugin() : precompressWebAssets(),
  ]
}

export default defineConfig((env) => {
  const viteEnv = loadEnv(env.mode, process.cwd()) as unknown as ImportMetaEnv
  const extension = env.mode === 'extension'

  return {
    root: extension ? path.resolve(process.cwd(), 'extension') : process.cwd(),
    base: extension ? './' : '/',
    publicDir: path.resolve(process.cwd(), 'public'),
    define: {
      __PANEL_RUNTIME__: JSON.stringify(extension ? 'extension' : 'web'),
    },
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), 'src'),
      },
    },
    plugins: setupPlugins(viteEnv, extension),
    server: {
      host: '0.0.0.0',
      port: 1002,
      open: false,
      proxy: {
        '/api': {
          target: viteEnv.VITE_APP_API_BASE_URL,
          changeOrigin: true, // 允许跨域
          rewrite: path => path.replace('/api/', '/api/'),
        },
        '/uploads': {
          target: viteEnv.VITE_APP_API_BASE_URL,
          changeOrigin: true, // 允许跨域
          rewrite: path => path.replace('/uploads/', '/uploads/'),
        },
      },
    },
    build: {
      outDir: extension ? path.resolve(process.cwd(), 'dist/extension') : path.resolve(process.cwd(), 'dist'),
      emptyOutDir: true,
      rollupOptions: extension
        ? { input: path.resolve(process.cwd(), 'extension/newtab.html') }
        : undefined,
      reportCompressedSize: false,
      sourcemap: false,
      commonjsOptions: {
        ignoreTryCatch: false,
      },
      terserOptions: {
        compress: {
          drop_console: true,
        },
      },
    },
  }
})
