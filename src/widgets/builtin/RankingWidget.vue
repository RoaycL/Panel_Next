<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
// 2026 BCUR main table, top 30 only. https://www.shanghairanking.cn/rankings/bcur/2026
const rows = [
  ['清华大学', '北京', 1087.1],
  ['北京大学', '北京', 1036.3],
  ['浙江大学', '浙江', 895.6],
  ['上海交通大学', '上海', 894.2],
  ['复旦大学', '上海', 792.4],
  ['南京大学', '江苏', 708.5],
  ['中国科学技术大学', '安徽', 653.1],
  ['武汉大学', '湖北', 638.7],
  ['华中科技大学', '湖北', 638],
  ['西安交通大学', '陕西', 620.8],
  ['北京航空航天大学', '北京', 612.8],
  ['哈尔滨工业大学', '黑龙江', 607.7],
  ['中山大学', '广东', 597.6],
  ['北京理工大学', '北京', 595.4],
  ['东南大学', '江苏', 592.3],
  ['四川大学', '四川', 581.3],
  ['中国人民大学', '北京', 558.1],
  ['同济大学', '上海', 556.6],
  ['北京师范大学', '北京', 553.2],
  ['天津大学', '天津', 544.2],
  ['南开大学', '天津', 528.8],
  ['山东大学', '山东', 527.1],
  ['西北工业大学', '陕西', 519.2],
  ['中国农业大学', '北京', 519.1],
  ['厦门大学', '福建', 512.5],
  ['吉林大学', '吉林', 498.2],
  ['中南大学', '湖南', 497],
  ['大连理工大学', '辽宁', 495.4],
  ['华东师范大学', '上海', 469.1],
  ['南方科技大学', '广东', 466.9],
] as const
const query = ref('')
const matches = computed(() => rows.map(([name, province, score], index) => ({ name, province, score, rank: index + 1 }))
  .filter(row => [row.name, row.province].some(field => field.includes(query.value.trim()))))
</script>

<template>
  <section class="rankings" :aria-label="t('widgetLayout.types.core.ranking')">
    <header>
      <b>{{ t('visualWidget.ranking') }}</b>
      <a target="_blank" rel="noreferrer noopener" href="https://www.shanghairanking.cn/rankings/bcur/2026">{{ t('visualWidget.full') }} ↗</a>
    </header>
    <input v-if="expanded" v-model="query" type="search" :placeholder="t('visualWidget.college')" :aria-label="t('visualWidget.college')">
    <ol>
      <li v-for="row in (expanded ? matches : matches.slice(0, 3))" :key="row.rank">
        <span>{{ row.rank }}</span><b>{{ row.name }}</b><small>{{ row.province }}</small><strong>{{ row.score.toFixed(1) }}</strong>
      </li>
      <li v-if="!matches.length">
        {{ t('visualWidget.none') }}
      </li>
    </ol>
  </section>
</template>

<style scoped>
.rankings { display: flex; flex-direction: column; padding: 12px 14px 20px; background: linear-gradient(130deg,#17243e,#2c4273); color: #f6f3f0; text-shadow: none; container-type: size; border-radius: var(--pn-radius-large,16px); }
header, li { display: flex; align-items: center; gap: .64em; font-size: clamp(11px,4.3cqw,20px); }
header { justify-content: space-between; color: #ffde97; letter-spacing: .02em; margin-bottom: .45em; }
a { font-size: .82em; color: inherit; }
ol { flex: 1; display: grid; overflow-y: auto; }
li { border-bottom: 1px solid #ffffff17; min-height: 1.8em; }
li:last-child { border: 0; }
li span { font-size: .9em; font-weight: 700; width: 1.6em; text-align: center; border-radius: 6px; background: #ffffff1a; }
li:nth-child(-n+3) span { background: #ffde97; color: #4f351e; }
li small { opacity: .7; margin-left: auto; }
li strong { min-width: 3.8em; text-align: right; font-variant-numeric: tabular-nums; }
input { padding: .5em .8em; border-radius: 8px; background: #ffffff18; font-size: 17px; }
</style>
