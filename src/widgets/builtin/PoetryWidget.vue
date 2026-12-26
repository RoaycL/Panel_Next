<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import { useLocalMinute } from './useLocalMinute'
import { dailyPoemIndex, poemIndex, poems } from './poetry'
import InkLandscape from './InkLandscape.vue'

const props = defineProps<{ expanded?: boolean }>()
const context = useWidgetContext()
const { t } = useI18n()
const now = useLocalMinute()
const today = computed(() => dailyPoemIndex(now.value))
const selected = ref(today.value)
watch(today, index => { selected.value = index })
const poem = computed(() => poems[selected.value])
const lines = computed(() => {
  const { lines, excerpt } = poem.value
  return props.expanded ? lines : lines.slice(excerpt, excerpt + 2)
})
function turn(index: number) {
  if (!context?.editMode) selected.value = poemIndex(index)
}
</script>

<template>
  <article
    class="poetry-card" :class="{ expanded, night: context?.resolvedMode === 'dark' }"
    :aria-label="t('poetryWidget.title')"
  >
    <InkLandscape :dark="context?.resolvedMode === 'dark'" />
    <div class="inscription" lang="zh-CN" aria-live="polite" aria-atomic="true">
      <h2 v-if="expanded">
        {{ poem.title }}
      </h2>
      <p class="attribution">
        <span class="seal">唐</span>
        <span>{{ poem.author }}</span>
        <span v-if="!expanded">《{{ poem.title }}》</span>
      </p>
      <p class="couplet">
        <span v-for="(line, index) in lines" :key="index">{{ line }}</span>
      </p>
    </div>
    <div
      v-if="!context?.editMode" class="page-turn" data-no-drag
      @keydown.left.prevent.stop="turn(selected - 1)" @keydown.right.prevent.stop="turn(selected + 1)"
    >
      <button v-if="expanded" type="button" :title="t('poetryWidget.previous')" :aria-label="t('poetryWidget.previous')" @click.stop="turn(selected - 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4l6-6M4 12l6 6" /></svg>
      </button>
      <button v-if="expanded" type="button" class="today" :disabled="selected === today" @click.stop="turn(today)">
        {{ t('poetryWidget.today') }}
      </button>
      <button type="button" :title="t('poetryWidget.next')" :aria-label="t('poetryWidget.next')" @click.stop="turn(selected + 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16l-6-6M20 12l-6 6" /></svg>
      </button>
    </div>
  </article>
</template>

<style scoped>
.poetry-card {
  --ink: #1d3939;
  --faint: #51645d;
  --seal: #ad3f2a;
  --button: rgb(250 248 235 / 70%);
  position: relative;
  isolation: isolate;
  container-type: size;
  display: grid;
  align-items: center;
  width: 100%;
  height: 100%;
  border-radius: var(--pn-radius-large, 18px);
  color: var(--ink);
  background: #f7f3e7;
  box-shadow: var(--pn-widget-shadow);
  text-shadow: none;
}
.night { --ink: #fff6df; --faint: #d0d9d5; --seal: #c04933; --button: rgb(15 36 51 / 65%); background: #142738; }
.inscription {
  position: relative;
  width: max-content;
  margin-left: 8cqw;
  font-family: "Songti SC", STSong, "Noto Serif CJK SC", "Source Han Serif SC", SimSun, serif;
  white-space: nowrap;
}
h2, p { margin: 0; }
.attribution { display: flex; align-items: center; color: var(--faint); font-size: clamp(10px, min(4cqw, 8cqh), 16px); line-height: 1; font-weight: 600; }
.seal {
  display: grid;
  place-items: center;
  transform: rotate(-4deg);
  margin-right: .7em;
  width: 1.5em;
  height: 1.55em;
  border-radius: 18% 12% 16% 9%;
  background: var(--seal);
  color: #fff1d4;
  box-shadow: inset 0 0 0 1px var(--seal), inset 0 0 0 1.6px #ffdfb8;
  font-family: STKaiti, KaiTi, "Songti SC", serif;
  font-weight: 700;
}
.couplet { display: grid; gap: .3em; margin-top: .6em; font-size: min(7.4cqw, 15cqh); letter-spacing: .11em; font-weight: 600; line-height: 1.2; }
.page-turn { position: absolute; top: 7cqh; right: 4cqw; display: flex; gap: 6px; }
button {
  display: grid;
  place-items: center;
  width: clamp(24px, 8cqw, 30px);
  aspect-ratio: 1;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--ink) 14%, transparent);
  border-radius: 50%;
  color: var(--ink);
  background: var(--button);
  cursor: pointer;
}
button svg { width: 65%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
button:hover:enabled { color: #fff; background: var(--seal); }
button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
button:disabled { opacity: .65; cursor: default; }
.expanded .inscription { margin-left: 12cqw; padding-bottom: 8cqh; }
h2 { color: var(--ink); font-size: min(5.8cqw, 7.5cqh); font-weight: 700; line-height: 1.25; letter-spacing: .07em; }
.expanded .attribution { font-size: clamp(12px, min(2.6cqw, 3.5cqh), 21px); margin: 2.5cqh 0 4.5cqh; }
.expanded .couplet { margin-top: 0; font-size: min(5.5cqw, 6.5cqh); gap: .45em; letter-spacing: .18em; }
.expanded .page-turn { inset: auto auto 6cqh 12cqw; }
.expanded button { width: clamp(30px, 6cqh, 42px); }
.expanded .today { width: auto; aspect-ratio: auto; padding: 0 1em; font-size: clamp(12px, 2.5cqh, 16px); border-radius: 30px; }
@container (aspect-ratio < 1) {
  .expanded .inscription { margin: 0 auto; padding: 0 0 24cqh; text-align: center; }
  .expanded h2 { font-size: min(8.5cqw, 6cqh); }
  .expanded .attribution { justify-content: center; margin: 2cqh auto 3cqh; }
  .expanded .couplet { font-size: min(7.3cqw, 5cqh); text-indent: 1em; }
  .expanded .page-turn { inset: auto auto 4cqh 50%; transform: translateX(-50%); white-space: nowrap; }
}
</style>
