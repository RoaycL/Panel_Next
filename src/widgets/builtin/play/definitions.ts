import { defineWidget } from '../../define'
import { defineConfigSchema } from '../../schema'

const standard = {
  currentVersion: 1,
  configSchema: defineConfigSchema({}),
  defaultConfig: () => ({}),
  size: { default: { columns: 4, rows: 2 }, min: { columns: 3, rows: 2 }, max: { columns: 4, rows: 2 } },
}

export const playWidgets = [
  defineWidget({
    ...standard,
    type: 'core.runner',
    meta: { title: 'widgetLayout.types.core.runner' },
    load: () => import('./RunnerWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.merge',
    meta: { title: 'widgetLayout.types.core.merge' },
    load: () => import('./MergeWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.arcade',
    meta: { title: 'widgetLayout.types.core.arcade' },
    load: () => import('./ArcadeWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.bell',
    meta: { title: 'widgetLayout.types.core.bell' },
    capabilities: ['storage'],
    load: () => import('./BellWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.typing',
    meta: { title: 'widgetLayout.types.core.typing' },
    load: () => import('./TypingWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.personality',
    meta: { title: 'widgetLayout.types.core.personality' },
    load: () => import('./PersonalityWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.avatar',
    meta: { title: 'widgetLayout.types.core.avatar' },
    load: () => import('./AvatarWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...standard,
    type: 'core.identicon',
    meta: { title: 'widgetLayout.types.core.identicon' },
    load: () => import('./IdenticonWidget.vue').then(m => m.default),
  }),
]
