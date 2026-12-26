<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { textModes, transformText } from './textTools'
import type { TextMode } from './textTools'
import { useWidgetActions } from '../actions'
import { useWidgetContext } from '../context'
import './toolCard.css'

const props = defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const ctx = useWidgetContext()
const actions = useWidgetActions()
const mode = ref<TextMode>('sha256')
const raw = ref('')
const password = ref('')
const result = ref('')
const failed = ref(false)
const busy = ref(false)
const secret = computed(() => mode.value === 'encrypt' || mode.value === 'decrypt')
const unavailable = computed(() => !['encode', 'decode'].includes(mode.value) && !globalThis.crypto?.subtle)
watch([raw, mode, password], () => { result.value = ''; failed.value = false })
watch(mode, () => { password.value = '' })
watch(() => props.expanded, (value) => {
  if (!value && secret.value) clear()
})
function clear() {
  raw.value = password.value = result.value = ''
  failed.value = false
}
async function execute() {
  if (busy.value || ctx?.editMode) return
  const [text, key] = [raw.value, password.value]
  busy.value = true
  try {
    const output = await transformText(mode.value, text, key)
    if (text === raw.value && key === password.value) result.value = output
  }
  catch { failed.value = true }
  finally { busy.value = false }
}
async function copy() {
  try {
    await actions.copy(result.value)
    actions.notify(t('visualWidget.copied'), { type: 'success' })
  }
  catch { actions.notify(t('visualWidget.failed'), { type: 'error' }) }
}
</script>

<template>
  <section class="mini-tool encryption" :class="{ 'is-editing': ctx?.editMode }" :aria-label="t('widgetLayout.types.core.encrypt')">
    <div class="tool-body" :inert="ctx?.editMode" data-no-drag>
      <header>
        <select v-model="mode" :disabled="busy" :aria-label="t('textTool.method')">
          <option v-for="key in textModes" :key="key" :value="key">
            {{ t(`textTool.${key}`) }}
          </option>
        </select>
        <button type="button" :disabled="busy" @click.stop="clear">
          {{ t('qrWidget.clear') }}
        </button>
      </header>
      <small v-if="unavailable">{{ t('textTool.https') }}</small>
      <strong v-else-if="!expanded && secret">{{ t('textTool.expand') }} ⤢</strong>
      <template v-else>
        <div class="tool-row">
          <textarea v-model="raw" :rows="expanded ? 4 : 1" :disabled="busy" autocomplete="off" spellcheck="false" :placeholder="t('textTool.input')" :aria-label="t('textTool.input')" />
          <button class="main" type="button" :disabled="busy || !raw || (secret && !password)" @click.stop="execute">
            {{ t('textTool.go') }}
          </button>
        </div>
        <template v-if="secret">
          <input v-model="password" :disabled="busy" type="password" autocomplete="new-password" :placeholder="t('textTool.password')" :aria-label="t('textTool.password')">
          <small>{{ t('textTool.secretHint') }}</small>
        </template>
        <div class="tool-row">
          <output @click.stop>{{ result || t(failed ? 'textTool.error' : 'textTool.localOnly') }}</output>
          <button v-if="result" type="button" @click.stop="copy">
            {{ t('visualWidget.copy') }}
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.encryption { --paper: #123339; --highlight: #9effcf; }
.encryption output { font: 1em/1.25 ui-monospace, monospace; max-height: 23cqh; }
.encryption textarea { resize: none; }
</style>
