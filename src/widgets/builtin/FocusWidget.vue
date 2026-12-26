<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext, useWidgetStorage } from '../context'
import { changeTimer, completedToday, durationMs, formatTimer, isFocusTimer, newTimer, remainingMs, settleTimer } from './focusTimer'
import type { FocusConfig, FocusTimer, TimerAction } from './focusTimer'

const props = defineProps<FocusConfig & { expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const storage = useWidgetStorage()
const key = 'focus.v1'
const now = ref(Date.now())
const timer = shallowRef(newTimer())
const saveFailed = ref(false)
const secondsLeft = computed(() => remainingMs(timer.value, props, now.value))
const progress = computed(() => 1 - secondsLeft.value / durationMs(timer.value, props))
const count = computed(() => completedToday(timer.value, now.value))
const phase = computed(() => {
  const { phase, status } = timer.value
  if (status === 'done')
    return phase === 'focus' ? t('focusTimer.focusDone') : t('focusTimer.breakDone')
  return phase === 'focus' ? t('focusTimer.focus') : t('focusTimer.break')
})
const actionLabel = computed(() => {
  switch (timer.value.status) {
    case 'running': return t('focusTimer.pause')
    case 'paused': return t('focusTimer.resume')
    case 'done': return timer.value.phase === 'focus' ? t('focusTimer.startBreak') : t('focusTimer.startFocus')
    default: return t('focusTimer.start')
  }
})

let wake: number | undefined
let unsubscribe: (() => void) | undefined
async function save(next: FocusTimer) {
  timer.value = next
  const saved = await storage.write(key, next)
  if (timer.value === next) saveFailed.value = !saved
}

// Only a visible running timer needs second updates. A late wake (sleep,
// hidden tab, group switch) catches up from the absolute end time.
function refresh() {
  window.clearTimeout(wake)
  if (document.hidden || context?.editMode) return
  now.value = Date.now()
  const next = settleTimer(timer.value, now.value)
  if (next !== timer.value) void save(next)
  if (timer.value.status === 'running') {
    wake = window.setTimeout(refresh, secondsLeft.value % 1000 || 1000)
  }
  else if (count.value) {
    const midnight = new Date(now.value)
    midnight.setHours(24, 0, 0, 0)
    wake = window.setTimeout(refresh, midnight.getTime() - now.value)
  }
}

function restore() {
  const stored = storage.read(key)
  timer.value = isFocusTimer(stored) ? stored : newTimer()
  saveFailed.value = false
  refresh()
}
function act(action: TimerAction) {
  if (context?.editMode) return
  void save(changeTimer(timer.value, action, props, Date.now()))
  refresh()
}
watch(() => context?.editMode, refresh)
onMounted(() => {
  restore()
  unsubscribe = storage.subscribe(key, restore)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  window.clearTimeout(wake)
  unsubscribe?.()
  document.removeEventListener('visibilitychange', refresh)
})
</script>

<template>
  <section class="focus-card" :class="{ 'is-dark': context?.resolvedMode === 'dark', 'is-break': timer.phase === 'break', 'is-expanded': expanded }" :aria-label="t('widgetLayout.types.core.focus')">
    <div class="focus-inner">
      <header>
        <strong aria-live="polite"><i aria-hidden="true" />{{ phase }}</strong>
        <span>{{ t('focusTimer.today', { count }) }}</span>
      </header>
      <div class="focus-face">
        <strong role="timer">{{ formatTimer(secondsLeft) }}</strong>
        <div class="focus-track" aria-hidden="true">
          <i v-for="n in 25" :key="n" :class="{ filled: n <= Math.floor(progress * 25) }" />
        </div>
      </div>
      <div class="focus-controls" data-no-drag>
        <button type="button" :aria-label="t('focusTimer.reset')" :title="t('focusTimer.reset')" @click.stop="act('reset')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" /></svg>
        </button>
        <button type="button" class="focus-main" @click.stop="act('toggle')">
          <svg v-if="timer.status === 'running'" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke-width="4" /></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16l14-8z" fill="currentColor" /></svg>
          {{ actionLabel }}
        </button>
        <button type="button" :aria-label="t('focusTimer.skip')" :title="t('focusTimer.skip')" @click.stop="act('skip')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14l11-7zM19 5v14" /></svg>
        </button>
      </div>
      <small v-if="saveFailed" role="alert">{{ t('focusTimer.saveFailed') }}</small>
    </div>
  </section>
</template>

<style scoped>
.focus-card {
  --focus-ink: var(--pn-color-accent, #14b8a6);
  --focus-soft: color-mix(in srgb, currentColor 12%, transparent);
  display: grid;
  place-items: center;
  container-type: size;
  padding: 10px 12px;
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  color: var(--pn-widget-text-color);
  background: radial-gradient(ellipse at 50% 120%, color-mix(in srgb, var(--focus-ink) 17%, transparent), transparent 65%), var(--pn-widget-background);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
}
.is-dark { --focus-contrast: #16221e; }
.is-break { --focus-ink: color-mix(in srgb, var(--pn-color-accent, #14b8a6) 38%, #16a878); }
.focus-inner { width: min(100%, 480px); display: grid; justify-items: center; gap: clamp(5px, 7cqh, 36px); line-height: 1.1; }
header, header strong, .focus-controls, button { display: flex; align-items: center; gap: 6px; }
header { width: 100%; justify-content: space-between; font-size: clamp(11px, 5.4cqw, 16px); }
header strong i { width: .65em; height: .65em; border-radius: 50%; background: var(--focus-ink); }
header span { font-size: .9em; color: var(--pn-widget-muted-text); }
.focus-face { width: 94%; text-align: center; }
.focus-face strong { font-size: min(25cqw, 35cqh, 126px); font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -.04em; line-height: 1; }
.focus-track { display: flex; gap: 2px; height: clamp(5px, 4cqh, 12px); margin-top: clamp(6px, 5cqh, 22px); }
.focus-track i { flex: 1; border-radius: 9px; background: var(--focus-soft); }
.focus-track .filled { background: var(--focus-ink); }
button { min-width: 30px; height: clamp(30px, 21cqh, 48px); justify-content: center; border: none; border-radius: 999px; color: inherit; cursor: pointer; background: var(--focus-soft); aspect-ratio: 1; }
button svg { width: 1.1em; height: 1.1em; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
button:focus-visible { outline: 2px solid var(--focus-ink); outline-offset: 2px; }
button:hover { filter: brightness(1.12); }
.focus-main { aspect-ratio: auto; min-width: min(40cqw, 144px); padding: 0 12px; font-size: clamp(12px, 5.6cqw, 18px); font-weight: 650; white-space: nowrap; background: var(--focus-ink); color: var(--focus-contrast, #fff); }
small { color: var(--pn-widget-error-color); font-size: 11px; }
@container (max-width: 195px) {
  .focus-controls { gap: 3px; }
  .focus-main { padding: 0 6px; }
  .focus-main svg { display: none; }
  .focus-inner { padding-bottom: 15px; }
}
</style>
