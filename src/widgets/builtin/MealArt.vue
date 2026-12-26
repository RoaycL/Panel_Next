<script setup lang="ts">
import { useId } from 'vue'
import type { MealType } from './meal'

withDefaults(defineProps<{ kind?: MealType }>(), { kind: 'noodles' })

// Multiple previews and live widgets can share the same document.
const id = useId()
const paint = (part: string) => `url(#${id}-${part})`
const bowl = { noodles: ['#ff7958', '#dc3c27', '#991e28'], rice: ['#77d6e1', '#248bb3', '#174570'], salad: ['#c6ea78', '#65a646', '#236450'] }
</script>

<template>
  <svg viewBox="0 0 240 240" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <radialGradient :id="`${id}-shade`">
        <stop stop-color="#81321b" stop-opacity=".48" />
        <stop offset="1" stop-color="#ae3c13" stop-opacity="0" />
      </radialGradient>
      <linearGradient v-if="kind !== 'pizza'" :id="`${id}-bowl`" x2=".88" y2=".55">
        <stop v-for="(color, i) in bowl[kind]" :key="i" :offset="i / 2" :stop-color="color" />
      </linearGradient>
      <radialGradient :id="`${id}-gold`" cx=".36" cy=".25" r=".8">
        <stop stop-color="#fff48b" /><stop offset=".55" stop-color="#ffb618" /><stop offset="1" stop-color="#ed6911" />
      </radialGradient>
      <linearGradient :id="`${id}-green`" x2=".4" y2="1">
        <stop stop-color="#bce73f" /><stop offset=".55" stop-color="#69b838" /><stop offset="1" stop-color="#258342" />
      </linearGradient>
      <g :id="`${id}-leaf`">
        <path d="M0 0Q-26-5-16-31Q10-28 0 0Z" :fill="paint('green')" />
        <path d="M0 0L-12-24M-4-9L-3-18M-6-12L-13-15" stroke="#3e8439" stroke-width="1.8" />
      </g>
      <g :id="`${id}-egg`">
        <ellipse cy="3" rx="28" ry="20" fill="#bb5925" opacity=".8" />
        <ellipse rx="28" ry="20" fill="#fff8d7" />
        <ellipse cx="3" rx="16" ry="13" :fill="paint('gold')" />
        <path d="M-8-4Q-6-8 1-8" stroke="white" stroke-width="3" />
      </g>
      <g :id="`${id}-tomato`">
        <circle cy="3" r="17" fill="#ae301d" />
        <circle r="17" fill="#ff5034" />
        <path d="M2-5Q5-13 11-9T6 0ZM-5 2Q-15 6-10-4T-4-5ZM3 4Q16 5 6 11T-1 6Z" fill="#d62d20" />
        <path d="M6-5h1M-9-2h1M4 8h1" stroke="#ffe183" stroke-width="3" />
        <path d="M-12-7Q-9-12-4-13" stroke="#ffaf87" stroke-width="2.5" />
      </g>
    </defs>
    <ellipse cx="128" cy="207" rx="105" ry="23" :fill="paint('shade')" />

    <g v-if="kind === 'pizza'" transform="rotate(-12 120 120)">
      <circle cx="120" cy="128" r="103" fill="#bd4d21" />
      <circle cx="120" cy="120" r="104" :fill="paint('gold')" />
      <path d="M26 121A94 94 0 0 1 175 44" stroke="#fff1ae" stroke-width="6" opacity=".7" />
      <g v-for="i in 16" :key="i" :transform="`rotate(${i * 22.5} 120 120)`" fill="#bd5322" opacity=".54">
        <ellipse cx="117" cy="25" rx="4" ry="2" /><circle cx="127" cy="22" r="1.5" />
      </g>
      <circle cx="120" cy="120" r="88" fill="#d03921" />
      <path d="M46 91Q44 68 69 60Q79 34 102 43Q133 32 148 46Q176 43 181 67Q209 81 198 104Q213 128 198 143Q199 167 173 178Q162 199 139 195Q117 212 94 194Q71 196 65 175Q40 165 46 142Q29 110 46 91" fill="#ffda63" />
      <path d="M42 96Q46 74 69 67T99 48M68 166Q61 138 52 132M118 125Q150 132 145 173M126 55Q163 62 160 91" stroke="#ffefa2" stroke-width="9" />
      <g v-for="i in 6" :key="i" :transform="`rotate(${i * 60} 120 120)`">
        <path d="M120 120L120 19" stroke="#b34c1f" stroke-width="2.7" />
        <path d="M123 113V23" stroke="#fff6af" stroke-width="2.5" />
        <circle cx="149" cy="70" r="20" fill="#c12c21" />
        <circle cx="150" cy="68" r="17" fill="#ef4d26" />
        <path d="M138 67l3-5m9-3h1m4 16h1m-12-2h1" stroke="#ff9362" stroke-width="4" />
        <circle cx="133" cy="95" r="6" stroke="#492d2b" stroke-width="5" />
        <circle cx="135" cy="56" r="3" fill="#ffac33" />
        <use v-if="i % 2" :href="`#${id}-leaf`" transform="translate(171 80) rotate(49) scale(.8)" />
      </g>
      <use :href="`#${id}-leaf`" transform="translate(118 124) rotate(-28)" />
      <use :href="`#${id}-leaf`" transform="translate(117 124) rotate(97) scale(.8)" />
    </g>

    <g v-else>
      <!-- Glazed ceramic in three palettes, with a raised foot and double rim. -->
      <path d="M78 184H162V202C153 217 87 217 78 202Z" :fill="paint('bowl')" />
      <path d="M15 116C23 240 217 240 225 116Z" :fill="paint('bowl')" />
      <path d="M26 146C57 194 184 194 214 146" stroke="#fff1bf" stroke-width="5" />
      <path d="M37 164C76 199 164 199 203 164" stroke="#fff1bf" stroke-width="2" />
      <path d="M42 162Q55 184 79 191" stroke="white" stroke-opacity=".25" stroke-width="8" />
      <ellipse cx="120" cy="114" rx="105" ry="54" fill="#fdd9a8" />
      <ellipse cx="120" cy="111" rx="105" ry="53" fill="#fffbee" />
      <ellipse cx="120" cy="111" rx="95" ry="45" fill="#e49b5e" />
      <g v-if="kind === 'noodles'">
        <ellipse cx="120" cy="114" rx="94" ry="42" fill="#d36024" />
        <ellipse cx="120" cy="116" rx="90" ry="37" fill="#f4931d" />
        <g v-for="i in 6" :key="i" :transform="`translate(0 ${i * 5})`">
          <path d="M40 96q12-14 29 0t30 0t30 0t30 0t30 0" stroke="#be5624" stroke-width="7" />
          <path d="M40 95q12-14 29 0t30 0t30 0t30 0t30 0" stroke="#ffdb65" stroke-width="5" />
        </g>
        <path d="M44 95L25 49L60 36L83 95M61 97L58 43L94 40L96 99" fill="#265754" stroke="#194546" stroke-width="3" />
        <path d="M35 54l8 21M69 51l1 17M82 56l1 19" stroke="#79a056" stroke-width="4" opacity=".65" />
        <g transform="translate(70 124) rotate(17)">
          <ellipse cy="4" rx="31" ry="20" fill="#ab4629" />
          <ellipse rx="31" ry="20" fill="#ef8562" stroke="#ffe5b4" stroke-width="4" />
          <path d="M-6 1Q-1-8 8-3T2 9Q-21 12-20-2Q-20-11-7-13" stroke="#ffc997" stroke-width="5" />
        </g>
        <use :href="`#${id}-egg`" transform="translate(171 111) rotate(-22) scale(1.1)" />
        <!-- Chopsticks lift the strands out of the broth. -->
        <path d="M91 52L225 8L228 16L92 57Z" fill="#793027" />
        <g v-for="i in 6" :key="i" :transform="`translate(${93 + 6 * i} ${3 - 2 * i})`">
          <path d="M0 54q4-12 7-4C15 70-2 80 11 100Q22 116 10 128" stroke="#cf6317" stroke-width="8" />
          <path d="M0 54q4-12 7-4C15 70-2 80 11 100Q22 116 10 128" stroke="#ffdb5b" stroke-width="5.5" />
          <path d="M6 50q5 8 1 21" stroke="#fff2ad" stroke-width="2" />
        </g>
        <path d="M87 61L231 25L232 33L88 66Z" fill="#ae4327" />
        <path d="M97 61L226 28" stroke="#f78b4a" stroke-width="2" />
        <path d="M76 29Q68 21 75 12M101 36Q91 27 97 15M157 83Q148 73 155 62" stroke="#fffbda" stroke-width="5" opacity=".9" />
        <g v-for="(xy, i) in ['50 93', '68 82', '82 95', '118 140', '136 131', '158 139', '183 84']" :key="i" :transform="`translate(${xy}) rotate(${i * 32})`">
          <ellipse rx="8" ry="5" fill="#c4ed54" stroke="#379444" stroke-width="4" />
        </g>
      </g>
      <g v-else-if="kind === 'rice'">
        <ellipse cx="120" cy="110" rx="93" ry="45" fill="#fff2cc" />
        <ellipse cx="113" cy="95" rx="80" ry="44" fill="#fff8de" />
        <g v-for="i in 24" :key="i" :transform="`translate(${57 + (i * 41) % 128} ${64 + i * 31 % 76}) rotate(${i * 73})`">
          <ellipse rx="6" ry="2.8" fill="#e9c69a" /><ellipse cy="-2" rx="6" ry="2.8" fill="#fff" />
        </g>
        <g v-for="i in 4" :key="i" :transform="`translate(${29 + i * 12} ${97 + 10 * i}) rotate(-33)`">
          <path d="M0 0Q3-31 79-22L80 2Q49 14 0 0Z" fill="#cd471a" />
          <path d="M0-3Q3-34 79-25L80-2Q49 10 0-3Z" fill="#ff7c49" />
          <path d="M22-20Q15-15 18 0M41-24Q33-15 37 2M59-25Q53-10 57 2" stroke="#ffd195" stroke-width="4" />
        </g>
        <g v-for="i in 4" :key="i" :transform="`translate(${131 + i * 8} ${48 + i * 5}) rotate(-22)`">
          <path d="M0 0Q53 18 7 70Q24 33 0 0Z" fill="#d6e66a" stroke="#59892e" stroke-width="2" />
        </g>
        <use :href="`#${id}-egg`" transform="translate(161 119) rotate(-10) scale(1.13)" />
        <use :href="`#${id}-leaf`" transform="translate(128 110) rotate(18)" />
        <use :href="`#${id}-leaf`" transform="translate(128 110) rotate(87)" />
        <path d="M85 124l4 4m10-18 6-4m-40 8h5m44 20 5-2m69-35 2 5m-78-29-1 4" stroke="#403236" stroke-width="4" />
      </g>
      <g v-else>
        <ellipse cx="120" cy="110" rx="94" ry="46" fill="#358348" />
        <g v-for="(xy,i) in ['56 103', '85 81', '118 80', '154 76', '178 106', '109 125', '150 123', '78 121']" :key="i" :transform="`translate(${xy}) rotate(${i * 58})`">
          <path d="M-3 15Q-41 9-31-8Q-40-29-17-25Q0-49 12-24Q39-28 27-6Q41 15-3 15Z" :fill="paint('green')" stroke="#3c8b39" stroke-width="2" />
          <path d="M1 16L-4-22M-2 3L-21-10M-2-6L13-18" stroke="#d8ef78" stroke-width="3" />
        </g>
        <g v-for="(xy,i) in ['85 61','154 93','92 125']" :key="i" :transform="`translate(${xy}) rotate(${25 - 24 * i})`">
          <ellipse rx="23" ry="14" fill="#eaf499" stroke="#136450" stroke-width="5" />
          <path d="M-11-3l4 3m6 4h6m3-10 4 3" stroke="#94c847" stroke-width="4" />
        </g>
        <use v-for="(xy,i) in ['53 97','124 62','187 98','136 123']" :key="i" :href="`#${id}-tomato`" :transform="`translate(${xy}) rotate(${i * 45})`" />
        <path d="M77 92q5-23 32-14t5 29M156 126q-12-9 2-18t23 8" stroke="#ef97c1" stroke-width="6" />
        <path d="M81 87q6-13 24-8m52 40q1-13 15-10" stroke="#ffdfec" stroke-width="2" />
        <g v-for="(xy,i) in ['63 110', '106 84', '143 49', '145 115']" :key="i" :transform="`translate(${xy}) rotate(${i * 51 - 13})`">
          <rect y="4" width="20" height="17" rx="3" fill="#dda960" />
          <rect width="20" height="17" rx="3" fill="#fff7ce" />
          <path d="M6 5h1m3 6h2" stroke="#ebcd94" stroke-width="2" />
        </g>
      </g>
    </g>
  </svg>
</template>
