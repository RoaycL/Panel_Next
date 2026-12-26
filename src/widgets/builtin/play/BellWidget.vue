<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../../context'
import { useStoredWidgetValue } from '../useStoredWidgetValue'
import BellArt from './BellArt.vue'
import PlayPreview from './PlayPreview.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const { value: count, status, change, saveNow } = useStoredWidgetValue<number>('taps', 0, (n): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
const sound = ref(false)
const failed = ref(false)
const strike = ref(0)
let audio: AudioContext | undefined
let release: number | undefined

function silence() {
  window.clearTimeout(release)
  void audio?.close()
  audio = undefined
}
function unavailable() {
  sound.value = false
  failed.value = true
  silence()
}

// A brief, damped wooden impact. Create the audio graph only for an audible tap.
function knock() {
  try {
    const output = audio ??= new AudioContext()
    if (output.state === 'suspended') void output.resume().catch(unavailable)
    const buffer = output.createBuffer(1, Math.floor(output.sampleRate * 0.2), output.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const time = i / output.sampleRate
      const body = .34 * Math.sin(4530 * time) + .16 * Math.sin(11710 * time)
      samples[i] = body * Math.exp(-36 * time) + (Math.random() - .5) * Math.exp(-420 * time)
    }
    const hit = output.createBufferSource()
    hit.buffer = buffer
    hit.connect(output.destination)
    hit.start()
    window.clearTimeout(release)
    release = window.setTimeout(silence, 2500)
  }
  catch {
    unavailable()
  }
}
function tap() {
  if (context?.editMode || document.hidden) return
  change(latest => latest + 1)
  strike.value++
  if (sound.value) knock()
}
function reset() {
  change(() => 0)
  void saveNow()
}
function toggle() {
  failed.value = false
  sound.value = !sound.value
  if (!sound.value) silence()
}
function onVisibility() {
  if (document.hidden) silence()
}
watch(() => context?.editMode, silence)
onMounted(() => document.addEventListener('visibilitychange', onVisibility))
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  silence()
})
</script>

<template>
  <PlayPreview type="core.bell" :class="{ expanded }">
    <div class="actions" data-no-drag>
      <b aria-live="polite">{{ t('playWidget.count', { n: count }) }}</b>
      <button type="button" :aria-pressed="sound" :aria-label="t('playWidget.sound')" :disabled="context?.editMode" @click.stop="toggle">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 9h4l5-5v16l-5-5H3Z" />
          <path v-if="sound" d="M16 8q4 4 0 8m3-12q7 8 0 16" />
          <path v-else d="M16 9l6 6m-6 0 6-6" />
        </svg>
        {{ t(sound ? 'playWidget.sound' : 'playWidget.silent') }}
      </button>
      <button v-if="expanded" type="button" :disabled="context?.editMode" @click.stop="reset">
        {{ t('playWidget.reset') }}
      </button>
      <small v-if="status === 'error' || failed" role="alert">{{ t(failed ? 'playWidget.soundError' : 'playWidget.unsaved') }}</small>
    </div>
    <template #art>
      <button class="wood" type="button" data-no-drag :disabled="context?.editMode" :aria-label="t('playWidget.tap')" @click.stop="tap" @keydown.space.stop @keydown.enter.stop>
        <BellArt :strike="strike" />
      </button>
    </template>
  </PlayPreview>
</template>

<style scoped>
.actions { display: flex; align-items: center; flex-wrap: wrap; gap: .45em; font-size: clamp(11px, 4.5cqw, 22px); }
b { flex-basis: 100%; font-size: 1.08em; }
button { font: inherit; border: none; color: inherit; cursor: pointer; padding: 0; touch-action: manipulation; }
.actions button { display: flex; align-items: center; gap: .35em; background: #fff7; padding: .45em .8em; border-radius: 999px; }
.actions svg { width: 1.1em; }
.wood { width: 100%; height: 100%; position: relative; background: none; border-radius: 50%; }
.wood svg { width: 100%; height: 100%; }
.wood:active { transform: scale(.95); }
button:focus-visible { outline: 3px solid var(--play-accent); }
.expanded :deep(.caption strong) { font-size: min(7cqw, 11cqh); }
.expanded :deep(.caption span) { font-size: min(4.7cqw, 6cqh); }
@container (max-width: 275px) {
  .actions { gap: .25em; }
}
@container (max-aspect-ratio: 1/1) {
  .expanded :deep(.caption) { width: 90%; left: 5%; top: 72%; justify-items: center; }
  .expanded :deep(.artwork) { top: 28%; width: min(76cqw, 46cqh); right: 50%; transform: translate(50%, -50%); }
  .actions { justify-content: center; text-align: center; }
}
</style>
