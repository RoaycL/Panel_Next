<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext, useWidgetStorage } from '../context'
import { useLocalMinute } from './useLocalMinute'
import type { WaterConfig } from './water'
import { todayDrinks, waterState } from './water'
import WaterGlass from './WaterGlass.vue'

const props = defineProps<WaterConfig & { expanded?: boolean }>()
const { t, locale } = useI18n()
const context = useWidgetContext()
const storage = useWidgetStorage()
const now = useLocalMinute()
const key = 'water.v1'
const raw = ref<unknown>(storage.read(key))
const busy = ref(false)
const failed = ref(false)
const drinks = computed(() => todayDrinks(raw.value, now.value.getTime()))
const status = computed(() => waterState(drinks.value, props, now.value.getTime()))
const format = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))
let stop: (() => void) | undefined
onMounted(() => { stop = storage.subscribe(key, () => { raw.value = storage.read(key) }) })
onUnmounted(() => stop?.())

async function change(add: boolean) {
  if (context?.editMode || busy.value) return
  busy.value = true
  try {
    now.value = new Date()
    const at = now.value.getTime()
    const next = todayDrinks(storage.read(key), at)
    if (add) next.push({ ml: props.cup, at })
    else next.pop()
    failed.value = !await storage.write(key, next)
    raw.value = storage.read(key)
  }
  catch { failed.value = true }
  finally { busy.value = false }
}
</script>

<template>
  <section class="water-card" :class="{ dark: context?.resolvedMode === 'dark' }" :aria-label="t('widgetLayout.types.core.water')">
    <div class="water-body">
      <div class="water-info">
        <header role="status">
          <span>{{ t(failed ? 'waterWidget.failed' : status.complete ? 'waterWidget.done' : status.due ? 'waterWidget.due' : 'waterWidget.today') }}</span>
          <b>{{ status.percent }}%</b>
        </header>
        <div class="amount">
          <strong>{{ status.ml }}</strong><span>/ {{ goal }} mL</span>
        </div>
        <div class="controls" data-no-drag>
          <button type="button" :disabled="busy || context?.editMode" @click.stop="change(true)">
            + {{ cup }} mL
          </button>
          <button type="button" :title="t('waterWidget.undo')" :aria-label="t('waterWidget.undo')" :disabled="!drinks.length || busy || context?.editMode" @click.stop="change(false)">
            ↶
          </button>
        </div>
      </div>
      <WaterGlass :percent="status.percent" />
    </div>
    <div v-if="expanded" class="history">
      <strong>{{ t('waterWidget.history') }}</strong>
      <p>{{ interval ? t('waterWidget.notice', { interval }) : t('waterWidget.off') }}</p>
      <ul>
        <li v-for="(drink, index) in drinks" :key="index">
          {{ format.format(drink.at) }} · {{ drink.ml }} mL
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.water-card {
  container-type: size; display: grid; place-content: center; grid-template-columns: min(100%, 740px);
  padding: 10px 15px; color: #085080; background: radial-gradient(circle at 95% 5%,#e9fdff,transparent 48%),linear-gradient(120deg,#edfaff,#a2e7fd 90%);
  border-radius: var(--pn-radius-large, 16px); box-shadow: var(--pn-widget-shadow); text-shadow: none;
}
.dark { color: #dcfaff; background: radial-gradient(circle at 90% 20%,#137bb5,transparent 55%),linear-gradient(135deg,#103259,#0b5989); }
.water-body { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: clamp(11px, 4.4cqw, 25px); }
.water-body svg { width: 38%; max-height: min(94cqh, 320px); }
.water-info { width: 60%; display: grid; gap: min(8cqh, 26px); }
header, .controls, .amount { display: flex; align-items: center; gap: .52em; }
header { font-weight: 650; }
header b { padding: .2em .6em; border-radius: 50px; background: #ffffff70; font-size: .8em; color: #0b5286; }
.amount { align-items: baseline; white-space: nowrap; font-variant-numeric: tabular-nums; }
.amount strong { font-size: min(12cqw, 29cqh, 80px); letter-spacing: -.05em; line-height: 1; }
.amount span { opacity: .85; font-size: .9em; }
button { color: white; background: #0366c6; border-radius: 30px; border: 0; font-weight: 650; padding: .52em 1em; cursor: pointer; min-height: 30px; }
button + button { padding: .05em; background: #ffffff78; color: #085080; font-size: 1.4em; width: 1.65em; line-height: 1; }
button:disabled { opacity: .5; }
.history { margin: 5cqh 0 0; font-size: clamp(13px,2.5cqw,18px); }
.history p { margin: 6px 0; }
.history ul { display: flex; flex-wrap: wrap; gap: 6px; max-height: 25cqh; overflow: auto; }
.history li { padding: 5px 10px; background: #ffffff32; border-radius: 10px; }
@container (max-width: 260px) { .water-info { width: 66%; } .water-body svg { width: 32%; } button { padding-inline: .75em; } }
</style>
