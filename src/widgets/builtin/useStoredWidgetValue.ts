import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { useWidgetStorage } from '../context'

type SaveStatus = 'saved' | 'saving' | 'error'
type Change<T> = (current: T) => T

/** Settings replace their last value. Shared counters and lists apply changes
 * to the latest durable value instead. Free text keeps divergent drafts. */
export function useStoredWidgetValue<T>(
  key: string, fallback: T, validate: (value: unknown) => value is T,
  { protectDraft = false } = {},
) {
  const storage = useWidgetStorage()
  const valid = (raw: unknown) => validate(raw) ? raw : fallback
  const draftKey = `${key}.drafts`
  const drafts = (raw: unknown): T[] => Array.isArray(raw) ? raw.filter(validate) : []
  let base = valid(storage.read(key))
  let parked = protectDraft ? drafts(storage.read(draftKey)).find(item => item !== base) : undefined
  const current = shallowRef<T>(parked ?? base)
  const remote = shallowRef<T>(base)
  const conflict = ref(parked !== undefined)
  const status = ref<SaveStatus>('saved')
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: Change<T>[] = []
  let saving: Promise<boolean> | undefined

  // Separate the editor from incoming changes so a subscription never writes back.
  const value = computed<T>({
    get: () => current.value,
    set: (next: T) => {
      if (next === current.value) return
      pending = []
      change(() => next)
    },
  })
  function change(update: Change<T>) {
    current.value = update(current.value)
    pending.push(update)
    status.value = 'saving'
    clearTimeout(timer)
    timer = setTimeout(() => { void saveNow() }, 350)
  }
  const unsubscribe = storage.subscribe(key, () => {
    const latest = valid(storage.read(key))
    remote.value = latest
    if (!saving && !pending.length && !conflict.value) {
      current.value = base = latest
      status.value = 'saved'
    }
  })

  // Only conflicted notes need a sidecar. Keep the original content key
  // compatible with existing tabs, and preserve drafts across unmount/reload.
  async function storeDraft(next?: T) {
    return storage.withLatest(draftKey, async (raw) => {
      const others = drafts(raw).filter(item => item !== parked && item !== next)
      if (next !== undefined) others.unshift(next)
      if (!await storage.write(draftKey, others)) throw new Error('Draft save failed')
      parked = next
      return others
    })
  }

  async function saveNow(): Promise<boolean> {
    clearTimeout(timer)
    if (!pending.length) return saving ?? true
    if (saving) {
      await saving
      return saveNow()
    }
    const batch = pending
    pending = []
    status.value = 'saving'
    saving = storage.withLatest(key, async (raw) => {
      const latest = valid(raw)
      const next = batch.reduce((state, update) => update(state), latest)
      remote.value = latest
      if (!validate(next)) {
        // A concurrent add may have filled the to-do list. Let the form retain its input.
        base = latest
        current.value = pending.reduce((state, update) => update(state), latest)
        return false
      }
      if (protectDraft && latest !== next && (conflict.value || latest !== base)) {
        conflict.value = true
        await storeDraft(next)
        return true
      }
      if (JSON.stringify(next) !== JSON.stringify(latest) && !await storage.write(key, next))
        throw new Error('Widget save failed')

      remote.value = base = next
      if (parked !== undefined) {
        const rest = await storeDraft()
        parked = rest.find(item => item !== next)
      }
      conflict.value = parked !== undefined
      current.value = pending.reduce((state, update) => update(state), parked ?? next)
      return true
    }).catch(() => {
      pending = [...batch, ...pending]
      return false
    })
    const saved = await saving
    saving = undefined
    status.value = !saved ? 'error' : pending.length ? 'saving' : 'saved'
    return saved
  }

  async function resolve(keepDraft: boolean) {
    if (!conflict.value) return
    const reviewed = remote.value
    if (saving) await saving
    const mine = current.value
    base = reviewed
    conflict.value = false
    pending = [latest => keepDraft ? mine : latest]
    return saveNow()
  }

  function flushPending() {
    if (pending.length) void saveNow()
  }
  function onVisibility() {
    if (document.hidden) flushPending()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', flushPending)
  onUnmounted(() => {
    unsubscribe()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', flushPending)
    flushPending()
  })

  return { value, status, change, saveNow, conflict, remote, resolve }
}
