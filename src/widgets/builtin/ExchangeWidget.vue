<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext, useWidgetStorage } from '../context'
import { useWidgetNetwork } from '../network'
import { convertAmount, currencies, currencyCodes, exchangeChart, exchangeSeries, isCurrency, parseRates, ratesURL, readPair, readSnapshot, refreshInterval } from './exchange'
import type { CurrencyPair } from './exchange'

defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const context = useWidgetContext()
const storage = useWidgetStorage()
const network = useWidgetNetwork()
const gradient = useId()
const pairKey = 'exchange.pair.v1'
const dataKey = 'exchange.rates.v1'
const pair = shallowRef(readPair(storage.read(pairKey)))
const snapshot = shallowRef(readSnapshot(storage.read(dataKey), Date.now()))
const amount = ref('100')
const loading = ref(false)
const failed = ref(false)
const saveFailed = ref(false)
const sides = ['from', 'to'] as const
const points = computed(() => exchangeSeries(snapshot.value, pair.value))
const latest = computed(() => points.value.at(-1))
const chart = computed(() => exchangeChart(points.value))
const change = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 2,
}).format(chart.value?.change ?? 0))
const converted = computed(() => latest.value ? convertAmount(amount.value, latest.value.rate) : null)
const invalid = computed(() => Boolean(amount.value.trim() && latest.value && converted.value === null))
const result = computed(() => {
  if (converted.value === null) return '—'
  const value = converted.value
  // Keep small conversions such as JPY → USD visible below one cent.
  const digits = value > 0 && value < 1 ? Math.min(16, 3 - Math.floor(Math.log10(value))) : 2
  return new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value)
})
const unit = computed(() => {
  if (!latest.value) return ''
  const rate = new Intl.NumberFormat(locale.value, { maximumSignificantDigits: 6 }).format(latest.value.rate)
  return `1 ${pair.value.from} ≈ ${rate} ${pair.value.to}`
})
const status = computed(() => {
  if (loading.value) return t('exchangeWidget.loading')
  if (saveFailed.value) return t('exchangeWidget.saveError')
  if (!latest.value) return t('exchangeWidget.error')
  return failed.value ? t('exchangeWidget.cached') : t('exchangeWidget.title')
})
const retry = computed(() => !latest.value || failed.value)
const refreshLabel = computed(() => retry.value ? t('exchangeWidget.retry') : t('exchangeWidget.refresh'))

function choose(next: CurrencyPair) {
  if (context?.editMode) return
  pair.value = next
  void storage.write(pairKey, next).then((ok) => { saveFailed.value = !ok })
}
function swap() {
  choose({ from: pair.value.to, to: pair.value.from })
}
function select(side: keyof CurrencyPair, event: Event) {
  const code = (event.target as HTMLSelectElement).value
  if (!isCurrency(code)) return
  if (pair.value[side === 'from' ? 'to' : 'from'] === code) swap()
  else choose({ ...pair.value, [side]: code })
}

let pending: AbortController | undefined
let wake: number | undefined

function stop() {
  window.clearTimeout(wake)
  pending?.abort()
  pending = undefined
  loading.value = false
}

async function refresh() {
  if (context?.editMode || document.hidden || pending) return
  window.clearTimeout(wake)
  const controller = new AbortController()
  pending = controller
  loading.value = true
  try {
    const rows = await network.get(ratesURL(Date.now()), { signal: controller.signal, timeoutMs: 8000, retries: 1 })
    if (controller.signal.aborted) return
    const next = parseRates(rows, Date.now())
    const last = exchangeSeries(next, pair.value).at(-1)
    if (!next || !last || (latest.value && last.date < latest.value.date)) {
      failed.value = true
      return
    }
    snapshot.value = next
    failed.value = false
    saveFailed.value = !await storage.write(dataKey, next)
  }
  catch {
    if (!controller.signal.aborted) failed.value = true
  }
  finally {
    if (pending === controller) {
      pending = undefined
      loading.value = false
      wake = window.setTimeout(refresh, failed.value ? 15 * 60000 : refreshInterval)
    }
  }
}

function resume() {
  stop()
  if (context?.editMode || document.hidden) return
  if (!navigator.onLine) {
    failed.value = true
    return
  }
  const remaining = (snapshot.value?.savedAt ?? 0) + refreshInterval - Date.now()
  if (remaining <= 0 || failed.value || !latest.value) void refresh()
  else wake = window.setTimeout(refresh, remaining)
}
watch(() => context?.editMode, resume)
onMounted(() => {
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('online', resume)
  window.addEventListener('offline', resume)
  resume()
})
onUnmounted(() => {
  stop()
  document.removeEventListener('visibilitychange', resume)
  window.removeEventListener('online', resume)
  window.removeEventListener('offline', resume)
})
</script>

<template>
  <section class="exchange-card" :class="{ 'is-expanded': expanded, 'is-editing': context?.editMode }" :aria-label="t('widgetLayout.types.core.exchange')">
    <div class="fx-grid">
      <strong class="fx-status" :class="{ 'has-warning': retry && !loading }" role="status">
        <i aria-hidden="true" />{{ status }}
      </strong>
      <div v-if="chart" class="fx-trend" :class="{ falling: chart.change < 0 }" :title="`${chart.start} – ${chart.end}`">
        <span class="fx-change">{{ change }}</span>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" :aria-label="t('exchangeWidget.trend', { from: chart.start, to: chart.end })">
          <defs>
            <linearGradient :id="gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="currentColor" stop-opacity=".38" />
              <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
            </linearGradient>
          </defs>
          <polygon :points="`0,40 ${chart.line} 100,40`" :fill="`url(#${gradient})`" />
          <polyline :points="chart.line" fill="none" stroke="currentColor" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        <div v-if="expanded" class="fx-range">
          <span>{{ chart.start }}</span><span>{{ chart.end }}</span>
        </div>
      </div>
      <button
        type="button" class="fx-refresh" data-no-drag :class="{ spinning: loading }"
        :title="refreshLabel" :aria-label="refreshLabel" :disabled="loading || context?.editMode" @click.stop="refresh"
      >
        <span v-if="retry && !loading">{{ t('exchangeWidget.retryShort') }}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 5v6h-6M20 11a8 8 0 1 0-2 6" />
        </svg>
      </button>
      <div class="fx-values">
        <template v-for="side in sides" :key="side">
          <div class="fx-row">
            <label class="fx-select" data-no-drag @click.stop>
              <span class="fx-badge" aria-hidden="true" :data-code="pair[side]">{{ currencies[pair[side]] }}</span>
              {{ pair[side] }}
              <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5" /></svg>
              <select
                :value="pair[side]" :aria-label="side === 'from' ? t('exchangeWidget.from') : t('exchangeWidget.to')"
                :disabled="context?.editMode" @change="select(side, $event)"
              >
                <option v-for="code in currencyCodes" :key="code" :value="code">
                  {{ code }} · {{ currencies[code] }}
                </option>
              </select>
            </label>
            <input
              v-if="side === 'from'" v-model="amount" type="text" inputmode="decimal" maxlength="15"
              autocomplete="off" data-no-drag :disabled="context?.editMode"
              :aria-label="t('exchangeWidget.amount')" :aria-invalid="invalid"
              :style="{ '--length': Math.max(1, amount.length) }" @click.stop
            >
            <output v-else :aria-label="t('exchangeWidget.result')" :style="{ '--length': result.length }" :title="result">{{ result }}</output>
          </div>
          <div v-if="side === 'from'" class="fx-divider">
            <button type="button" data-no-drag :title="t('exchangeWidget.swap')" :aria-label="t('exchangeWidget.swap')" :disabled="context?.editMode" @click.stop="swap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20V4L3 9m13-5v16l5-5" /></svg>
            </button>
          </div>
        </template>
      </div>
      <div class="fx-meta" :title="t('exchangeWidget.source')">
        <span v-if="invalid" role="alert">{{ t('exchangeWidget.invalid') }}</span>
        <span v-else>{{ latest ? unit : 'Frankfurter' }}</span>
        <time v-if="latest" :datetime="latest.date">{{ latest.date }}</time>
      </div>
      <small v-if="expanded" class="fx-source">{{ t('exchangeWidget.source') }}</small>
    </div>
  </section>
</template>

<style scoped>
.exchange-card {
  container-type: size;
  color-scheme: dark;
  color: #f3fcff;
  background:
    radial-gradient(ellipse at 105% -16%, #05747b 0%, transparent 56%),
    radial-gradient(ellipse at -10% 110%, #175693 0%, transparent 51%),
    linear-gradient(124deg, #122d51, #0a213f 44%, #071d31);
  border-radius: var(--pn-radius-large, 18px);
  box-shadow: inset 0 0 0 1px #a6faff25, 0 6px 18px #051f4024;
  text-shadow: none;
  font-variant-numeric: tabular-nums;
}
.fx-grid {
  --chip: clamp(80px, 29cqw, 124px);
  --mint: #7af4d6;
  box-sizing: border-box;
  height: 100%;
  padding: clamp(6px, 5.5cqh, 16px) clamp(11px, 5cqw, 22px);
  display: grid;
  grid-template-areas: 'title graph reload' 'values values values' 'meta meta meta';
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-rows: clamp(22px, 16cqh, 36px) minmax(0, 1fr) clamp(16px, 11cqh, 24px);
  gap: 2px clamp(7px, 4cqw, 22px);
  line-height: 1.1;
}
.fx-status, .fx-meta, .fx-row, .fx-select, .fx-trend, .fx-refresh, .fx-range { display: flex; align-items: center; min-width: 0; }
.fx-status { grid-area: title; gap: 7px; font-size: clamp(12px, 4.3cqw, 16px); font-weight: 600; }
.fx-status i { width: 7px; height: 7px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 10px #41ecca80; flex: none; }
.has-warning { color: #ffdfa5; }
.has-warning i { background: currentColor; box-shadow: none; }
.fx-trend { grid-area: graph; height: 100%; color: var(--mint); gap: 10px; justify-content: flex-end; }
.fx-trend.falling { color: #ffb6bd; }
.fx-change { font-size: clamp(11px, 3.8cqw, 15px); }
.fx-trend svg { width: min(100%, 108px); height: 96%; min-width: 0; stroke-width: 1.6; }
button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 50%;
  padding: 0;
  background: #ffffff14;
  color: inherit;
  cursor: pointer;
}
button:hover { background: #ffffff25; }
button:focus-visible, .fx-select:focus-within, input:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; }
button svg, .fx-select svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.fx-refresh { grid-area: reload; align-self: center; gap: 5px; width: auto; min-width: 26px; border-radius: 20px; font-size: 11px; }
.fx-refresh:has(span) { padding-inline: 9px; }
.fx-values { grid-area: values; display: grid; grid-template-rows: minmax(0,1fr) auto minmax(0,1fr); }
.fx-row { gap: 9px; }
.fx-select {
  position: relative;
  flex: 0 0 var(--chip);
  gap: clamp(5px, 2cqw, 9px);
  padding: 3px 7px 3px 3px;
  background: #b2e8ff16;
  border-radius: 100px;
  font-size: clamp(12px, 4.1cqw, 17px);
  font-weight: 650;
  box-sizing: border-box;
}
.fx-select:hover { background: #b2e8ff2a; }
.fx-select svg { margin-left: auto; width: 10px; stroke-width: 1.5; }
.fx-select select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.fx-badge {
  display: grid;
  place-items: center;
  width: clamp(21px, 14cqh, 30px);
  aspect-ratio: 1;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(145deg, #c6fbea, #58dcc1);
  box-shadow: inset 0 1px 1px #ffffff8c;
  color: #07504f;
  font-size: .96em;
  font-weight: 750;
}
.fx-badge[data-code='CNY'], .fx-badge[data-code='JPY'] { background: linear-gradient(145deg, #ffedce, #ff9e82); color: #812d23; }
.fx-badge[data-code='EUR'], .fx-badge[data-code='GBP'] { background: linear-gradient(145deg, #e3eaff, #89b0ff); color: #153782; }
.fx-badge:is([data-code='HKD'], [data-code='TWD'], [data-code='SGD'], [data-code='AUD'], [data-code='CAD']) { font-size: .65em; }
.fx-row input, .fx-row output {
  flex: 1;
  width: 0;
  padding: 0;
  min-width: 0;
  text-align: right;
  font-size: clamp(11px, min(9.6cqw, 19cqh, calc(76cqw / var(--length))), 56px);
  background: transparent;
  border: none;
  border-radius: 4px;
  color: inherit;
  letter-spacing: -.035em;
  font-weight: 520;
  line-height: 1.15;
}
.fx-row input { caret-color: var(--mint); }
.fx-row output { color: var(--mint); font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fx-divider { position: relative; height: clamp(17px, 12cqh, 28px); display: grid; align-items: center; }
.fx-divider::before { content: ''; height: 1px; background: linear-gradient(90deg, #9bccea2f, #b2f7ed47); }
.fx-divider button {
  position: absolute;
  left: calc(var(--chip) / 2);
  transform: translateX(-50%);
  height: clamp(23px, 15cqh, 30px);
  width: auto;
  aspect-ratio: 1;
  border: 1px solid #a4f9fb3b;
  background: #1c4860;
  color: #a9f3ed;
}
.fx-divider button:hover { color: #0b344b; background: var(--mint); }
.fx-meta { grid-area: meta; justify-content: space-between; gap: 5px; padding-right: 18px; color: #bbd3e7; font-size: clamp(10px, 3.45cqw, 13px); }
.fx-meta span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fx-meta [role=alert] { color: #ffcca4; }
.fx-meta time { flex: none; }
.fx-range, .fx-source { display: none; }
.is-editing :is(button, input, label) { pointer-events: none; }
@container (max-width: 288px) {
  .fx-change { display: none; }
  .fx-grid { column-gap: 6px; }
  .fx-refresh:has(span) svg { display: none; }
}
@container (min-height: 325px) {
  .is-expanded .fx-grid {
    --chip: clamp(93px, 20cqw, 148px);
    padding: 5cqh 6cqw;
    grid-template-areas: 'title reload' 'values values' 'meta meta' 'graph graph' 'source source';
    grid-template-columns: 1fr auto;
    grid-template-rows: auto minmax(110px, 1fr) auto minmax(84px, 1fr) auto;
    row-gap: 2.5cqh;
  }
  .is-expanded .fx-status { font-size: clamp(17px, 3cqw, 24px); }
  .is-expanded .fx-trend { min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0,1fr) auto; gap: 8px; }
  .is-expanded .fx-trend svg {
    width: 100%;
    height: 100%;
    min-height: 0;
    stroke-width: 2.4;
    background-image: linear-gradient(#ffffff14 1px, transparent 1px), linear-gradient(90deg, #ffffff14 1px, transparent 1px);
    background-size: 100% 25%, 10% 100%;
  }
  .is-expanded .fx-range { display: flex; justify-content: space-between; font-size: 12px; color: #bdd5e8; }
  .is-expanded .fx-source { display: block; font-size: 12px; color: #bdd5e8; }
  .is-expanded .fx-meta { font-size: clamp(12px, 2.4cqw, 17px); padding: 0; }
  .is-expanded .fx-change { display: block; font-size: 17px; }
  .is-expanded .fx-refresh, .is-expanded .fx-divider button { min-width: 32px; height: 32px; }
}
@media (prefers-reduced-motion: no-preference) {
  .spinning svg { animation: fx-spin 1.2s linear infinite; }
  @keyframes fx-spin { to { transform: rotate(360deg); } }
}
</style>
