<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ fraction: number }>()
const angle = computed(() => -125 + 250 * Math.min(1, Math.max(0, props.fraction)))
</script>

<template>
  <svg viewBox="0 0 136 119" fill="none" aria-hidden="true">
    <path d="M25 98A53 53 0 1 1 111 98" stroke="#7da8e02d" stroke-width="14" stroke-linecap="round" />
    <path d="M25 98A53 53 0 1 1 111 98" stroke="currentColor" stroke-width="6" pathLength="100" :stroke-dasharray="`${fraction * 100} 100`" />
    <path
      v-for="i in 31" :key="i" :transform="`rotate(${-125 + (i - 1) * 250 / 30} 68 67)`"
      :d="i % 5 === 1 ? 'M68 4v9' : 'M68 5v4'" :stroke="i < 26 ? 'currentColor' : '#bdacff'" stroke-width="1.9"
    />
    <path :transform="`rotate(${angle} 68 67)`" d="M63 67l5-42 5 42z" fill="currentColor" />
    <circle cx="68" cy="67" r="8" stroke="currentColor" stroke-width="3" fill="#16293e" />
    <path d="M57 94h22m-15-6 4 6 4-6m-4-9v13" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
</template>
