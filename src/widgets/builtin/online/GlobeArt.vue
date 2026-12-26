<template>
  <svg class="planet" viewBox="0 0 160 160" aria-hidden="true" fill="none" stroke="currentColor">
    <g transform="rotate(22 80 80)">
      <circle cx="80" cy="80" r="61" fill="currentColor" fill-opacity=".08" />
      <ellipse v-for="r in [21, 41, 54]" :key="r" cx="80" cy="80" :rx="r" ry="61" />
      <path d="M19 80h122M22 62h116M22 98h116M31 44h98M31 116h98M45 30h70M45 130h70M80 19v122" />
    </g>
    <ellipse cx="80" cy="80" rx="77" ry="22" transform="rotate(-29 80 80)" stroke-width="1.7" />
    <circle cx="139" cy="34" r="4.5" fill="currentColor" />
    <circle cx="36" cy="124" r="3" fill="currentColor" />
  </svg>
</template>
