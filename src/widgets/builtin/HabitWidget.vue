<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext, useWidgetStorage } from '../context'
import { localDay, markDay, readDays, recentDays, streak } from './habit'

const props = defineProps<{ title: string, expanded?: boolean }>()
const { locale, t } = useI18n()
const context = useWidgetContext()
const storage = useWidgetStorage()
const key = 'habit.v1'
const days = shallowRef(new Set<number>())
const today = ref(localDay(new Date()))
const saving = ref(false)
const failed = ref(false)
const heading = computed(() => props.title?.trim() || t('habitWidget.title'))
const completed = computed(() => days.value.has(today.value))
const run = computed(() => streak(days.value, today.value))
const week = computed(() => recentDays(today.value, locale.value, props.expanded === true).map(item => {
  const checked = days.value.has(item.day)
  const action = t(checked ? 'habitWidget.undoDate' : 'habitWidget.markDate', { date: item.label })
  return { ...item, checked, action }
}))
const total = computed(() => week.value.filter(day => day.checked).length)
let midnight: number | undefined
let unsubscribe: (() => void) | undefined

function restore() {
  try {
    days.value = readDays(storage.read(key))
    failed.value = false
  }
  catch {
    failed.value = true
  }
}

function refreshDate() {
  window.clearTimeout(midnight)
  if (document.hidden) return
  const now = new Date()
  today.value = localDay(now)
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  midnight = window.setTimeout(refreshDate, next.getTime() - now.getTime())
}

async function toggle(day: number) {
  if (context?.editMode || saving.value) return
  refreshDate()
  saving.value = true
  try {
    // Apply the intended selection to the freshest local copy so a delayed
    // storage event from another tab cannot undo an unrelated check-in.
    const latest = readDays(storage.read(key))
    const next = markDay(latest, today.value, day, !days.value.has(day))
    if (next === latest) return
    const saved = await storage.write(key, [...next])
    restore()
    if (!saved) failed.value = true
  }
  catch {
    failed.value = true
  }
  finally {
    saving.value = false
  }
}

onMounted(() => {
  restore()
  refreshDate()
  unsubscribe = storage.subscribe(key, restore)
  document.addEventListener('visibilitychange', refreshDate)
})
onUnmounted(() => {
  window.clearTimeout(midnight)
  unsubscribe?.()
  document.removeEventListener('visibilitychange', refreshDate)
})
</script>

<template>
  <section class="habit-card" :class="{ 'is-dark': context?.resolvedMode === 'dark', 'is-expanded': expanded }" :aria-label="heading">
    <div class="habit-inner">
      <header>
        <strong :title="heading">{{ heading }}</strong>
        <span :aria-label="t('habitWidget.week', { count: total })" :title="t('habitWidget.week', { count: total })">{{ total }} / 7</span>
      </header>
      <div class="habit-summary">
        <div class="habit-streak" role="status">
          <strong>{{ run }}</strong><span>{{ t('habitWidget.streak') }}</span>
        </div>
        <button
          class="habit-today" type="button" data-no-drag :aria-pressed="completed" :title="week[6].action"
          :disabled="saving || context?.editMode" @click.stop="toggle(today)"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path :d="completed ? 'M4 10l4 4 8-8' : 'M4 10h12M10 4v12'" /></svg>
          {{ t(completed ? 'habitWidget.checked' : 'habitWidget.check') }}
        </button>
      </div>
      <div class="habit-days" data-no-drag>
        <button
          v-for="item in week" :key="item.day"
          type="button" :aria-label="item.action" :title="item.action"
          :aria-current="item.day === today ? 'date' : undefined"
          :aria-pressed="item.checked" :disabled="saving || context?.editMode"
          @click.stop="toggle(item.day)"
        >
          <span>{{ item.weekday }}</span>
          <b>{{ item.date }}</b>
        </button>
      </div>
      <small v-if="failed" role="alert">{{ t('habitWidget.failed') }}</small>
      <small v-else-if="expanded">{{ t('habitWidget.hint') }}</small>
    </div>
  </section>
</template>

<style scoped>
.habit-card {
  --ink: var(--pn-color-accent, #168756);
  --soft: color-mix(in srgb, currentColor 9%, transparent);
  --muted: var(--pn-widget-muted-text, currentColor);
  display: grid;
  place-items: center;
  container-type: size;
  padding: 9px 10px 29px;
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  color: var(--pn-widget-text-color);
  background: radial-gradient(ellipse at 10% 0%, color-mix(in srgb, var(--ink) 12%, transparent), transparent 68%), var(--pn-widget-background);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  font-variant-numeric: tabular-nums;
  text-shadow: none;
}
.is-dark { --contrast: #14231f; }
.habit-inner { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; width: min(100%, 620px); gap: clamp(4px, 4cqh, 32px); line-height: 1.1; }
header, .habit-summary { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
header strong { overflow: hidden; font-size: clamp(12px, 6cqw, 23px); text-overflow: ellipsis; white-space: nowrap; }
header span { flex: none; color: var(--muted); font-size: clamp(10px, 5cqw, 16px); }
.habit-streak { display: flex; align-items: baseline; gap: 5px; }
.habit-streak strong { font-size: min(18cqw, 30cqh, 96px); font-weight: 650; line-height: 1; letter-spacing: -.04em; }
.habit-streak span, small { font-size: clamp(10px, 4.8cqw, 16px); color: var(--muted); }
button { border: 0; padding: 0; cursor: pointer; background: transparent; color: inherit; font: inherit; }
button:disabled { cursor: default; }
button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
button:hover:not(:disabled) { filter: brightness(1.12); }
.habit-today { display: flex; align-items: center; justify-content: center; gap: 4px; flex: none; min-height: 30px; padding: .72em .95em; border-radius: 99px; color: var(--contrast, white); background: var(--ink); font-size: clamp(11px, 5.5cqw, 18px); font-weight: 600; }
.habit-today[aria-pressed=true] { color: inherit; background: color-mix(in srgb, var(--ink) 18%, transparent); }
.habit-today svg { width: 1em; height: 1em; fill: none; stroke: currentColor; stroke-width: 2.25; stroke-linecap: round; stroke-linejoin: round; }
.habit-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(2px, 1.2cqw, 12px); }
.habit-days button { display: grid; justify-items: center; gap: clamp(4px, 3cqh, 12px); border-radius: 6px; font-size: clamp(10px, 4.8cqw, 16px); }
.habit-days span { color: var(--muted); }
.habit-days b { display: grid; place-items: center; width: 100%; height: clamp(22px, 13cqw, 62px); border-radius: clamp(5px, 3cqw, 16px); background: var(--soft); font-weight: 550; }
.habit-days [aria-current=date] b { box-shadow: inset 0 0 0 1.5px var(--ink); }
.habit-days [aria-pressed=true] b { color: var(--contrast, white); background: var(--ink); text-decoration: underline; text-underline-offset: 2px; }
small { text-align: center; line-height: 1.45; }
small[role=alert] { color: var(--pn-widget-error-color); }
.is-expanded { padding: 20px; }
@container (max-width: 250px) {
  .habit-streak { flex-direction: column; gap: 2px; }
  .habit-today { padding: .6em; }
}
@container (max-height: 150px) {
  .habit-streak strong { font-size: min(17cqw, 24cqh); }
  .habit-days b { height: clamp(22px, 13cqw, 24cqh); }
  .habit-days button { font-size: min(11cqh, 13px); }
  .habit-today { font-size: clamp(11px, 5.5cqw, 14px); }
}
@container (max-width: 180px) {
  .habit-today svg { display: none; }
  .habit-today { font-size: 10px; }
  .habit-inner { gap: 4px; }
}
</style>
