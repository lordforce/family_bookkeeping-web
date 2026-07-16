import axios from 'axios'
import { locale, t } from './i18n'
import { makeRandomHex } from './utils/random'

export const TOKEN_KEY = 'family_web_token'
export const REFRESH_TOKEN_KEY = 'family_web_refresh_token'

const http = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '', timeout: 15000 })
let refreshPromise: Promise<string> | null = null

/** 使用刷新令牌换取新访问令牌，并合并并发刷新请求。 */
const refreshAccessToken = () => {
  if (!refreshPromise) {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (!refreshToken) return Promise.reject(new Error(t('登录已过期，请重新登录')))
    refreshPromise = axios.post(
      `${import.meta.env.VITE_API_BASE_URL || ''}/api/common/refreshToken`,
      { refreshToken },
      { headers: { server: 'true', 'think-lang': locale.value, 'Accept-Language': locale.value }, timeout: 15000 },
    ).then((response) => {
      if (response.data?.code !== 1 || !response.data?.data?.token) throw new Error(response.data?.msg || t('登录已过期，请重新登录'))
      localStorage.setItem(TOKEN_KEY, response.data.data.token)
      return response.data.data.token as string
    }).catch((error) => {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(REFRESH_TOKEN_KEY)
      window.dispatchEvent(new CustomEvent('family-auth-expired'))
      throw error
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

http.interceptors.request.use((config) => {
  config.headers.set('server', 'true')
  config.headers.set('think-lang', locale.value)
  config.headers.set('Accept-Language', locale.value)
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.set('ba-user-token', token)
  return config
})

http.interceptors.response.use(
  async (response) => {
    if (response.config.responseType === 'blob') return response
    const authExpired = [303, 409].includes(Number(response.data?.code))
    const retried = (response.config as any).__familyRetried
    if (authExpired && !retried && !response.config.url?.includes('/api/common/refreshToken')) {
      const token = await refreshAccessToken()
      ;(response.config as any).__familyRetried = true
      response.config.headers.set('ba-user-token', token)
      return http.request(response.config)
    }
    if (response.data?.code !== 1) return Promise.reject(new Error(response.data?.msg || t('请求失败')))
    return response.data.data
  },
  (error) => {
    if ([401, 403].includes(Number(error.response?.status))) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(REFRESH_TOKEN_KEY)
      window.dispatchEvent(new CustomEvent('family-auth-expired'))
    }
    return Promise.reject(new Error(error.response?.data?.msg || error.message || t('网络请求失败')))
  },
)

export const api = <T = any>(url: string, method: 'get' | 'post' = 'get', data?: any, bookId = '', headers: Record<string, string> = {}) =>
  http.request<any, T>({
    url,
    method,
    params: method === 'get' ? data : undefined,
    data: method === 'post' ? data : undefined,
    headers: { ...(bookId ? { 'X-Book-Id': bookId } : {}), ...headers },
  })

/** 兼容 HTTP、手机浏览器和不支持 randomUUID 的旧版浏览器。 */
export const makeIdempotencyKey = () => `web_${makeRandomHex(16)}`

/** 通过带登录令牌和账本头的接口下载，不能直接暴露底层存储 URL。 */
export const downloadFamilyFile = async (publicId: string, bookId: string, fileName: string) => {
  const response: any = await http.get('/api/family_file/download', {
    params: { public_id: publicId }, headers: { 'X-Book-Id': bookId }, responseType: 'blob',
  })
  if ((response.headers?.['content-type'] || '').includes('application/json')) {
    const body = JSON.parse(await response.data.text())
    throw new Error(body?.msg || t('文件下载失败'))
  }
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url; link.download = fileName; document.body.appendChild(link); link.click(); link.remove()
  URL.revokeObjectURL(url)
}
