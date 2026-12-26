import { defineWidget } from '../../define'
import { defineConfigSchema } from '../../schema'

const configSchema = defineConfigSchema<Record<string, never>>({})
const size = { default: { columns: 4, rows: 2 }, min: { columns: 3, rows: 2 }, max: { columns: 4, rows: 2 } }

export const onlineWidgets = [
  defineWidget({
    type: 'core.stocks', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.stocks' },
    capabilities: ['network', 'storage'],
    load: () => import('./StocksWidget.vue').then(module => module.default),
  }),
  defineWidget({
    type: 'core.sports', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.sports' },
    capabilities: ['network', 'storage'],
    load: () => import('./SportsWidget.vue').then(module => module.default),
  }),
  defineWidget({
    type: 'core.gamesnews', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.gamesnews' },
    capabilities: ['network', 'storage'],
    load: () => import('./GamesNewsWidget.vue').then(module => module.default),
  }),
  defineWidget({
    type: 'core.ip', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.ip' },
    capabilities: ['network'],
    load: () => import('./IpWidget.vue').then(module => module.default),
  }),
  defineWidget({
    type: 'core.speed', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.speed' },
    capabilities: ['network'],
    load: () => import('./SpeedWidget.vue').then(module => module.default),
  }),
  defineWidget({
    type: 'core.translate', currentVersion: 1, size, configSchema, defaultConfig: () => ({}),
    meta: { title: 'widgetLayout.types.core.translate' },
    capabilities: ['network'],
    load: () => import('./TranslateWidget.vue').then(module => module.default),
  }),
]
