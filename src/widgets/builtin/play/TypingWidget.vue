<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PlayFrame from './PlayFrame.vue'
import { shuffle } from './logic'
import { checkInput, dictionary } from './practice'
import { usePlayActive } from './usePlayActive'

const props = defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const active = usePlayActive(props)
const field = ref<HTMLInputElement>()
const round = () => shuffle(Object.keys(dictionary)).slice(0, 10)
const words = ref(round())
const index = ref(0)
const word = computed(() => words.value[index.value])
const typed = ref('')
const attempted = ref(0)
const correct = ref(0)
const elapsed = ref(0)
const accuracy = computed(() => attempted.value ? Math.round(100 * correct.value / attempted.value) : 100)
const pace = computed(() => Math.round(words.value.join('').length * 12000 / Math.max(1, elapsed.value)))
let start: number | undefined

function reset() {
  words.value = round()
  index.value = correct.value = attempted.value = elapsed.value = 0
  typed.value = ''
  start = undefined
  field.value?.focus()
}
function stopClock() {
  if (start !== undefined) elapsed.value += performance.now() - start
  start = undefined
}
function input(event: Event) {
  const element = event.target as HTMLInputElement
  if (!word.value || !active.value || (event as InputEvent).isComposing) return
  const next = element.value.toLowerCase().replace(/[^a-z]/g, '')
  if (next && start === undefined) start = performance.now()
  const step = checkInput(word.value, typed.value, next)
  attempted.value += step.attempted
  correct.value += step.correct
  typed.value = step.complete ? '' : next
  element.value = typed.value
  if (step.complete) {
    index.value++
    if (index.value === words.value.length) stopClock()
  }
}
watch(field, el => el?.focus({ preventScroll: true }), { flush: 'post' })
watch(active, (enabled) => {
  if (!enabled) stopClock()
}, { flush: 'sync' })
</script>

<template>
  <PlayFrame type="core.typing" :expanded="expanded">
    <template #status>
      {{ Math.min(index + 1, words.length) }} / {{ words.length }}
    </template>
    <template v-if="word">
      <p role="status">
        {{ t(word.startsWith(typed) ? 'playWidget.typeHint' : 'playWidget.typingError') }}
      </p>
      <strong aria-live="polite">
        <span v-for="(letter, i) in word" :key="i" :class="{ hit: typed[i] === letter, miss: typed[i] && typed[i] !== letter, caret: i === typed.length }">{{ letter }}</span>
      </strong>
      <span v-if="locale.startsWith('zh')">{{ dictionary[word] }}</span>
      <input
        ref="field" :value="typed" type="text" lang="en" autocomplete="off" autocorrect="off" autocapitalize="none"
        :maxlength="word.length" spellcheck="false" :placeholder="t('playWidget.target')" :aria-label="t('playWidget.target')"
        @input="input" @blur="stopClock" @paste.prevent @drop.prevent
      >
    </template>
    <template v-else>
      <p>{{ t('playWidget.complete') }}</p>
      <strong>{{ t('playWidget.pace', { n: pace }) }}</strong>
    </template>
    <p>{{ t('playWidget.accuracy', { n: accuracy }) }}</p>
    <button type="button" class="primary" @click="reset">
      {{ t(word ? 'playWidget.reset' : 'playWidget.again') }}
    </button>
  </PlayFrame>
</template>

<style scoped>
strong { display: flex; font: 800 min(11cqw, 13cqh) / 1.35 monospace; color: #23446a; }
.hit { color: #086446; }
.miss { color: #aa1435; background: #ffd7db; }
.caret { border-bottom: 4px solid var(--play-accent); }
input[type=text] { width: min(85cqw, 400px); text-align: center; font-size: min(6cqw, 25px); }
</style>
