import { post } from '@/utils/request'
import { mutationPost } from './mutation'

export function edit<T>(req: Panel.ItemIconGroup, queueOnFailure = true, idempotencyKey?: string) {
  return mutationPost<T>('/panel/itemIconGroup/edit', req, { queueOnFailure, idempotencyKey })
}

export function getList<T>(includeItems = false) {
  return post<T>({
    url: includeItems ? '/panel/itemIconGroup/getList?includeItems=1' : '/panel/itemIconGroup/getList',
  })
}

export function deletes<T>(ids: number[], queueOnFailure = true, checkedRevision?: Sync.Revision) {
  return mutationPost<T>('/panel/itemIconGroup/deletes', { ids }, { queueOnFailure, checkedRevision })
}

// A best-effort cleanup has no offline descriptor, so a conflict cannot
// silently rebase, enqueue or fall back to the cascading delete API.
export function deleteIfEmpty(id: number) {
  return mutationPost<boolean>('/panel/itemIconGroup/deleteIfEmpty', { id }, { queueOnFailure: false })
}

export function saveSort<T>(sortItems: Common.SortItemRequest[], queueOnFailure = true) {
  return mutationPost<T>('/panel/itemIconGroup/saveSort', { sortItems }, { queueOnFailure })
}
