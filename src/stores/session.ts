import { defineStore } from 'pinia'
import { api, REFRESH_TOKEN_KEY, TOKEN_KEY } from '../api'

export interface BookItem { public_id: string; name: string; role: string; base_currency: string; timezone: string }
export interface LoginProviders {
  password: boolean
  sms: boolean
  wechat: boolean
  apple: boolean
  apple_client_id: string
  apple_redirect_uri: string
  register: boolean
  password_reset: boolean
  agreement_version: string
  terms_url: string
  privacy_url: string
}

export const useSessionStore = defineStore('session', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null as any,
    books: [] as BookItem[],
    pendingBooks: [] as Array<BookItem & { requested_at: number; delete_after: number }>,
    bookId: localStorage.getItem('family_web_book') || '',
    bookReady: false,
    initialized: false,
    providers: { password: true, sms: false, wechat: false, apple: false, apple_client_id: '', apple_redirect_uri: '', register: true, password_reset: false, agreement_version: '', terms_url: '', privacy_url: '' } as LoginProviders,
    notice: '',
    onboarding: false,
  }),
  getters: {
    currentBook: (state) => state.books.find((book) => book.public_id === state.bookId),
  },
  actions: {
    async initialize() {
      try {
        this.providers = await api<LoginProviders>('/api/family_auth/providers')
      } catch {
        // 服务端不可用时仍显示密码登录，实际错误在提交登录时展示。
      }
      if (!this.token) {
        this.initialized = true
        return
      }
      try {
        const result = await api<any>('/api/family_auth/me')
        this.user = result.user
        await this.tryAcceptPendingInvite()
        await this.loadBooks()
      } catch {
        await this.logout(false)
      } finally {
        this.initialized = true
      }
    },
    async login(account: string, password: string, loadBooks = true) {
      const result = await api<any>('/api/family_login/login', 'post', { account, password })
      await this.finishLogin(result.user, loadBooks)
    },
    async smsLogin(mobile: string, code: string, loadBooks = true) {
      const result = await api<any>('/api/family_sms/login', 'post', { mobile, code })
      await this.finishLogin(result.user, loadBooks)
    },
    async registerWithPassword(data: { username: string; nickname: string; email: string; password: string; accepted: boolean }) {
      const result = await api<any>('/api/family_register/password', 'post', data)
      localStorage.setItem(`family_web_onboarding_${result.user.id}`, '1')
      await this.finishLogin(result.user, true)
    },
    async registerWithMobile(data: { mobile: string; code: string; nickname: string; password: string; accepted: boolean }) {
      const result = await api<any>('/api/family_register/mobile', 'post', data)
      localStorage.setItem(`family_web_onboarding_${result.user.id}`, '1')
      await this.finishLogin(result.user, true)
    },
    async resetPassword(mobile: string, code: string, newPassword: string) {
      await api('/api/family_register/resetPassword', 'post', { mobile, code, new_password: newPassword })
    },
    async appleLogin(identityToken: string, nonce: string) {
      const result = await api<any>('/api/family_apple/login', 'post', { identity_token: identityToken, nonce })
      if (!result.need_bind) await this.finishLogin(result.user, true)
      return result
    },
    async finishLogin(user: any, loadBooks = true) {
      const accessToken = user.token
      this.bookReady = false
      this.user = user
      this.onboarding = localStorage.getItem(`family_web_onboarding_${user.id}`) === '1'
      // 先把令牌提供给账本接口，但暂不切换页面，避免业务页面拿着空账本编号请求。
      localStorage.setItem(TOKEN_KEY, accessToken)
      if (user.refresh_token) localStorage.setItem(REFRESH_TOKEN_KEY, user.refresh_token)
      try {
        if (loadBooks) {
          await this.tryAcceptPendingInvite()
          await this.loadBooks()
          this.activateSession(accessToken)
        }
      } catch (error) {
        await this.logout(false)
        throw error
      }
    },
    activateSession(accessToken = '') {
      this.token = accessToken || localStorage.getItem(TOKEN_KEY) || ''
    },
    async tryAcceptPendingInvite() {
      try {
        return await this.acceptPendingInvite()
      } catch (error: any) {
        this.notice = error.message
        const url = new URL(location.href)
        url.searchParams.delete('invite')
        history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
        return false
      }
    },
    async acceptPendingInvite() {
      const url = new URL(location.href)
      const token = url.searchParams.get('invite')
      if (!token) return false
      await api('/api/family_member/accept', 'post', { token })
      url.searchParams.delete('invite')
      history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
      return true
    },
    async loadBooks() {
      const result = await api<any>('/api/family_book/index')
      this.books = result.items || []
      this.pendingBooks = result.pending_items || []
      if (!this.books.some((book) => book.public_id === this.bookId)) this.setBook(this.books[0]?.public_id || '')
      // 当前账本已经确定后，业务页面才允许加载。
      this.bookReady = true
    },
    setBook(bookId: string) {
      this.bookId = bookId
      localStorage.setItem('family_web_book', bookId)
    },
    completeOnboarding() {
      if (this.user?.id) localStorage.removeItem(`family_web_onboarding_${this.user.id}`)
      this.onboarding = false
    },
    async logout(notifyServer = true) {
      if (notifyServer && this.token) {
        try {
          await api('/api/user/logout', 'post', { refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) || '' })
        } catch {
          // 网络中断时仍清理本地登录态，避免用户误以为已经保持登录。
        }
      }
      this.token = ''
      this.user = null
      this.books = []
      this.pendingBooks = []
      this.bookId = ''
      this.bookReady = false
      this.notice = ''
      this.onboarding = false
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(REFRESH_TOKEN_KEY)
      localStorage.removeItem('family_web_book')
    },
  },
})
