<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PlayFrame from './PlayFrame.vue'
import { personality } from './logic'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const answers = ref<number[]>([])
const result = computed(() => answers.value.length === 9 ? personality(answers.value) : null)
</script>

<template>
  <PlayFrame type="core.personality" :expanded="expanded">
    <template #status>
      {{ Math.min(answers.length + 1, 9) }} / 9
    </template>
    <progress :value="answers.length" max="9" />
    <div v-if="result" class="sheet" aria-live="polite">
      <span>{{ t('playWidget.quizTitle') }}</span>
      <strong>{{ t(`playWidget.roles.${result.role}.title`) }}</strong>
      <div class="controls">
        <span v-for="trait in result.traits" :key="trait" class="trait">{{ t(`playWidget.axes.${trait}`) }}</span>
      </div>
      <p>{{ t(`playWidget.roles.${result.role}.body`) }}</p>
      <button type="button" class="primary" @click="answers = []">
        {{ t('playWidget.again') }}
      </button>
    </div>
    <div v-else class="sheet">
      <strong aria-live="polite">{{ t(`playWidget.questions.${answers.length}.text`) }}</strong>
      <button v-for="(choice, i) in ['a', 'b']" :key="choice" type="button" @click="answers.push(i)">
        <b>{{ choice.toUpperCase() }}</b>
        {{ t(`playWidget.questions.${answers.length}.${choice}`) }}
      </button>
      <button type="button" :disabled="!answers.length" @click="answers.pop()">
        {{ t('playWidget.back') }}
      </button>
    </div>
    <small>{{ t('playWidget.quizDisclaimer') }}</small>
  </PlayFrame>
</template>

<style scoped>
progress, .sheet { width: min(88cqw, 670px); }
progress { height: .65em; accent-color: var(--play-accent); }
.sheet { display: grid; gap: 1em; }
strong { font-size: clamp(21px, 5cqmin, 38px); text-wrap: balance; font-weight: 800; }
.sheet button:not(:last-child) { display: flex; align-items: center; gap: .9em; text-align: left; }
.sheet button:last-child { justify-self: center; }
b, .trait { color: white; background: var(--play-accent); padding: .45em .7em; border-radius: 999px; font-weight: 700; }
</style>
