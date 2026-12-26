<script setup lang="ts">
defineProps<{ accept: string, multiple?: boolean, disabled?: boolean }>()
const emit = defineEmits<{ pick: [files: File[]] }>()
function change(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) emit('pick', files)
}
</script>

<template>
  <label class="file-picker" :class="{ disabled }">
    <input type="file" :accept="accept" :multiple="multiple" :disabled="disabled" @change="change">
    <svg viewBox="0 0 96 80" aria-hidden="true">
      <path fill="currentColor" d="M8 17a8 8 0 0 1 8-8h20l10 10h30a8 8 0 0 1 8 8v37a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7Z" />
      <g transform="rotate(9 53 36)">
        <rect x="26" y="8" width="52" height="52" rx="6" fill="white" />
        <path d="M36 18h24M36 26h32" fill="none" stroke="currentColor" opacity=".35" stroke-width="4" stroke-linecap="round" />
      </g>
      <path fill="currentColor" d="M14 39a8 8 0 0 1 8-7h62a6 6 0 0 1 6 7l-5 25a9 9 0 0 1-9 7H13a5 5 0 0 1-5-6Z" />
      <path fill="white" opacity=".3" d="M14 39a8 8 0 0 1 8-7h62a6 6 0 0 1 6 7l-5 25a9 9 0 0 1-9 7H13a5 5 0 0 1-5-6Z" />
      <path d="M50 43v17m-8-8h16" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" />
    </svg>
    <span><slot /></span>
  </label>
</template>

<style scoped>
.file-picker { position: relative; overflow: hidden; }
svg { display: none; }
input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; cursor: pointer; opacity: 0; }
input:disabled { cursor: default; }
</style>
