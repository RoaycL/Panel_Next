<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetActions } from '../../actions'
import { newsURL, stories } from './feeds'
import { usePublicFeed } from './useOnline'
import FeedRefresh from './FeedRefresh.vue'

defineProps<{ expanded?: boolean }>()
const { t } = useI18n()
const { openLink } = useWidgetActions()
const { editing, data, loading, failed, refresh } = usePublicFeed(() => newsURL, stories, 90)
const index = ref(0)
const current = computed(() => data.value?.[index.value])
watch(data, () => { index.value = 0 })
function move(step: number) {
  const length = data.value?.length
  if (length) index.value = (index.value + step + length) % length
}
</script>

<template>
  <section class="pn-online gamesnews" :aria-label="t('widgetLayout.types.core.gamesnews')">
    <div class="ol-body" :inert="editing || undefined">
      <div class="ol-top">
        <svg viewBox="0 0 40 28" aria-hidden="true">
          <path fill="currentColor" d="M13 2C5 1 4 9 2 15c-4 13 4 14 10 7l2-2h12l2 2c6 7 14 6 10-7C36 9 35 1 27 2l-7 1z" />
          <path stroke="#562188" stroke-width="3" stroke-linecap="round" d="M8 12h8m-4-4v8" />
          <circle cx="26" cy="14" r="2.1" fill="#562188" /><circle cx="31" cy="9" r="2.1" fill="#562188" />
        </svg>
        {{ t('widgetLayout.types.core.gamesnews') }}
        <FeedRefresh :loading="loading" :failed="failed" @refresh="refresh" />
      </div>
      <div v-if="current && data" class="feed" :class="{ detail: expanded }" data-no-drag @wheel.stop>
        <button
          v-for="article in expanded ? data : [current]" :key="article.url" data-no-drag type="button"
          :title="article.title" :aria-label="`${t('onlineWidget.news.open')} · ${article.title}`" lang="en" @click.stop="openLink(article.url)"
        >
          <strong>{{ article.title }}</strong>
          <span v-if="expanded && article.summary">{{ article.summary }}</span>
        </button>
      </div>
      <div v-else class="ol-error" role="status">
        {{ t(failed ? 'onlineWidget.failed' : 'onlineWidget.loading') }}
      </div>
      <div class="ol-bottom">
        <b>MMOBomb</b>
        <span v-if="failed && data">{{ t('onlineWidget.cached') }}</span>
        <span v-else class="ol-truncate source">{{ t('onlineWidget.news.source') }}</span>
        <div v-if="!expanded && data" class="ol-bar ol-end">
          <button class="ol-round" data-no-drag type="button" :aria-label="t('onlineWidget.prev')" @click.stop="move(-1)">
            ‹
          </button>
          <span>{{ index + 1 }}/{{ data.length }}</span>
          <button class="ol-round" data-no-drag type="button" :aria-label="t('onlineWidget.next')" @click.stop="move(1)">
            ›
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ol-top { color: var(--accent); }
.ol-top svg { width: 2.05em; }
.feed { display: grid; align-items: center; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.feed button { display: block; width: 100%; text-align: left; font-size: clamp(14px, min(5.3cqw, 11.8cqh), 22px); }
.feed button:hover { color: #fff5c3; }
.feed strong { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.feed.detail { gap: 10px; }
.feed.detail button { padding: 12px; border-radius: 14px; background: #fff1; font-size: var(--lg); }
.feed.detail strong { display: block; }
.feed.detail span { display: block; font-size: var(--md); margin-top: .5em; opacity: .85; }
.ol-bottom b { letter-spacing: .02em; }
@container (max-width: 282px) { .source { display: none; } }
</style>
