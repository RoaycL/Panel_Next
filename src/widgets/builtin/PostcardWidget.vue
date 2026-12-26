<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetActions } from '../actions'
import { useWidgetContext } from '../context'
import { dashboardTools } from './dashboardTools'
import { useLocalMinute } from './useLocalMinute'
import { photoUrl, photos, sentences, thoughts } from './postcards'
import sky from '@/assets/postcard-sky.jpg'

const props = defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const ctx = useWidgetContext()
const tools = inject(dashboardTools, null)
const actions = useWidgetActions()
const quote = ctx?.type === 'core.quote'
const wallpaper = ctx?.type === 'core.wallpaper'
const total = quote ? thoughts.length : wallpaper ? photos.length : sentences.length
const now = useLocalMinute()
const today = computed(() => Date.UTC(now.value.getFullYear(), now.value.getMonth(), now.value.getDate()) / 86400000)
const index = ref(0)
const translated = ref(true)
const busy = ref(false)
const failed = ref(false)
const ready = ref(false)
watch(today, day => { index.value = (day + 1) % total }, { immediate: true })
const entry = computed(() => quote ? thoughts[index.value][locale.value.startsWith('zh') ? 0 : 1] : sentences[index.value][0])
const url = computed(() => photoUrl(index.value, props.expanded ? 1680 : 960))
const scenery = ref<HTMLElement>()
const inView = ref(false)
const visible = ref(false)
let observer: IntersectionObserver | undefined
function onVisibility() {
  visible.value = !document.hidden
}
onMounted(() => {
  if (!scenery.value) return
  onVisibility()
  document.addEventListener('visibilitychange', onVisibility)
  observer = new IntersectionObserver(([entry]) => { inView.value = entry.isIntersecting })
  observer.observe(scenery.value)
})
onUnmounted(() => {
  observer?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
})
const loading = computed(() => visible.value && inView.value && !ctx?.editMode && !ready.value && !failed.value)
watch(url, () => { failed.value = false; ready.value = false })
watch([url, loading], ([, active], _, cleanup) => {
  if (!active) return
  const timer = window.setTimeout(() => { failed.value = true }, 10000)
  cleanup(() => window.clearTimeout(timer))
})
const photo = computed(() => photos[ready.value ? index.value % photos.length : 8])
function step(dir: number) {
  index.value = (index.value + dir + total) % total
}
async function act() {
  if (busy.value || ctx?.editMode) return
  busy.value = true
  try {
    if (quote) {
      await actions.copy(entry.value)
      actions.notify(t('visualWidget.copied'), { type: 'success' })
    }
    else if (wallpaper) {
      if (ready.value && !failed.value) await tools?.setWallpaper(photoUrl(index.value, 2400))
    }
    else translated.value = !translated.value
  }
  catch { actions.notify(t('visualWidget.failed'), { type: 'error' }) }
  finally { busy.value = false }
}
</script>

<template>
  <section class="postcard" :class="{ thought: quote, photo: wallpaper }" :aria-label="t(`widgetLayout.types.${ ctx?.type}`)">
    <div v-if="quote" class="sheets" aria-hidden="true">
      <i /><i /><i />
    </div>
    <div v-else ref="scenery" class="scenery" :style="{ backgroundImage: `url(${sky})` }">
      <img v-if="loading || ready" :key="url" :src="url" alt="" crossorigin="anonymous" referrerpolicy="no-referrer" @error="failed = true" @load="ready = true">
    </div>
    <div class="content">
      <header>
        <span v-if="quote">“</span>
        <b v-else>{{ wallpaper ? 'LANDSCAPES' : 'DAILY ENGLISH' }}</b>
        <span>{{ String(index + 1).padStart(2, '0') }} / {{ total }}</span>
      </header>
      <div v-if="!wallpaper" class="text">
        <strong>{{ entry }}</strong>
        <span v-if="!quote && translated">{{ sentences[index][1] }}</span>
      </div>
      <a v-if="!quote && (expanded || wallpaper)" :href="`https://unsplash.com/photos/${photo[2]}`" rel="noreferrer noopener" target="_blank" @click.stop>© {{ photo[1] }} · Unsplash ↗</a>
      <footer data-no-drag>
        <button type="button" :disabled="busy || ctx?.editMode || (wallpaper && (!ready || failed || !tools))" @click.stop="act">
          {{ t(quote ? 'visualWidget.copy' : wallpaper ? 'visualWidget.apply' : translated ? 'visualWidget.hide' : 'visualWidget.show') }}
        </button>
        <button v-if="wallpaper && tools" type="button" :disabled="ctx?.editMode" @click.stop="tools.gallery()">
          {{ t('visualWidget.library') }}
        </button>
        <button type="button" :aria-label="t('visualWidget.prev')" :disabled="busy || ctx?.editMode" @click.stop="step(-1)">
          ‹
        </button>
        <button type="button" :aria-label="t('visualWidget.next')" :disabled="busy || ctx?.editMode" @click.stop="step(1)">
          ›
        </button>
      </footer>
      <small v-if="failed && wallpaper" role="status">{{ t('visualWidget.noPhoto') }}</small>
    </div>
  </section>
</template>

<style scoped>
.postcard { display: grid; position: relative; border-radius: var(--pn-radius-large,16px); container-type: size; color: white; background: #183a4a; box-shadow: var(--pn-widget-shadow); text-shadow: none; }
.scenery, .scenery img, .scenery::after, .sheets { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background-size: cover; background-position: center; }
.scenery::after { content: ""; background: linear-gradient(110deg,#041122c7,#09234456),linear-gradient(0deg,#02122664,transparent 60%); }
.photo .scenery::after { background: linear-gradient(#07183069,transparent 29%,#021738ae); }
.content { display: flex; flex-direction: column; position: relative; padding: min(5cqw,9cqh) min(5cqw,48px); gap: min(4cqh,14px); font-size: clamp(11px,3.9cqw,20px); }
header, footer { display: flex; align-items: center; gap: .45em; }
header { justify-content: space-between; font-size: .82em; font-weight: 650; letter-spacing: .12em; line-height: 1; }
.text { flex: 1; display: flex; justify-content: center; flex-direction: column; gap: .22em; max-width: 94%; }
strong { font: 600 min(6.6cqw,14cqh,56px)/1.13 Georgia,serif; text-wrap: balance; }
.text span { font-size: .98em; color: #fff; line-height: 1.25; }
a { color: inherit; font-size: .85em; text-decoration: none; margin-top: auto; width: fit-content; }
footer { padding-right: 17px; }
button { color: white; border-radius: 50px; border: 1px solid #ffffff42; background: #14223163; cursor: pointer; padding: .38em .82em; font-weight: 600; line-height: 1.1; white-space: nowrap; min-height: 26px; }
button:disabled { opacity: .58; }
button:nth-last-child(2) { margin-left: auto; }
button:nth-last-child(-n+2) { padding: 0; font-size: 1.46em; width: 1.53em; aspect-ratio: 1; }
button:hover { background: #ffffff42; }
.thought { background: linear-gradient(120deg,#fff3da,#ffc692); color: #572116; }
.thought header span:first-child { font: bold min(17cqw,42cqh,116px)/.4 Georgia,serif; color: #be441e; margin-top: .3em; }
.thought strong { font-family: "Songti SC",serif; font-size: min(6.1cqw,13cqh,54px); line-height: 1.38; }
.thought button { background: #6b281a; }
.sheets { overflow: hidden; }
.sheets i { position: absolute; background: #f7834a52; width: 73%; height: 200%; border-radius: 50%; left: 77%; top: -20%; transform: rotate(24deg); }
.sheets i:nth-child(2) { top: 62%; left: 52%; transform: rotate(65deg); }
.sheets i:last-child { top: 68%; left: 39%; background: #ffe0aa94; }
@container (max-width:270px) { .content { padding: 10px; } button { padding: .35em .52em; } }
</style>
