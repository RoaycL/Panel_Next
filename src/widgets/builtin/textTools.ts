const utf8 = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

function base64(bytes: Uint8Array) {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}
function bytes(encoded: string) {
  return Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
}

export const textModes = ['encode', 'decode', 'sha256', 'encrypt', 'decrypt'] as const
export type TextMode = typeof textModes[number]

/** Version 1 is Base64(salt[16] || iv[12] || ciphertext with GCM tag). */
export async function transformText(mode: TextMode, input: string, password: string): Promise<string> {
  const raw = utf8.encode(input)
  if (mode === 'encode') return base64(raw)
  if (mode === 'decode') return decoder.decode(bytes(input))
  if (mode === 'sha256') {
    const hash = await crypto.subtle.digest('SHA-256', raw)
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  if (!password) throw new Error('Missing passphrase')
  const encrypt = mode === 'encrypt'
  const prefix = 'PN1.'
  if (!encrypt && !input.startsWith(prefix)) throw new Error('Invalid format')
  const data = encrypt ? crypto.getRandomValues(new Uint8Array(28)) : bytes(input.slice(prefix.length))
  if (!encrypt && data.length < 44) throw new Error('Incomplete data')
  const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: data.slice(0, 16), iterations: 600000 },
    material, { name: 'AES-GCM', length: 256 }, false, [mode],
  )
  const params = { name: 'AES-GCM', iv: data.slice(16, 28) }
  if (!encrypt) return decoder.decode(await crypto.subtle.decrypt(params, key, data.slice(28)))
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(params, key, raw))
  const packed = new Uint8Array(data.length + ciphertext.length)
  packed.set(data)
  packed.set(ciphertext, data.length)
  return prefix + base64(packed)
}
