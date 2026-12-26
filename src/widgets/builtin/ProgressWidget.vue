<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { timeProgress } from './timeProgress'
import { useLocalMinute } from './useLocalMinute'

defineProps<{ expanded?: boolean }>()
const { locale, t } = useI18n()
const now = useLocalMinute()
const periods = computed(() => timeProgress(now.value))
const date = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric' }))
const percent = computed(() => new Intl.NumberFormat(locale.value, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }))
</script>

<template>
  <section class="progress-card" :aria-label="t('widgetLayout.types.core.progress')">
    <div class="periods">
      <div v-for="period in periods" :key="period.key" class="period">
        <div class="label">
          <strong>{{ t(`progressWidget.${period.key}`) }}</strong>
          <small v-if="expanded">
            {{ date.format(period.start) }}<template v-if="period.key !== 'day'"> – {{ date.format(period.end.getTime() - 1) }}</template>
          </small>
          <span>{{ percent.format(period.percent / 100) }}</span>
        </div>
        <div class="track" role="progressbar" :aria-label="t(`progressWidget.${period.key}`)" :aria-valuenow="period.percent">
          <i :style="{ width: `${period.percent }%` }" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.progress-card {
  display: grid;
  place-items: center;
  container-type: size;
  padding: 10px 14px 20px;
  color: var(--pn-widget-text-color);
  background: var(--pn-widget-background);
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
}
.periods { width: min(100%, 720px); display: grid; gap: min(5cqh, 38px); }
.period { --fill: var(--pn-color-accent, #0f9f75); }
.period:nth-child(2) { --fill: #469be8; }
.period:nth-child(3) { --fill: #a78bfa; }
.period:nth-child(4) { --fill: #f6a04e; }
.label { display: flex; align-items: baseline; gap: 1em; font-size: clamp(11px, 9cqh, 26px); line-height: 1.14; }
.label strong { font-weight: 600; }
.label span { margin-left: auto; font-variant-numeric: tabular-nums; }
.label small { font-size: .75em; color: var(--pn-widget-muted-text); }
.track { height: clamp(4px, 4cqh, 17px); margin-top: min(2.6cqh, 12px); border-radius: 20px; background: color-mix(in srgb, currentColor 11%, transparent); }
.track i { display: block; height: 100%; border-radius: inherit; background: var(--fill); }
@container (max-width: 380px) { .label small { display: none; } }
</style>
