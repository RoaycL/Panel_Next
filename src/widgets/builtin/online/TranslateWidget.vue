<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetNetwork } from '../../network'
import { byteLength, languages, translation, translationURL } from './tools'
import type { Language } from './tools'
import { useOnlineAction } from './useOnline'

defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const network = useWidgetNetwork()
const { editing, failed, loading, run, cancel } = useOnlineAction()
const from = ref<Language>(locale.value.startsWith('zh') ? 'zh' : 'en')
const to = ref<Language>(from.value === 'zh' ? 'en' : 'zh')
const original = ref('')
const result = ref('')
const quota = ref(false)
const bytes = computed(() => byteLength(original.value))
const tooLong = computed(() => bytes.value > 500)

function swap() {
  const previous = from.value
  from.value = to.value
  to.value = previous
  if (result.value) original.value = result.value
}
watch([from, to, original], () => {
  cancel()
  result.value = ''
  failed.value = false
  quota.value = false
})
function submit() {
  const url = translationURL(from.value, to.value, original.value)
  if (!url) return
  result.value = ''
  quota.value = false
  void run(signal => network.get(url, { signal, retries: 0, timeoutMs: 12000 }), (raw) => {
    const reply = translation(raw)
    if (!reply) throw new Error('Invalid translation')
    result.value = reply.text
    quota.value = reply.quota
  })
}
const message = computed(() => {
  if (tooLong.value) return t('onlineWidget.translate.limit')
  if (quota.value) return t('onlineWidget.translate.quota')
  if (failed.value) return t('onlineWidget.failed')
  return loading.value ? t('onlineWidget.loading') : t('onlineWidget.translate.result')
})
</script>

<template>
  <section class="pn-online translate" :aria-label="t('widgetLayout.types.core.translate')">
    <div class="ol-body" :inert="editing || undefined">
      <div class="ol-top">
        <select v-model="from" data-no-drag :aria-label="t('onlineWidget.translate.from')">
          <option v-for="(_, id) in languages" :key="id" :disabled="id === to" :value="id">
            {{ t(`onlineWidget.translate.${id}`) }}
          </option>
        </select>
        <button data-no-drag type="button" class="ol-round" :aria-label="t('onlineWidget.translate.swap')" @click.stop="swap">
          ⇄
        </button>
        <select v-model="to" data-no-drag :aria-label="t('onlineWidget.translate.to')">
          <option v-for="(_, id) in languages" :key="id" :disabled="id === from" :value="id">
            {{ t(`onlineWidget.translate.${id}`) }}
          </option>
        </select>
      </div>
      <div class="pair">
        <textarea
          v-model="original" data-no-drag :placeholder="t('onlineWidget.translate.input')"
          :aria-label="t('onlineWidget.translate.input')" :aria-invalid="tooLong"
          :spellcheck="false" autocomplete="off" dir="auto" @wheel.stop
        />
        <div data-no-drag class="ol-copy output" :class="{ empty: !result, error: failed || tooLong || quota }" role="status" tabindex="0" dir="auto" @click.stop @wheel.stop>
          {{ result || message }}
        </div>
      </div>
      <div>
        <p v-if="expanded" class="ol-message">
          {{ t('onlineWidget.translate.detail') }}
        </p>
        <div class="ol-bottom">
          <div class="disclosure" :title="t('onlineWidget.translate.detail')">
            {{ t('onlineWidget.translate.disclose') }}
            <b :class="{ error: tooLong }">{{ bytes }}/500 B</b>
          </div>
          <button v-if="expanded && original" type="button" data-no-drag class="ol-btn ol-end" @click.stop="original = ''">
            {{ t('onlineWidget.clear') }}
          </button>
          <button
            type="button" data-no-drag class="ol-btn ol-primary" :class="{ 'ol-end': !expanded || !original }"
            :disabled="!bytes || loading || tooLong" @click.stop="submit"
          >
            {{ t(failed || quota ? 'onlineWidget.retry' : 'onlineWidget.translate.submit') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.translate .ol-top { display: grid; gap: 6px; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); }
.ol-top select { text-align: center; color: var(--accent); max-width: 100%; min-width: 0; }
.ol-top button { color: var(--accent); background: #fff9; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; min-height: 0; }
.pair :is(textarea, .output) {
  padding: clamp(7px, 2.9cqw, 22px);
  background: #ffffffbf;
  border-radius: 11px;
  overflow: auto;
  min-height: 0;
  line-height: 1.36;
  font-size: var(--md);
  white-space: pre-wrap;
  overscroll-behavior: contain;
}
.pair textarea { resize: none; user-select: text; }
.pair .output { background: #ffffff6b; color: var(--accent); }
.pair .empty, .pair textarea::placeholder { color: var(--muted); }
.pair .error, .disclosure .error { color: #a52651; }
.translate .ol-bottom .ol-primary { color: #fff; }
.disclosure b { display: block; font-weight: 500; }
.ol-message { display: none; }
@container (min-height: 320px) {
  .ol-message { display: block; margin-bottom: 3cqh; }
  .pair { gap: 12px; }
}
</style>
