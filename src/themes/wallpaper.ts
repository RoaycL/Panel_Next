import type { ResolvedThemeMode, ThemeDefinition, ThemeSelection } from './types'

/** Missing dark wallpaper shares light; missing both retains the pre-theme wallpaper. */
export function resolveThemeWallpaper(selection: Readonly<ThemeSelection> | null | undefined, definition: ThemeDefinition | undefined, mode: ResolvedThemeMode, legacy = ''): string {
  const pair = selection?.wallpapers?.[selection.themeId]
  return pair?.[mode] ?? pair?.light ?? definition?.wallpapers?.[mode] ?? definition?.wallpapers?.light ?? legacy
}

export function withThemeWallpaper(selection: ThemeSelection, mode: ResolvedThemeMode, url: string, shared = false): ThemeSelection {
  return { ...selection, wallpapers: { ...selection.wallpapers, [selection.themeId]: {
    ...selection.wallpapers?.[selection.themeId], ...(shared ? { light: url, dark: url } : { [mode]: url }),
  } } }
}

// A quick selection has no separate mode picker. Preserve an existing day/night
// pair, including a theme default or legacy URL used by only one of the modes.
export function withDashboardWallpaper(selection: ThemeSelection, definition: ThemeDefinition | undefined, mode: ResolvedThemeMode, url: string, legacy = '') {
  const light = resolveThemeWallpaper(selection, definition, 'light', legacy)
  const dark = resolveThemeWallpaper(selection, definition, 'dark', legacy)
  if (light === dark)
    return withThemeWallpaper(selection, mode, url, true)
  const other = mode === 'light' ? 'dark' : 'light'
  const preserved = withThemeWallpaper(selection, other, other === 'light' ? light : dark)
  return withThemeWallpaper(preserved, mode, url)
}
