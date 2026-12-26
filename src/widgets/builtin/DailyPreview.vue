<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SvgIcon from '@/components/common/SvgIcon/index.vue'
import { galleryMeta } from '@/dashboard/widgetCatalog'
import InkLandscape from './InkLandscape.vue'
import MealArt from './MealArt.vue'
import VacationArt from './VacationArt.vue'
import WaterGlass from './WaterGlass.vue'
import { palettes, paletteCss } from './palettes'
import { thoughts, sentences } from './postcards'
import { films, upcoming } from './calendarCards'

const props = defineProps<{ type: string }>()
const { t, locale } = useI18n()
const zh = computed(() => locale.value.startsWith('zh'))
const name = computed(() => props.type.slice(5))
const next = upcoming(new Date())[0]
const samples = computed<Record<string, string>>(() => ({
  bookmarks: 'Work  /  Design',
  timestamp: '1 800 000 000 s',
  encrypt: 'AES · 256',
  family: zh.value ? '妈妈的姐姐 → 姨妈' : 'Mom’s sister → Aunt',
  uppercase: '壹仟贰佰元整',
  ranking: '2026  /  TOP 30',
}))
</script>

<template>
  <div class="sample" :class="name">
    <template v-if="type === 'core.poetry'">
      <InkLandscape />
      <strong>白日依山尽<br>黄河入海流</strong>
      <span>王之涣</span>
    </template>
    <template v-else-if="type === 'core.meal'">
      <MealArt />
      <small>NOODLES</small>
      <strong>{{ zh ? '牛肉面' : 'Beef noodles' }}</strong>
      <span>⤨</span>
    </template>
    <template v-else-if="type === 'core.english'">
      <small>DAILY ENGLISH</small>
      <strong>{{ sentences[1][0] }}</strong>
      <span>{{ sentences[1][1] }}</span>
    </template>
    <template v-else-if="type === 'core.wallpaper'">
      <SvgIcon icon="mdi-image-outline" />
      <small>DEWANG  /  UNSPLASH</small>
    </template>
    <template v-else-if="type === 'core.exchange'">
      <small>USD  ⇄  CNY</small>
      <div><b>$</b><span>⇄</span><b>¥</b></div>
    </template>
    <template v-else-if="type === 'core.water'">
      <WaterGlass />
      <small>62%</small>
      <strong>1,250 <span>mL</span></strong>
      <i />
    </template>
    <template v-else-if="type === 'core.gradient'">
      <div :style="{ background: paletteCss(0, 125) }" />
      <small>01  /  125°</small>
      <strong>{{ palettes[0][zh ? 0 : 1] }}</strong>
      <span><i v-for="color in palettes[0].slice(2)" :key="color" :style="{ background: color }" /></span>
    </template>
    <template v-else-if="type === 'core.holiday'">
      <VacationArt />
      <strong>{{ next ? t(`holidayWidget.${ next.name}`) : t('holidayWidget.pending') }}</strong>
      <span v-if="next">{{ next.start }}</span>
    </template>
    <template v-else-if="type === 'core.quote'">
      <b>“</b><strong>{{ thoughts[0][zh ? 0 : 1] }}</strong>
    </template>
    <template v-else-if="type === 'core.flipclock'">
      <b>09</b><span>:</span><b>41</b>
    </template>
    <template v-else-if="type === 'core.film'">
      <small>FILM  /  {{ films[0][2] }}</small>
      <strong>{{ films[0][zh ? 0 : 1] }}</strong>
      <span>{{ films[0][zh ? 3 : 4] }}</span>
    </template>
    <template v-else>
      <SvgIcon :icon="galleryMeta[type].icon" />
      <small>{{ t(`widgetLayout.types.core.${ name}`) }}</small>
      <strong>{{ samples[name] }}</strong>
    </template>
  </div>
</template>

<style scoped>
.sample {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  width: 100%;
  height: 100%;
  padding: 0 8%;
  gap: 6px;
  color: #eff4ff;
  background: #253253;
  line-height: 1.25;
  font-size: clamp(13px, 5.2cqw, 19px);
}
.sample > * { position: relative; }
.sample > small { font-weight: 700; font-size: 10px; letter-spacing: .15em; }
.sample > span { font-size: 12px; }
.sample > svg { width: 2em; height: 2em; }
.poetry { color: #1c4047; font-family: "Songti SC", serif; letter-spacing: .18em; }
.poetry > :first-child, .gradient > div { position: absolute; inset: 0; z-index: -1; }
.poetry strong { font-size: 1.24em; line-height: 1.5; }
.poetry span { color: #fff7ea; padding: 2px 5px; background: #a63828; border-radius: 2px; font-size: 10px; }
.meal { color: #703216; background: linear-gradient(110deg, #fff4cc, #ffab61); }
.meal > svg, .water > svg { position: absolute; top: 4%; right: 4%; width: 46%; height: 92%; }
.meal strong { font-size: 1.3em; width: 53%; }
.meal span { background: #ba4020; color: white; border-radius: 20px; padding: 1px 13px; font: bold 16px sans-serif; }
.english, .wallpaper { background: linear-gradient(90deg,#0c203ec2, #15193222), url('@/assets/postcard-sky.jpg') center 55% / cover; }
.english strong { font-family: Georgia, serif; font-size: 1.23em; max-width: 13em; }
.wallpaper { justify-content: flex-end; padding-bottom: 12px; background: linear-gradient(0deg,#15102499,transparent 52%), url('@/assets/postcard-sky.jpg') center 28% / cover; }
.exchange { align-items: center; gap: 12px; background: radial-gradient(ellipse at top right, #32797d, #1a344b 72%); }
.exchange div { display: flex; align-items: center; gap: .9em; }
.exchange b { display: grid; place-items: center; height: 2em; width: 2em; color: #183348; background: #6defcd; border-radius: 50%; font: 700 1.6em Georgia, serif; box-shadow: 0 4px #2a9e90; }
.exchange b:last-child { background: #ffc974; box-shadow: 0 4px #d27e4a; }
.water { background: linear-gradient(145deg,#e4fcff,#83d4fb); color: #105087; }
.water strong { font-size: 1.62em; }
.water span { font-size: .6em; }
.water i { background: linear-gradient(90deg,#007ce0 62%,#ffffff95 62%); width: 45%; height: 6px; border-radius: 6px; }
.gradient strong { font-size: 1.5em; }
.gradient span { display: flex; gap: 4px; }
.gradient i { width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; }
.holiday { background: #ffdeb1; color: #783417; }
.holiday svg { position: absolute; width: 100%; height: 100%; inset: 0; mask-image: linear-gradient(90deg,transparent 15%,black 68%); }
.holiday strong { font-size: 1.3em; }
.quote { color: #883c20; background: linear-gradient(140deg, #fff6df, #ffc2a3); }
.quote b { color: #bd5528; font: bold 60px/.45 Georgia, serif; }
.quote strong { font-family: Georgia, "Songti SC", serif; }
.flipclock { flex-direction: row; align-items: center; background: #101114; }
.flipclock b { padding: .1em .25em; font-size: min(17cqw, 48cqh); background: linear-gradient(#33363c 49%,#0e0f12 49% 51%,#292c31 51%); border-radius: 8px; }
.flipclock span { font-size: 2em; }
.film { background: radial-gradient(circle at 86% 60%,#f2ac4f 14%,#cb462d 14.5% 26%,transparent 26.5%), #202337; }
.film > * { max-width: 60%; }
.film strong { font: bold 1.3em Georgia, "Songti SC", serif; }
.bookmarks { background: linear-gradient(120deg,#56338b,#9362d8); }
.timestamp { color: #ccffdc; background: #163c3c; font-family: monospace; }
.encrypt { background: repeating-linear-gradient(135deg,#13394a 0 2px,#163e50 2px 12px); color: #74efe0; }
.family { color: #7d304d; background: #ffdfdf; }
.uppercase { color: #823429; background: #f6eee3; font-family: "Songti SC", serif; }
.ranking { background: linear-gradient(110deg,#29334e,#325d97); color: #ffe398; }
</style>
