export type RuntimeKind = 'web' | 'extension'
export type OpenUrlMode = 'current' | 'tab'

export interface StorageChangeEvent {
  key: string
  oldValue: string | null
  newValue: string | null
  scope: 'runtime' | 'data'
}

export interface StorageAdapter {
  getItem: (key: string) => string | null
  /** Re-read a single persisted key inside a cross-tab transaction. */
  getFreshItem?: (key: string) => Promise<string | null>
  keys?: () => string[]
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
  clear: () => void
  flush?: () => Promise<void>
  sync?: () => Promise<void>
  subscribe?: (listener: (change: StorageChangeEvent) => void) => () => void
}

export type RenewalResult = 'renewed' | 'changed' | 'rejected' | 'unavailable'

export interface RuntimeAdapter {
  /** Extension pages ask their background worker to rotate and persist a session. */
  renewSession?: (request: {
    origin: string
    mode: 'device' | 'legacy'
    accessToken: string
    loginId?: string | null
    device: import('./device').DeviceIdentity
    language: string
  }) => Promise<RenewalResult>
  readonly kind: RuntimeKind
  readonly storage: StorageAdapter
  ready: () => Promise<void>
  getApiBaseUrl: () => string
  getServerOrigin: () => string | null
  configureServer: (serverUrl: string) => Promise<string>
  resolveUrl: (url: string) => string
  resolveNavigationUrl: (url: string) => string
  openUrl: (url: string, mode: OpenUrlMode) => void
  reserveTab?: () => { navigate: (url: string) => void; close: () => void } | null
}
