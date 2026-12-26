type Listener = (pageLayoutKey?: string) => void
const listeners = new Set<Listener>()
export function onSettingsChanged(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener) }
export function notifySettingsChanged(pageLayoutKey?: string) { listeners.forEach(listener => listener(pageLayoutKey)) }
