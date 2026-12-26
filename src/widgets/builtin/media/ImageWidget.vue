<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FilePicker from './FilePicker.vue'
import { fileStem, sizeLabel, useLocalFile, useSave } from './localFiles'
import { encodePicture, imageAccept, imageTypes, openPicture, validSize } from './pictures'
import ToolPanel from './ToolPanel.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const save = useSave()
const { url: source, set: setSource } = useLocalFile()
const { file: output, url, set } = useLocalFile()
const input = shallowRef<File>()
const original = ref({ width: 0, height: 0 })
const width = ref(0)
const height = ref(0)
const format = ref<keyof typeof imageTypes>('PNG')
const quality = ref(90)
const busy = ref(false)
const error = ref('')
const name = computed(() => input.value ? `${fileStem(input.value)}-${width.value}x${height.value}.${format.value.toLowerCase()}` : '')

watch([format, width, height, quality], () => {
  set()
  error.value = ''
})

function scale(ratio: number) {
  width.value = Math.max(1, Math.round(original.value.width * ratio))
  height.value = Math.max(1, Math.round(original.value.height * ratio))
}
function resize(event: Event, byWidth: boolean) {
  const size = (event.target as HTMLInputElement).valueAsNumber
  const ratio = original.value.width / original.value.height
  if (byWidth) {
    width.value = size
    height.value = Math.max(1, Math.round(size / ratio))
  }
  else {
    height.value = size
    width.value = Math.max(1, Math.round(size * ratio))
  }
}
function clear() {
  input.value = undefined
  set()
  setSource()
  error.value = ''
}
async function choose([file]: File[]) {
  clear()
  busy.value = true
  try {
    const image = await openPicture(file)
    original.value = { width: image.width, height: image.height }
    image.close()
    input.value = file
    setSource(file)
    scale(1)
  }
  catch {
    error.value = 'invalid'
  }
  finally {
    busy.value = false
  }
}
async function convert() {
  if (!input.value)
    return
  if (!validSize(width.value, height.value)) {
    error.value = 'oversize'
    return
  }
  busy.value = true
  error.value = ''
  let image: ImageBitmap | undefined
  try {
    image = await openPicture(input.value)
    set(await encodePicture(image, width.value, height.value, imageTypes[format.value], quality.value / 100))
  }
  catch {
    error.value = 'unsupported'
  }
  finally {
    image?.close()
    busy.value = false
  }
}
</script>

<template>
  <ToolPanel type="core.image" :expanded="expanded" :error="error && t(`mediaWidget.image.${error}`)">
    <div class="studio-box">
      <div class="stage">
        <img v-if="source" :src="url || source" :alt="t(output ? 'mediaWidget.result' : 'mediaWidget.source')">
        <FilePicker v-else class="primary" :accept="imageAccept" :disabled="busy" @pick="choose">
          {{ t('mediaWidget.image.choose') }}
        </FilePicker>
      </div>
      <div v-if="input" class="row">
        <div>
          <div class="file-name">
            {{ input.name }}
          </div>
          <small>{{ original.width }} × {{ original.height }} · {{ sizeLabel(input.size) }}</small>
        </div>
        <FilePicker :accept="imageAccept" :disabled="busy" @pick="choose">
          {{ t('mediaWidget.replace') }}
        </FilePicker>
        <button :disabled="busy" @click="clear">
          {{ t('mediaWidget.clear') }}
        </button>
      </div>
      <p v-else class="muted">
        {{ t('mediaWidget.image.hint') }}
      </p>
      <div v-if="output" class="result">
        <strong>{{ t('mediaWidget.result') }} · {{ sizeLabel(output.size) }}</strong>
        {{ name }}
        <button class="primary" @click="save(name, output)">
          {{ t('mediaWidget.save') }}
        </button>
      </div>
    </div>
    <div class="studio-box">
      <strong>{{ t('mediaWidget.image.format') }}</strong>
      <div class="tabs">
        <button v-for="(_, label) in imageTypes" :key="label" :aria-pressed="format === label" :disabled="busy" @click="format = label">
          {{ label }}
        </button>
      </div>
      <div class="row">
        <label>{{ t('mediaWidget.image.width') }}<input type="number" min="1" max="16384" :value="input && width" :disabled="!input || busy" @input="resize($event, true)"></label>
        <label>{{ t('mediaWidget.image.height') }}<input type="number" min="1" max="16384" :value="input && height" :disabled="!input || busy" @input="resize($event, false)"></label>
      </div>
      <div class="tabs">
        <button v-for="n in [50, 100, 200]" :key="n" :disabled="!input || busy" @click="scale(n / 100)">
          {{ n }}%
        </button>
      </div>
      <label v-if="format !== 'PNG'">
        {{ t('mediaWidget.image.quality') }} · {{ quality }}%
        <input v-model.number="quality" type="range" min="1" max="100" :disabled="busy">
      </label>
      <small v-if="format === 'JPG'">{{ t('mediaWidget.image.alpha') }}</small>
      <button class="primary" :disabled="!input || busy" @click="convert">
        {{ t(busy ? 'mediaWidget.working' : 'mediaWidget.image.convert') }}
      </button>
    </div>
  </ToolPanel>
</template>
