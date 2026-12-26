<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ type: string }>()
const { t } = useI18n()
const tool = computed(() => props.type.slice(5))
const id = useId()
const bars = [12, 20, 30, 17, 44, 62, 54, 31, 41, 25, 15, 35, 55, 34, 20, 11]
</script>

<template>
  <section class="tool-preview" :class="tool">
    <div class="tool-art" aria-hidden="true">
      <svg viewBox="0 0 150 140">
        <defs>
          <linearGradient :id="`${id}-face`" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="white" />
            <stop offset="1" stop-color="var(--glint)" />
          </linearGradient>
          <linearGradient :id="`${id}-shine`" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="white" stop-opacity=".8" />
            <stop offset="1" stop-color="white" stop-opacity=".25" />
          </linearGradient>
        </defs>
        <g v-if="tool === 'recorder'" transform="rotate(-8 75 70)">
          <rect x="18" y="23" width="117" height="88" rx="18" fill="#340f60" opacity=".32" />
          <rect x="18" y="20" width="117" height="88" rx="18" :fill="`url(#${id}-face)`" />
          <rect x="24" y="26" width="105" height="76" rx="13" fill="#452059" />
          <g stroke="#f7c7f0" fill="none" stroke-width="2.8" stroke-linecap="round">
            <path d="M34 46v-8h10M109 38h10v8M34 82v8h10M109 90h10v-8" />
            <circle cx="76" cy="64" r="22" stroke="white" />
          </g>
          <circle cx="76" cy="64" r="16" fill="#ff4c69" />
          <circle cx="71" cy="59" r="6" fill="#ff8e9a" />
          <path d="M107 77l11 50 10-15 17-5z" fill="white" stroke="#852950" stroke-width="2" stroke-linejoin="round" />
        </g>
        <g v-else-if="tool === 'image'">
          <rect x="19" y="18" width="102" height="89" rx="14" transform="rotate(-15 70 68)" :fill="`url(#${id}-shine)`" stroke="#fff" />
          <g transform="rotate(9 76 74)">
            <rect x="26" y="29" width="108" height="93" rx="12" :fill="`url(#${id}-face)`" />
            <rect x="32" y="35" width="96" height="74" rx="7" fill="#88e4ef" />
            <circle cx="98" cy="55" r="12" fill="#ffdf80" />
            <path d="M32 80L60 56l60 53H39a7 7 0 0 1-7-7z" fill="#277dad" />
            <path d="M51 109l52-40 25 18v15a7 7 0 0 1-7 7z" fill="#146578" />
            <path d="M11 37l8-2 4-12 4 12 11 2-11 4-4 12-4-12z" fill="#fff" />
          </g>
        </g>
        <g v-else-if="tool === 'pdf'">
          <rect x="28" y="21" width="84" height="106" rx="11" transform="rotate(-14 70 70)" :fill="`url(#${id}-shine)`" stroke="#fff" />
          <g transform="rotate(10 80 65)">
            <path d="M54 13h47l26 26v70a12 12 0 0 1-12 12H54a12 12 0 0 1-12-12V25a12 12 0 0 1 12-12Z" :fill="`url(#${id}-face)`" />
            <path d="M101 13v18a8 8 0 0 0 8 8h18Z" fill="#ffb69a" />
            <path d="M59 55h51M59 65h32M59 45h19" stroke="#c45a42" opacity=".48" stroke-width="4" stroke-linecap="round" />
            <rect x="27" y="77" width="82" height="32" rx="7" fill="#dc3442" />
            <text x="68" y="100" font-family="system-ui, sans-serif" text-anchor="middle" font-size="20" font-weight="800" letter-spacing="2" fill="white">PDF</text>
          </g>
        </g>
        <g v-else>
          <g transform="rotate(-9 75 65)">
            <rect x="12" y="23" width="126" height="88" rx="18" fill="#250e63" stroke-width="2" :stroke="`url(#${id}-shine)`" />
            <rect v-for="(h, i) in bars" :key="i" :height="h" :x="23 + i * 6.6" :y="66 - h / 2" width="3.7" rx="2" :fill="i >= 3 && i < 13 ? '#78f8d7' : '#9088e3'" />
            <path d="M37 30v74M112 30v74" stroke="#fda6df" stroke-width="2" />
          </g>
          <circle cx="106" cy="99" r="23" :fill="`url(#${id}-face)`" />
          <path d="M100 88l17 11-17 11Z" fill="#632cbe" />
        </g>
      </svg>
    </div>
    <div class="tool-copy">
      <strong>{{ t(`widgetLayout.types.${type}`) }}</strong>
      <span>{{ t(`mediaWidget.taglines.${tool}`) }}</span>
      <small>{{ t('mediaWidget.open') }}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10L9 4m4 4-4 4" /></svg></small>
    </div>
  </section>
</template>

<style scoped>
.tool-preview {
  --glint: #ffbfd9;
  --base: #a41c55;
  --glow: #fb6e76;
  --edge: #582275;
  position: relative;
  isolation: isolate;
  container-type: size;
  overflow: hidden;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  color: white;
  background: radial-gradient(ellipse at 95% 0%, var(--glow), transparent 80%), linear-gradient(125deg, var(--edge) -15%, var(--base) 68%);
  text-shadow: none;
  cursor: pointer;
}
.image { --base: #026b92; --glow: #51dfc6; --edge: #103ca1; --glint: #c7ffff; }
.pdf { --base: #be3036; --glow: #ffad62; --edge: #951840; --glint: #ffdfca; }
.media { --base: #5b3bb0; --glow: #b483ff; --edge: #142970; --glint: #c8defc; }
.tool-art { position: absolute; width: min(46cqw, 96cqh); right: 2cqw; top: 50%; transform: translateY(-50%); }
.tool-art::before { content: ''; position: absolute; inset: 8%; border-radius: 50%; box-shadow: 0 0 0 1px #ffffff24, 0 0 0 20px #ffffff0a, 0 0 0 21px #ffffff17, 0 0 0 42px #ffffff09; }
.tool-art svg { display: block; width: 100%; filter: drop-shadow(0 9px 7px rgb(32 6 49 / 22%)); }
.tool-copy { position: relative; display: grid; gap: 5cqh; justify-items: start; width: 48cqw; margin-left: 6cqw; text-align: left; }
strong { font-size: clamp(14px, min(6.2cqw, 15cqh), 26px); line-height: 1.06; font-weight: 740; letter-spacing: -.025em; }
span, small { font-size: clamp(10px, min(4cqw, 9.6cqh), 14px); font-weight: 500; line-height: 1.3; }
span { opacity: .9; }
small { margin-top: 3cqh; display: flex; align-items: center; gap: 6px; border-radius: 30px; padding: .45em .85em; color: white; background: #ffffff22; box-shadow: inset 0 0 0 1px #ffffff29; }
small svg { width: 1.1em; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
</style>
