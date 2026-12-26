import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useWidgetContext, useWidgetStorage } from '../../context'
import { useWidgetNetwork } from '../../network'
import './online.css'

/** Manual actions stay idle on mount, reconnect, tab focus and layout changes. */
export function useOnlineAction() {
  const context = useWidgetContext()
  const editing = computed(() => !!context?.editMode)
  const loading = ref(false)
  const failed = ref(false)
  let pending: AbortController | undefined
  function cancel() {
    pending?.abort()
    pending = undefined
    loading.value = false
  }
  function pause() {
    if (document.hidden || editing.value) cancel()
  }
  async function run<T>(task: (signal: AbortSignal) => Promise<T>, accept: (result: T) => void) {
    if (document.hidden || editing.value || pending) return
    const current = new AbortController()
    pending = current
    loading.value = true
    failed.value = false
    try {
      const result = await task(current.signal)
      if (pending === current) accept(result)
    }
    catch {
      if (pending === current) failed.value = true
    }
    finally {
      if (pending === current) {
        pending = undefined
        loading.value = false
      }
    }
  }
  watch(editing, pause)
  onMounted(() => document.addEventListener('visibilitychange', pause))
  onUnmounted(() => {
    cancel()
    document.removeEventListener('visibilitychange', pause)
  })
  return { editing, loading, failed, run, cancel }
}

/** Only public feeds opt into background refresh and per-instance snapshots. */
export function usePublicFeed<T>(source: () => string, parse: (data: unknown) => T | null, minutes: number) {
  const { editing, loading, failed, run, cancel } = useOnlineAction()
  const network = useWidgetNetwork()
  const storage = useWidgetStorage()
  const data = shallowRef<T | null>(null)
  const url = computed(source)
  const key = 'public.feed.v1'
  const interval = minutes * 60000
  let expires = 0
  let disposed = false
  let timer: number | undefined

  function schedule(delay: number) {
    window.clearTimeout(timer)
    if (!disposed && !editing.value && !document.hidden && navigator.onLine)
      timer = window.setTimeout(refresh, delay)
  }

  async function refresh() {
    if (loading.value || editing.value || document.hidden) return
    window.clearTimeout(timer)
    const target = url.value
    await run(signal => network.get(target, { signal, retries: 0, timeoutMs: 9000 }), (raw) => {
      const parsed = parse(raw)
      if (parsed === null) throw new Error('No usable feed')
      const savedAt = Date.now()
      data.value = parsed
      expires = savedAt + interval
      void storage.write(key, { target, savedAt, data: parsed })
    })
    if (url.value === target && !loading.value) schedule(failed.value ? Math.min(interval, 10 * 60000) : interval)
  }
  function resume() {
    window.clearTimeout(timer)
    if (document.hidden || editing.value) return
    if (!navigator.onLine) {
      cancel()
      failed.value = true
      return
    }
    if (failed.value || expires <= Date.now()) void refresh()
    else schedule(expires - Date.now())
  }
  function switchFeed() {
    cancel()
    failed.value = false
    expires = 0
    const saved = storage.read<{ target: string, savedAt: number, data: unknown }>(key)
    data.value = null
    if (saved?.target === url.value && Number.isFinite(saved.savedAt) && saved.savedAt <= Date.now()) {
      data.value = parse(saved.data)
      if (data.value !== null) expires = saved.savedAt + interval
    }
    resume()
  }
  watch(url, switchFeed, { flush: 'sync' })
  watch(editing, resume)
  onMounted(() => {
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('online', resume)
    window.addEventListener('offline', resume)
    switchFeed()
  })
  onUnmounted(() => {
    disposed = true
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', resume)
    window.removeEventListener('online', resume)
    window.removeEventListener('offline', resume)
  })
  return { editing, data, failed, loading, refresh }
}
