import { t } from './i18n'
import { makeRandomHex } from './utils/random'

declare global {
  interface Window { AppleID?: any }
}

const loadSdk = () => new Promise<void>((resolve, reject) => {
  if (window.AppleID) return resolve()
  const existing = document.querySelector<HTMLScriptElement>('script[data-family-apple]')
  if (existing) {
    existing.addEventListener('load', () => resolve(), { once: true })
    existing.addEventListener('error', () => reject(new Error(t('Apple 登录组件加载失败'))), { once: true })
    return
  }
  const script = document.createElement('script')
  script.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
  script.async = true
  script.dataset.familyApple = 'true'
  script.onload = () => resolve()
  script.onerror = () => reject(new Error(t('Apple 登录组件加载失败')))
  document.head.appendChild(script)
})

const randomValue = () => {
  try {
    // Apple 登录的 state 和 nonce 必须使用安全随机数，不能使用普通随机数降级。
    return makeRandomHex(32, true)
  } catch {
    throw new Error(t('当前浏览器不支持安全的 Apple 登录，请升级浏览器后重试'))
  }
}

/** 打开 Apple 官方授权窗口，仅向调用方返回服务端校验所需的令牌和随机数。 */
export const authorizeApple = async (clientId: string, redirectUri: string) => {
  await loadSdk()
  const nonce = randomValue(), state = randomValue()
  window.AppleID.auth.init({
    clientId,
    scope: 'name email',
    redirectURI: redirectUri || `${location.origin}${location.pathname}`,
    state,
    nonce,
    usePopup: true,
  })
  const response = await window.AppleID.auth.signIn()
  if (response.authorization?.state && response.authorization.state !== state) throw new Error(t('Apple 登录请求校验失败'))
  return { identityToken: response.authorization?.id_token || '', nonce }
}
