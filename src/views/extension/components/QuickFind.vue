<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { NModal } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { DashboardGroup } from '@/dashboard/core'
import type { QuickAction, QuickFilter, QuickTarget } from '@/dashboard/quickFind'
import { galleryKeywords, galleryQuery } from '@/dashboard/widgetCatalog'
import { matchQuickEntries, quickEntries } from '@/dashboard/quickFind'
import type { ThemeIconName } from '@/themes/types'
import ThemeIcon from '@/themes/ThemeIcon.vue'
import { useTheme } from '@/themes/context'

const props = defineProps<{
  show: boolean
  groups: DashboardGroup[]
  canArrange: boolean
  signedIn: boolean
  extension: boolean
}>()
const emit = defineEmits<{
  (event: 'update:show', show: boolean): void
  (event: 'select', target: QuickTarget, widgetQuery: string): void
}>()
const { t } = useI18n()
const theme = useTheme()
const input = ref<HTMLInputElement>()
const list = ref<HTMLElement>()
const scroller = ref<HTMLElement>()
const query = ref('')
const filter = ref<QuickFilter>('all')
const filters = ['all', 'bookmark', 'group', 'action'] as const
const active = ref(0)
const pageSize = 40
const limit = ref(pageSize)
const entries = computed(() => {
  if (!props.show)
    return []
  const commands: { action: QuickAction, title: string, icon: ThemeIconName, aliases: string }[] = []
  function add(action: QuickAction, icon: ThemeIconName, aliases: string) {
    commands.push({ action, icon, title: t(`quickFind.actions.${action}`), aliases })
  }
  if (props.canArrange) {
    if (props.signedIn)
      add('add', 'add', '添加图标 收藏 网站 add link bookmark')
    add('widgets', 'dashboard', `小组件 widget ${galleryKeywords}`)
    add('style', 'wallpaper', '主题 壁纸 background wallpaper theme')
  }
  if (props.signedIn) {
    add('groups', 'folder', '新增 创建 管理分组 group folder')
    add('backup', 'download', 'Chrome Edge HTML 备份 恢复 import export backup')
    if (props.extension)
      add('queue', 'sync', '同步 队列 离线 sync offline queue')
  }
  if (props.extension)
    add('server', 'networkWired', '服务器 节点 连接 server')
  add('settings', 'settings', '设置 个人中心 偏好 settings profile')
  return quickEntries(props.groups, commands)
})
const results = computed(() => matchQuickEntries(entries.value, query.value, filter.value))
const visible = computed(() => results.value.slice(0, limit.value))

watch(() => props.show, (show) => {
  if (show) {
    filter.value = 'all'
    query.value = ''
  }
})
watch(results, () => {
  active.value = 0
  limit.value = pageSize
  if (scroller.value)
    scroller.value.scrollTop = 0
})
function choose(index: number) {
  const entry = visible.value[index]
  if (!entry || !props.show) return
  const widgetQuery = entry.target.kind === 'action' && entry.target.action === 'widgets' ? galleryQuery(query.value) : ''
  emit('update:show', false)
  emit('select', entry.target, widgetQuery)
}
function changeFilter(value: QuickFilter) {
  filter.value = value
  input.value?.focus()
}
async function handleKey(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229)
    return
  if (event.key === 'Enter') {
    event.preventDefault()
    if (!event.repeat)
      choose(active.value)
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    return
  event.preventDefault()
  const next = active.value + (event.key === 'ArrowDown' ? 1 : -1)
  if (next === limit.value && next < results.value.length)
    limit.value += pageSize
  const count = visible.value.length
  if (!count) return
  active.value = (next + count) % count
  await nextTick()
  list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' })
}
function loadMore() {
  active.value = limit.value
  limit.value += pageSize
  input.value?.focus({ preventScroll: true })
  nextTick(() => list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
}
</script>

<template>
  <NModal
    :show="show"
    to=".pn-theme-root"
    :aria-label="t('quickFind.title')"
    @update:show="emit('update:show', $event)"
    @after-enter="input?.focus()"
  >
    <div class="quick-panel" :class="{ dark: theme.resolvedMode === 'dark' }" role="dialog" :aria-label="t('quickFind.title')" aria-modal="true">
      <div class="quick-input">
        <ThemeIcon name="search" />
        <input
          ref="input"
          v-model="query"
          :aria-label="t('quickFind.title')"
          :placeholder="t('quickFind.placeholder')"
          autocomplete="off"
          spellcheck="false"
          role="combobox"
          aria-expanded="true"
          aria-controls="quick-options"
          :aria-activedescendant="visible.length ? `quick-hit-${active}` : undefined"
          @keydown="handleKey"
        >
        <button type="button" :aria-label="t('quickFind.close')" @click="emit('update:show', false)">
          <ThemeIcon name="close" />
        </button>
      </div>
      <div class="quick-filters">
        <button
          v-for="key in filters"
          :key="key"
          type="button"
          :aria-pressed="filter === key"
          @click="changeFilter(key)"
        >
          {{ t(`quickFind.${key}`) }}
        </button>
        <span role="status">{{ t('quickFind.matches', { count: results.length }) }}</span>
      </div>
      <div ref="scroller" class="quick-scroll">
        <div id="quick-options" ref="list" role="listbox" :aria-label="t('quickFind.title')">
          <div
            v-for="(entry, index) in visible"
            :id="`quick-hit-${index}`"
            :key="index"
            class="quick-entry"
            role="option"
            :aria-selected="active === index"
            @click="choose(index)"
            @mousedown.prevent
            @mousemove="active = index"
          >
            <span class="quick-icon" aria-hidden="true">
              <template v-if="entry.target.kind === 'bookmark'">{{ Array.from(entry.title)[0]?.toUpperCase() }}</template>
              <ThemeIcon v-else :name="entry.icon" />
            </span>
            <div class="quick-copy">
              <strong>{{ entry.title }}</strong>
              <small v-if="entry.target.kind === 'bookmark'">{{ entry.target.group }}{{ entry.detail ? ` · ${entry.detail}` : '' }}</small>
              <small v-if="entry.target.kind === 'group'">{{ t('quickFind.groupSize', { count: entry.target.count }) }}</small>
            </div>
            <span class="quick-kind">{{ t(`quickFind.${entry.target.kind}`) }}</span>
            <ThemeIcon :name="entry.target.kind === 'bookmark' ? 'externalLink' : 'chevronRight'" />
          </div>
        </div>
        <p v-if="!results.length" class="quick-empty">
          {{ t('quickFind.empty') }}
        </p>
        <button v-else-if="visible.length < results.length" class="quick-more" type="button" @click="loadMore">
          {{ t('quickFind.more') }}
        </button>
      </div>
      <div class="quick-footer">
        <span>{{ t('quickFind.local') }}</span>
        <span aria-hidden="true">↑ ↓ {{ t('quickFind.select') }} &nbsp; ↵ {{ t('quickFind.open') }} &nbsp; Esc {{ t('quickFind.close') }}</span>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.quick-panel {
  --base: #fff;
  --highlight: color-mix(in srgb, var(--pn-color-accent) 12%, transparent);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  width: min(570px, calc(100vw - 24px));
  height: min(520px, calc(100dvh - 32px));
  background: linear-gradient(var(--pn-color-surface), var(--pn-color-surface)), var(--base);
  color: var(--pn-color-text-primary);
  border: 1px solid var(--pn-color-border);
  border-radius: 20px;
  box-shadow: 0 20px 80px rgba(0, 0, 0, 0.21);
}
.quick-panel.dark { --base: #181b20; }
.quick-panel button { border: 0; background: none; cursor: pointer; color: inherit; padding: 6px; border-radius: 8px; }
.quick-panel button:focus-visible { outline: 2px solid var(--pn-color-accent); }
.quick-panel button:hover, .quick-panel button[aria-pressed=true] { background: var(--highlight); color: var(--pn-color-accent); }
.quick-input, .quick-filters, .quick-entry, .quick-footer { display: flex; align-items: center; }
.quick-input { gap: 12px; padding: 13px 16px 13px 22px; border-bottom: 1px solid var(--highlight); font-size: 20px; }
.quick-input input { min-width: 0; flex: 1; padding: 0; font: inherit; font-size: 16px; color: inherit; background: transparent; border: none; outline: none; }
.quick-input:focus-within { color: var(--pn-color-accent); }
.quick-input button { display: grid; place-items: center; font-size: 21px; }
.quick-filters { gap: 3px; padding: 10px 16px; font-size: 13px; color: var(--pn-color-text-secondary); }
.quick-filters button { padding: 5px 10px; }
.quick-filters span { margin-left: auto; font-size: 12px; }
.quick-scroll { min-height: 0; flex: 1; padding: 0 10px 8px; overflow-y: auto; overscroll-behavior: contain; }
.quick-entry { padding: 9px 12px; gap: 12px; border-radius: 12px; cursor: pointer; }
.quick-entry[aria-selected=true] { background: var(--highlight); }
.quick-icon { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; color: var(--pn-color-accent); background: var(--highlight); font-size: 17px; font-weight: 600; }
.quick-entry > svg { color: var(--pn-color-text-secondary); font-size: 16px; }
.quick-copy { min-width: 0; flex: 1; }
.quick-copy > * { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.quick-copy strong { font-size: 14px; font-weight: 550; }
.quick-copy small, .quick-kind, .quick-footer { color: var(--pn-color-text-secondary); font-size: 12px; }
.quick-footer { gap: 10px; justify-content: space-between; padding: 12px 21px; border-top: 1px solid var(--highlight); }
.quick-empty { padding: 36px 16px; color: var(--pn-color-text-secondary); text-align: center; }
.quick-more { width: 100%; font-size: 13px; }
@media (max-width: 520px) {
  .quick-footer span + span, .quick-kind { display: none; }
  .quick-filters { padding-inline: 9px; gap: 1px; }
  .quick-filters button { padding: 6px; }
  .quick-filters span { position: absolute; clip-path: inset(50%); }
}
</style>
