<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BellArt from './BellArt.vue'
import DinoArt from './DinoArt.vue'
import MosaicArt from './MosaicArt.vue'
import PortraitArt from './PortraitArt.vue'
import './play.css'

defineProps<{ type: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="pn-play play-preview" :data-type="type">
    <div class="caption">
      <strong>{{ t(`widgetLayout.types.${type}`) }}</strong>
      <span>{{ t(`playWidget.tag.${type.slice(5)}`) }}</span>
      <slot>
        <svg class="open" aria-hidden="true" viewBox="0 0 54 24">
          <rect width="54" height="24" rx="12" fill="currentColor" />
          <path d="M17 12h19m-6-6 6 6-6 6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </slot>
    </div>
    <div class="artwork">
      <svg viewBox="0 0 200 200" fill="#ffffff85" aria-hidden="true">
        <circle cx="102" cy="104" r="78" opacity=".64" />
        <path d="M0 49q12-1 13-15 1 14 13 15-12 1-13 15Q12 50 0 49M164 151q13 0 14-16 1 16 14 16-13 1-14 16-1-15-14-16" />
        <circle cx="34" cy="164" r="5" /><circle cx="157" cy="26" r="5" />
      </svg>
      <div v-if="type === 'core.avatar' || type === 'core.identicon'" class="profile" :class="{ mosaic: type === 'core.identicon' }">
        <slot name="profile">
          <PortraitArt v-if="type === 'core.avatar'" />
          <MosaicArt v-else />
        </slot>
      </div>
      <slot v-else name="art">
        <DinoArt v-if="type === 'core.runner'" />
        <BellArt v-else-if="type === 'core.bell'" />
        <svg v-else-if="type === 'core.merge'" viewBox="0 0 200 200" aria-hidden="true">
          <g transform="rotate(-10 100 100)">
            <rect x="6" y="29" width="188" height="153" rx="24" fill="#774998" />
            <rect x="6" y="23" width="188" height="153" rx="24" fill="#30245d" stroke="#eee3ff" stroke-width="3" />
            <g v-for="(tile, i) in [0, 4, 0, 0, 2, 2, 0, -1, 0, 0, 4, 0, -1, 0, 4, 0, 8, 0, 2, 8]" :key="i" :transform="`translate(${17 + (i % 5) * 34} ${34 + Math.floor(i / 5) * 34})`">
              <rect width="30" height="30" rx="9" :fill="tile === 2 ? '#e9dffe' : tile === 4 ? '#8ef2db' : tile === 8 ? '#ff9b93' : '#51477f'" />
              <text v-if="tile > 0" x="15" y="23" text-anchor="middle" font-size="22" font-weight="900" fill="#392857">{{ tile }}</text>
              <path v-if="tile < 0" d="M15-1Q17 12 31 15Q17 17 15 31Q12 17-1 15Q12 12 15-1" fill="#ffe16b" stroke="#fff5be" stroke-width="2" />
            </g>
          </g>
        </svg>
        <svg v-else-if="type === 'core.arcade'" viewBox="0 0 200 200" aria-hidden="true">
          <g transform="rotate(-12 100 100)" stroke-linejoin="round">
            <path d="M21 103l84-36 75 36v37l-84 36-75-36Z" fill="#48365f" />
            <path d="M21 102l84-36 75 36-84 36Z" fill="#fff1c7" />
            <path d="M95 142v29l-69-33v-29" fill="#7054b2" />
            <ellipse cx="82" cy="96" rx="31" ry="14" fill="#49254d" />
            <path d="M82 96V46" stroke="#37233c" stroke-width="15" />
            <circle cx="82" cy="48" r="31" fill="#d53260" />
            <circle cx="87" cy="43" r="26" fill="#ff566c" />
            <path d="M67 38q7-12 19-11" fill="none" stroke="#ffddcb" stroke-width="8" stroke-linecap="round" />
            <ellipse cx="136" cy="102" rx="16" ry="10" fill="#d27733" />
            <ellipse cx="136" cy="97" rx="16" ry="10" fill="#ffc431" />
            <path d="M37 126l34 16" stroke="#ffbcc6" stroke-width="7" stroke-linecap="round" />
          </g>
        </svg>
        <svg v-else-if="type === 'core.typing'" viewBox="0 0 200 200" aria-hidden="true">
          <g v-for="(letter, i) in ['Q', 'W', 'E']" :key="letter" :transform="`translate(${8 + i * 56} ${[85, 29, 96][i]}) rotate(${[-13, 7, 12][i]} 34 34)`">
            <rect y="9" width="70" height="70" rx="16" fill="#34569c" />
            <rect width="70" height="70" rx="16" :fill="i === 1 ? '#ffd76d' : '#f9fcff'" stroke="#5c88db" stroke-width="4" />
            <text x="35" y="48" text-anchor="middle" font-size="38" font-weight="800" fill="#234483">{{ letter }}</text>
          </g>
        </svg>
        <svg v-else viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke-linecap="round">
          <g v-for="(face, i) in ['#8c71c7', '#ffb85f']" :key="face" :transform="i ? 'translate(78 57) rotate(14 52 59)' : 'translate(18 25) rotate(-16 52 59)'">
            <rect x="3" y="8" width="96" height="122" rx="26" fill="#714078" />
            <rect x="3" y="1" width="96" height="122" rx="26" :fill="face" stroke="#fff7f7" stroke-width="5" />
            <g :stroke="i ? '#63274a' : 'white'" stroke-width="8">
              <path v-if="i" d="M23 54q6-13 14 0m23 0q6-13 14 0M33 75q18 20 36 0" />
              <path v-else d="M27 45v11m34-11v11M32 80q9-8 18-2" />
            </g>
          </g>
        </svg>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.play-preview { position: relative; overflow: hidden; cursor: pointer; }
.caption { position: absolute; left: 7%; top: 50%; transform: translateY(-50%); width: 47%; display: grid; justify-items: start; gap: min(4cqh, 2.8cqw); text-align: left; }
strong { font-size: min(8.8cqw, 18cqh); font-weight: 850; letter-spacing: -.04em; text-wrap: balance; }
[data-type="core.personality"] strong { font-size: min(7.6cqw, 17cqh); }
span { font-size: min(4.7cqw, 10.5cqh); font-weight: 550; opacity: .85; }
.open { height: min(20cqh, 9cqw); margin-top: 2cqh; }
.artwork { width: min(47cqw, 94cqh); aspect-ratio: 1; position: absolute; top: 50%; right: 2%; transform: translateY(-50%); }
.artwork > svg { position: absolute; width: 100%; height: 100%; inset: 0; }
.artwork > svg + svg { filter: drop-shadow(0 3cqh 2cqh #230b4a1f); }
.profile :deep(svg) { display: block; width: 100%; }
.artwork > .profile { position: absolute; overflow: hidden; width: 79%; height: 79%; inset: 10.5%; border-radius: 50%; box-shadow: 0 0 0 2.4cqh #fffc; transform: rotate(8deg); }
.artwork > .mosaic { border-radius: 20%; transform: rotate(-9deg); }
</style>
