import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useWidgetContext } from '../../context'

// Run timers only inside the open sheet and while its tab is visible.
export function usePlayActive(props: { expanded?: boolean }) {
  const context = useWidgetContext()
  const visible = ref(false)
  function sync() {
    visible.value = !document.hidden
  }
  onMounted(() => {
    sync()
    document.addEventListener('visibilitychange', sync)
  })
  onUnmounted(() => document.removeEventListener('visibilitychange', sync))
  return computed(() => visible.value && props.expanded && !context?.editMode)
}
