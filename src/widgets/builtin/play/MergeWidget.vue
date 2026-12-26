<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { deal, directions, gridHeight, gridWidth, hasMoves, slide, spawn, starBonus, starSlots } from './logic'
import type { Direction } from './logic'
import PlayFrame from './PlayFrame.vue'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const board = ref<HTMLElement>()
const cells = ref(deal())
const stars = ref<number[]>([])
const score = ref(0)
const gameOver = computed(() => !hasMoves(cells.value))
const reached = computed(() => stars.value.length === starSlots.length)
const hint = computed(() => t('playWidget.mergeHint', { bonus: starBonus }))
const arrows = { left: '←', up: '↑', down: '↓', right: '→' }
const colors = ['#ffffff28', '#e9dffe', '#8ef2db', '#ffd574', '#ff9b93', '#fc77b9', '#92d7ff', '#fff3b5']
let start: PointerEvent | undefined

function reset() {
  cells.value = deal()
  stars.value = []
  score.value = 0
  board.value?.focus()
}
function move(direction: Direction) {
  if (!props.expanded || gameOver.value) return
  const result = slide(cells.value, direction, stars.value)
  if (result.moved) {
    cells.value = spawn(result.cells)
    stars.value = result.stars
    score.value += result.points
  }
  board.value?.focus({ preventScroll: true })
}
function handleKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const direction = directions.find(d => `arrow${d}` === event.key.toLowerCase())
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  move(direction)
}
function begin(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  board.value?.setPointerCapture(event.pointerId)
  start = event
}
function swipe(event: PointerEvent) {
  if (start?.pointerId !== event.pointerId) return
  const dx = event.clientX - start.clientX
  const dy = event.clientY - start.clientY
  start = undefined
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return
  move(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up')
}
watch(board, el => el?.focus({ preventScroll: true }), { flush: 'post' })
</script>

<template>
  <PlayFrame type="core.merge" :expanded="expanded">
    <template #status>
      <span>{{ t('playWidget.score', { n: score }) }}</span>
      <span class="star-count" :class="{ reached }" aria-live="polite">
        {{ t('playWidget.stars', { n: stars.length }) }}
      </span>
    </template>
    <div class="arena" @keydown="handleKey">
      <div
        ref="board" tabindex="0" class="board" role="group" :aria-label="hint"
        :style="{ '--cols': gridWidth, '--rows': gridHeight }"
        @pointerdown="begin" @pointerup="swipe" @pointercancel="start = undefined"
      >
        <b
          v-for="(tile, i) in cells" :key="i" :class="{ target: starSlots.includes(i), lit: stars.includes(i) }"
          :style="{ background: colors[tile ? (Math.log2(tile) - 1) % 7 + 1 : 0] }"
        >
          <span :style="{ fontSize: tile >= 10000 ? '.5em' : tile >= 1000 ? '.65em' : undefined }">{{ tile || '' }}</span>
          <svg v-if="starSlots.includes(i)" viewBox="0 0 36 36" :class="{ badge: tile }" aria-hidden="true">
            <circle cx="18" cy="18" r="18" fill="#312759" />
            <path d="M18 3Q20 15 33 18Q20 20 18 33Q15 20 3 18Q15 15 18 3Z" stroke="#ffe477" stroke-width="2.5" />
          </svg>
        </b>
      </div>
      <div class="rail">
        <div class="controls">
          <button v-for="d in directions" :key="d" type="button" :disabled="gameOver" :aria-label="t(`playWidget.${d}`)" @click="move(d)">
            {{ arrows[d] }}
          </button>
          <button type="button" class="primary" @click="reset">
            {{ t(gameOver ? 'playWidget.again' : 'playWidget.reset') }}
          </button>
        </div>
        <p role="status">
          {{ gameOver ? t('playWidget.end') : reached ? t('playWidget.goal') : hint }}
        </p>
      </div>
    </div>
  </PlayFrame>
</template>

<style scoped>
.star-count { padding: .4em .8em; border-radius: 999px; background: #362761; color: #ffe477; font-size: .86em; }
.star-count.reached { background: #ffe477; color: #39255e; }
.arena, .rail { display: grid; width: 100%; justify-items: center; align-items: center; gap: clamp(9px, 2cqh, 18px); }
.board {
  width: min(90cqw, 72cqh, 610px);
  aspect-ratio: var(--cols) / var(--rows);
  box-sizing: border-box;
  display: grid;
  grid-template: repeat(var(--rows), minmax(0, 1fr)) / repeat(var(--cols), minmax(0, 1fr));
  background: radial-gradient(ellipse at 50% 50%, #8056af, transparent 62%), linear-gradient(135deg, #20204a, #3e2771);
  border-radius: .9em;
  box-shadow: 0 .18em #513584, 0 .4em 1.1em #36205633;
  gap: .28em;
  padding: .44em;
  margin-bottom: .16em;
  touch-action: none;
  user-select: none;
  font-size: min(6.9cqw, 5.6cqh, 46px);
  font-weight: 850;
}
b { position: relative; display: grid; place-items: center; border-radius: 27%; font-variant-numeric: tabular-nums; }
.target { outline: .055em dashed #ffe477; }
.target svg { position: absolute; width: 60%; fill: none; }
.target .badge { width: 39%; top: -10%; right: -10%; }
.lit { outline-style: solid; box-shadow: 0 0 .55em #ffe477; }
.lit svg { fill: #ffdb53; filter: drop-shadow(0 0 .13em #ffdc61); }
.rail p { font-size: .9em; max-width: 38em; text-wrap: balance; }
.controls button { padding-inline: .82em; }
@container (max-height: 480px) and (min-aspect-ratio: 3/2) {
  .arena { grid-template-columns: auto 1fr; }
  .board { width: min(49cqw, 83cqh); }
}
@container (max-width: 340px) {
  .controls button { padding-inline: .67em; }
}
</style>
