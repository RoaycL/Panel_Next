<script setup lang="ts">
import { computed, ref } from 'vue'
import { NQrCode } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import { useWidgetActions } from '../actions'
import SvgIcon from '@/components/common/SvgIcon/index.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const { download, notify } = useWidgetActions()
const text = ref('')
const preview = ref<HTMLElement>()
const limit = 1000
// Never encode a partial input. Naive UI uses encodeURI, which rejects unpaired surrogates.
const invalid = computed(() => text.value.length > limit
  || /[\uD800-\uDFFF]/u.test(text.value)
  || new TextEncoder().encode(text.value).length > limit)
const ready = computed(() => !invalid.value && text.value.trim() !== '')

function savePng() {
  if (context?.editMode || !ready.value) return
  const source = preview.value?.querySelector('canvas')
  if (!source?.width) return
  // The renderer draws modules edge to edge. Keep a four-module quiet zone
  // even for the smallest 21 × 21 symbol, including in the downloaded PNG.
  const padding = Math.ceil(source.width / 5)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = source.width + padding * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, padding, padding)
  canvas.toBlob((image) => {
    if (image) download('Panel-Next-QR.png', image)
    else notify(t('qrWidget.failed'), { type: 'error' })
  }, 'image/png')
}
</script>

<template>
  <section class="qr-card" :aria-label="t('widgetLayout.types.core.qr')">
    <div class="qr-inner">
      <div ref="preview" class="qr-preview">
        <NQrCode v-if="ready" :value="text" :padding="0" :size="256" role="img" :aria-label="t('qrWidget.preview')" />
        <SvgIcon v-else icon="panel-next-qr" aria-hidden="true" />
      </div>
      <div class="qr-controls" :data-no-drag="context?.editMode ? undefined : ''">
        <textarea v-model="text" :disabled="context?.editMode" :aria-invalid="invalid" :aria-label="t('qrWidget.input')" :placeholder="t('qrWidget.input')" autocomplete="off" autocorrect="off" spellcheck="false" />
        <small v-if="invalid" role="alert">{{ t('qrWidget.limit', { limit }) }}</small>
        <small v-else-if="expanded">{{ t('qrWidget.local') }}</small>
        <div class="buttons">
          <button type="button" :disabled="!ready || context?.editMode" @click.stop="savePng">
            {{ t('qrWidget.save') }}
          </button>
          <button type="button" :disabled="!text || context?.editMode" @click.stop="text = ''">
            {{ t('qrWidget.clear') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.qr-card {
  display: grid;
  place-items: center;
  container-type: size;
  padding: 10px;
  border: 1px solid var(--pn-widget-border);
  border-radius: var(--pn-radius-large, 16px);
  color: var(--pn-widget-text-color);
  background: var(--pn-widget-background);
  box-shadow: var(--pn-widget-shadow);
  backdrop-filter: blur(var(--pn-effect-blur, 14px));
  text-shadow: none;
}
.qr-inner { width: min(100%, 900px); display: flex; align-items: center; gap: clamp(7px, 3.5cqw, 32px); }
.qr-preview { flex: none; width: min(46%, 98cqh); aspect-ratio: 1; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; border-radius: 8%; background: #fff; color: #729087; }
.qr-preview svg { width: 64%; height: 64%; }
.qr-preview :deep(.n-qr-code) { display: block; width: 71% !important; height: auto !important; min-width: 0; aspect-ratio: 1; line-height: 0; }
.qr-preview :deep(canvas) { display: block; width: 100% !important; height: auto !important; }
.qr-controls { display: grid; flex: 1; min-width: 0; gap: clamp(4px, 5cqh, 14px); font-size: clamp(11px, 4.5cqw, 18px); }
textarea, button { color: inherit; background: color-mix(in srgb, currentColor 10%, transparent); border-radius: 9px; border: none; }
textarea { width: 100%; min-width: 0; padding: .6em; height: clamp(42px, 50cqh, 220px); resize: none; line-height: 1.4; }
textarea::placeholder { color: var(--pn-widget-muted-text); }
small { line-height: 1.2; }
.buttons { display: flex; flex-wrap: wrap; gap: .35em; }
button { font-size: .94em; font-weight: 600; cursor: pointer; padding: .45em .65em; min-height: 28px; }
button:first-child { background: color-mix(in srgb, var(--pn-color-accent) 33%, transparent); }
button:disabled { opacity: .55; cursor: default; }
:focus-visible { outline: 2px solid var(--pn-color-accent); }
@container (max-width: 280px) {
  .qr-preview { width: 41%; }
  .buttons { gap: 4px; }
  button { padding-inline: 5px; }
}
@container (aspect-ratio < 1) {
  .qr-inner { flex-direction: column; }
  .qr-preview { width: min(95%, 50cqh); }
  .qr-controls { width: 95%; }
  textarea { height: min(24cqh, 180px); }
}
</style>
