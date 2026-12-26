<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { dashboardTools } from './dashboardTools'
import { useWidgetContext } from '../context'
import { matchQuickEntries, quickEntries } from '@/dashboard/quickFind'

defineProps<{ expanded?: boolean }>()
const tools = inject(dashboardTools, null)
const ctx = useWidgetContext()
const { t } = useI18n()
const query = ref('')
const entries = computed(() => quickEntries(tools?.groups() ?? [], []))
const matches = computed(() => matchQuickEntries(entries.value, query.value, 'bookmark').flatMap(entry =>
  entry.target.kind === 'bookmark' ? [{ ...entry.target, title: entry.title }] : []))
const limit = ref(60)
</script>

<template>
  <section class="saved-links" :aria-label="t('widgetLayout.types.core.bookmarks')">
    <header>
      <b>{{ t('widgetLayout.types.core.bookmarks') }}</b>
      <button v-if="tools?.canManage()" type="button" @click.stop="tools.manage()">
        {{ t('visualWidget.groups') }}
      </button>
      <button type="button" :disabled="ctx?.editMode" @click.stop="tools?.canManage() ? tools.add() : tools?.login()">
        {{ t(tools?.canManage() ? 'visualWidget.add' : 'visualWidget.login') }}
      </button>
    </header>
    <input v-model="query" :disabled="ctx?.editMode" type="search" :placeholder="t('visualWidget.search')" :aria-label="t('visualWidget.search')" @input="limit = 60">
    <ul>
      <li v-for="(entry, index) of matches.slice(0, expanded ? limit : 2)" :key="index">
        <button type="button" :disabled="ctx?.editMode" @click.stop="tools?.open(entry.card)">
          <i>{{ Array.from(entry.title)[0] }}</i><b>{{ entry.title }}</b><small>{{ entry.group }}</small>
        </button>
        <button v-if="tools?.canManage()" type="button" @click.stop="tools.edit(entry.card)">
          {{ t('visualWidget.edit') }}
        </button>
      </li>
      <li v-if="!matches.length">
        {{ t('visualWidget.none') }}
      </li>
      <li v-if="expanded && limit < matches.length">
        <button type="button" @click.stop="limit += 60">
          {{ t('quickFind.more') }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.saved-links { container-type: size; display: flex; flex-direction: column; gap: 5px; padding: 11px 14px 14px; border-radius: var(--pn-radius-large,16px); background: linear-gradient(145deg,#f6edff,#e7eafc); color: #392969; text-shadow: none; }
header, li, button { display: flex; align-items: center; gap: .5em; }
header, li, input { font-size: clamp(11px,4.4cqw,19px); }
header b { margin-right: auto; }
button, input { color: inherit; border: 0; border-radius: 8px; }
button { background: transparent; cursor: pointer; font-weight: 600; min-width: 0; min-height: 1.9em; padding: 1px .25em; }
input { background: #ffffffb0; padding: .32em .6em; width: 100%; }
input::placeholder { color: #726599; }
button:hover { background: #ffffff96; }
ul { flex: 1; overflow-y: auto; }
li { padding: .1em 0; }
li button:first-child { flex: 1; }
b, small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
small { max-width: 38%; margin-left: auto; color: #78699a; }
i { width: 1.6em; flex: none; background: #7552da; color: white; font-style: normal; line-height: 1.6; border-radius: 6px; }
li:nth-child(even) i { background: #327aa1; }
</style>
