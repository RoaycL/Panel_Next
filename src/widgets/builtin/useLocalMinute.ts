import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useWidgetContext } from '../context'

/** Align updates to wall-clock minutes and refresh on return from a suspended tab. */
export function useLocalMinute() {
  const context = useWidgetContext()
  const now = ref(new Date())
  let timer: number | undefined
  function refresh() {
    window.clearTimeout(timer)
    if (document.hidden || context?.editMode) return
    now.value = new Date()
    timer = window.setTimeout(refresh, 60000 - now.value.getTime() % 60000)
  }
  watch(() => context?.editMode, refresh)
  onMounted(() => {
    document.addEventListener('visibilitychange', refresh)
    refresh()
  })
  onUnmounted(() => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', refresh)
  })
  return now
}
