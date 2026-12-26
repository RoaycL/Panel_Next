<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalMinute } from './useLocalMinute'
import VacationArt from './VacationArt.vue'
import { upcoming } from './calendarCards'
defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const notices = {
  2026: 'https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html',
  2027: 'https://www.forestry.gov.cn/lyj/1/szxx/20261105/695102.html',
}
const now = useLocalMinute()
const list = computed(() => upcoming(now.value))
const next = computed(() => list.value[0])
</script>

<template>
  <section class="holidays" :aria-label="t('widgetLayout.types.core.holiday')">
    <div class="vacation">
      <VacationArt />
      <div v-if="next">
        <b>{{ t(`holidayWidget.${ next.name}`) }}</b>
        <p><strong>{{ next.days > 0 ? next.days : next.days + next.length }}</strong>{{ t(next.days > 0 ? 'holidayWidget.days' : 'holidayWidget.remaining') }}</p>
        <small>{{ next.start }} · {{ t('holidayWidget.length', { n: next.length }) }}</small>
      </div>
      <b v-else>{{ t('holidayWidget.pending') }}</b>
    </div>
    <div v-if="expanded" class="schedule">
      <p>{{ t('holidayWidget.region') }}</p>
      <div v-for="item in list" :key="item.start">
        <b>{{ t(`holidayWidget.${ item.name}`) }}</b><span>{{ item.start }} – {{ item.end }}</span>
        <small v-if="item.work">{{ t('holidayWidget.work') }} {{ item.work }}</small>
      </div>
      <a v-for="(link, year) in notices" :key="year" :href="link" target="_blank" rel="noopener noreferrer">{{ year }} · {{ t('holidayWidget.source') }} ↗</a>
    </div>
  </section>
</template>

<style scoped>
.holidays { container-type: size; border-radius: var(--pn-radius-large,16px); background: #fff7e9; color: #633325; text-shadow: none; }
.vacation { height: min(100%,300px); background: linear-gradient(150deg,#fff1c4,#ffa478); position: relative; display: grid; align-items: center; isolation: isolate; font-size: min(5cqw,11cqh,30px); }
.vacation svg { position: absolute; width: 100%; height: 100%; inset: 0; z-index: -1; }
.vacation::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg,#ffedbf 4%,#ffebbded 33%,transparent 72%); z-index: -1; }
.vacation > div, .vacation > b { padding: 0 6%; }
.vacation p { margin: .25em 0; line-height: 1; }
strong { font-size: 3em; margin-right: .12em; letter-spacing: -.05em; }
.vacation small { font-weight: 600; font-size: .8em; }
.schedule { padding: 1em 5%; font-size: clamp(13px, 2cqw, 17px); }
.schedule div { display: flex; flex-wrap: wrap; gap: .5em 1.5em; padding: .72em 0; border-bottom: 1px solid #64382420; }
.schedule b { min-width: 6em; }
.schedule a { display: inline-block; padding: 1em 1.5em 0 0; }
@container (min-width: 800px) {
  .schedule { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); column-gap: 4%; font-size: 15px; }
  .schedule p { grid-column: 1 / -1; }
  .schedule div { gap: .45em .85em; align-items: center; }
  .schedule b { min-width: 0; }
}
@container (max-aspect-ratio: 1.75) { .vacation svg { width: 100%; height: auto; top: auto; bottom: 0; } }
</style>
