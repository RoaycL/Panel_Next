<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ strike?: number }>()
const id = useId()
</script>

<template>
  <svg viewBox="0 0 190 170" fill="none" stroke-linecap="round" aria-hidden="true">
    <defs>
      <radialGradient :id="id" cx=".38" cy=".16" r=".88">
        <stop stop-color="#ffe1a0" /><stop offset=".32" stop-color="#e89644" /><stop offset=".75" stop-color="#a64623" /><stop offset="1" stop-color="#572219" />
      </radialGradient>
    </defs>
    <ellipse cx="91" cy="149" rx="74" ry="10" fill="#963c22" opacity=".2" />
    <path d="M31 141q-21-24 13-23h94q34 0 13 24-65 22-120-1" fill="#9c2934" stroke="#6d1b2d" stroke-width="4" />
    <path d="M28 138q58 18 125-2" stroke="#fbb24d" stroke-width="4" />
    <path d="M24 110C10 54 82 33 127 54c45 18 53 65 14 76-46 15-110 13-117-20Z" :fill="`url(#${id})`" stroke="#733220" stroke-width="3" />
    <path d="M52 73q24-23 63-12" stroke="#fff0b0" stroke-width="6" />
    <path d="M34 104c22 15 65 2 68-8 5-11-19-13-25-2" stroke="#ffbd70" stroke-width="10" />
    <path d="M33 101c22 15 66 2 69-8 5-11-19-13-25-2" stroke="#502116" stroke-width="9" />
    <path d="M49 117q29 9 59-13m-34 19q24-2 31-9m25-50q32 17 15 47" stroke="#f29544" stroke-width="2" />
    <circle cx="126" cy="86" r="14" fill="#873c22" stroke="#ffc275" stroke-width="3" />
    <circle cx="126" cy="86" r="8" fill="#f69b4b" />
    <circle cx="128" cy="84" r="4" fill="#5e2815" />
    <g :key="strike" :class="{ hit: strike }">
      <path d="M88 21h86" stroke="#763623" stroke-width="13" />
      <path d="M88 19h84" stroke="#d77b46" stroke-width="6" />
      <path d="M96 15v11m5-11v11m5-11v11" stroke="#ffca64" stroke-width="3" />
      <circle cx="71" cy="21" r="20" :fill="`url(#${id})`" stroke="#7c3720" stroke-width="3" />
      <path d="M59 15q2-6 10-7" stroke="#fff2af" stroke-width="4" />
    </g>
  </svg>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .hit { transform-origin: 150px 26px; animation: knock .21s ease-out; }
  @keyframes knock { 16% { transform: rotate(-13deg); } 71% { transform: rotate(3deg); } }
}
</style>
