<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PlayFrame from './PlayFrame.vue'
import { shuffle } from './logic'
import { usePlayActive } from './usePlayActive'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const active = usePlayActive(props)
const games = ['pairs', 'reaction'] as const
const game = ref<typeof games[number]>('pairs')
const symbols = ['A', 'B', 'C', 'D', 'E', 'F']
const colors = ['#614abb', '#bd306a', '#106b74', '#984b19', '#2765ab', '#3c6821']
const deck = ref<number[]>([])
const open = ref<number[]>([])
const matched = ref<number[]>([])
const moves = ref(0)
const phase = ref<'start' | 'wait' | 'now' | 'early' | 'done'>('start')
const ms = ref(0)
const best = ref(0)
let timer: number | undefined
let readyAt = 0

function reset() {
  window.clearTimeout(timer)
  open.value = []
  matched.value = []
  moves.value = 0
  phase.value = 'start'
  deck.value = shuffle(Array.from({ length: symbols.length * 2 }, (_, i) => i % symbols.length))
}
function flip(index: number) {
  if (!active.value || open.value.length >= 2 || matched.value.includes(index) || open.value.includes(index)) return
  open.value.push(index)
  if (open.value.length < 2) return
  moves.value++
  if (deck.value[open.value[0]] === deck.value[index]) {
    matched.value.push(...open.value)
    open.value = []
  }
  else {
    timer = window.setTimeout(() => { open.value = [] }, 700)
  }
}
function react() {
  if (!active.value) return
  if (phase.value === 'wait') {
    window.clearTimeout(timer)
    phase.value = 'early'
  }
  else if (phase.value === 'now') {
    ms.value = Math.round(performance.now() - readyAt)
    best.value = best.value ? Math.min(best.value, ms.value) : ms.value
    phase.value = 'done'
  }
  else {
    phase.value = 'wait'
    timer = window.setTimeout(() => {
      readyAt = performance.now()
      phase.value = 'now'
    }, 1100 + Math.random() * 2300)
  }
}
watch(game, reset)
watch(active, (enabled) => {
  if (enabled && !deck.value.length) reset()
  if (enabled) return
  window.clearTimeout(timer)
  open.value = []
  phase.value = 'start'
}, { flush: 'sync' })
onUnmounted(() => window.clearTimeout(timer))
</script>

<template>
  <PlayFrame type="core.arcade" :expanded="expanded">
    <template #status>
      <div class="controls">
        <button v-for="id in games" :key="id" type="button" :aria-pressed="game === id" @click="game = id">
          {{ t(`playWidget.${id}`) }}
        </button>
      </div>
    </template>
    <template v-if="game === 'pairs'">
      <p role="status">
        {{ t(matched.length === 12 ? 'playWidget.done' : 'playWidget.pairsHint') }}
      </p>
      <div class="deck">
        <button
          v-for="(card, i) in deck" :key="i" type="button" :disabled="matched.includes(i)"
          :aria-label="matched.includes(i) || open.includes(i) ? symbols[card] : t('playWidget.flip', { n: i + 1 })"
          :style="{ backgroundColor: matched.includes(i) || open.includes(i) ? colors[card] : undefined }" @click="flip(i)"
        >
          {{ matched.includes(i) || open.includes(i) ? symbols[card] : '?' }}
        </button>
      </div>
      <div class="controls">
        {{ t('playWidget.moves', { n: moves }) }}
        <button type="button" @click="reset">
          {{ t('playWidget.again') }}
        </button>
      </div>
    </template>
    <template v-else>
      <p>{{ t('playWidget.reactionHint') }}</p>
      <button type="button" class="signal" :class="phase" @click="react">
        <span v-if="phase === 'done'">{{ ms }} ms<br>{{ t('playWidget.again') }}</span>
        <span v-else>{{ t(`playWidget.${phase}`) }}</span>
      </button>
      <strong v-if="best">{{ t('playWidget.best', { n: best }) }}</strong>
    </template>
  </PlayFrame>
</template>

<style scoped>
.deck { display: grid; grid-template-columns: repeat(4, 1fr); width: min(92cqw, 73cqh, 610px); gap: min(2cqw, 1.6cqh); }
.deck button { aspect-ratio: 1.1; border-radius: 18%; padding: 0; background: #33295f; color: white; box-shadow: inset 0 -5px #0002; font-size: min(9cqw, 6cqh); }
button.signal { width: min(85cqw, 680px); height: 46cqh; background: #3f326f; color: white; font-size: min(7cqw, 6cqh); }
.signal.wait { background: #ab3248; }
.signal.now { background: #12764c; }
</style>
