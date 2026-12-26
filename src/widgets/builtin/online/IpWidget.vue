<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetNetwork } from '../../network'
import GlobeArt from './GlobeArt.vue'
import { ipURL, parseAddress } from './tools'
import { useOnlineAction } from './useOnline'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const network = useWidgetNetwork()
const { editing, loading, failed, run } = useOnlineAction()
const address = ref('')
function lookup() {
  void run((signal) => {
    address.value = ''
    return network.get(ipURL, { signal, retries: 0, timeoutMs: 7000 })
  }, (raw) => {
    const ip = parseAddress(raw)
    if (!ip) throw new Error('Invalid address')
    address.value = ip
  })
}
</script>

<template>
  <section class="pn-online ip" :aria-label="t('widgetLayout.types.core.ip')">
    <div class="ol-body" :inert="editing || undefined">
      <GlobeArt />
      <div class="ol-top">
        {{ t('onlineWidget.ip.address') }} <span v-if="address">{{ address.includes(':') ? 'IPv6' : 'IPv4' }}</span>
      </div>
      <div class="result" role="status">
        <b v-if="address" class="ol-copy" :class="{ long: address.includes(':') }" data-no-drag @click.stop>{{ address }}</b>
        <b v-else-if="failed || loading">{{ t(failed ? 'onlineWidget.failed' : 'onlineWidget.loading') }}</b>
        <template v-else>
          <b class="hidden-address">{{ t('onlineWidget.ip.hidden') }}</b>
          <p class="ol-message">
            {{ t('onlineWidget.ip.consent') }}
          </p>
        </template>
        <p v-if="expanded" class="ol-message privacy">
          {{ t('onlineWidget.ip.privacy') }}
        </p>
      </div>
      <div class="ol-bottom">
        <button v-if="address" type="button" class="ol-btn ol-primary" data-no-drag @click.stop="address = ''">
          {{ t('onlineWidget.ip.hide') }}
        </button>
        <button
          data-no-drag type="button" class="ol-btn" :class="{ 'ol-primary': !address }"
          :disabled="loading" @click.stop="lookup"
        >
          {{ t(failed ? 'onlineWidget.retry' : address ? 'onlineWidget.ip.again' : 'onlineWidget.ip.lookup') }}
        </button>
        <span class="ol-end">ipify</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ol-body { overflow: hidden; border-radius: inherit; }
.planet { position: absolute; z-index: -1; top: -11%; right: -8%; width: 53%; height: 116%; opacity: .51; color: #c7fffb; pointer-events: none; }
.ol-top span { padding: 2px 6px; border-radius: 10px; background: #063c925e; font-size: var(--sm); }
.result { align-self: center; }
.result b { font-size: clamp(18px, 7.2cqw, 66px); font-weight: 650; letter-spacing: -.03em; }
.result .long { font-size: clamp(14px, 5.5cqw, 42px); }
.result .hidden-address { font-size: clamp(19px, 7cqw, 52px); }
.result .ol-message { margin-top: 6px; color: #f0faff; }
.result .privacy { display: none; }
@container (min-height: 320px) {
  .result .privacy { display: block; max-width: 28em; margin-top: 3cqh; }
}
</style>
