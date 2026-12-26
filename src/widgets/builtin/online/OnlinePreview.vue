<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import GlobeArt from './GlobeArt.vue'
import SpeedDial from './SpeedDial.vue'
import './online.css'

defineProps<{ type: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="pn-online offline-preview" :class="type.slice(5)" aria-hidden="true">
    <div class="sample">
      <strong>{{ t(`widgetLayout.types.${type}`) }}</strong>
      <small>{{ t('onlineWidget.example') }}</small>
      <div v-if="type === 'core.stocks'" class="market">
        <div>{{ t('onlineWidget.stocks.sse') }} <b>—<i>.––</i></b></div>
        <svg viewBox="0 0 120 48" fill="none">
          <path d="M4 45V20M18 33V10M46 36V15M60 28V4M88 37V17M116 22V1" stroke="#ffb280" stroke-width="2" />
          <path d="M4 39V27M18 28V15M46 29V20M60 21V8M88 30V22M116 16V8" stroke="#ffb280" stroke-width="7" />
          <path d="M32 38V10M74 33V6M102 40V18" stroke="#6ee4cd" stroke-width="2" />
          <path d="M32 31V17M74 24V10M102 32V26" stroke="#6ee4cd" stroke-width="7" />
        </svg>
      </div>
      <div v-else-if="type === 'core.sports'" class="teams">
        <b>NBA</b> <span>LAL</span> <i>VS</i> <span>BOS</span>
      </div>
      <div v-else-if="type === 'core.gamesnews'" class="gaming">
        <svg viewBox="0 0 40 28">
          <path fill="currentColor" d="M13 2C5 1 4 9 2 15c-4 13 4 14 10 7l2-2h12l2 2c6 7 14 6 10-7C36 9 35 1 27 2l-7 1z" />
          <path stroke="#562188" stroke-width="3" stroke-linecap="round" d="M8 12h8m-4-4v8" />
          <circle cx="26" cy="14" r="2" fill="#562188" /><circle cx="31" cy="9" r="2" fill="#562188" />
        </svg>
        <div>{{ t('onlineWidget.news.headline') }}<b>MMOBomb</b></div>
      </div>
      <div v-else-if="type === 'core.ip'" class="network">
        <GlobeArt />
        <div>•••.•••.•••.•••<b>{{ t('onlineWidget.ip.lookup') }}</b></div>
      </div>
      <div v-else-if="type === 'core.speed'" class="test">
        <SpeedDial :fraction="0" />
        <div>— Mbps<b>{{ t('onlineWidget.speed.start') }}</b></div>
      </div>
      <div v-else class="translation">
        <span>你好</span> ⇄ <span>Hello</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.offline-preview { position: relative; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
.sample {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto minmax(0, 1fr);
  align-items: center;
  height: 100%;
  padding: 8cqh 6cqw;
  gap: 4cqh;
  box-sizing: border-box;
  font-size: clamp(11px, 5cqw, 18px);
}
.sample small { border: 1px solid currentColor; padding: 1px 6px; border-radius: 20px; opacity: .8; font-size: .72em; }
.sample > div { grid-column: 1 / -1; min-height: 0; display: flex; align-items: center; gap: 5cqw; height: 100%; font-weight: 620; }
.sample b { display: block; margin-top: .3em; font-size: .8em; color: var(--accent); }
.sample svg { width: 36%; height: 100%; flex: none; color: var(--accent); }
.sample i { font-style: normal; color: var(--accent); }
.market { justify-content: space-between; }
.market b { font-size: 1.4em; }
.market svg { width: 48%; }
.teams { justify-content: space-around; }
.teams b { font-style: italic; letter-spacing: .04em; }
.teams span { display: grid; place-items: center; aspect-ratio: 1; width: 17cqw; border-radius: 50%; background: #ffffff14; border: 1px solid #ffffff47; }
.gaming svg { width: 25%; transform: rotate(-12deg); }
.network svg { position: absolute; right: 3%; bottom: -16%; height: 111%; width: 47%; opacity: .5; }
.network div, .test div { font-size: 1.25em; }
.network b, .test b { font-size: .63em; }
.translation { color: var(--accent); }
.translation span { flex: 1; padding: .9em .3em; background: #fff9; border-radius: 11px; text-align: center; }
</style>
