<script setup lang="ts">
defineProps<{ stride?: boolean }>()
</script>

<template>
  <svg viewBox="0 0 168 140" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <path d="M43 83Q32 55 49 58l14 10Q42 36 67 42l9 6Q61 19 80 25l12 8Q92 4 110 18l14 12" fill="#ffbd38" stroke="#cb7131" stroke-width="4" />
    <g fill="#24b881" stroke="#125567" stroke-width="5">
      <path :d="stride ? 'M70 96l-7 26 17 7q7-2 0-11l9-14' : 'M69 96l-17 17q-4 7 7 15l12-3-3-8 22-8'" />
      <path d="M13 77Q27 98 45 85C73 55 64 23 112 23q24 0 30 21 19 3 15 25-3 17-38 15-19 1-13 10c-8 21-40 25-64 12Q22 102 13 77Z" fill="#42d999" />
      <path :d="stride ? 'M80 103l-1 20q0 8 9 8h16q5-6-9-11l3-14' : 'M82 105l22 14q9 5 14-9l-5-6-7 4-12-11'" />
      <path d="M94 84q7 15 20 6" stroke-width="10" />
      <path d="M94 84q7 15 20 6" stroke="#44dfa2" stroke-width="5" />
    </g>
    <path d="M66 99q10-22 25-16l-8 17q-9 6-17-1" fill="#f4ed92" />
    <path d="M76 62q-20-16-43-9l11 7-20 6q13 6 44 2" fill="#f56542" />
    <path d="M70 65q7 12 35 17" stroke="#be323a" stroke-width="10" />
    <path d="M70 62q7 13 36 17" stroke="#fa5341" stroke-width="8" />
    <ellipse cx="110" cy="49" rx="7" ry="10" fill="#0a354c" />
    <circle cx="112" cy="46" r="2.7" fill="#fff" />
    <path d="M143 56h1m-9 0h1" stroke="#176055" stroke-width="4" />
    <path d="M113 65q11 9 34 4" stroke="#125567" stroke-width="3.5" />
    <path d="M125 72l4 6 5-6" fill="#fff" />
    <ellipse cx="96" cy="62" rx="9" ry="4.5" fill="#ff9a83" />
    <path d="M77 48q10-16 23-17" stroke="#caffca" stroke-width="5" />
    <path d="M52 92h1m9-8h1" stroke="#0fa678" stroke-width="7" />
  </svg>
</template>
