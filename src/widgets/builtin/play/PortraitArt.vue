<script setup lang="ts">
import { computed } from 'vue'
import { defaults, features } from './portrait'

const props = defineProps<{ options?: typeof defaults }>()
const face = computed(() => props.options ?? defaults)
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" fill="#30263f" stroke-linejoin="round" stroke-linecap="round">
    <rect width="200" height="200" :fill="features.background[face.background]" />
    <circle cx="108" cy="125" r="86" fill="#ffffff40" />
    <path v-if="face.hair === 1" d="M43 59Q9 99 32 159Q108 183 167 159Q191 98 156 59Z" />
    <path d="M20 205Q33 148 99 148Q170 148 182 205Z" :fill="features.shirt[face.shirt]" />
    <path d="M70 156q25 47 60 0" fill="none" stroke="#fff6de" stroke-width="10" />
    <g :fill="features.skin[face.skin]">
      <rect x="78" y="125" width="44" height="45" rx="17" />
      <path d="M45 82Q24 74 27 98Q29 112 48 112M154 82Q176 74 173 98Q171 112 152 112" />
      <rect x="40" y="27" width="120" height="122" rx="54" />
    </g>
    <path v-if="face.hair === 0" d="M40 100Q4 39 62 28Q66 5 100 18Q153 0 155 37Q180 50 160 100L142 63Q115 79 112 59Q76 84 59 62Z" />
    <path v-else-if="face.hair === 1" d="M38 95Q22 19 97 16Q171 17 162 91Q132 82 116 48Q99 74 38 95" />
    <g v-else-if="face.hair === 2">
      <circle v-for="(p, i) in [[39, 64], [53, 45], [74, 33], [102, 31], [126, 33], [151, 48], [161, 66]]" :key="i" :cx="p[0]" :cy="p[1]" r="21" />
    </g>
    <g v-for="x in [75, 125]" :key="x" :transform="`translate(${x} 95)`">
      <ellipse v-if="face.expression < 2 || (face.expression === 2 && x === 75)" rx="5" ry="8" />
      <path v-else d="M-8 1Q0-8 8 1" fill="none" stroke="#30263f" stroke-width="5" />
      <ellipse :cx="x === 75 ? -9 : 9" cy="18" rx="10" ry="5" fill="#ef626d" opacity=".53" />
    </g>
    <circle v-if="face.expression === 1" cx="100" cy="124" r="8" />
    <path v-else-if="face.expression === 3" d="M85 117h30q-3 21-15 19-12 0-15-19" />
    <path v-else d="M89 120q11 11 22 0" fill="none" stroke="#30263f" stroke-width="5" />
    <g v-if="face.extra === 1" stroke="#402d45" stroke-width="4" fill="#ffffff24">
      <circle cx="73" cy="94" r="20" /><circle cx="127" cy="94" r="20" />
      <path d="M93 92q7-5 14 0M40 85l14 5m92 0 14-5" />
    </g>
    <g v-else-if="face.extra === 2" fill="#fa5f55">
      <path d="M34 61Q41 8 100 8Q156 9 165 61Z" />
      <rect x="29" y="46" width="141" height="23" rx="10" fill="#cf384e" />
      <rect x="88" y="49" width="24" height="17" rx="4" fill="#ffdb83" />
    </g>
    <path v-else-if="face.extra === 3" d="M35 112l10 12-10 12-10-12ZM165 112l10 12-10 12-10-12Z" fill="#fff5b7" stroke="#e79a31" stroke-width="3" />
  </svg>
</template>
