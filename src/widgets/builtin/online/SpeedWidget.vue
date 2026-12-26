<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { assertContextCapability } from '../../capabilities'
import { useWidgetContext } from '../../context'
import { enforceRateLimit } from '../../network'
import SpeedDial from './SpeedDial.vue'
import { measureDownload } from './tools'
import { useOnlineAction } from './useOnline'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const context = useWidgetContext()
const { editing, failed, loading, run, cancel } = useOnlineAction()
const mbps = ref<number | null>(null)
const fraction = ref(0)
const started = ref(false)
const speed = computed(() => {
  if (mbps.value === null) return loading.value ? `${Math.floor(100 * fraction.value)}%` : '—'
  return mbps.value < .01 ? '<0.01' : mbps.value.toFixed(mbps.value < 1 ? 2 : 1)
})
const dial = computed(() => mbps.value === null ? loading.value ? fraction.value : 0 : Math.min(1, Math.log10(1 + mbps.value) / 3))

function start() {
  void run(async (signal) => {
    // The project network client only handles JSON. Guard this single bounded
    // binary transfer with the same host capability and transport limit.
    assertContextCapability(context, 'network')
    enforceRateLimit(context.instanceId)
    mbps.value = null
    fraction.value = 0
    started.value = true
    const request = new AbortController()
    const stop = () => request.abort()
    signal.addEventListener('abort', stop, { once: true })
    const timer = window.setTimeout(stop, 20000)
    try {
      return await measureDownload(request.signal, value => { fraction.value = value })
    }
    finally {
      signal.removeEventListener('abort', stop)
      window.clearTimeout(timer)
    }
  }, (value) => { mbps.value = value })
}
</script>

<template>
  <section class="pn-online speed" :aria-label="t('widgetLayout.types.core.speed')">
    <div class="ol-body" :inert="editing || undefined">
      <div class="ol-top">
        {{ t('onlineWidget.speed.download') }} <span class="ol-end">Cloudflare</span>
      </div>
      <div class="readout">
        <SpeedDial class="dial" :fraction="dial" />
        <div role="status">
          <span v-if="failed">{{ t('onlineWidget.failed') }}</span>
          <span v-else-if="started && !loading && mbps === null">{{ t('onlineWidget.speed.stopped') }}</span>
          <template v-else>
            <b>{{ speed }}</b>
            <small v-if="!loading">Mbps</small>
          </template>
        </div>
      </div>
      <div>
        <p v-if="expanded" class="ol-message">
          {{ t('onlineWidget.speed.explain') }}
        </p>
        <div class="ol-bottom">
          <span>{{ t('onlineWidget.speed.traffic') }}</span>
          <button v-if="loading" class="ol-end ol-btn ol-primary" type="button" data-no-drag @click.stop="cancel">
            {{ t('onlineWidget.speed.stop') }}
          </button>
          <button v-else class="ol-end ol-btn ol-primary" type="button" data-no-drag @click.stop="start">
            {{ t(failed ? 'onlineWidget.retry' : started ? 'onlineWidget.speed.again' : 'onlineWidget.speed.start') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ol-top span { color: #9daed7; font-size: var(--sm); }
.readout { display: grid; grid-template-columns: 45% 1fr; align-items: center; gap: 4cqw; color: var(--accent); }
.dial { width: 100%; height: 100%; max-height: 56cqh; }
.readout b { display: block; font-size: clamp(23px, 10cqw, 72px); letter-spacing: -.035em; font-weight: 650; }
.readout small { font-weight: 500; font-size: var(--md); color: #f2f6ff; }
.ol-message { display: none; }
@container (min-height: 320px) {
  .ol-message { display: block; margin-bottom: 3cqh; }
}
</style>
