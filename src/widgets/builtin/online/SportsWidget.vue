<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalMinute } from '../useLocalMinute'
import { useStoredWidgetValue } from '../useStoredWidgetValue'
import { fixtures, isLeague, leagues, matchDay, scoreboardURL } from './feeds'
import { usePublicFeed } from './useOnline'
import FeedRefresh from './FeedRefresh.vue'

defineProps<{ expanded?: boolean }>()
const { locale, t } = useI18n()
const { value: league } = useStoredWidgetValue('league', 'nba', isLeague)
const offset = ref(0)
const now = useLocalMinute()
const day = computed(() => matchDay(now.value, offset.value))
const { editing, loading, failed, data, refresh } = usePublicFeed(
  () => scoreboardURL(league.value, day.value), fixtures, 3,
)
const leagueLabel = (id: string) => id === 'epl' || id === 'laliga' ? t(`onlineWidget.sports.${id}`) : id.toUpperCase()
const local = computed(() => new Intl.DateTimeFormat(locale.value, {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}))
</script>

<template>
  <section class="pn-online sports" :aria-label="t('widgetLayout.types.core.sports')">
    <div class="ol-body" :inert="editing || undefined">
      <div class="ol-top">
        <select v-model="league" class="ol-select" data-no-drag :aria-label="t('onlineWidget.sports.league')">
          <option v-for="(_, id) in leagues" :key="id" :value="id">
            {{ leagueLabel(id) }}
          </option>
        </select>
        <div class="ol-bar dates">
          <button type="button" class="ol-round" data-no-drag :disabled="offset <= -365" :aria-label="t('onlineWidget.sports.prev')" @click.stop="offset--">
            ‹
          </button>
          <button type="button" data-no-drag :title="day" :aria-label="t('onlineWidget.sports.today')" @click.stop="offset = 0">
            {{ offset ? day.slice(5) : t('onlineWidget.sports.today') }}
          </button>
          <button type="button" class="ol-round" data-no-drag :disabled="offset >= 365" :aria-label="t('onlineWidget.sports.next')" @click.stop="offset++">
            ›
          </button>
        </div>
        <FeedRefresh :loading="loading" :failed="failed" @refresh="refresh" />
      </div>
      <div v-if="data?.length" :key="league + day" class="games" :class="{ detail: expanded }" tabindex="0" data-no-drag @wheel.stop>
        <div v-for="(game, i) in data" :key="i" class="match">
          <b :title="game.away.name" class="ol-truncate">{{ expanded ? game.away.name : game.away.code }}</b>
          <span v-if="['post', 'live'].includes(game.state) && game.away.score !== null && game.home.score !== null" class="score">
            {{ game.away.score }}<i>:</i>{{ game.home.score }}
          </span>
          <span v-else class="versus">VS</span>
          <b :title="game.home.name" class="ol-truncate">{{ expanded ? game.home.name : game.home.code }}</b>
          <div class="when">
            <span v-if="game.state !== 'pre'" :class="{ live: game.state === 'live' }">{{ t(`onlineWidget.sports.${game.state}`) }}</span>
            <time v-if="expanded || game.state === 'pre'" :datetime="game.date">{{ local.format(new Date(game.date)) }}</time>
          </div>
        </div>
      </div>
      <div v-else class="ol-error" role="status">
        {{ t(data ? 'onlineWidget.sports.none' : failed ? 'onlineWidget.failed' : 'onlineWidget.loading') }}
      </div>
      <div class="ol-bottom" :title="t('onlineWidget.sports.zone')">
        <b>ESPN</b>
        <span v-if="failed && data">{{ t('onlineWidget.cached') }}</span>
        <span class="ol-truncate ol-end">{{ expanded ? t('onlineWidget.sports.zone') : `${day.slice(5)} ET · ${t('onlineWidget.sports.local')}` }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sports .ol-top { justify-content: space-between; gap: 4px; }
.sports .ol-select { width: clamp(60px, 27cqw, 170px); color: var(--accent); }
.sports .ol-top .ol-end { margin: 0; }
.dates { gap: clamp(2px, 1.7cqw, 14px); font-size: var(--sm); }
.games { min-height: 0; overflow: auto; overscroll-behavior: contain; }
.match {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) 5.1em minmax(0, 1fr) minmax(50px, 28%);
  gap: 1.5cqw;
  min-height: 33.333%;
  font-size: clamp(11px, 4cqw, 17px);
}
.match + .match { box-shadow: inset 0 1px #d8ffeb1f; }
.match b:first-child { text-align: right; }
.score, .versus { text-align: center; color: var(--accent); font-weight: 750; }
.versus { font-size: .78em; letter-spacing: .1em; color: #a9d6c7; }
.score i { margin-inline: .28em; color: #a7bd9e; font-style: normal; }
.when { text-align: right; font-size: var(--sm); color: #c9e2d8; }
.when time { display: block; }
.live { color: var(--accent); }
@container (max-width: 275px) {
  .when time { max-width: 4.8em; margin-left: auto; }
}
@container (min-height: 320px) {
  .games.detail .match { min-height: 72px; font-size: clamp(12px, 2.6cqw, 24px); }
  .games.detail .when { font-size: clamp(11px, 2cqw, 16px); }
}
</style>
