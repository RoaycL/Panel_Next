<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetContext } from '../context'
import { useWidgetActions } from '../actions'
import { chineseNumber, switchStampUnit, toLocalTime, toStamp } from './conversions'
import './toolCard.css'

defineProps<{ expanded?: boolean }>()
const ctx = useWidgetContext()
const actions = useWidgetActions()
const { t } = useI18n()
const time = ctx?.type === 'core.timestamp'
const amount = ref('1280.50')
const money = ref(true)
const ms = ref(false)
const stamp = ref(toStamp(new Date().toISOString(), ms.value))
const local = computed(() => toLocalTime(stamp.value, ms.value))
const result = computed(() => time ? local.value.replace('T', ' ') : chineseNumber(amount.value, money.value))
function toggle() {
  stamp.value = switchStampUnit(stamp.value, ms.value)
  ms.value = !ms.value
}
async function copy(value: string) {
  try {
    await actions.copy(value)
    actions.notify(t('visualWidget.copied'), { type: 'success' })
  }
  catch { actions.notify(t('visualWidget.failed'), { type: 'error' }) }
}
</script>

<template>
  <section class="mini-tool" :class="{ 'is-editing': ctx?.editMode, 'numerals': !time }" :aria-label="time ? t('widgetLayout.types.core.timestamp') : t('widgetLayout.types.core.uppercase')">
    <div class="tool-body" :inert="ctx?.editMode" data-no-drag>
      <template v-if="time">
        <header>
          <strong>UNIX · {{ t('textTool.local') }}</strong>
          <button type="button" :aria-label="t('textTool.switch')" @click.stop="toggle">
            {{ ms ? 'ms ⇄ s' : 's ⇄ ms' }}
          </button>
        </header>
        <div class="tool-row">
          <input v-model="stamp" type="text" inputmode="numeric" maxlength="17" :aria-label="ms ? 'Unix ms' : 'Unix s'">
          <button type="button" @click.stop="stamp = toStamp(new Date().toISOString(), ms)">
            {{ t('textTool.now') }}
          </button>
        </div>
        <div class="tool-row">
          <input type="datetime-local" :step="ms ? 0.001 : 1" :value="local" :aria-label="t('textTool.local')" @change="stamp = toStamp(($event.target as HTMLInputElement).value, ms)">
        </div>
        <div v-if="expanded" class="tool-row">
          <output>{{ result || t('textTool.invalid') }}</output>
          <button type="button" :disabled="!result" @click.stop="copy(stamp)">
            {{ t('textTool.copyUnix') }}
          </button>
        </div>
      </template>
      <template v-else>
        <header>
          <strong>{{ t('widgetLayout.types.core.uppercase') }}</strong>
          <button type="button" :aria-pressed="money" @click.stop="money = !money">
            {{ t(money ? 'textTool.rmb' : 'textTool.number') }} ⇄
          </button>
        </header>
        <input v-model="amount" inputmode="decimal" maxlength="27" :aria-label="t('textTool.value')">
        <small v-if="expanded">{{ t('textTool.digits') }}</small>
        <div class="tool-row">
          <output>{{ result || t('textTool.invalid') }}</output>
          <button class="main" type="button" :disabled="!result" @click.stop="copy(result || '')">
            {{ t('visualWidget.copy') }}
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.numerals { --paper: #6c2339; --highlight: #ffe38d; }
input[type=datetime-local] { width: 100%; color-scheme: dark; font-size: .93em; }
</style>
