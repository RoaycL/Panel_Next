<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { styles } from './portrait'
import type { PatternStyle } from './portrait'
import MosaicArt from './MosaicArt.vue'
import PortraitStudio from './PortraitStudio.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const seed = ref('Bloom')
const pattern = ref<PatternStyle>('petals')
</script>

<template>
  <PortraitStudio type="core.identicon" :expanded="expanded">
    <template #art>
      <MosaicArt :seed="seed" :pattern="pattern" />
    </template>
    <p>{{ t('playWidget.seedHint') }}</p>
    <input v-model="seed" type="text" :aria-label="t('playWidget.seed')" :placeholder="t('playWidget.seed')" maxlength="100" autocomplete="off" spellcheck="false">
    <div class="controls" role="group" :aria-label="t('playWidget.style')">
      <button v-for="item in styles" :key="item" type="button" :aria-pressed="pattern === item" @click="pattern = item">
        {{ t(`playWidget.${item}`) }}
      </button>
    </div>
    <template #actions>
      <button type="button" @click="seed = Math.random().toString(36).slice(2, 10)">
        {{ t('playWidget.mix') }}
      </button>
    </template>
  </PortraitStudio>
</template>
