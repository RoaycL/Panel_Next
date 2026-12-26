<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalMinute } from './useLocalMinute'
import { dayIndex, films } from './calendarCards'
import { useWidgetContext } from '../context'
defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const ctx = useWidgetContext()
const now = useLocalMinute()
const day = computed(() => dayIndex(now.value))
const offset = ref(0)
watch(day, () => { offset.value = 0 })
const index = computed(() => (day.value + offset.value) % films.length)
const film = computed(() => films[index.value])
const en = computed(() => !locale.value.startsWith('zh'))
const label = computed(() => {
  const date = new Date(now.value)
  date.setDate(date.getDate() + offset.value)
  return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', weekday: 'short' }).format(date)
})
</script>

<template>
  <section class="film" :aria-label="t('widgetLayout.types.core.film')">
    <div class="art-frame">
      <div class="poster" :style="{ filter: `hue-rotate(${index * 43}deg)` }" aria-hidden="true">
        <i v-for="n in 16" :key="n" :style="{ transform: `rotate(${22.5 * n}deg) translateY(-30%)` }" />
      </div>
    </div>
    <div class="film-body">
      <header>{{ label }} · CINEMA</header>
      <strong>{{ film[en ? 1 : 0] }}</strong>
      <p>{{ film[2] }} · {{ film[en ? 0 : 1] }}</p>
      <span v-if="expanded">{{ film[en ? 4 : 3] }}</span>
      <footer data-no-drag>
        <button type="button" :aria-label="t('visualWidget.prev')" :disabled="ctx?.editMode" @click.stop="offset--">
          ‹
        </button>
        <button type="button" :disabled="ctx?.editMode" @click.stop="offset = 0">
          {{ t('visualWidget.today') }}
        </button>
        <button type="button" :aria-label="t('visualWidget.next')" :disabled="ctx?.editMode" @click.stop="offset++">
          ›
        </button>
        <a v-if="expanded" :href="`https://search.douban.com/movie/subject_search?search_text=${encodeURIComponent(film[0])}`" target="_blank" rel="noreferrer noopener">{{ t('visualWidget.findFilm') }} ↗</a>
      </footer>
    </div>
  </section>
</template>

<style scoped>
.film { container-type: size; position: relative; border-radius: var(--pn-radius-large,16px); color: #fff0cb; background: #21192a; text-shadow: none; isolation: isolate; }
.film::after { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg,#191325 5%,#191325fa 24%,#191325aa 50%,transparent 88%); }
.art-frame { position: absolute; inset: 0; overflow: hidden; z-index: -2; }
.poster { position: absolute; right: -16%; top: 50%; transform: translateY(-50%); width: 69%; aspect-ratio: 1; display: grid; place-items: center; background: radial-gradient(circle,#170f20 12%,#fd9e4c 13%,#bf282e 52%,#25172f 70%); border-radius: 100%; overflow: hidden; }
.poster i { position: absolute; width: 38%; height: 86%; border-radius: 100%; border: 1.3cqw solid #ffbd64b8; }
.film-body { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 0 6%; height: 100%; font-size: clamp(11px,4cqw,24px); }
header { font-size: .8em; letter-spacing: .1em; font-weight: 600; }
strong { max-width: 86%; font: 700 min(8cqw,17cqh,68px)/1.08 Georgia,"Songti SC",serif; margin-top: .48em; }
p { margin: .24em 0 .9em; font-size: .95em; }
span { margin-bottom: 2em; font-size: 1.25em; }
footer { display: flex; align-items: center; gap: .5em; }
button, a { line-height: 1; font-weight: 600; padding: .52em .82em; min-height: 26px; background: #fff1c625; color: inherit; border-radius: 22px; border: 0; cursor: pointer; }
button:first-child, button:nth-child(3) { padding: .1em .5em; font-size: 1.45em; }
</style>
