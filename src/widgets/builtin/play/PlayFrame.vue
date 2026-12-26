<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../../context'
import PlayPreview from './PlayPreview.vue'
import './play.css'

defineProps<{ type: string, expanded?: boolean }>()
const context = useWidgetContext()
const { t } = useI18n()
</script>

<template>
  <PlayPreview v-if="!expanded || context?.editMode" :type="type">
    <template v-if="$slots.profile" #profile>
      <slot name="profile" />
    </template>
  </PlayPreview>
  <section v-else class="pn-play play-frame" :data-type="type" data-no-drag>
    <div class="play-stage">
      <header>
        <h2>{{ t(`widgetLayout.types.${type}`) }}</h2>
        <slot name="status" />
      </header>
      <slot />
    </div>
  </section>
</template>

<style scoped>
.play-frame { display: grid; justify-items: center; align-items: safe center; overflow: auto; }
.play-stage {
  box-sizing: border-box;
  width: min(100%, 940px);
  display: grid;
  justify-items: center;
  gap: clamp(10px, 3cqh, 26px);
  padding: clamp(12px, 3cqmin, 40px);
  font-size: clamp(14px, 3cqmin, 20px);
  text-align: center;
}
header { width: 100%; display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: .9em; font-weight: 650; }
h2 { margin: 0; font-size: 1.4em; font-weight: 850; letter-spacing: -.04em; }
.play-frame :deep(button), .play-frame :deep(input) {
  box-sizing: border-box;
  font: inherit;
  color: inherit;
  background: #ffffffab;
  border-radius: .9em;
  border: 0;
  max-width: 100%;
  padding: .64em 1em;
  min-height: 40px;
}
.play-frame :deep(button) { font-weight: 650; cursor: pointer; touch-action: manipulation; }
.play-frame :deep(button:hover) { filter: brightness(1.08); }
.play-frame :deep(button:disabled) { opacity: .5; cursor: default; }
.play-frame :deep(button.primary), .play-frame :deep(button[aria-pressed=true]) { background: var(--play-accent); color: white; }
.play-frame :deep(:focus-visible) { outline: 3px solid var(--play-accent); outline-offset: 3px; }
.play-frame :deep(.controls) { display: flex; align-items: center; justify-content: center; gap: .55em; flex-wrap: wrap; }
.play-frame :deep(p) { margin: 0; line-height: 1.5; }
</style>
