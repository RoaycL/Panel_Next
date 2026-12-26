<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../../context'
import MediaPreview from './MediaPreview.vue'

defineProps<{ type: string, expanded?: boolean, error?: string }>()
const { t } = useI18n()
const context = useWidgetContext()
</script>

<template>
  <section v-if="expanded" class="pn-studio" :class="{ dark: context?.resolvedMode === 'dark' }" :data-tool="type">
    <header>
      <h2>{{ t(`widgetLayout.types.${type}`) }}</h2>
      <span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></svg>
        {{ t('mediaWidget.local') }}
      </span>
    </header>
    <div v-if="error" class="alert" role="alert">
      {{ error }}
    </div>
    <div class="studio-layout">
      <slot />
    </div>
  </section>
  <MediaPreview v-else :type="type" class="tool-tile" />
</template>

<style scoped>
.tool-tile { border-radius: var(--pn-radius-large, 16px); box-shadow: var(--pn-widget-shadow); }
.pn-studio {
  --accent: #6935c9;
  --paper: #f8f8fc;
  --surface: #fff;
  --ink: #192235;
  --muted: #526078;
  --line: #dce0ea;
  --soft: color-mix(in srgb, var(--accent) 9%, var(--paper));
  container: studio / inline-size;
  padding: clamp(14px, 3.5cqw, 36px);
  color: var(--ink);
  background: radial-gradient(ellipse at 90% 0%, var(--soft), transparent 55%), var(--paper);
  text-shadow: none;
  text-align: left;
  font-size: 14px;
  line-height: 1.45;
  user-select: text;
  color-scheme: light;
}
.pn-studio.dark { --paper: #151824; --surface: #202536; --line: #393f52; --muted: #b6c0d2; --ink: #f6f7fa; color-scheme: dark; }
.pn-studio[data-tool="core.recorder"] { --accent: #b92f62; }
.pn-studio[data-tool="core.image"] { --accent: #036a85; }
.pn-studio[data-tool="core.pdf"] { --accent: #bf382d; }
header, header span, :deep(.row), :deep(.tabs) { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
header { justify-content: space-between; margin-bottom: clamp(16px, 3cqw, 28px); }
header span { gap: 5px; font-size: 12px; color: var(--muted); }
header svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; }
h2 { font-size: clamp(20px, 3.2cqw, 30px); font-weight: 750; letter-spacing: -.03em; margin: 0; }
.alert { margin: 0 0 14px; border-radius: 12px; padding: 10px 14px; background: #fee2e2; color: #8b1931; }
.studio-layout { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(302px, 1fr); gap: clamp(14px, 2.4cqw, 28px); align-items: start; }
:deep(.studio-box) { display: flex; flex-direction: column; gap: 18px; min-width: 0; padding: clamp(15px, 2.5cqw, 26px); border-radius: 21px; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 8px 28px rgb(29 32 62 / 4%); }
:deep(.row) { justify-content: space-between; }
:deep(.row > label) { flex: 1; min-width: 80px; }
:deep(.stage) { display: grid; place-items: center; position: relative; min-height: 180px; background: var(--soft); overflow: hidden; border-radius: 14px; }
:deep(.stage > img), :deep(.stage > video) { display: block; width: 100%; max-height: 300px; object-fit: contain; }
:deep(video) { width: 100%; border-radius: 12px; background: #10121b; }
:deep(audio) { width: 100%; }
:deep(.file-name) { overflow-wrap: anywhere; font-size: 14px; font-weight: 650; }
:deep(.muted), :deep(small) { margin: 0; font-size: 13px; color: var(--muted); }
:deep(label) { display: grid; gap: 7px; min-width: 0; font-weight: 550; font-size: 13px; }
:deep(label.check) { display: flex; align-items: center; gap: 8px; }
:deep(input) { font: inherit; min-width: 0; accent-color: var(--accent); }
:deep(input[type=number]), :deep(input[type=text]) { box-sizing: border-box; width: 100%; border: 1px solid var(--line); color: inherit; background: var(--paper); padding: 9px 11px; border-radius: 10px; font-variant-numeric: tabular-nums; }
:deep(input[type=checkbox]) { width: 16px; height: 16px; }
:deep(input[type=range]) { width: 100%; }
:deep(button), :deep(.file-picker) { display: inline-flex; align-items: center; justify-content: center; min-height: 36px; padding: 8px 14px; border: 1px solid var(--line); background: var(--surface); color: inherit; border-radius: 11px; cursor: pointer; font: inherit; font-weight: 600; line-height: 1.2; text-align: center; }
:deep(button.primary), :deep(.file-picker.primary), :deep(button[aria-pressed=true]) { color: white; background: var(--accent); border-color: transparent; }
:deep(button.primary) { min-height: 43px; }
:deep(.stage .file-picker) { width: 100%; height: 100%; min-height: 205px; flex-direction: column; gap: 15px; border: 1px dashed color-mix(in srgb, var(--accent), var(--line)); color: var(--accent); background: radial-gradient(ellipse at 50% 45%, var(--surface), transparent 77%); }
:deep(.stage .file-picker svg) { display: block; width: 85px; transform: rotate(-7deg); filter: drop-shadow(0 8px 8px color-mix(in srgb, var(--accent) 25%, transparent)); }
:deep(.stage .file-picker span) { color: white; background: var(--accent); padding: 11px 22px; border-radius: 12px; }
:deep(.stage .file-picker:focus-within) { outline-offset: -3px; }
:deep(button:disabled), :deep(.file-picker.disabled) { opacity: .5; cursor: default; }
:deep(button:enabled:hover), :deep(.file-picker:not(.disabled):hover) { filter: brightness(.92); }
:deep(button:focus-visible), :deep(input:focus-visible), :deep(.file-picker:focus-within) { outline: 2px solid currentColor; outline-offset: 3px; }
:deep(.tabs) { gap: 5px; padding: 4px; border-radius: 13px; background: var(--paper); }
:deep(.tabs button) { flex: 1; padding: 7px 6px; font-size: 13px; border: 0; }
:deep(.tabs button:not([aria-pressed=true])) { background: transparent; }
:deep(.result) { display: grid; gap: 12px; padding: 14px; border-radius: 14px; background: var(--soft); overflow-wrap: anywhere; }
@container studio (max-width: 720px) {
  .studio-layout { grid-template-columns: minmax(0, 1fr); }
  :deep(.stage) { min-height: 135px; }
  :deep(.stage > img), :deep(.stage > video) { max-height: 210px; }
}
</style>
