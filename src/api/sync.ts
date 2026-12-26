import { get } from '@/utils/request'
import type { Response } from '@/utils/request'

export function getBootstrap(): Promise<Response<Sync.BootstrapResponse>>
export function getBootstrap(ifRevision: Sync.Revision | undefined): Promise<Response<Sync.BootstrapResponse | Sync.BootstrapUnchanged>>
export function getBootstrap(ifRevision?: Sync.Revision) {
  return get<Sync.BootstrapResponse | Sync.BootstrapUnchanged>({
    url: '/v1/sync/bootstrap',
    data: ifRevision === undefined ? undefined : { ifRevision },
    headers: { 'X-Panel-API-Version': '1' },
    silentNetworkError: true,
  })
}

export function getChanges(since: Sync.Revision, limit = 200) {
  return get<Sync.ChangesResponseV1>({
    url: '/v1/sync/changes',
    data: { since, limit },
    headers: { 'X-Panel-API-Version': '1' },
    silentNetworkError: true,
  })
}

export function waitForSyncChange(since: Sync.Revision, signal: AbortSignal) {
  return get<{ revision: Sync.Revision, changed: boolean }>({
    url: '/v1/sync/wait',
    timeout: 35000, // The server holds a successful long poll for up to 25 seconds.
    data: { since },
    headers: { 'X-Panel-API-Version': '1' },
    signal,
    silentNetworkError: true,
  })
}
