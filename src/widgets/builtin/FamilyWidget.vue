<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import relationship from 'relationship.js'
import { useWidgetContext } from '../context'
import './toolCard.css'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const ctx = useWidgetContext()
const chain = ref<string[]>([])
const male = ref(true)
const reverse = ref(false)
const keys = ['爸爸', '妈妈', '哥哥', '姐姐', '弟弟', '妹妹', '儿子', '女儿', '丈夫', '妻子']
const query = computed(() => chain.value.join('的'))
const result = computed(() => query.value
  ? relationship({ text: query.value, sex: male.value ? 1 : 0, reverse: reverse.value }).slice(0, 8).join(' / ') || t('textTool.unknown')
  : t('textTool.me'))
</script>

<template>
  <section class="mini-tool family" :class="{ 'is-editing': ctx?.editMode }" :aria-label="t('widgetLayout.types.core.family')">
    <div class="tool-body" :inert="ctx?.editMode" data-no-drag>
      <header>
        <button type="button" @click.stop="male = !male">
          {{ t(male ? 'textTool.man' : 'textTool.woman') }}
        </button>
        <output :title="query">{{ result }}</output>
        <button type="button" :aria-pressed="reverse" @click.stop="reverse = !reverse">
          {{ t(reverse ? 'textTool.reverse' : 'textTool.forward') }} ⇄
        </button>
      </header>
      <div class="tool-row">
        <span :title="query">{{ query || t('textTool.choose') }}</span>
        <button type="button" :aria-label="t('textTool.undo')" @click.stop="chain.pop()">
          ⌫
        </button>
        <button type="button" @click.stop="chain = []">
          AC
        </button>
      </div>
      <div class="people">
        <button v-for="item in keys" :key="item" type="button" :disabled="chain.length >= 8" @click.stop="chain.push(item)">
          {{ item }}
        </button>
      </div>
      <small v-if="expanded">{{ t('textTool.familyHint') }}</small>
    </div>
  </section>
</template>

<style scoped>
.family { --paper: #502574; --highlight: #ffcbe8; }
.family .tool-body { gap: min(4cqh,22px); }
.people { display: grid; grid-template-columns: repeat(5,1fr); gap: 4px; padding-right: 15px; }
.family button { padding: .25em; font-size: .96em; min-height: clamp(22px,18cqh,52px); }
.family .people button { background: #ffedfc; color: #4c115f; font-weight: 600; }
span { white-space: nowrap; overflow: auto; flex: 1; }
output { text-align: center; }
</style>
