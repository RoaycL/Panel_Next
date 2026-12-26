import type { InjectionKey } from 'vue'
import type { DashboardGroup } from '@/dashboard/core'

// Only the built-in bookmark and wallpaper cards receive these dashboard actions.
export interface DashboardTools {
  groups: () => readonly DashboardGroup[]
  canManage: () => boolean
  open: (item: Panel.ItemInfo) => void
  edit: (item: Panel.ItemInfo) => void
  add: () => void
  manage: () => void
  login: () => void
  setWallpaper: (url: string) => Promise<void>
  gallery: () => void
}
export const dashboardTools: InjectionKey<DashboardTools> = Symbol('dashboard-tools')
