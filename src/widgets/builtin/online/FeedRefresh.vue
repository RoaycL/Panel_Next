<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ loading: boolean, failed: boolean }>()
defineEmits<{ refresh: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button" data-no-drag class="ol-round ol-end" :disabled="loading"
    :aria-label="t(failed ? 'onlineWidget.retry' : 'onlineWidget.refresh')"
    :title="t(failed ? 'onlineWidget.retry' : 'onlineWidget.refresh')" @click.stop="$emit('refresh')"
  >
    <svg viewBox="0 0 24 24" :class="{ loading }" aria-hidden="true"><path d="M20 5v6h-6M20 11a8 8 0 1 0-2 6" /></svg>
  </button>
</template>

<style scoped>
svg { width: 1em; height: 1em; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linejoin: round; stroke-linecap: round; }
@media (prefers-reduced-motion: no-preference) {
  .loading { animation: turn 1.1s linear infinite; }
  @keyframes turn { to { transform: rotate(360deg); } }
}
</style>
