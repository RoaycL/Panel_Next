<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
const props = defineProps<{ expanded?: boolean }>()
const { locale, t } = useI18n()
const ctx = useWidgetContext()
const time = ref(new Date())
let timer: number | undefined
function sync() {
  window.clearTimeout(timer)
  if (document.hidden || ctx?.editMode) return
  time.value = new Date()
  const step = props.expanded ? 1000 : 60000
  timer = window.setTimeout(sync, step - time.value.getTime() % step)
}
watch(() => [props.expanded, ctx?.editMode], sync)
onMounted(() => { sync(); document.addEventListener('visibilitychange', sync) })
onUnmounted(() => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', sync) })
const digits = computed(() => [time.value.getHours(), time.value.getMinutes(), time.value.getSeconds()].slice(0, props.expanded ? 3 : 2).map(n => String(n).padStart(2, '0')))
const date = computed(() => time.value.toLocaleDateString(locale.value, { weekday: 'long', month: 'short', day: 'numeric' }))
</script>

<template>
  <section class="flip" :class="{ wide: expanded }" :aria-label="t('widgetLayout.types.core.flipclock')">
    <div role="timer" :aria-label="digits.join(':')">
      <span v-for="(digit, i) in digits" :key="i"><b :key="digit">{{ digit }}</b></span>
    </div>
    <small>{{ date }}</small>
  </section>
</template>

<style scoped>
.flip { container-type: size; display: grid; align-content: center; justify-items: center; gap: 6%; border-radius: var(--pn-radius-large,16px); color: white; background: #101113; text-shadow: none; }
.flip div { display: flex; gap: .1em; font: 700 min(33cqw,58cqh)/1.18 "Helvetica Neue",Arial,sans-serif; font-variant-numeric: tabular-nums; }
.wide div { font-size: min(22cqw,58cqh); }
span { position: relative; background: linear-gradient(#393a3f,#26272d 50%,#323339 50%,#24252b); border-radius: .11em; padding: 0 .11em; box-shadow: 0 3px 0 #050506; perspective: 400px; }
span::after { content: ""; position: absolute; top: 50%; left: 0; right: 0; height: max(1px,.022em); background: #101113; }
b { display: block; letter-spacing: -.04em; }
small { font-size: clamp(11px,5cqw,32px); font-weight: 520; color: #ffbc6f; }
@media (prefers-reduced-motion:no-preference) { b { animation: fold .32s ease-out; } }
@keyframes fold { from { opacity: .2; transform: rotateX(65deg); } }
</style>
