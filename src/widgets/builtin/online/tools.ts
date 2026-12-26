export const ipURL = 'https://api64.ipify.org?format=json'
export function parseAddress(value: unknown): string | null {
  const ip = (value as { ip?: unknown } | null)?.ip
  if (typeof ip !== 'string' || !ip || ip.length > 45) return null
  if (ip.includes(':')) {
    if (!/^[a-f0-9:.]+$/i.test(ip)) return null
    try {
      return new URL(`https://[${ip}]/`).hostname.slice(1, -1)
    }
    catch { return null }
  }
  const octets = ip.split('.')
  return octets.length === 4 && octets.every(octet => /^(?:0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255) ? ip : null
}

export const languages = { en: 'en', zh: 'zh-CN', ja: 'ja', ko: 'ko', fr: 'fr', de: 'de', es: 'es' } as const
export type Language = keyof typeof languages
export const byteLength = (text: string) => new TextEncoder().encode(text.trim()).length
export function translationURL(from: Language, to: Language, text: string) {
  if (!Object.hasOwn(languages, from) || !Object.hasOwn(languages, to)
    || from === to || !text.trim() || byteLength(text) > 500) return null
  const params = new URLSearchParams({ q: text.trim(), langpair: `${languages[from]}|${languages[to]}` })
  return `https://api.mymemory.translated.net/get?${params}`
}

export function translation(value: unknown) {
  const result = value as { responseStatus?: number, responseData?: { translatedText?: unknown }, quotaFinished?: boolean } | null
  const text = result?.responseData?.translatedText
  if (result?.quotaFinished || result?.responseStatus === 429) return { quota: true, text: '' }
  if (result?.responseStatus !== 200 || typeof text !== 'string' || !text.trim()) return null
  return { quota: false, text: text.trim() }
}

export const downloadBytes = 2_000_000
export const downloadURL = `https://speed.cloudflare.com/__down?bytes=${downloadBytes}`

/** End-to-end transfer speed, including connection time. Never display a partial transfer as complete. */
export async function measureDownload(signal: AbortSignal, report: (fraction: number) => void) {
  const started = performance.now()
  const response = await fetch(downloadURL, { credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal })
  const length = response.headers.get('content-length')
  if (!response.ok || !response.body || (length && Number(length) !== downloadBytes)) {
    await response.body?.cancel()
    throw new Error('Unexpected test response')
  }
  const reader = response.body.getReader()
  let total = 0
  try {
    while (total < downloadBytes) {
      const { done, value } = await reader.read()
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      if (done) throw new Error('Incomplete transfer')
      total += value.byteLength
      if (total > downloadBytes) throw new Error('Test quota exceeded')
      report(total / downloadBytes)
    }
    const elapsed = performance.now() - started
    if (!(elapsed > 0)) throw new Error('Missing transfer time')
    return total * 8 / (elapsed * 1000)
  }
  finally {
    await reader.cancel()
  }
}
