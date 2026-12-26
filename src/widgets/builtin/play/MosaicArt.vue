<script setup lang="ts">
import { computed } from 'vue'
import { mosaic } from './portrait'
import type { PatternStyle } from './portrait'

const props = withDefaults(defineProps<{ seed?: string, pattern?: PatternStyle }>(), { seed: 'Bloom', pattern: 'petals' })
const drawing = computed(() => mosaic(props.seed))
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">
    <rect width="200" height="200" :fill="drawing.background" />
    <g v-for="(cell, i) in drawing.cells" :key="i" :fill="cell.color" :transform="`translate(${cell.x} ${cell.y}) rotate(${cell.angle})`">
      <circle v-if="pattern === 'dots' || (pattern === 'petals' && (cell.x === 100 || cell.y === 100))" :r="cell.size" />
      <rect v-else-if="pattern === 'tiles'" :x="-cell.size" :y="-cell.size" :width="cell.size * 2" :height="cell.size * 2" rx="3" />
      <path v-else d="M-12-12Q12-12 12 12Q-12 12-12-12" :transform="`scale(${cell.size / 12})`" />
    </g>
  </svg>
</template>
