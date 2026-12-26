<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import MealArt from './MealArt.vue'
import { mealTypes, menuChoices, nextMeal, parseMenu } from './meal'
import type { MealCategory } from './meal'

const props = defineProps<{ menu?: string, expanded?: boolean }>()
const context = useWidgetContext()
const { t } = useI18n()
const custom = computed(() => parseMenu(props.menu))
const categories = computed<MealCategory[]>(() =>
  custom.value.length ? ['menu', 'all', ...mealTypes] : ['all', ...mealTypes],
)
const category = ref<MealCategory>(categories.value[0])
const index = ref(0)
const choices = computed(() => menuChoices(category.value, custom.value))
const dish = computed(() => choices.value[index.value])
const name = computed(() => category.value === 'menu' ? dish.value.name : t(`mealWidget.dishes.${dish.value.name}`))

function select(value: MealCategory) {
  category.value = value
  index.value = 0
}

function shuffle() {
  if (!context?.editMode) index.value = nextMeal(index.value, choices.value.length)
}

watch(custom, () => select(categories.value[0]), { flush: 'sync' })
</script>

<template>
  <section class="meal-card" :class="{ expanded }" :aria-label="t('mealWidget.title')">
    <div class="poster">
      <div class="copy">
        <span class="eyebrow">{{ t('mealWidget.title') }}</span>
        <strong aria-live="polite" :class="{ long: name.length > 5 }" :title="name">{{ name }}</strong>
        <button
          type="button" class="shuffle" data-no-drag :disabled="context?.editMode || choices.length < 2"
          @click.stop="shuffle" @keydown.enter.stop @keydown.space.stop
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 6h2q3 0 5 4l3 5q2 3 5 3h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m5-7q1-2 4-2h3m-3-3 3 3-3 3" />
          </svg>
          {{ t('mealWidget.shuffle') }}
        </button>
      </div>
      <div class="illustration">
        <svg class="sparkles" viewBox="0 0 240 240" fill="#fff9cf" aria-hidden="true">
          <path d="M2 54q11-1 12-14 1 13 12 14-11 1-12 14Q13 55 2 54m211 102q14-1 15-16 1 15 15 16-14 1-15 16-1-15-15-16" />
          <circle cx="35" cy="23" r="4" /><circle cx="217" cy="183" r="3" />
        </svg>
        <MealArt :key="dish.name" :kind="dish.kind" class="dish" />
      </div>
    </div>
    <div v-if="expanded" class="filters" role="group" :aria-label="t('mealWidget.categories')" data-no-drag>
      <button
        v-for="item in categories" :key="item" type="button" :aria-pressed="category === item" :disabled="context?.editMode"
        @click.stop="select(item)" @keydown.enter.stop @keydown.space.stop
      >
        {{ t(`mealWidget.${item}`) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.meal-card {
  container-type: size;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--pn-radius-large, 16px);
  color: #552413;
  background: radial-gradient(ellipse at 105% 115%, #ff814b, transparent 54%),
    linear-gradient(118deg, #fff2bf, #ffdb73 53%, #ffb83d);
  box-shadow: var(--pn-widget-shadow), inset 0 1px 1px #fff8;
  line-height: 1.2;
  text-shadow: none;
}
.poster { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 1cqw 0 6cqw; }
.copy { display: grid; justify-items: start; gap: min(2cqw, 4cqh); width: 46cqw; }
.eyebrow { color: #914322; font-size: clamp(12px, min(4.5cqw, 10cqh), 24px); font-weight: 650; }
strong {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  max-width: 100%;
  font-size: min(9cqw, 19cqh, 72px);
  font-weight: 850;
  letter-spacing: -.035em;
  text-wrap: balance;
}
strong.long { font-size: min(7.5cqw, 14cqh, 54px); }
.illustration { position: relative; flex: none; width: min(48cqw, 95cqh); aspect-ratio: 1; }
.sparkles, .dish { position: absolute; inset: 0; width: 100%; height: 100%; }
.sparkles { transform: scale(1.05); }
button {
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  padding: .7em 1em;
  border: none;
  border-radius: 999px;
  color: #713212;
  background: #fff9deba;
  white-space: nowrap;
}
.shuffle, button[aria-pressed=true] { color: #fffdf0; background: linear-gradient(#f65427, #d53717); box-shadow: 0 .23em .55em #de4d1838; }
.shuffle {
  display: inline-flex;
  align-items: center;
  gap: .45em;
  margin-top: min(2cqw, 4cqh);
  font-size: clamp(11px, min(4.55cqw, 9cqh), 23px);
  padding: .63em 1.1em;
}
.shuffle svg { width: 1.12em; }
button:focus-visible { outline: 2px solid #79371e; outline-offset: 2px; }
button:enabled:hover { filter: brightness(1.08); }
button:enabled:active { transform: translateY(1px); }
button:disabled { cursor: inherit; opacity: .65; }
.expanded .illustration { width: min(47cqw, 73cqh); }
.expanded .poster { justify-content: space-evenly; }
.filters {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: .55em;
  font-size: clamp(12px, min(3.5cqw, 3.5cqh), 18px);
  padding: 0 4cqw 5cqh;
}
@container (max-aspect-ratio: 1/1) {
  .expanded .poster { flex-direction: column-reverse; padding: 0; }
  .expanded .illustration { width: min(76cqw, 42cqh); }
  .expanded .copy { width: 92cqw; justify-items: center; text-align: center; }
  .expanded strong { font-size: min(10cqw, 7cqh); }
  .expanded strong.long { font-size: min(8cqw, 5.5cqh); }
}
@media (prefers-reduced-motion: no-preference) {
  .dish { animation: serve .32s ease-out; }
  @keyframes serve {
    from { transform: translateY(-6%) rotate(6deg) scale(.9); }
    65% { transform: translateY(1%) rotate(-2deg) scale(1.02); }
  }
}
</style>
