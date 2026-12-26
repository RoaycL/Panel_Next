import type { InjectionKey, Ref } from 'vue'
import { inject } from 'vue'
import { getRuntime } from '@/runtime'
import type { ThemeTokens, ResolvedThemeMode } from '@/themes/types'
import type { WidgetCapability, WidgetLayout, WidgetSize, WidgetSurface } from './types'
import { assertContextCapability, WidgetPermissionError } from './capabilities'

const MAX_WIDGET_STORAGE_KEY_LENGTH = 64
const MAX_WIDGET_STORAGE_VALUE_BYTES = 128 * 1024
const MAX_WIDGET_STORAGE_TOTAL_BYTES = 512 * 1024

/**
 * 宿主注入给每个组件实例的运行时上下文。
 * 组件内通过 useWidgetContext() 获取，禁止直接依赖宿主视图层。
 */
export interface WidgetContext {
  /** 当前实例 ID（同类型可多实例） */
  instanceId: string
  /** 组件类型标识，如 core.clock */
  type: string
  /** 仪表盘是否处于布局编辑模式（编辑态下组件应暂停轮询/动画等重操作） */
  editMode: boolean
  /** 当前宿主网格尺寸；边框缩放预览期间保持响应式更新。 */
  size: Readonly<WidgetSize>
  capabilities: readonly WidgetCapability[]
  surface: WidgetSurface
  /** 当前主题 ID；无 ThemeProvider 时为默认主题。 */
  themeId: string
  /** 实际明暗模式（auto 已解析）。 */
  resolvedMode: ResolvedThemeMode
  /** 只读 Widget Token 切片（含图表色板）。 */
  themeTokens: Readonly<ThemeTokens['widget']>
}

export const WIDGET_CONTEXT_KEY: InjectionKey<WidgetContext> = Symbol('panel-next-widget-context')

/**
 * 获取宿主注入的组件上下文；脱离宿主（独立预览/测试）时返回 null，
 * 组件必须对 null 做降级处理，不得硬依赖。
 */
export function useWidgetContext(): WidgetContext | null {
  return inject(WIDGET_CONTEXT_KEY, null)
}

// The public web dashboard reuses the owner's layout and widget IDs. Keep
// visitor values local and separate, even on a browser that also signs in.
export const WEB_WIDGET_VISITOR: InjectionKey<Readonly<Ref<string>>> = Symbol('panel-next-widget-visitor')

export const WIDGET_STORAGE_OWNER: InjectionKey<Readonly<Ref<string>>> = Symbol('panel-next-widget-owner')

const LEGACY_WIDGET_PREFIX = 'PANEL_NEXT_WIDGET_V1.'
const STORAGE_MIGRATION_KEY = 'PANEL_NEXT_WIDGET_OWNERS_V2'

function instanceStoragePrefix(instanceId: string, owner = 'local', visitor?: string) {
  const namespace = visitor ? `PANEL_NEXT_VISITOR_WIDGET_V1.${visitor}:` : `PANEL_NEXT_WIDGET_V2.${owner}:`
  return `${namespace}${instanceId.length}:${instanceId}:`
}

// Freeze attribution before the guest strip or a cloud bootstrap can change the
// evidence. An old ID referenced by multiple owners (or by an unowned strip)
// must never become claimable just because one of those layouts was removed.
function legacyOwners(raw: string | null) {
  const layouts = JSON.parse(raw || '{}')
  const owners = new Map<string, string>()
  function add(owner: string, layout?: WidgetLayout) {
    for (const { id } of layout?.widgets ?? []) {
      const previous = owners.get(id)
      owners.set(id, previous === undefined || previous === owner ? owner : '')
    }
  }
  add('', layouts.contentLayout)
  for (const [key, page] of Object.entries(layouts.pageLayouts ?? {})) {
    const owner = /^(guest|[1-9]\d*):/.exec(key)?.[1] ?? ''
    add(owner, (page as { contentLayout?: WidgetLayout })?.contentLayout)
  }
  // A legacy deletion marker can refer to an already missing second owner.
  for (const id of layouts.pendingWidgetCleanupIds ?? []) owners.delete(id)
  return [...owners].filter(([, owner]) => owner)
}

export function withWidgetLayoutLock<T>(origin: string | null | undefined, task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks)
    return navigator.locks.request(`panel-next-layout:${origin ?? 'local'}`, task)
  return task()
}

export async function migrateWidgetStorage(layoutKey: string) {
  const runtime = getRuntime()
  const { storage } = runtime
  const origin = runtime.getServerOrigin?.()
  const assertOrigin = () => {
    if (origin !== runtime.getServerOrigin?.())
      throw new Error('Widget storage scope changed.')
  }
  if (storage.getItem(STORAGE_MIGRATION_KEY) === 'done' || !storage.keys?.().some(key => key.startsWith(LEGACY_WIDGET_PREFIX)))
    return

  const fresh = (key: string) => storage.getFreshItem ? storage.getFreshItem(key) : storage.getItem(key)
  async function migrate() {
    assertOrigin()
    const journal = await fresh(STORAGE_MIGRATION_KEY)
    if (journal === 'done') return
    const owners = new Map<string, string>(journal ? JSON.parse(journal) : legacyOwners(await fresh(layoutKey)))
    assertOrigin()
    if (!journal) {
      storage.setItem(STORAGE_MIGRATION_KEY, JSON.stringify([...owners]))
      await storage.flush?.()
    }
    assertOrigin()
    const copied: string[] = []
    for (const key of storage.keys?.() ?? []) {
      if (!key.startsWith(LEGACY_WIDGET_PREFIX)) continue
      const match = /^(\d+):([^:]+):(.+)$/.exec(key.slice(LEGACY_WIDGET_PREFIX.length))
      if (!match || Number(match[1]) !== match[2].length) continue
      const owner = owners.get(match[2])
      const raw = storage.getItem(key)
      if (!owner || raw === null) continue
      const target = instanceStoragePrefix(match[2], owner) + match[3]
      const existing = await fresh(target)
      assertOrigin()
      if (existing === null) storage.setItem(target, raw)
      if (existing === null || existing === raw) copied.push(key)
    }
    await storage.flush?.()
    assertOrigin()
    for (const key of copied) storage.removeItem(key)
    await storage.flush?.()
    assertOrigin()
    storage.setItem(STORAGE_MIGRATION_KEY, 'done')
    await storage.flush?.()
  }
  await withWidgetLayoutLock(origin, migrate)
}

function storageKey(prefix: string, key: string) {
  if (!/^[\w.-]+$/.test(key) || key.length > MAX_WIDGET_STORAGE_KEY_LENGTH)
    throw new Error('Invalid widget storage key.')
  return `${prefix}${key.length}:${key}`
}

function utf8Size(value: string) {
  return new TextEncoder().encode(value).byteLength
}

function assertStorageCapability(context: WidgetContext | null, instanceId?: string): asserts context is WidgetContext {
  // 严格拒绝策略：脱离宿主（独立预览/测试）同样视为未授权，
  // 预览环境请手动 provide 一个带 capabilities 的上下文。
  assertContextCapability(context, 'storage')
  if (instanceId && context.instanceId !== instanceId) {
    throw new WidgetPermissionError('storage', `Widget instance ID mismatch: expected "${context.instanceId}", got "${instanceId}".`)
  }
}

/**
 * 组件私有命名空间存储：按实例 ID 隔离，自动跟随运行时
 * （Web 端与扩展端各自的 storage 适配器），组件不得直接访问浏览器存储 API。
 * 声明了 'storage' 能力的组件才应使用。
 */
export function useWidgetStorage(instanceId?: string) {
  const context = useWidgetContext()
  assertStorageCapability(context, instanceId)
  // Pin the scope at setup. A debounced save on unmount still belongs to
  // the outgoing viewer, even after the dashboard switches sessions.
  const visitor = context.surface === 'web' ? inject(WEB_WIDGET_VISITOR, null)?.value : undefined
  const owner = inject(WIDGET_STORAGE_OWNER, null)?.value
  const prefix = instanceStoragePrefix(instanceId ?? context.instanceId, owner, visitor)
  const runtime = getRuntime()
  const origin = runtime.getServerOrigin?.()
  const inScope = () => runtime.getServerOrigin?.() === origin
  const parse = <T = unknown>(raw: string | null): T | null => {
    if (raw === null)
      return null
    try {
      return JSON.parse(raw) as T
    }
    catch {
      return null
    }
  }
  const read = <T = unknown>(key: string): T | null =>
    inScope() ? parse<T>(runtime.storage.getItem(storageKey(prefix, key))) : null

  // Keep the lock until the caller's write has flushed. The web adapter
  // reads synchronously. The extension can have an out-of-date memory cache.
  const withLatest = <R>(key: string, task: (latest: unknown) => Promise<R>): Promise<R> => {
    const target = storageKey(prefix, key)
    async function run() {
      if (!inScope()) throw new Error('Widget storage scope changed.')
      const storage = runtime.storage
      const raw = storage.getFreshItem ? await storage.getFreshItem(target) : storage.getItem(target)
      if (!inScope()) throw new Error('Widget storage scope changed.')
      return task(parse(raw))
    }
    if (typeof navigator !== 'undefined' && navigator.locks)
      return navigator.locks.request(`panel-next:widget:${origin}:${target}`, run)
    return run()
  }
  const write = async (key: string, value: unknown): Promise<boolean> => {
    try {
      if (!inScope()) return false
      const storage = runtime.storage
      const targetKey = storageKey(prefix, key)
      const serialized = JSON.stringify(value)
      if (typeof serialized !== 'string' || utf8Size(serialized) > MAX_WIDGET_STORAGE_VALUE_BYTES)
        return false
      const currentBytes = storage.keys?.()
        .filter(candidate => candidate.startsWith(prefix) && candidate !== targetKey)
        .reduce((total, candidate) => total + utf8Size(storage.getItem(candidate) || ''), 0) ?? 0
      if (currentBytes + utf8Size(serialized) > MAX_WIDGET_STORAGE_TOTAL_BYTES)
        return false
      storage.setItem(targetKey, serialized)
      await storage.flush?.()
      return true
    }
    catch {
      return false
    }
  }
  const remove = async (key: string): Promise<void> => {
    if (!inScope()) throw new Error('Widget storage scope changed.')
    const storage = runtime.storage
    storage.removeItem(storageKey(prefix, key))
    await storage.flush?.()
  }
  // Expose changes to one private key only, never the runtime's other data.
  const subscribe = (key: string, listener: () => void) => {
    const targetKey = storageKey(prefix, key)
    return runtime.storage.subscribe?.((change) => {
      if (change.scope === 'data' && change.key === targetKey && inScope())
        listener()
    }) ?? (() => {})
  }
  return { read, write, remove, subscribe, withLatest }
}

export async function clearWidgetStorage(instanceId: string, owner?: string): Promise<boolean> {
  const runtime = getRuntime()
  const origin = runtime.getServerOrigin?.()
  const { storage } = runtime
  const prefix = instanceStoragePrefix(instanceId, owner)
  const matchingKeys = storage.keys?.().filter(key => key.startsWith(prefix)) ?? []
  if (matchingKeys.length === 0)
    return true

  const snapshots: Array<[string, string]> = []
  for (const k of matchingKeys) {
    const val = storage.getItem(k)
    if (val !== null)
      snapshots.push([k, val])
  }

  for (const k of matchingKeys) {
    storage.removeItem(k)
  }

  try {
    await storage.flush?.()
    return true
  }
  catch (error) {
    if (runtime.getServerOrigin?.() !== origin) throw error
    for (const [k, val] of snapshots) {
      storage.setItem(k, val)
    }
    try {
      await storage.flush?.()
    }
    catch {}
    throw error
  }
}
