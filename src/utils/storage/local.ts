import { getRuntime } from '@/runtime'

/** Keep the on-disk envelope and honor expiration on legacy records. */
export const persistentStorage = {
  set<T>(key: string, data: T) {
    if (data === undefined || typeof data === 'function' || typeof data === 'symbol')
      throw new TypeError('Storage requires JSON data. Use remove(key) to delete a record.')
    getRuntime().storage.setItem(key, JSON.stringify({ data, expire: null }))
  },

  get<T = unknown>(key: string): T | null {
    const storage = getRuntime().storage
    const raw = storage.getItem(key)
    if (raw === null) return null
    let value
    try {
      value = JSON.parse(raw)
    }
    catch {
      console.warn('[storage.read] invalid JSON, record preserved', { key })
      return null
    }
    if (!value || !Object.hasOwn(value, 'data') || (value.expire !== null && !Number.isFinite(value.expire))) {
      console.warn('[storage.read] invalid envelope, record preserved', { key })
      return null
    }
    if (value.expire === null || value.expire >= Date.now()) return value.data as T
    storage.removeItem(key)
    return null
  },

  remove(key: string) {
    getRuntime().storage.removeItem(key)
  },
}
