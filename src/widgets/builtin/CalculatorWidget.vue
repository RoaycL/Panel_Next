<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import { calculatorKey, pressCalculator } from './calculator'
import type { CalculatorState } from './calculator'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const card = ref<HTMLElement>()
const state = shallowRef<CalculatorState>({ expression: '' })
const keys = ['7', '8', '9', 'AC', '⌫', '4', '5', '6', '*', '/', '1', '2', '3', '+', '-', '±', '0', '.', '=']
const labels: Record<string, string> = {
  'AC': 'clear', '⌫': 'backspace', '±': 'negate', '.': 'decimal', '/': 'divide',
  '*': 'multiply', '-': 'subtract', '+': 'add', '=': 'equals',
}
function symbols(text: string) {
  return text.replaceAll('*', '×').replaceAll('/', '÷').replaceAll('-', '−')
}
const display = computed(() => state.value.error
  ? t(`calculatorWidget.${state.value.error}`)
  : symbols(state.value.expression || '0'))

function focusCard() {
  if (!context?.editMode) card.value?.focus({ preventScroll: true })
}

function press(key: string, event?: MouseEvent) {
  if (context?.editMode) return
  state.value = pressCalculator(state.value, key)
  if (event?.detail !== 0) focusCard()
}

function handleKey(event: KeyboardEvent) {
  if (context?.editMode || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey)
    return
  // Keep native keyboard activation when tabbing through individual buttons.
  if (event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' ')) {
    event.stopPropagation()
    return
  }
  const key = calculatorKey(event.key)
  if (!key) return
  event.stopPropagation()
  event.preventDefault()
  press(key)
}

watch(() => props.expanded, expanded => { if (expanded) focusCard() }, { flush: 'post' })
</script>

<template>
  <section
    ref="card"
    class="calculator-card"
    :class="{ 'is-expanded': expanded, 'is-dark': context?.resolvedMode === 'dark' }"
    :tabindex="context?.editMode ? -1 : 0"
    :aria-label="t('widgetLayout.types.core.calculator')"
    @keydown="handleKey"
  >
    <div class="calculator-inner">
      <div class="screen" :title="t('calculatorWidget.hint')" @click.stop="focusCard">
        <small v-if="state.previous">{{ symbols(state.previous) }} =</small>
        <output aria-live="polite" :title="display" :class="{ 'is-error': state.error, 'is-long': display.length > 12 }">
          <span>{{ display }}</span>
        </output>
      </div>
      <div class="keypad" :data-no-drag="context?.editMode ? undefined : ''">
        <button
          v-for="key in keys" :key="key" type="button" :data-key="key"
          :disabled="context?.editMode"
          :class="{ operator: '+-*/'.includes(key), utility: key === 'AC' || key === '⌫', equals: key === '=' }"
          :aria-label="labels[key] ? t(`calculatorWidget.${labels[key]}`) : key"
          @click.stop="press(key, $event)"
        >
          {{ symbols(key) }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.calculator-card {
  --accent: var(--pn-color-accent, #148678);
  --key-fill: color-mix(in srgb, currentColor 9%, transparent);
  display: grid;
  place-items: center;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  container-type: size;
  box-sizing: border-box;
  padding: 6px 9px 8px;
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  background: var(--pn-widget-background);
  color: var(--pn-widget-text-color);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.calculator-card:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.calculator-inner { display: grid; grid-template-rows: 20% 1fr; width: min(100%, 610px); height: min(100%, 510px); min-width: 0; min-height: 0; }
.screen { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; padding: 0 4px 3px; white-space: nowrap; }
.screen small { overflow: hidden; text-overflow: ellipsis; color: var(--pn-widget-muted-text); font-size: clamp(11px, 9cqh, 22px); }
output { display: flex; flex: 0 0 auto; justify-content: flex-end; overflow: hidden; max-width: 100%; margin-left: auto; font-size: clamp(15px, 15cqh, 62px); font-weight: 600; letter-spacing: -.025em; }
output span { flex: none; }
output.is-long { font-size: clamp(13px, min(8cqw, 14cqh), 49px); }
output.is-error { font-size: clamp(12px, min(6cqw, 12cqh), 32px); color: var(--pn-widget-error-color); }
.keypad { display: grid; grid-template: repeat(4, minmax(0, 1fr)) / repeat(5, minmax(0, 1fr)); gap: clamp(3px, 2.4cqh, 12px); min-height: 0; }
button {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  padding: 0;
  border: none;
  border-radius: clamp(7px, 5cqh, 20px);
  background: var(--key-fill);
  color: inherit;
  font-size: clamp(12px, min(6.8cqw, 11cqh), 33px);
  font-weight: 550;
  cursor: pointer;
  touch-action: manipulation;
}
.operator { background: color-mix(in srgb, var(--accent) 20%, var(--key-fill)); font-size: clamp(15px, 13cqh, 40px); }
.utility { background: color-mix(in srgb, currentColor 16%, transparent); font-size: clamp(11px, 9cqh, 27px); font-weight: 650; }
.equals { grid-column: span 2; margin-right: 26px; background: var(--accent); color: white; font-size: clamp(16px, 14cqh, 42px); }
.is-dark .equals { color: #10231f; }
.is-expanded { padding: clamp(12px, 4vw, 32px); }
.is-expanded .equals { margin-right: 0; }
button:hover:enabled { box-shadow: inset 0 0 0 1px currentColor; }
button:active:enabled { transform: scale(.96); }
button:focus-visible { outline: 2px solid currentColor; outline-offset: -3px; }
button:disabled { pointer-events: none; }
</style>
