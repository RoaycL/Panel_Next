<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { audioBudgetMiB, audioClip, audioMemoryMiB, supportsCapture, validRange, videoClip } from './clips'
import FilePicker from './FilePicker.vue'
import { clock, fileStem, sizeLabel, useLocalFile, useSave } from './localFiles'
import { videoExtension } from './recording'
import ToolPanel from './ToolPanel.vue'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const save = useSave()
const { url: source, set: setSource } = useLocalFile()
const { file: output, url, set } = useLocalFile()
const input = shallowRef<File>()
const player = shallowRef<HTMLMediaElement>()
const playback = shallowRef<HTMLMediaElement>()
const modes = ['audio', 'video'] as const
const mode = ref<typeof modes[number]>('audio')
const video = computed(() => mode.value === 'video')
const unavailable = computed(() => video.value && !supportsCapture())
const duration = ref(0)
const start = ref(0)
const end = ref(0)
const error = ref('')
const estimate = computed(() => {
  if (video.value || !input.value || !validRange(start.value, end.value, duration.value))
    return 0
  return audioMemoryMiB(input.value.size, duration.value, end.value - start.value)
})
const overBudget = computed(() => estimate.value > audioBudgetMiB)
const busy = ref(false)
const preview = ref(false)
const progress = ref(0)
const segment = ref({ start: 0, end: 0 })
const name = computed(() => {
  if (!input.value || !output.value)
    return ''
  const ext = video.value ? videoExtension(output.value) : 'wav'
  return `${fileStem(input.value)}-clip.${ext}`
})
let exportJob: AbortController | undefined
let previewTimer: number | undefined

function stopPreview() {
  preview.value = false
  window.clearInterval(previewTimer)
  player.value?.pause()
}
function cancel() {
  playback.value?.pause()
  exportJob?.abort()
  stopPreview()
}
function onHidden() {
  if (document.hidden)
    cancel()
}
watch(() => props.expanded, (open) => {
  if (!open)
    cancel()
}, { flush: 'sync' })
watch([start, end], () => {
  stopPreview()
  error.value = ''
}, { flush: 'sync' })
document.addEventListener('visibilitychange', onHidden)
watch(output, () => playback.value?.pause(), { flush: 'sync' })
window.addEventListener('pagehide', cancel)
onBeforeUnmount(() => {
  cancel()
  document.removeEventListener('visibilitychange', onHidden)
  window.removeEventListener('pagehide', cancel)
})

function clear() {
  stopPreview()
  set()
  setSource()
  input.value = undefined
  duration.value = end.value = start.value = 0
  error.value = ''
}
function select(tab: typeof mode.value) {
  if (tab !== mode.value) {
    clear()
    mode.value = tab
  }
}
function setDuration(n: number) {
  if (n < 0.001) {
    error.value = 'unsupported'
    return
  }
  duration.value = end.value = Math.floor(n * 1000) / 1000
}
function metadata(event: Event) {
  const el = player.value
  if (!el || el !== event.currentTarget || el.readyState < 1 || !props.expanded)
    return
  if (el.duration === Infinity) {
    // Some recordings lack duration metadata. Seek to the end to resolve it.
    if (!el.seeking)
      el.currentTime = 1e10
  }
  else if (Number.isFinite(el.duration) && el.duration > 0 && (!(el instanceof HTMLVideoElement) || el.videoWidth)) {
    if (el.currentTime >= el.duration)
      el.currentTime = 0
    if (!duration.value)
      setDuration(el.duration)
  }
  else {
    error.value = 'unsupported'
  }
}
function choose([file]: File[]) {
  clear()
  if (video.value && !['video/webm', 'video/mp4', 'video/ogg', 'video/quicktime', 'video/x-matroska'].includes(file.type.split(';')[0])) {
    error.value = 'unsupported'
    return
  }
  input.value = file
  setSource(file)
}

function seekMark(first: boolean) {
  if (!player.value)
    return
  const time = Math.min(duration.value, Math.round(player.value.currentTime * 1000) / 1000)
  if (first)
    start.value = time
  else
    end.value = time
}
function valid() {
  error.value = validRange(start.value, end.value, duration.value) ? '' : 'range'
  return !error.value
}
function play() {
  if (preview.value) {
    stopPreview()
    return
  }
  const el = player.value
  if (!el || !valid())
    return
  el.currentTime = start.value
  preview.value = true
  previewTimer = window.setInterval(() => {
    if (el.currentTime >= end.value || el.paused)
      stopPreview()
  }, 25)
  el.play().catch(() => {
    stopPreview()
    error.value = 'unsupported'
  })
}
async function create() {
  if (!input.value || busy.value || overBudget.value || !valid())
    return
  stopPreview()
  playback.value?.pause()
  busy.value = true
  progress.value = 0
  exportJob = new AbortController()
  const { signal } = exportJob
  try {
    let file: Blob
    if (video.value && player.value instanceof HTMLVideoElement) {
      const last = end.value === duration.value && Number.isFinite(player.value.duration) ? player.value.duration : end.value
      file = await videoClip(player.value, start.value, last, signal, n => progress.value = n)
    }
    else if (!video.value) {
      file = await audioClip(input.value, duration.value, start.value, end.value, signal)
    }
    else {
      throw new Error('Missing media')
    }
    signal.throwIfAborted()
    set(file)
    segment.value = { start: start.value, end: end.value }
  }
  catch (err) {
    error.value = signal.aborted ? 'cancelled' : err instanceof RangeError ? 'tooLarge' : 'failed'
  }
  finally {
    exportJob = undefined
    busy.value = false
  }
}
</script>

<template>
  <ToolPanel type="core.media" :expanded="expanded" :error="unavailable ? t('mediaWidget.clip.unavailable') : error && t(`mediaWidget.clip.${error}`)">
    <div class="studio-box">
      <div class="tabs">
        <button v-for="tab in modes" :key="tab" :aria-pressed="mode === tab" :disabled="busy" @click="select(tab)">
          {{ t(`mediaWidget.clip.${tab}`) }}
        </button>
      </div>
      <small>{{ t(`mediaWidget.clip.${mode}Hint`) }}</small>
      <div v-if="source" class="stage">
        <video
          v-if="video" ref="player" :src="source" :controls="!busy" playsinline
          @loadedmetadata="metadata" @durationchange="metadata" @error="error = 'unsupported'"
        />
        <audio
          v-else ref="player" :src="source" preload="metadata" :controls="!busy"
          @loadedmetadata="metadata" @durationchange="metadata" @error="error = 'unsupported'"
        />
      </div>
      <div v-if="input">
        <div class="file-name">
          {{ input.name }}
        </div>
        <small>{{ sizeLabel(input.size) }} · {{ t('mediaWidget.clip.duration', { time: clock(duration) }) }}</small>
      </div>
      <div :class="input ? 'row' : 'stage'">
        <FilePicker
          :class="{ primary: !input }" :accept="video ? 'video/*' : 'audio/*'"
          :disabled="busy || unavailable" @pick="choose"
        >
          {{ t(input ? 'mediaWidget.replace' : 'mediaWidget.choose') }}
        </FilePicker>
        <button v-if="input" :disabled="busy" @click="clear">
          {{ t('mediaWidget.clear') }}
        </button>
      </div>
    </div>
    <div class="studio-box">
      <div class="row">
        <label>
          {{ t('mediaWidget.clip.start') }}
          <input v-model.number="start" type="number" step="0.001" min="0" :max="duration" :disabled="!duration || busy">
          <button :disabled="!duration || busy" @click="seekMark(true)">{{ t('mediaWidget.clip.fromHere') }}</button>
        </label>
        <label>
          {{ t('mediaWidget.clip.end') }}
          <input v-model.number="end" type="number" step="0.001" min="0" :max="duration" :disabled="!duration || busy">
          <button :disabled="!duration || busy" @click="seekMark(false)">{{ t('mediaWidget.clip.toHere') }}</button>
        </label>
      </div>
      <button :disabled="!duration || busy" @click="play">
        {{ t(preview ? 'mediaWidget.clip.pause' : video ? 'mediaWidget.clip.watch' : 'mediaWidget.clip.play') }}
      </button>
      <small v-if="estimate" :class="{ warning: overBudget }" aria-live="polite">
        {{ t('mediaWidget.clip.estimate', { size: estimate, limit: audioBudgetMiB }) }}
        {{ overBudget ? t('mediaWidget.clip.tooLarge') : '' }}
      </small>
      <template v-if="busy">
        <progress v-if="video" :value="progress" max="100" />
        <progress v-else />
        <button @click="cancel">
          {{ t('mediaWidget.cancel') }} · {{ video ? `${progress}%` : t('mediaWidget.working') }}
        </button>
      </template>
      <button v-else class="primary" :disabled="!duration || overBudget" @click="create">
        {{ t(video ? 'mediaWidget.clip.export' : 'mediaWidget.clip.wav') }}
      </button>
      <div v-if="output" class="result">
        <strong>{{ t('mediaWidget.result') }} · {{ sizeLabel(output.size) }}</strong>
        <small>{{ t('mediaWidget.clip.segment', segment) }}</small>
        {{ name }}
        <video v-if="video" ref="playback" :src="url" controls playsinline />
        <audio v-else ref="playback" :src="url" controls />
        <button class="primary" @click="save(name, output)">
          {{ t('mediaWidget.save') }}
        </button>
      </div>
    </div>
  </ToolPanel>
</template>

<style scoped>
.studio-box .warning { background: #fee2e2; color: #8b1931; padding: 10px; border-radius: 10px; }
progress { width: 100%; accent-color: var(--accent); }
.stage audio { width: 94%; }
.result video { max-height: 200px; }
</style>
