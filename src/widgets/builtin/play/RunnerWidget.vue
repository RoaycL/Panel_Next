<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DinoArt from './DinoArt.vue'
import PlayFrame from './PlayFrame.vue'
import { advanceRun, beginRun, jump } from './logic'
import { usePlayActive } from './usePlayActive'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const active = usePlayActive(props)
const run = ref(beginRun())
const track = ref<HTMLButtonElement>()
const playing = ref(false)
let frame = 0
let last = 0

function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
}
function tick(time: number) {
  if (!active.value || !playing.value) return
  advanceRun(run.value, Math.max(0, Math.min((time - last) / 1000, .12)))
  last = time
  if (run.value.hit) pause()
  else frame = requestAnimationFrame(tick)
}
function act() {
  if (!active.value) return
  if (playing.value) {
    jump(run.value)
    return
  }
  if (run.value.hit) run.value = beginRun()
  track.value?.focus({ preventScroll: true })
  playing.value = true
  last = performance.now()
  frame = requestAnimationFrame(tick)
}
watch(active, (enabled) => {
  if (!enabled) pause()
}, { flush: 'sync' })
onUnmounted(pause)
</script>

<template>
  <PlayFrame type="core.runner" :expanded="expanded">
    <template #status>
      {{ t('playWidget.distance', { n: Math.floor(run.distance) }) }}
    </template>
    <button
      ref="track" type="button" class="track" :aria-label="t('playWidget.jump')"
      @click="act" @keydown.space.stop.prevent="!$event.repeat && act()" @keydown.up.stop.prevent="!$event.repeat && act()"
    >
      <svg viewBox="0 0 760 302" aria-hidden="true">
        <rect width="760" height="302" fill="#98e9fa" />
        <circle cx="586" cy="85" r="55" fill="#fff3a9" />
        <path d="M45 65h166q1-25-35-22-26-59-74-9-27-7-28 14-25-1-29 17M346 96h132q-2-22-32-20-16-41-53-11-8 11-26 12-20 5-21 19" fill="white" opacity=".85" />
        <path d="M0 183Q50 105 139 130T355 154T580 150T760 100V280H0" fill="#61c6ae" />
        <path d="M0 219Q150 157 330 209T610 194T760 180V280H0" fill="#289d8e" />
        <path d="M0 252h760v50H0Z" fill="#dc9958" />
        <path d="M0 252h760" stroke="#ffd77c" stroke-width="14" />
        <path d="M-48 278h856" stroke="#b97748" stroke-width="6" stroke-dasharray="22 26" :stroke-dashoffset="(run.distance * 18) % 48" />
        <ellipse cx="117" cy="246" :rx="Math.max(17, 45 - run.height / 5)" ry="6" fill="#71492740" />
        <DinoArt x="55" :y="145 - run.height" width="130" height="108" :stride="!run.height && Math.floor(run.distance / 2) % 2 === 1" />
        <g :transform="`translate(${run.x} 201)`">
          <path d="M0 44L5 13 16 0 34 7 47 44Z" fill="#53486c" />
          <path d="M1 37L5 14 16 0 34 7 23 22 21 37Z" fill="#a790be" />
          <path d="M5 14L16 0 34 7 22 12Z" fill="#ebd9dd" />
        </g>
      </svg>
      <strong v-if="!playing" aria-live="polite">{{ t(run.hit ? 'playWidget.end' : run.distance ? 'playWidget.resume' : 'playWidget.start') }}</strong>
    </button>
    <p>{{ t('playWidget.jump') }}</p>
    <div class="controls">
      <button type="button" class="primary" @click="act">
        {{ t(playing ? 'playWidget.run' : run.hit ? 'playWidget.again' : run.distance ? 'playWidget.resume' : 'playWidget.start') }}
      </button>
      <button v-if="playing" type="button" @click="pause">
        {{ t('playWidget.pause') }}
      </button>
    </div>
  </PlayFrame>
</template>

<style scoped>
button.track { position: relative; overflow: hidden; padding: 0; width: min(100%, 158cqh); aspect-ratio: 760 / 302; }
.track > svg { display: block; width: 100%; }
strong { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: .65em 1.3em; border-radius: 999px; background: #123e49dc; color: #fff; }
</style>
