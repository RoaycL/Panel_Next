<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import type { UnitCategory } from './unitConversion'
import { convertUnit, units } from './unitConversion'
import SvgIcon from '@/components/common/SvgIcon/index.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const category = ref<UnitCategory>('length')
const choices = computed(() => Object.keys(units[category.value]))
const source = ref(choices.value[0])
const destination = ref(choices.value[1])
const amount = ref('1')
const result = computed(() => convertUnit(amount.value, category.value, source.value, destination.value))
watch(category, () => {
  source.value = choices.value[0]
  destination.value = choices.value[1]
})
function swap() {
  const original = source.value
  source.value = destination.value
  destination.value = original
}
</script>

<template>
  <section class="converter" :aria-label="t('widgetLayout.types.core.converter')">
    <div class="converter-body" :data-no-drag="context?.editMode ? undefined : ''">
      <header>
        <select v-model="category" :disabled="context?.editMode" :aria-label="t('converterWidget.category')">
          <option v-for="(_, key) in units" :key="key" :value="key">
            {{ t(`converterWidget.categories.${key}`) }}
          </option>
        </select>
        <button type="button" :disabled="context?.editMode" :title="t('converterWidget.swap')" :aria-label="t('converterWidget.swap')" @click.stop="swap">
          <SvgIcon icon="panel-next-swap-horizontal" />
        </button>
      </header>
      <div class="unit-row">
        <input v-model="amount" type="text" inputmode="decimal" autocomplete="off" maxlength="36" :disabled="context?.editMode" :aria-label="t('converterWidget.amount')" :aria-invalid="result === null" placeholder="0">
        <select v-model="source" :disabled="context?.editMode" :aria-label="t('converterWidget.from')">
          <option v-for="unit in choices" :key="unit">
            {{ unit }}
          </option>
        </select>
      </div>
      <div class="unit-row answer">
        <input :value="result ?? t('converterWidget.invalid')" :class="{ invalid: result === null }" readonly :aria-label="t('converterWidget.result')" placeholder="—" @click="($event.target as HTMLInputElement).select()">
        <select v-model="destination" :disabled="context?.editMode" :aria-label="t('converterWidget.to')">
          <option v-for="unit in choices" :key="unit">
            {{ unit }}
          </option>
        </select>
      </div>
    </div>
  </section>
</template>

<style scoped>
.converter {
  display: grid;
  place-items: center;
  container-type: size;
  padding: 9px 12px 12px;
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  color: var(--pn-widget-text-color);
  background: var(--pn-widget-background);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
  font-variant-numeric: tabular-nums;
}
.converter-body { width: min(100%, 560px); display: grid; gap: clamp(5px, 6cqh, 22px); font-size: clamp(12px, 9cqh, 23px); }
header, .unit-row { display: flex; align-items: center; justify-content: space-between; }
select, input, button { min-width: 0; border: 0; color: inherit; font: inherit; border-radius: .52em; background: transparent; }
select, button { cursor: pointer; font-weight: 600; }
option { color: CanvasText; background: Canvas; }
button { display: grid; place-items: center; background: color-mix(in srgb, currentColor 10%, transparent); font-size: 1.55em; width: 1.65em; height: 1.32em; }
button:hover { background: color-mix(in srgb, currentColor 19%, transparent); }
.unit-row { background: color-mix(in srgb, currentColor 9%, transparent); border-radius: .8em; padding: .18em .42em; }
.unit-row input { width: 0; flex: 1; padding: .15em .25em; font-size: 1.3em; font-weight: 520; line-height: 1.5; }
.unit-row select { max-width: 44%; height: 2.15em; }
.answer { background: color-mix(in srgb, var(--pn-color-accent) 18%, transparent); margin-right: 19px; }
.invalid { font-size: .95em !important; }
:focus-visible { outline: 2px solid var(--pn-color-accent); }
@container (min-width: 420px) { .answer { margin-right: 0; } }
</style>
