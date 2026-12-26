<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import { useLocalMinute } from './useLocalMinute'
import type { WorldCity } from './worldClock'
import { worldClockTime } from './worldClock'

const props = withDefaults(defineProps<{
  city1?: WorldCity
  city2?: WorldCity
  city3?: WorldCity
  expanded?: boolean
}>(), {
  city1: 'taipei',
  city2: 'london',
  city3: 'newyork',
})
const context = useWidgetContext()
const { t, locale } = useI18n()
const now = useLocalMinute()
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
}))
const clocks = computed(() => [props.city1, props.city2, props.city3].map((city) => {
  const clock = worldClockTime(city, now.value)
  return {
    ...clock,
    name: t(`worldClockWidget.cities.${city}`),
    relative: t(`worldClockWidget.${clock.relativeDay}`),
    date: props.expanded ? dateFormat.value.format(clock.cityDay) : '',
  }
}))
</script>

<template>
  <section
    class="world-clock-card"
    :class="{ 'is-dark': context?.resolvedMode === 'dark', 'is-expanded': expanded, 'is-editing': context?.editMode }"
    :aria-label="t('widgetLayout.types.core.worldclock')"
  >
    <ul class="clock-list">
      <li
        v-for="(clock, index) in clocks" :key="index"
        :class="{ 'is-night': !clock.day }"
        :title="`${clock.name} · ${clock.utc}`"
      >
        <svg class="dial" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="face" cx="50" cy="50" r="49" />
          <g class="ticks">
            <path v-for="i in 12" :key="i" :transform="`rotate(${i * 30} 50 50)`" :d="i % 3 ? 'M50 9v3' : 'M50 8v7'" />
          </g>
          <path class="hour" :transform="`rotate(${clock.hourAngle} 50 50)`" d="M50 50V27" />
          <path class="minute" :transform="`rotate(${clock.minuteAngle} 50 50)`" d="M50 56V17" />
          <circle class="pin" cx="50" cy="50" r="4.5" />
        </svg>
        <div class="place">
          <strong>{{ clock.name }}</strong>
          <span class="caption">
            {{ clock.relative }} <span class="offset">· {{ clock.utc }}</span>
          </span>
        </div>
        <time :datetime="clock.time">{{ clock.time }}</time>
        <span v-if="expanded" class="full-date">{{ clock.date }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.world-clock-card {
  container-type: size;
  color: var(--pn-widget-text-color, inherit);
  background: var(--pn-widget-background);
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
}
.clock-list {
  height: 100%;
  margin: 0;
  box-sizing: border-box;
  list-style: none;
  display: grid;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  padding: 5px clamp(8px, 5cqw, 20px) clamp(18px, 13cqh, 24px);
  line-height: 1.1;
}
.is-editing .clock-list { padding-block: 4px; }
li {
  --dial-bg: #fff5d6;
  --dial-fg: #735025;
  --dial-accent: #d97706;
  display: grid;
  align-items: center;
  grid-template-columns: auto minmax(0, 1fr) auto;
  column-gap: clamp(6px, 3.5cqw, 16px);
  min-width: 0;
}
li + li { border-top: 1px solid color-mix(in srgb, currentColor 12%, transparent); }
.is-night {
  --dial-bg: #263654;
  --dial-fg: #e0e9ff;
  --dial-accent: #99c7ff;
}
.dial {
  width: min(15cqw, 22cqh, 64px);
  stroke-linecap: round;
  stroke: var(--dial-fg);
  stroke-width: 6;
}
.face { fill: var(--dial-bg); stroke: none; }
.is-dark .is-night .face { stroke: #809ed1; stroke-width: 1.5; }
.ticks { stroke-width: 3; opacity: .6; }
.minute { stroke: var(--dial-accent); stroke-width: 4; }
.pin { fill: var(--dial-fg); stroke: none; }
.place { min-width: 0; display: grid; gap: clamp(2px, 2cqh, 7px); }
strong, .caption { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
strong { font-size: clamp(12px, min(6.2cqw, 10.8cqh), 22px); font-weight: 600; }
.caption, .full-date {
  color: var(--pn-widget-muted-text, currentColor);
  font-size: clamp(10px, min(4.6cqw, 7.6cqh), 14px);
}
time { font-size: clamp(16px, min(10cqw, 16cqh), 40px); font-variant-numeric: tabular-nums; letter-spacing: -.035em; font-weight: 550; }
@container (max-width: 265px) {
  .offset { display: none; }
}
@container (max-width: 175px) {
  li { grid-template-columns: minmax(0, 1fr) auto; }
  .dial { display: none; }
}
@container (max-height: 108px) {
  .clock-list { padding-block: 2px; }
  .caption, .full-date { display: none; }
}
.is-expanded .clock-list {
  padding: 5%;
  column-gap: 4cqw;
}
.is-expanded .dial { width: min(18cqw, 21cqh, 125px); }
.is-expanded strong { font-size: clamp(15px, min(5cqw, 8cqh), 26px); }
.is-expanded time { font-size: clamp(22px, min(10cqw, 13cqh), 54px); }
.is-expanded .caption, .full-date { font-size: clamp(11px, 3.5cqw, 16px); }
.is-expanded .offset { display: inline-block; white-space: nowrap; }
.is-expanded li { grid-template-rows: 1fr auto auto 1fr; row-gap: 5px; }
.is-expanded .dial { grid-row: 1 / -1; }
.is-expanded .place, .is-expanded time { grid-row: 2; }
.full-date { grid-row: 3; grid-column: 2 / -1; }
@container (min-width: 600px) and (min-height: 275px) {
  .is-expanded .clock-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: 1fr;
    padding: 0 3%;
    column-gap: 0;
  }
  .is-expanded li {
    display: flex;
    flex-direction: column;
    justify-content: center;
    text-align: center;
    gap: min(3.5cqh, 24px);
    border-top: none;
  }
  .is-expanded li + li { border-left: 1px solid color-mix(in srgb, currentColor 12%, transparent); }
  .is-expanded .place { max-width: 100%; order: -1; }
  .is-expanded strong { font-size: min(2.8cqw, 6cqh, 34px); }
  .is-expanded .dial { width: min(21cqw, 42cqh, 340px); }
  .is-expanded .ticks { stroke-width: 1.4; }
  .is-expanded .hour { stroke-width: 3.8; }
  .is-expanded .minute { stroke-width: 2.3; }
  .is-expanded time { font-size: min(7cqw, 13cqh, 98px); }
  .is-expanded .caption, .full-date { font-size: min(2cqw, 4.4cqh, 21px); }
}
@container (max-width: 599px) and (min-height: 360px) {
  .is-expanded strong, .is-expanded .caption { white-space: normal; overflow-wrap: anywhere; }
  .is-expanded li { row-gap: 3px; }
}
@container (max-height: 274px) {
  .is-expanded .clock-list { padding: 0 5%; }
  .is-expanded li { grid-template-rows: 1fr; }
  .is-expanded .place, .is-expanded time { grid-row: 1; }
  .is-expanded .full-date { display: none; }
  .is-expanded .caption { font-size: clamp(10px, 5.4cqh, 14px); }
}
</style>
