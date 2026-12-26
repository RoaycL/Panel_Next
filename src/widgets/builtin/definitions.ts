import { defineWidget } from '../define'
import { defineConfigSchema, integer, string } from '../schema'
import type { WaterConfig } from './water'

const base = {
  currentVersion: 1,
  configSchema: defineConfigSchema<Record<string, never>>({}),
  defaultConfig: () => ({}),
  size: { default: { columns: 4, rows: 2 }, min: { columns: 3, rows: 2 }, max: { columns: 4, rows: 2 } },
}
const menuSchema = defineConfigSchema<{ menu: string }>({
  menu: string({ default: '', max: 300, label: 'mealWidget.menu', description: 'mealWidget.menuHint' }),
})
const waterSchema = defineConfigSchema<WaterConfig>({
  goal: integer({ default: 2000, min: 1, max: 20000, label: 'waterWidget.goal' }),
  cup: integer({ default: 250, min: 1, max: 2000, label: 'waterWidget.cup' }),
  interval: integer({ default: 60, min: 0, max: 1440, label: 'waterWidget.interval', description: 'waterWidget.hint' }),
})

export const dailyWidgets = [
  defineWidget({
    ...base, type: 'core.poetry', meta: { title: 'widgetLayout.types.core.poetry' },
    load: () => import('./PoetryWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.meal', meta: { title: 'widgetLayout.types.core.meal' },
    configSchema: menuSchema, defaultConfig: () => ({ menu: '' }),
    load: () => import('./MealWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.english', meta: { title: 'widgetLayout.types.core.english' },
    capabilities: ['network'],
    load: () => import('./PostcardWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.exchange', meta: { title: 'widgetLayout.types.core.exchange' },
    capabilities: ['network', 'storage'],
    load: () => import('./ExchangeWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.water', meta: { title: 'widgetLayout.types.core.water' },
    configSchema: waterSchema, defaultConfig: () => ({ goal: 2000, cup: 250, interval: 60 }),
    capabilities: ['storage'],
    load: () => import('./WaterWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.gradient', meta: { title: 'widgetLayout.types.core.gradient' },
    capabilities: ['clipboard', 'storage'],
    load: () => import('./GradientWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.holiday', meta: { title: 'widgetLayout.types.core.holiday' },
    load: () => import('./HolidayWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.quote', meta: { title: 'widgetLayout.types.core.quote' },
    capabilities: ['clipboard'],
    load: () => import('./PostcardWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.flipclock', meta: { title: 'widgetLayout.types.core.flipclock' },
    load: () => import('./FlipClockWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.wallpaper', meta: { title: 'widgetLayout.types.core.wallpaper' },
    capabilities: ['network'],
    load: () => import('./PostcardWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.bookmarks', meta: { title: 'widgetLayout.types.core.bookmarks' },
    load: () => import('./BookmarksWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.timestamp', meta: { title: 'widgetLayout.types.core.timestamp' },
    capabilities: ['clipboard'],
    load: () => import('./ConvertTextWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.film', meta: { title: 'widgetLayout.types.core.film' },
    load: () => import('./FilmWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.encrypt', meta: { title: 'widgetLayout.types.core.encrypt' },
    capabilities: ['clipboard'],
    load: () => import('./EncryptWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.family', meta: { title: 'widgetLayout.types.core.family' },
    load: () => import('./FamilyWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.uppercase', meta: { title: 'widgetLayout.types.core.uppercase' },
    capabilities: ['clipboard'],
    load: () => import('./ConvertTextWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.ranking', meta: { title: 'widgetLayout.types.core.ranking' },
    load: () => import('./RankingWidget.vue').then(m => m.default),
  }),
]
