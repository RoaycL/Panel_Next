<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { defaults, features } from './portrait'
import type { Feature } from './portrait'
import PortraitArt from './PortraitArt.vue'
import PortraitStudio from './PortraitStudio.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const fields = Object.keys(features) as Feature[]
const options = reactive({ ...defaults })
function shuffle() {
  for (const key of fields) options[key] = Math.floor(Math.random() * features[key].length)
}
</script>

<template>
  <PortraitStudio type="core.avatar" :expanded="expanded">
    <template #art>
      <PortraitArt :options="options" />
    </template>
    <div v-for="field in fields" :key="field" class="row" role="group" :aria-label="t(`playWidget.${field}`)">
      <span>{{ t(`playWidget.${field}`) }}</span>
      <button
        v-for="(choice, i) in features[field]" :key="choice" type="button"
        :aria-label="`${t(`playWidget.${field}`) } ${i + 1}`" :aria-pressed="options[field] === i"
        :style="{ background: typeof choice === 'string' ? choice : undefined }" @click="options[field] = i"
      >
        <PortraitArt v-if="typeof choice !== 'string'" :options="{ ...options, [field]: i }" />
      </button>
    </div>
    <template #actions>
      <button type="button" @click="shuffle">
        {{ t('playWidget.mix') }}
      </button>
    </template>
  </PortraitStudio>
</template>

<style scoped>
.row { display: flex; align-items: center; gap: min(1.3cqw, 12px); font-weight: 650; }
.row span { width: 26%; text-align: left; overflow-wrap: anywhere; }
.row button { width: min(9cqw, 8cqh, 46px); min-height: 0; aspect-ratio: 1; padding: 0; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px #fff8; }
.row button[aria-pressed=true] { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--play-accent); }
.row svg { display: block; width: 100%; }
</style>
