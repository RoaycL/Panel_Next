<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useStoredWidgetValue } from '../useStoredWidgetValue'
import { dailyChart, dailyPrices, isMarket, quoteURL, tickers } from './feeds'
import { usePublicFeed } from './useOnline'
import FeedRefresh from './FeedRefresh.vue'

defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const { value: market } = useStoredWidgetValue('market', 'sse', isMarket)
const { editing, loading, failed, data, refresh } = usePublicFeed(
  () => quoteURL(market.value), raw => dailyPrices(raw, market.value), 30,
)
const latest = computed(() => data.value?.at(-1))
const chart = computed(() => dailyChart(data.value ?? []))
const change = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(chart.value?.change ?? 0))
const price = (value: number) => value.toLocaleString(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fields = ['open', 'high', 'low'] as const
const gradient = useId()
</script>

<template>
  <section class="pn-online stocks" :aria-label="t('widgetLayout.types.core.stocks')">
    <div class="ol-body" :inert="editing || undefined">
      <div class="ol-top">
        <select v-model="market" class="ol-select" data-no-drag :aria-label="t('onlineWidget.stocks.select')">
          <option v-for="(symbol, id) in tickers" :key="symbol" :value="id">
            {{ t(`onlineWidget.stocks.${id}`) }}
          </option>
        </select>
        <span class="ol-truncate code">{{ tickers[market].toUpperCase() }}</span>
        <FeedRefresh :loading="loading" :failed="failed" @refresh="refresh" />
      </div>
      <div v-if="latest" class="quote" :class="{ falling: chart && chart.change < 0, detail: expanded }">
        <strong>{{ price(latest.close) }}</strong>
        <span v-if="chart" class="change">{{ change }}</span>
        <svg v-if="chart" viewBox="0 0 100 60" preserveAspectRatio="none" role="img" :aria-label="t('onlineWidget.stocks.history', { n: data?.length })">
          <defs>
            <linearGradient :id="gradient" x1="0" y1="0" x2="0" y2="1">
              <stop stop-color="currentColor" stop-opacity=".42" />
              <stop offset="100%" stop-color="currentColor" stop-opacity=".01" />
            </linearGradient>
          </defs>
          <polygon :points="`0,60 ${chart.points} 100,60`" :fill="`url(#${gradient})`" />
          <polyline :points="chart.points" fill="none" stroke="currentColor" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        <div v-if="expanded" class="stats">
          <div v-for="field in fields" :key="field">
            <span>{{ t(`onlineWidget.stocks.${field}`) }}</span><b>{{ price(latest[field]) }}</b>
          </div>
        </div>
      </div>
      <div v-else class="ol-error" role="status">
        {{ t(failed ? 'onlineWidget.failed' : 'onlineWidget.loading') }}
      </div>
      <div class="ol-bottom" :title="t('onlineWidget.stocks.delayed')">
        <span class="ol-truncate">{{ t('onlineWidget.stocks.source') }} · {{ t(failed && latest ? 'onlineWidget.cached' : 'onlineWidget.stocks.daily') }}</span>
        <span v-if="expanded" class="ol-truncate">{{ t('onlineWidget.stocks.delayed') }}</span>
        <time v-if="latest" class="ol-end">{{ latest.date }}</time>
      </div>
    </div>
  </section>
</template>

<style scoped>
.code { color: var(--accent); font-size: var(--sm); letter-spacing: .055em; font-weight: 550; }
.quote {
  --line: #ffa48f;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: 1fr 1fr;
  align-items: center;
  gap: 4px 4cqw;
  min-height: 0;
}
.quote.falling { --line: #6de4c7; }
.quote strong { font-size: clamp(22px, 9.2cqw, 46px); letter-spacing: -.04em; font-weight: 640; align-self: end; line-height: 1.1; }
.change { justify-self: start; align-self: start; color: var(--line); font-size: var(--lg); font-weight: 600; }
.quote svg { width: 100%; height: 85%; grid-column: 2; grid-row: 1 / -1; stroke-width: 1.8; color: var(--line); }
.stats { display: none; }
@container (min-height: 320px) {
  .quote.detail { grid-template-columns: 1fr auto; grid-template-rows: auto 1fr auto; gap: 2cqh; }
  .quote.detail strong { font-size: clamp(24px, 8cqw, 62px); }
  .quote.detail .change { align-self: center; }
  .quote.detail svg {
    grid-column: 1 / -1;
    grid-row: 2;
    height: 100%;
    stroke-width: 2.8;
    background-image: linear-gradient(#ffffff13 1px, transparent 1px), linear-gradient(90deg, #ffffff13 1px, transparent 1px);
    background-size: 100% 25%, 10% 100%;
  }
  .stats { grid-column: 1 / -1; display: flex; justify-content: space-between; font-size: clamp(12px, 3cqw, 22px); }
  .stats span { display: block; font-size: var(--sm); color: #e2c8ce; }
}
</style>
