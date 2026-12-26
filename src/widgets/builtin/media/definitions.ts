import { defineWidget } from '../../define'
import { defineConfigSchema } from '../../schema'

const base = {
  currentVersion: 1,
  configSchema: defineConfigSchema<Record<string, never>>({}),
  defaultConfig: () => ({}),
  size: { default: { columns: 4, rows: 2 }, min: { columns: 3, rows: 2 }, max: { columns: 4, rows: 2 } },
}

export const mediaWidgets = [
  defineWidget({
    ...base, type: 'core.recorder', meta: { title: 'widgetLayout.types.core.recorder' },
    load: () => import('./RecorderWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.image', meta: { title: 'widgetLayout.types.core.image' },
    load: () => import('./ImageWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.pdf', meta: { title: 'widgetLayout.types.core.pdf' },
    load: () => import('./PdfWidget.vue').then(m => m.default),
  }),
  defineWidget({
    ...base, type: 'core.media', meta: { title: 'widgetLayout.types.core.media' },
    load: () => import('./MediaWidget.vue').then(m => m.default),
  }),
]
