import { get, post } from '@/utils/request'
import type { Response } from '@/utils/request'
import request from '@/utils/request/axios'
import { VisitMode } from '@/enums/auth'

export interface AuthInfo {
  user: User.Info
  visitMode: VisitMode
}

/** Before routing, 1001 just means there is no public dashboard. The normal
 * request handler would also show a session-expired toast and navigate. */
export async function probePublicAccount(): Promise<AuthInfo | null | undefined> {
  try {
    const { data } = await request.post<Response<AuthInfo>>('/user/getAuthInfo', {}, { timeout: 2500 })
    if (data.code === 1001)
      return null
    if (data.code === 0 && data.data?.user?.id && data.data.visitMode === VisitMode.VISIT_MODE_PUBLIC)
      return data.data
  }
  catch {
    // An unavailable or older server should still use the regular dashboard flow.
  }
  return undefined
}

export function getAccountSettings() {
  return get<{ openRegister: boolean }>({ url: '/v1/accounts/settings' })
}

export function setAccountSettings(openRegister: boolean) {
  return post<{ openRegister: boolean }>({ url: '/v1/accounts/settings', data: { openRegister } })
}

export function getAuthInfo<T>() {
  return post<T>({
    url: '/user/getAuthInfo',
  })
}

export function updateInfo<T>(dataOrName: string | { name: string; headImage?: string; mail?: string }) {
  const data = typeof dataOrName === 'string' ? { name: dataOrName } : dataOrName
  return post<T>({
    url: '/user/updateInfo',
    data,
  })
}

export function updatePassword<T>(oldPassword: string, newPassword: string) {
  return post<T>({
    url: '/user/updatePassword',
    data: { newPassword, oldPassword },
  })
}
