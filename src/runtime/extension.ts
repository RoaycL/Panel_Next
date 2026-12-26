import type { RuntimeAdapter, StorageAdapter, StorageChangeEvent } from './types'
import { resolveHttpUrl } from './url'

const DEFAULT_ORIGIN = 'https://next.roayc.com'
const SERVER_ORIGIN_KEY = 'panelNext.runtime.serverOrigin'
const DATA_PREFIX = 'panelNext.data.'
const CONNECTION_TIMEOUT_MS = 8000

export async function canReadExtensionImage(source: string): Promise<boolean> {
  const api = (globalThis as typeof globalThis & { chrome?: ChromeRuntimeApi }).chrome
  if (!api?.permissions) return true // Web uses ordinary CORS.
  try {
    const url = new URL(source)
    return await api.permissions.contains({ origins: [`${url.origin}/*`] })
  }
  catch { return false }
}

// Update state is extension-wide, not scoped to a user or server.
export function getExtensionUpdateBridge() {
  const api = (globalThis as typeof globalThis & { chrome?: {
    runtime: { lastError?: { message?: string }; sendMessage: (message: unknown, callback: (state: unknown) => void) => void }
    storage: { local: ChromeStorageArea; onChanged: { addListener: (callback: (changes: Record<string, ChromeStorageChange>, area: string) => void) => void } }
  } }).chrome
  if (!api?.runtime?.sendMessage || !api.storage?.onChanged) return null
  const key = 'panel-next-extension-update'
  return {
    read: async () => (await api.storage.local.get(key))[key],
    write: (state: unknown) => api.storage.local.set({ [key]: state }),
    subscribe: (listener: (state: unknown) => void) => api.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[key]) listener(changes[key].newValue)
    }),
    check: () => new Promise<unknown>((resolve, reject) => {
      api.runtime.sendMessage({ type: 'panel-next-check-update' }, (state) => {
        if (api.runtime.lastError) reject(new Error('更新检查暂不可用，请重新加载扩展后重试'))
        else resolve(state)
      })
    }),
  }
}

interface ChromeStorageArea {
  getKeys?: () => Promise<string[]>
  get: (keys?: null | string | string[]) => Promise<Record<string, unknown>>
  set: (items: Record<string, unknown>) => Promise<void>
  remove: (keys: string | string[]) => Promise<void>
}

interface ChromeStorageChange {
  oldValue?: unknown
  newValue?: unknown
}

interface ChromeRuntimeApi {
  runtime: {
    lastError?: { message?: string }
    sendMessage: (message: unknown, callback: (reply?: { status?: import('./types').RenewalResult }) => void) => void
  }
  storage: {
    local: ChromeStorageArea
    onChanged: {
      addListener: (callback: (changes: Record<string, ChromeStorageChange>, areaName: string) => void) => void
    }
  }
  permissions: {
    contains: (permissions: { origins: string[] }) => Promise<boolean>
    request: (permissions: { origins: string[] }) => Promise<boolean>
    remove: (permissions: { origins: string[] }) => Promise<boolean>
  }
}

function getChromeApi(): ChromeRuntimeApi {
  const api = (globalThis as typeof globalThis & { chrome?: ChromeRuntimeApi }).chrome
  if (!api?.storage?.local || !api.storage.onChanged || !api.permissions)
    throw new Error('Chrome extension APIs are unavailable. Load the built package as an extension.')
  return api
}

function normalizeServerOrigin(input: string): string {
  const value = input.trim()
  if (!value)
    throw new Error('请输入服务器地址。')

  let url: URL
  try {
    url = new URL(value)
  }
  catch {
    throw new Error('服务器地址格式无效，请包含 http:// 或 https://。')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new Error('服务器地址仅支持 http:// 或 https://。')
  if (url.username || url.password)
    throw new Error('服务器地址不能包含用户名或密码。')
  if (url.pathname !== '/' || url.search || url.hash)
    throw new Error('请输入服务器 Origin，例如 https://panel.example.com，不要包含路径。')

  return url.origin
}

function configuredOrigin(input: unknown): string {
  if (typeof input === 'string' && input) {
    try { return normalizeServerOrigin(input) }
    catch { /* Use the same default for old invalid settings and startup. */ }
  }
  return DEFAULT_ORIGIN
}

function originKeys(origin: string) {
  const prefix = `${DATA_PREFIX}${encodeURIComponent(origin)}.`
  return (key: string) => !key.startsWith(DATA_PREFIX) || key.startsWith(prefix)
}

export class ChromeStorageAdapter implements StorageAdapter {
  private readonly values = new Map<string, string>()
  private readonly lastPersistedValues = new Map<string, string>()
  private readonly keyVersions = new Map<string, number>()
  private readonly listeners = new Set<(change: StorageChangeEvent) => void>()
  private readonly localMutations = new Map<string, Array<{ id: number, value: string | undefined }>>()
  private origin: string | null = null
  private loading: Set<string> | null = null
  private writeQueue = Promise.resolve()
  private mutationId = 0
  private latestOpId = 0
  private pendingOps: Array<{ opId: number, error?: unknown }> = []

  constructor(private readonly area: ChromeStorageArea, onChanged: ChromeRuntimeApi['storage']['onChanged']) {
    onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local')
        return
      for (const [key, change] of Object.entries(changes)) {
        if (this.consumeLocalMutation(key, change.newValue))
          continue
        // The destination scope may still be loading during a server switch.
        if (!this.loading && this.origin && !originKeys(this.origin)(key)) continue
        this.markChanged(key)
        this.replaceValue(key, change.newValue)
        const normalized = this.normalizeChange(key, change)
        if (normalized)
          this.listeners.forEach(listener => listener(normalized))
      }
    })
  }

  private normalizeChange(key: string, change: ChromeStorageChange): StorageChangeEvent | null {
    if (key === SERVER_ORIGIN_KEY) {
      return {
        key,
        scope: 'runtime',
        oldValue: typeof change.oldValue === 'string' ? change.oldValue : null,
        newValue: typeof change.newValue === 'string' ? change.newValue : null,
      }
    }
    if (!this.origin)
      return null
    const prefix = `${DATA_PREFIX}${encodeURIComponent(this.origin)}.`
    if (!key.startsWith(prefix))
      return null
    return {
      key: key.slice(prefix.length),
      scope: 'data',
      oldValue: typeof change.oldValue === 'string' ? change.oldValue : null,
      newValue: typeof change.newValue === 'string' ? change.newValue : null,
    }
  }

  private markLocalMutation(key: string, value: string | undefined) {
    const marker = { id: ++this.mutationId, value }
    const markers = this.localMutations.get(key) ?? []
    markers.push(marker)
    this.localMutations.set(key, markers)
    return marker
  }

  private forgetLocalMutation(key: string, markerId: number) {
    const markers = this.localMutations.get(key)
    if (!markers)
      return
    const remaining = markers.filter(marker => marker.id !== markerId)
    if (remaining.length)
      this.localMutations.set(key, remaining)
    else
      this.localMutations.delete(key)
  }

  private consumeLocalMutation(key: string, value: unknown) {
    const markers = this.localMutations.get(key)
    if (!markers)
      return false
    const index = markers.findIndex(marker => marker.value === value)
    if (index < 0)
      return false
    markers.splice(index, 1)
    if (!markers.length)
      this.localMutations.delete(key)
    return true
  }

  private async mutateStorage(changes: Array<[string, string | undefined]>, operation: () => Promise<void>) {
    const markers = changes.map(([key, value]) => ({
      key,
      marker: this.markLocalMutation(key, value),
    }))

    try {
      await operation()
    }
    finally {
      // Chrome normally emits onChanged before resolving the write. Clean up
      // no-op writes as well, without suppressing a later external mutation.
      setTimeout(() => {
        markers.forEach(({ key, marker }) => this.forgetLocalMutation(key, marker.id))
      }, 250)
    }
  }

  private markChanged(key: string) {
    this.loading?.add(key)
    const version = (this.keyVersions.get(key) ?? 0) + 1
    this.keyVersions.set(key, version)
    return version
  }

  private replaceValue(key: string, value: unknown) {
    if (typeof value === 'string') {
      this.values.set(key, value)
      this.lastPersistedValues.set(key, value)
    }
    else {
      this.values.delete(key)
      this.lastPersistedValues.delete(key)
    }
  }

  /** Only a validated configuration change may supply a destination. Read
   * its data before committing the switch, so a read failure leaves the old
   * server and its permissions intact. */
  async preload(destination?: string) {
    if (this.loading) throw new Error('正在读取本机配置，请稍后重试')
    const changed = new Set<string>()
    this.loading = changed
    try {
      if (this.pendingOps.length) await this.writeQueue
      for (let attempt = 0; attempt < 3; attempt++) {
        let data: Record<string, unknown>
        let selected: string
        let include: (key: string) => boolean
        if (this.area.getKeys) {
          const [keys, config] = await Promise.all([this.area.getKeys(), this.area.get(SERVER_ORIGIN_KEY)])
          selected = destination ?? configuredOrigin(config[SERVER_ORIGIN_KEY])
          include = originKeys(selected)
          const wanted = keys.filter(key => key !== SERVER_ORIGIN_KEY && include(key))
          data = wanted.length ? await this.area.get([...wanted, SERVER_ORIGIN_KEY]) : config
        }
        else {
          // Older Chrome versions cannot enumerate keys without their values.
          data = await this.area.get(null)
          selected = destination ?? configuredOrigin(data[SERVER_ORIGIN_KEY])
          include = originKeys(selected)
        }
        // A server change can arrive before either read returns. Never pair
        // one server's credentials with the other server's configuration.
        const actual = changed.has(SERVER_ORIGIN_KEY) ? this.readRuntimeValue(SERVER_ORIGIN_KEY) : data[SERVER_ORIGIN_KEY]
        if (!destination && configuredOrigin(actual) !== selected) continue
        if (destination) {
          if (changed.has(SERVER_ORIGIN_KEY) || (this.origin && configuredOrigin(actual) !== this.origin))
            throw new Error('服务器已切换，请重新加载页面')
          await this.writeRuntimeValue(SERVER_ORIGIN_KEY, destination)
          if (this.readRuntimeValue(SERVER_ORIGIN_KEY) !== destination)
            throw new Error('服务器已切换，请重新加载页面')
        }
        // Keep edits and removals received while the snapshot was in flight.
        for (const key of this.values.keys()) {
          if (!include(key) || (!changed.has(key) && !Object.hasOwn(data, key)))
            this.replaceValue(key, null)
        }
        for (const [key, value] of Object.entries(data)) {
          if (!changed.has(key) && include(key)) this.replaceValue(key, value)
        }
        this.setOrigin(selected)
        return
      }
      throw new Error('读取配置时服务器发生变化，请重新加载页面')
    }
    finally {
      this.loading = null
    }
  }

  sync() {
    return this.preload()
  }

  getOrigin() {
    return this.origin
  }

  readRuntimeValue(key: string) {
    return this.values.get(key) ?? null
  }

  async writeRuntimeValue(key: string, value: string) {
    const version = this.markChanged(key)
    this.values.set(key, value)
    try {
      await this.mutateStorage([[key, value]], () => this.area.set({ [key]: value }))
      if (this.keyVersions.get(key) === version) this.lastPersistedValues.set(key, value)
    }
    catch (error) {
      if (this.keyVersions.get(key) === version) {
        const persisted = this.lastPersistedValues.get(key)
        if (persisted !== undefined)
          this.values.set(key, persisted)
        else
          this.values.delete(key)
      }
      throw error
    }
  }

  setOrigin(origin: string | null) {
    this.origin = origin
  }

  private scopedKey(key: string) {
    if (!this.origin)
      return null
    return `${DATA_PREFIX}${encodeURIComponent(this.origin)}.${key}`
  }

  private enqueue(opId: number, operation: () => Promise<void>) {
    const entry: { opId: number, error?: unknown } = { opId, error: undefined }
    this.pendingOps.push(entry)
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        await operation()
      }
      catch (error) {
        entry.error = error
        console.error('Failed to persist extension storage.', error)
      }
    })
  }

  getItem(key: string) {
    const scopedKey = this.scopedKey(key)
    return scopedKey ? this.values.get(scopedKey) ?? null : null
  }

  async getFreshItem(key: string) {
    const scopedKey = this.scopedKey(key)
    if (!scopedKey) throw new Error('Storage is not ready.')
    const version = this.keyVersions.get(scopedKey)
    const serverVersion = this.keyVersions.get(SERVER_ORIGIN_KEY)
    await this.writeQueue
    const stored = await this.area.get(key === 'AUTH_TOKEN' ? [scopedKey, SERVER_ORIGIN_KEY] : scopedKey)
    if (key === 'AUTH_TOKEN' && (configuredOrigin(stored[SERVER_ORIGIN_KEY]) !== this.origin
      || this.keyVersions.get(SERVER_ORIGIN_KEY) !== serverVersion))
      throw new Error('服务器已切换，取消旧页面的会话更新')
    const raw = stored[scopedKey]
    if (this.scopedKey(key) !== scopedKey || (this.keyVersions.get(scopedKey) !== version
      && this.values.get(scopedKey) !== raw))
      throw new Error('Storage changed during read.')
    // onChanged from another tab can arrive after the Web Lock transfers.
    // Refresh both caches so deduplication uses the actual durable value.
    this.loading?.add(scopedKey)
    this.replaceValue(scopedKey, raw)
    return typeof raw === 'string' ? raw : null
  }

  keys() {
    if (!this.origin)
      return []
    const prefix = `${DATA_PREFIX}${encodeURIComponent(this.origin)}.`
    return [...this.values.keys()]
      .filter(key => key.startsWith(prefix))
      .map(key => key.slice(prefix.length))
  }

  setItem(key: string, value: string) {
    const scopedKey = this.scopedKey(key)
    if (!scopedKey)
      return
    const opId = ++this.latestOpId
    const version = this.markChanged(scopedKey)
    this.values.set(scopedKey, value)
    this.enqueue(opId, async () => {
      try {
        // Deduplicate at execution time: queued B must not swallow a later A
        // merely because A was the last durable value when both were queued.
        if (this.lastPersistedValues.get(scopedKey) === value)
          return
        await this.mutateStorage([[scopedKey, value]], () => this.area.set({ [scopedKey]: value }))
        this.lastPersistedValues.set(scopedKey, value)
      }
      catch (error) {
        if (this.keyVersions.get(scopedKey) === version) {
          const persisted = this.lastPersistedValues.get(scopedKey)
          if (persisted !== undefined)
            this.values.set(scopedKey, persisted)
          else
            this.values.delete(scopedKey)
        }
        throw error
      }
    })
  }

  removeItem(key: string) {
    const scopedKey = this.scopedKey(key)
    if (!scopedKey)
      return
    const opId = ++this.latestOpId
    const version = this.markChanged(scopedKey)
    this.values.delete(scopedKey)
    this.enqueue(opId, async () => {
      try {
        await this.mutateStorage([[scopedKey, undefined]], () => this.area.remove(scopedKey))
        this.lastPersistedValues.delete(scopedKey)
      }
      catch (error) {
        if (this.keyVersions.get(scopedKey) === version) {
          const persisted = this.lastPersistedValues.get(scopedKey)
          if (persisted !== undefined)
            this.values.set(scopedKey, persisted)
        }
        throw error
      }
    })
  }

  clear() {
    if (!this.origin)
      return
    const prefix = `${DATA_PREFIX}${encodeURIComponent(this.origin)}.`
    const targetKeys: string[] = []
    const affectedVersions = new Map<string, number>()
    for (const key of this.values.keys()) {
      if (key.startsWith(prefix)) {
        targetKeys.push(key)
        affectedVersions.set(key, this.markChanged(key))
        this.values.delete(key)
      }
    }
    if (targetKeys.length) {
      const opId = ++this.latestOpId
      this.enqueue(opId, async () => {
        try {
          await this.mutateStorage(targetKeys.map(key => [key, undefined]), () => this.area.remove(targetKeys))
          targetKeys.forEach(k => this.lastPersistedValues.delete(k))
        }
        catch (error) {
          for (const [key, ver] of affectedVersions.entries()) {
            if (this.keyVersions.get(key) === ver) {
              const persisted = this.lastPersistedValues.get(key)
              if (persisted !== undefined)
                this.values.set(key, persisted)
            }
          }
          throw error
        }
      })
    }
  }

  subscribe(listener: (change: StorageChangeEvent) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async flush() {
    const targetOpId = this.latestOpId
    // Capture the operation entries before awaiting. Multiple concurrent
    // flush callers must each observe failures from the operations that were
    // pending when that caller started; consuming the shared array first
    // would otherwise let a second caller report a false success.
    const targetOps = this.pendingOps.filter(op => op.opId <= targetOpId)
    await this.writeQueue
    const failedOp = targetOps.find(op => op.error !== undefined)
    this.pendingOps = this.pendingOps.filter(op => op.opId > targetOpId)
    if (failedOp) {
      throw failedOp.error
    }
  }
}

async function validateServer(origin: string) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), CONNECTION_TIMEOUT_MS)
  try {
    const response = await fetch(`${origin}/api/openness/loginConfig`, {
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    })
    if (!response.ok)
      throw new Error(`服务器返回 HTTP ${response.status}。`)

    const payload = await response.json() as {
      code?: unknown
      data?: {
        loginCaptcha?: unknown
        register?: unknown
      }
    }
    const register = payload.data?.register
    const hasCompatibleRegisterSetting = typeof register === 'boolean'
      || (typeof register === 'object' && register !== null && typeof (register as { openRegister?: unknown }).openRegister === 'boolean')
    if (payload.code !== 0 || typeof payload.data?.loginCaptcha !== 'boolean' || !hasCompatibleRegisterSetting)
      throw new Error('目标地址不是兼容的 Panel Next / Sun-Panel 服务。')

    // 校验最低后端 API 版本，给出明确升级提示
    const capabilityResponse = await fetch(`${origin}/api/v1/client/capabilities`, {
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    })
    if (capabilityResponse.ok) {
      const capability = await capabilityResponse.json() as {
        apiVersion?: { current?: unknown; minimum?: unknown }
      }
      const minimum = Number(capability.apiVersion?.minimum ?? 1)
      if (!Number.isFinite(minimum) || minimum > 1)
        throw new Error('服务器版本过旧，请升级 Panel Next 服务端后再连接。')
    }
  }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw new Error('连接服务器超时，请检查地址和网络。')
    if (error instanceof Error)
      throw error
    throw new Error('无法连接服务器。')
  }
  finally {
    window.clearTimeout(timeout)
  }
}

export function createExtensionRuntime(): RuntimeAdapter {
  const chromeApi = getChromeApi()
  const storage = new ChromeStorageAdapter(chromeApi.storage.local, chromeApi.storage.onChanged)

  return {
    kind: 'extension',
    storage,
    renewSession(request) {
      return new Promise((resolve) => {
        chromeApi.runtime.sendMessage({ type: 'panel-next-renew-session', ...request }, (reply) => {
          resolve(chromeApi.runtime.lastError ? 'unavailable' : reply?.status ?? 'unavailable')
        })
      })
    },
    async ready() {
      await storage.preload()
    },
    getApiBaseUrl() {
      const origin = storage.getOrigin() ?? DEFAULT_ORIGIN
      return `${origin}/api`
    },
    getServerOrigin() {
      return storage.getOrigin() ?? DEFAULT_ORIGIN
    },
    async configureServer(serverUrl) {
      const origin = normalizeServerOrigin(serverUrl)
      const previousOrigin = storage.getOrigin()
      const origins = [`${origin}/*`]
      const hasPermission = await chromeApi.permissions.contains({ origins })
      if (!hasPermission && !await chromeApi.permissions.request({ origins }))
        throw new Error('未授予访问该服务器的权限。')

      try {
        await validateServer(origin)
        if (previousOrigin !== origin) await storage.preload(origin)
        else await storage.writeRuntimeValue(SERVER_ORIGIN_KEY, origin)
      }
      catch (error) {
        if (!hasPermission) {
          try {
            await chromeApi.permissions.remove({ origins })
          }
          catch {
            // Keep the original connection error; stale permissions can be
            // removed later from Chrome's extension settings.
          }
        }
        throw error
      }

      if (previousOrigin && previousOrigin !== origin) {
        try {
          await chromeApi.permissions.remove({ origins: [`${previousOrigin}/*`] })
        }
        catch (error) {
          console.warn('Failed to remove the previous server permission.', error)
        }
      }
      return origin
    },
    resolveUrl(url) {
      const serverOrigin = storage.getOrigin()
      if (!url || !serverOrigin || !url.startsWith('/'))
        return url
      return new URL(url, serverOrigin).href
    },
    resolveNavigationUrl(url) {
      return resolveHttpUrl(url, storage.getOrigin() ?? window.location.href)
    },
    openUrl(url, mode) {
      const target = resolveHttpUrl(url, storage.getOrigin() ?? window.location.href)
      if (mode === 'current') {
        window.location.assign(target)
        return
      }
      window.open(target, '_blank', 'noopener,noreferrer')
    },
  }
}

// A synchronous mirror of the displayed wallpaper, read by
// extension/boot-wallpaper.js before the application loads. chrome.storage is
// async and only ready after the bundle runs.
const BOOT_WALLPAPER_KEY = 'panelNext.bootWallpaper'

export function rememberBootWallpaper(url: string, mask: number) {
  // The mounted wallpaper layer owns the picture from here on. Drop a boot
  // paint that no longer matches so it cannot show through a translucent theme.
  const root = document.documentElement
  if (root.dataset.bootWallpaper !== undefined && root.dataset.bootWallpaper !== url) {
    root.style.removeProperty('background')
    delete root.dataset.bootWallpaper
  }
  try {
    if (url) localStorage.setItem(BOOT_WALLPAPER_KEY, JSON.stringify({ url, mask }))
    else localStorage.removeItem(BOOT_WALLPAPER_KEY)
  }
  catch { /* Quota or privacy settings only disable the early paint. */ }
}
