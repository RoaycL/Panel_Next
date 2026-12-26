<script setup lang="ts">
import { useId } from 'vue'
withDefaults(defineProps<{ percent?: number }>(), { percent: 62 })
const id = useId()
</script>

<template>
  <svg class="glass" viewBox="0 0 116 144" aria-hidden="true">
    <defs>
      <linearGradient :id="`${id }g`">
        <stop stop-color="#fff" stop-opacity=".9" />
        <stop offset=".27" stop-color="#fff" stop-opacity=".2" />
        <stop offset=".79" stop-color="#62d1ef" stop-opacity=".15" />
        <stop offset="1" stop-color="#fff" stop-opacity=".86" />
      </linearGradient>
      <linearGradient :id="`${id }w`" x2=".3" y2="1">
        <stop stop-color="#5bf1f6" />
        <stop offset="1" stop-color="#207ffe" />
      </linearGradient>
      <clipPath :id="`${id }c`">
        <path d="M15 17Q57 24 101 17L91 117Q90 128 81 129Q58 133 35 129Q26 128 25 117Z" />
      </clipPath>
    </defs>
    <ellipse cx="58" cy="135" rx="39" ry="5" fill="#0081ca" fill-opacity=".19" />
    <path d="M13 16Q58 2 103 16L93 120Q92 132 82 133Q58 137 34 133Q24 132 23 120Z" :fill="`url(#${id}g)`" stroke="#fff" stroke-width="2.5" />
    <g :clip-path="`url(#${id}c)`">
      <g v-if="percent > 0" class="water" :style="{ transform: `translateY(${130 - 1.08 * percent}px)` }">
        <path d="M0 0Q33 -12 60 0T116 0V158H0Z" fill="#25b6ed" />
        <path d="M0 3Q33 14 61 3T116 3V158H0Z" :fill="`url(#${id}w)`" />
        <g fill="#fff" fill-opacity=".68">
          <circle cx="41" cy="29" r="2.7" /><circle cx="72" cy="19" r="2" /><circle cx="62" cy="63" r="3.3" />
          <circle cx="46" cy="79" r="2" /><circle cx="55" cy="50" r="1.5" />
        </g>
      </g>
      <path d="M22 18L34 133" stroke="#fff" stroke-opacity=".53" stroke-width="6" />
      <path d="M88 22L78 130" stroke="#fff" stroke-opacity=".24" stroke-width="10" />
      <path d="M89 41H77M87 61H81M85 81H73M83 101H77" fill="none" stroke="white" stroke-linecap="round" stroke-width="2.6" />
    </g>
    <ellipse cx="58" cy="16" rx="45" ry="7.5" fill="#fff" fill-opacity=".4" stroke="white" stroke-width="2" />
    <g fill="none" stroke="white" stroke-width="3" stroke-linecap="round">
      <path d="M16 86v14m-6-7h12M103 3v12m-5-6h10" />
    </g>
  </svg>
</template>

<style scoped>
.glass { display: block; overflow: visible; filter: drop-shadow(0 4px 7px #16699b22); }
@media (prefers-reduced-motion: no-preference) { .water { transition: transform .45s ease-out; } }
</style>
