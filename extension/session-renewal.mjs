const SERVER_ORIGIN_KEY = 'panelNext.runtime.serverOrigin'
const DEFAULT_ORIGIN = 'https://next.roayc.com'
const TIMEOUT_MS = 8000

function validRequest(message, sender, extensionId) {
  if (message?.type !== 'panel-next-renew-session' || sender?.id !== extensionId)
    return false
  const page = `chrome-extension://${extensionId}`
  if (sender.url?.split(/[?#]/, 1)[0] !== `${page}/newtab.html`
    || (sender.origin !== undefined && sender.origin !== page)
    || (sender.frameId !== undefined && sender.frameId !== 0))
    return false

  const { origin, mode, accessToken, device } = message
  try {
    const url = new URL(origin)
    // Only a canonical origin is accepted. Neither the path nor credentials
    // can be supplied by the message.
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin)
      return false
  }
  catch { return false }

  return (mode === 'legacy' || mode === 'device') && validToken(accessToken)
    && device?.clientType === 'chrome_extension'
    && typeof device.deviceId === 'string' && Boolean(device.deviceId.trim()) && device.deviceId.length <= 128
    && typeof device.deviceName === 'string' && device.deviceName.length <= 100
}

function validToken(value) {
  return typeof value === 'string' && value.length > 0 && !/\s/.test(value)
}

function validExpiry(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

async function readSession(storage, key, { origin, mode, accessToken, loginId }) {
  const stored = await storage.get([SERVER_ORIGIN_KEY, key])
  if ((stored[SERVER_ORIGIN_KEY] ?? DEFAULT_ORIGIN) !== origin || !stored[key])
    return null
  const { data, expire } = JSON.parse(stored[key])
  // Old extension versions stored a legacy login with no authMode.
  if (expire !== null || (data?.authMode ?? 'legacy') !== mode || data.token !== accessToken
    || (data.loginId ?? null) !== (loginId ?? null))
    return null
  return data
}

async function requestSession(fetcher, { origin, mode, device, language }, session) {
  const upgrade = mode === 'legacy'
  const { deviceId, deviceName, clientType } = device
  const body = { deviceId, deviceName, clientType }
  const headers = { 'Content-Type': 'application/json', lang: language === 'zh-CN' ? 'zh-CN' : 'en-US' }
  if (upgrade) {
    headers.Authorization = `Bearer ${session.token}`
    headers.token = session.token
    headers['X-Panel-API-Version'] = '1'
  }
  else {
    body.refreshToken = session.refreshToken
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetcher(`${origin}/api/v1/sessions/${upgrade ? 'upgrade' : 'refresh'}`, {
      method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal,
      redirect: 'error', credentials: 'omit', cache: 'no-store',
    })
    if (!response.ok && response.status !== 401 && response.status !== 403)
      return null
    const { code, data } = await response.json()
    if (code === 1001 || (upgrade && code === 1009))
      return { rejected: true }
    if (!response.ok || code !== 0 || !validToken(data?.accessToken) || !validToken(data.refreshToken)
      || !validExpiry(data.accessExpiresAt) || !validExpiry(data.refreshExpiresAt)
      || (upgrade && !(Number.isSafeInteger(data.user?.id) && data.user.id > 0)))
      return null
    return { data }
  }
  finally { clearTimeout(timer) }
}

export function createSessionRenewal({ storage, fetcher, extensionId, locks = globalThis.navigator?.locks }) {
  const pending = new Map()

  async function renew(message) {
    const { origin, mode } = message
    const key = `panelNext.data.${encodeURIComponent(origin)}.AUTH_TOKEN`
    const session = await readSession(storage, key, message)
    if (!session) return { status: 'changed' }
    if (mode === 'device' && !validToken(session.refreshToken)) return { status: 'unavailable' }
    const result = await requestSession(fetcher, message, session)
    if (!result) return { status: 'unavailable' }

    // Share the page's login/logout lock only for the final read and commit.
    // A closed tab need not receive the reply for the new pair to be durable.
    const commit = async () => {
      const latest = await readSession(storage, key, message)
      if (!latest || latest.refreshToken !== session.refreshToken || latest.userInfo?.id !== session.userInfo?.id)
        return { status: 'changed' }
      if (result.rejected) return { status: 'rejected' }
      const { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, user } = result.data
      const data = { ...latest, authMode: 'device', token: accessToken, refreshToken, accessExpiresAt, refreshExpiresAt }
      if (mode === 'legacy') {
        data.userInfo = user
        data.visitMode = 0
      }
      await storage.set({ [key]: JSON.stringify({ data, expire: null }) })
      return { status: 'renewed' }
    }
    return locks ? locks.request(`panel-next-extension-session:${origin}`, commit) : commit()
  }

  // Join simultaneous requests for one credential. A different login at the
  // same server waits its turn and re-reads storage before spending its token.
  return function handle(message, sender) {
    if (!validRequest(message, sender, extensionId)) return Promise.resolve({ status: 'unavailable' })
    const { origin, mode, accessToken, loginId } = message
    const last = pending.get(origin)
    if (last && last.mode === mode && last.accessToken === accessToken && last.loginId === loginId) return last.promise
    const promise = (last?.promise ?? Promise.resolve())
      .then(() => renew(message))
      .catch(() => ({ status: 'unavailable' }))
      .finally(() => {
        if (pending.get(origin)?.promise === promise) pending.delete(origin)
      })
    pending.set(origin, { mode, accessToken, loginId, promise })
    return promise
  }
}
