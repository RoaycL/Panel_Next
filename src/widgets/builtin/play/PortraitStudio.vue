<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetActions } from '../../actions'
import PlayFrame from './PlayFrame.vue'

const props = defineProps<{ expanded?: boolean, type: string }>()
const { t } = useI18n()
const { download, notify } = useWidgetActions()
const preview = ref<HTMLElement>()
const saving = ref(false)

async function save() {
  const svg = preview.value?.querySelector('svg')
  if (!svg || saving.value) return
  saving.value = true
  const copy = svg.cloneNode(true) as SVGSVGElement
  // XMLSerializer derives the namespace from the Vue-created SVG element.
  copy.removeAttribute('xmlns')
  copy.setAttribute('width', '1024')
  copy.setAttribute('height', '1024')
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(image, 0, 0)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNG unavailable')
    download(`Panel-Next-${props.type.slice(5)}.png`, blob)
  }
  catch {
    notify(t('playWidget.saveError'), { type: 'error' })
  }
  finally {
    URL.revokeObjectURL(url)
    saving.value = false
  }
}
</script>

<template>
  <PlayFrame :type="type" :expanded="expanded">
    <template #profile>
      <slot name="art" />
    </template>
    <div class="editor">
      <div ref="preview" class="preview">
        <slot name="art" />
      </div>
      <div class="tools">
        <slot />
        <div class="controls">
          <slot name="actions" />
          <button type="button" class="primary" :disabled="saving" @click="save">
            {{ t('playWidget.save') }}
          </button>
        </div>
      </div>
    </div>
  </PlayFrame>
</template>

<style scoped>
.editor { width: 100%; display: flex; justify-content: space-evenly; align-items: center; gap: 4cqmin; }
.preview { width: min(37cqw, 66cqh, 380px); flex: none; overflow: hidden; border-radius: 18%; box-shadow: 0 0 0 1cqmin #fffa, 0 3cqmin 6cqmin #39124033; }
.preview :deep(svg) { display: block; width: 100%; }
.tools { display: grid; gap: min(2.3cqh, 16px); width: min(100%, 460px); min-width: 0; font-size: clamp(13px, 2.8cqmin, 18px); }
@container (max-width: 640px) {
  .editor { flex-direction: column; gap: 4.5cqmin; }
  .preview { width: min(42cqw, 28cqh); }
  .tools { gap: min(1.5cqh, 12px); }
}
</style>
