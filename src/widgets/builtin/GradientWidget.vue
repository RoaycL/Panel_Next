<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetActions } from '../actions'
import { useWidgetContext } from '../context'
import { useStoredWidgetValue } from './useStoredWidgetValue'
import { palettes, paletteCss } from './palettes'

defineProps<{ expanded?: boolean }>()
const { locale, t } = useI18n()
const context = useWidgetContext()
const actions = useWidgetActions()
const { value, status, change } = useStoredWidgetValue('palette', { index: 0, angle: 125 },
  (v): v is { index: number, angle: number } => !!v && typeof v === 'object' && 'index' in v && 'angle' in v
    && typeof v.index === 'number' && Number.isInteger(v.index) && !!palettes[v.index]
    && typeof v.angle === 'number' && Number.isInteger(v.angle) && v.angle >= 0 && v.angle <= 360)
const lang = computed(() => locale.value.startsWith('zh') ? 0 : 1)
const current = computed(() => palettes[value.value.index])
const css = computed(() => paletteCss(value.value.index, value.value.angle))
const fallback = ref('')
function select(index: number) {
  change(latest => ({ ...latest, index }))
  fallback.value = ''
}
function turn(event: Event) {
  const angle = Number((event.target as HTMLInputElement).value)
  change(latest => ({ ...latest, angle }))
}
async function copy(text: string) {
  if (context?.editMode) return
  try {
    await actions.copy(text)
    actions.notify(t('visualWidget.copied'), { type: 'success' })
    fallback.value = ''
  }
  catch { fallback.value = text }
}
</script>

<template>
  <section class="gradient-card" :style="{ background: css }" :aria-label="t('widgetLayout.types.core.gradient')">
    <div class="palette-body">
      <header>
        <span>{{ String(value.index + 1).padStart(2, '0') }} / {{ palettes.length }}</span>
        <button type="button" :disabled="context?.editMode" @click.stop="select((value.index + 1) % palettes.length)">
          {{ t('gradientWidget.next') }} →
        </button>
      </header>
      <strong>{{ current[lang] }}</strong>
      <div class="swatches" data-no-drag>
        <button v-for="color in current.slice(2)" :key="color" type="button" :disabled="context?.editMode" :title="color" :aria-label="color" @click.stop="copy(color)">
          <i :style="{ background: color }" /><span v-if="expanded">{{ color }}</span>
        </button>
        <button class="copy" type="button" :disabled="context?.editMode" @click.stop="copy(css)">
          {{ t('gradientWidget.copy') }}
        </button>
      </div>
      <small v-if="status === 'error'" role="alert">{{ t('visualWidget.failed') }}</small>
      <input v-if="fallback" readonly :value="fallback" :aria-label="t('gradientWidget.copy')" @click="($event.target as HTMLInputElement).select()">
      <div v-if="expanded" class="editor" data-no-drag @click.stop>
        <label>{{ t('gradientWidget.angle') }} {{ value.angle }}°
          <input type="range" min="0" max="360" :value="value.angle" @input="turn">
        </label>
        <code>{{ css }}</code>
        <div class="palettes">
          <button v-for="(palette, index) in palettes" :key="palette[0]" :title="palette[lang]" :aria-label="palette[lang]" :aria-pressed="index === value.index" type="button" :style="{ background: paletteCss(index, value.angle) }" @click="select(index)" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.gradient-card { container-type: size; color: white; display: grid; place-items: center; border-radius: var(--pn-radius-large,16px); text-shadow: 0 1px 5px #25104042; }
.palette-body { width: 100%; min-height: 100%; padding: clamp(12px,5cqw,42px); display: flex; justify-content: space-between; flex-direction: column; gap: 6px; background: linear-gradient(120deg,#12082d61,transparent 90%); font-size: clamp(11px,4cqw,18px); }
header, .swatches, label, button { display: flex; align-items: center; }
header { justify-content: space-between; font-weight: 650; letter-spacing: .12em; }
strong { font: 680 min(10cqw,21cqh,70px)/1.16 system-ui; }
button { justify-content: center; border: 0; color: inherit; background: #21183361; border-radius: 30px; cursor: pointer; padding: .45em 1em; font-size: inherit; font-weight: 600; }
.swatches { gap: 6px; width: fit-content; max-width: 100%; flex-wrap: wrap; }
.swatches button:not(.copy) { background: transparent; padding: 0; gap: .4em; }
.swatches button span { font-weight: 650; font-size: .89em; }
.swatches i { width: 2.25em; height: 2.25em; border: 2px solid white; border-radius: 50%; box-shadow: 0 4px 12px #27203b24; }
.copy { margin-left: .5em; background: white; color: #211638; }
.editor { padding: 1.3em; display: grid; gap: 1em; background: #1008367a; border-radius: 20px; }
label { gap: 18px; }
input { flex: 1; min-width: 0; accent-color: white; background: #252044af; }
code { overflow-wrap: anywhere; }
.palettes { display: grid; gap: .6em; grid-template-columns: repeat(8, 1fr); }
.palettes button { height: clamp(38px,10cqh,72px); border-radius: 10px; padding: 0; }
[aria-pressed=true], button:focus-visible { outline: 2px solid white; outline-offset: 2px; }
button:hover { filter: brightness(1.1); }
@container (max-width:480px) { .palettes { grid-template-columns: repeat(4, 1fr); } .swatches { gap: 4px; } .copy { margin-left: 0; } }
</style>
