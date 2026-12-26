<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { clock, sizeLabel, useLocalFile, useSave } from './localFiles'
import { recordStream, stopTracks, videoExtension } from './recording'
import ToolPanel from './ToolPanel.vue'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const save = useSave()
const { file, url, set } = useLocalFile()
const supported = window.isSecureContext && !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined'
const status = ref<'capture' | 'waiting' | 'active' | 'finishing' | 'ready'>('capture')
const live = shallowRef<MediaStream>()
const playback = shallowRef<HTMLVideoElement>()
const audio = ref(false)
const noAudio = ref(false)
const elapsed = ref(0)
const error = ref(supported ? '' : 'unsupported')
let timer: number | undefined
let pending = 0
let stop: (() => void) | undefined

async function start() {
  const id = ++pending
  status.value = 'waiting'
  error.value = ''
  noAudio.value = false
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: audio.value })
  }
  catch {
    if (pending === id) {
      status.value = 'capture'
      error.value = 'denied'
    }
    return
  }
  if (id !== pending || !props.expanded) {
    stopTracks(stream)
    return
  }
  try {
    const session = recordStream(stream)
    live.value = stream
    stop = session.stop
    noAudio.value = audio.value && !stream.getAudioTracks().length
    status.value = 'active'
    const since = Date.now()
    timer = window.setInterval(() => elapsed.value = (Date.now() - since) / 1000, 250)
    set(await session.result)
    elapsed.value = (Date.now() - since) / 1000
    status.value = 'ready'
  }
  catch {
    error.value = 'failed'
    status.value = 'capture'
  }
  finally {
    window.clearInterval(timer)
    stop = undefined
    live.value = undefined
  }
}

function finish() {
  playback.value?.pause()
  window.clearInterval(timer)
  if (status.value === 'waiting') {
    pending++
    status.value = 'capture'
  }
  if (stop) {
    status.value = 'finishing'
    stop()
  }
}

function clear() {
  set()
  status.value = 'capture'
  noAudio.value = false
  elapsed.value = 0
}

watch(() => props.expanded, (open) => {
  if (!open)
    finish()
}, { flush: 'sync' })
window.addEventListener('pagehide', finish)
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', finish)
  finish()
})
</script>

<template>
  <ToolPanel type="core.recorder" :expanded="expanded" :error="error && t(`mediaWidget.record.${error}`)">
    <div class="studio-box">
      <div class="stage monitor">
        <video v-if="live" :srcObject.prop="live" muted autoplay playsinline />
        <video v-else-if="url" ref="playback" :src="url" controls playsinline />
        <svg v-else viewBox="0 0 100 90" aria-hidden="true">
          <path d="M36 81h28M50 81V64" />
          <rect x="5" y="6" width="90" height="58" rx="10" />
          <circle cx="50" cy="35" r="11" fill="currentColor" />
        </svg>
      </div>
      <div class="row">
        <strong aria-live="polite">{{ t(`mediaWidget.record.${status}`) }}</strong>
        <span class="clock" :class="{ active: live }">{{ clock(elapsed) }}</span>
      </div>
    </div>
    <div class="studio-box">
      <p v-if="noAudio" class="muted">
        {{ t('mediaWidget.record.noAudio') }}
      </p>
      <template v-if="file">
        <strong>{{ videoExtension(file).toUpperCase() }} · {{ sizeLabel(file.size) }}</strong>
        <button class="primary" @click="save(`screen-${Date.now()}.${videoExtension(file)}`, file)">
          {{ t('mediaWidget.save') }}
        </button>
        <button @click="clear">
          {{ t('mediaWidget.clear') }}
        </button>
      </template>
      <template v-else>
        <p class="muted">
          {{ t('mediaWidget.record.hint') }}
        </p>
        <label class="check">
          <input v-model="audio" type="checkbox" :disabled="status !== 'capture' || !supported">
          {{ t('mediaWidget.record.audio') }}
        </label>
        <button v-if="status === 'capture'" class="primary" :disabled="!supported" @click="start">
          {{ t('mediaWidget.record.start') }}
        </button>
        <button v-else class="primary" :disabled="status === 'finishing'" @click="finish">
          {{ t(status === 'waiting' ? 'mediaWidget.cancel' : 'mediaWidget.record.stop') }}
        </button>
      </template>
    </div>
  </ToolPanel>
</template>

<style scoped>
.monitor { aspect-ratio: 16/9; min-height: 0; color: #fc628b; background: radial-gradient(circle at center, #482145, #1e142e); }
.monitor svg { width: 19%; fill: none; stroke: currentColor; stroke-width: 4; stroke-linecap: round; }
.clock { font-size: 22px; font-weight: 650; font-variant-numeric: tabular-nums; }
.active::before { content: ''; display: inline-block; margin-right: 8px; width: 10px; height: 10px; border-radius: 50%; background: #f44b76; }
</style>
