<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FilePicker from './FilePicker.vue'
import { fileStem, sizeLabel, useSave } from './localFiles'
import { extractPdf, imagesToPdf, loadPdf, mergePdf, pageIndices } from './pdf'
import { imageAccept } from './pictures'
import ToolPanel from './ToolPanel.vue'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const save = useSave()
const modes = ['images', 'merge', 'extract'] as const
const mode = ref<typeof modes[number]>('images')
const files = shallowRef<File[]>([])
const result = shallowRef<{ name: string, file: Blob }>()
const range = ref('')
const count = ref(0)
const separate = ref(false)
const busy = ref(false)
const error = ref('')

const cursor = ref(1)
const pages = computed(() => {
  if (mode.value !== 'extract' || !count.value)
    return []
  try {
    return pageIndices(range.value, count.value)
  }
  catch {
    return []
  }
})
const selected = computed(() => separate.value ? pages.value[cursor.value - 1] : undefined)
let parsed: Awaited<ReturnType<typeof loadPdf>> | undefined
let job: AbortController | undefined

function resetOutput() {
  result.value = undefined
  error.value = ''
}
watch([range, separate], () => {
  cursor.value = 1
  error.value = ''
})

function cancel() {
  job?.abort()
  parsed = undefined
}
watch(() => props.expanded, (open) => {
  if (!open)
    cancel()
}, { flush: 'sync' })
onBeforeUnmount(cancel)

async function processFile(work: (signal: AbortSignal) => Promise<void>) {
  if (busy.value)
    return
  busy.value = true
  error.value = ''
  job = new AbortController()
  const { signal } = job
  try {
    await work(signal)
  }
  catch (err) {
    if (signal.aborted)
      error.value = 'pdf.cancelled'
    else if (mode.value === 'images')
      error.value = err instanceof RangeError ? 'image.oversize' : 'image.invalid'
    else
      error.value = 'pdf.invalid'
  }
  finally {
    job = undefined
    busy.value = false
  }
}

function clear() {
  parsed = undefined
  files.value = []
  range.value = ''
  count.value = 0
  resetOutput()
}
function select(tab: typeof mode.value) {
  if (tab !== mode.value) {
    clear()
    mode.value = tab
  }
}
function move(at: number, direction: number) {
  const next = files.value.slice()
  const [file] = next.splice(at, 1)
  if (direction)
    next.splice(at + direction, 0, file)
  files.value = next
  resetOutput()
}
function choose(list: File[]) {
  if (mode.value !== 'extract') {
    resetOutput()
    files.value = [...files.value, ...list]
    return
  }
  parsed = undefined
  processFile(async (signal) => {
    const doc = await loadPdf(list[0], signal)
    signal.throwIfAborted()
    resetOutput()
    parsed = doc
    count.value = doc.getPageCount()
    files.value = [list[0]]
    cursor.value = 1
    range.value = `1-${count.value}`
  })
}

function create() {
  if (mode.value === 'extract' && (!pages.value.length || (separate.value && selected.value === undefined))) {
    error.value = 'pdf.badRange'
    return
  }
  processFile(async (signal) => {
    if (mode.value === 'extract') {
      const src = files.value[0]
      const doc = parsed ?? await loadPdf(src, signal)
      signal.throwIfAborted()
      parsed = doc
      const { suffix, file } = await extractPdf(doc, pages.value, separate.value ? cursor.value - 1 : null, signal)
      signal.throwIfAborted()
      result.value = { name: `${fileStem(src)}-${suffix}.pdf`, file }
    }
    else {
      const images = mode.value === 'images'
      const file = await (images ? imagesToPdf(files.value, signal) : mergePdf(files.value, signal))
      signal.throwIfAborted()
      result.value = { name: images ? 'images.pdf' : 'merged.pdf', file }
    }
  })
}
</script>

<template>
  <ToolPanel type="core.pdf" :expanded="expanded" :error="error && t(`mediaWidget.${error}`)">
    <div class="studio-box">
      <div class="tabs">
        <button v-for="tab in modes" :key="tab" :aria-pressed="tab === mode" :disabled="busy" @click="select(tab)">
          {{ t(`mediaWidget.pdf.${tab}`) }}
        </button>
      </div>
      <div :class="files.length ? 'row' : 'stage'">
        <FilePicker
          class="primary" :multiple="mode !== 'extract'" :disabled="busy"
          :accept="mode === 'images' ? imageAccept : 'application/pdf,.pdf'" @pick="choose"
        >
          {{ t(!files.length ? 'mediaWidget.choose' : mode === 'extract' ? 'mediaWidget.replace' : 'mediaWidget.more') }}
        </FilePicker>
        <button v-if="files.length" :disabled="busy" @click="clear">
          {{ t('mediaWidget.clear') }}
        </button>
      </div>
      <strong v-if="files.length && mode !== 'extract'">{{ t('mediaWidget.pdf.order') }} · {{ files.length }}</strong>
      <div v-for="(file, i) in files" :key="i" class="row item">
        <div class="filename">
          <div class="file-name">
            {{ i + 1 }}. {{ file.name }}
          </div>
          <small>{{ sizeLabel(file.size) }}</small>
        </div>
        <div v-if="mode !== 'extract'" class="row">
          <button :aria-label="t('mediaWidget.up')" :disabled="busy || !i" @click="move(i, -1)">
            ↑
          </button>
          <button :aria-label="t('mediaWidget.down')" :disabled="busy || i + 1 === files.length" @click="move(i, 1)">
            ↓
          </button>
          <button :aria-label="t('mediaWidget.remove')" :disabled="busy" @click="move(i, 0)">
            ×
          </button>
        </div>
      </div>
    </div>
    <div class="studio-box">
      <strong>{{ t(`mediaWidget.pdf.${mode}`) }}</strong>
      <small>{{ t(`mediaWidget.pdf.${mode === 'images' ? 'image' : mode}Hint`) }}</small>
      <template v-if="mode === 'extract' && count">
        <strong>{{ t('mediaWidget.pdf.pages', { count }) }}</strong>
        <label>{{ t('mediaWidget.pdf.range') }}<input v-model="range" type="text" :disabled="busy" placeholder="1-3,5"></label>
        <label class="check">
          <input v-model="separate" type="checkbox" :disabled="busy">
          {{ t('mediaWidget.pdf.separate') }}
        </label>
        <template v-if="separate && pages.length">
          <small>{{ t('mediaWidget.pdf.singleHint') }}</small>
          <div class="row picker">
            <button :aria-label="t('mediaWidget.pdf.previous')" :disabled="busy || cursor <= 1" @click="cursor--">
              ‹
            </button>
            <label>
              {{ t('mediaWidget.pdf.position', { count: pages.length }) }}
              <input v-model.number="cursor" type="number" min="1" :max="pages.length" :disabled="busy">
            </label>
            <button :aria-label="t('mediaWidget.pdf.next')" :disabled="busy || cursor >= pages.length" @click="cursor++">
              ›
            </button>
          </div>
        </template>
      </template>
      <button v-if="busy" @click="cancel">
        {{ t('mediaWidget.cancel') }} · {{ t('mediaWidget.working') }}
      </button>
      <button v-else class="primary" :disabled="busy || files.length < (mode === 'merge' ? 2 : 1)" @click="create">
        {{ selected === undefined ? t('mediaWidget.pdf.create') : t('mediaWidget.pdf.createPage', { page: selected + 1 }) }}
      </button>
      <div v-if="result" class="result" aria-live="polite">
        <strong>{{ t('mediaWidget.result') }}</strong>
        <div>{{ result.name }} · {{ sizeLabel(result.file.size) }}</div>
        <button @click="save(result.name, result.file)">
          {{ t('mediaWidget.save') }}
        </button>
      </div>
    </div>
  </ToolPanel>
</template>

<style scoped>
.picker { align-items: flex-end; }
.item { border-top: 1px solid var(--line); padding-top: 12px; }
.item button { padding: 4px; min-width: 34px; font-size: 18px; }
.filename { min-width: 100px; flex: 1; }
</style>
