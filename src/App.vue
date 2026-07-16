<template>
  <el-config-provider :locale="elementLocale">
  <div v-if="!session.initialized || (session.token && !session.bookReady)" class="app-loading">
    <span class="loading-dot"></span><span>{{ t('正在加载家庭账本') }}</span>
  </div>
  <LoginView v-else-if="!session.token" />
  <div v-else class="app-shell">
    <aside class="sidebar" :class="{ collapsed: collapsed }">
      <div class="brand"><span class="brand-mark">{{ $t('家') }}</span><span v-if="!collapsed">{{ t('家账') }}</span></div>
      <nav>
        <button v-for="item in navItems" :key="item.key" :class="{ active: page === item.key }" @click="navigate(item.key)">
          <span class="nav-icon">{{ item.icon }}</span><span v-if="!collapsed">{{ item.label }}</span>
        </button>
      </nav>
      <button class="collapse" @click="collapsed = !collapsed">{{ collapsed ? '›' : `‹ ${t('收起')}` }}</button>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <div>
          <div class="eyebrow">{{ t('当前家庭账本') }}</div>
          <el-select :model-value="session.bookId" class="book-select" @change="changeBook">
            <el-option v-for="book in session.books" :key="book.public_id" :label="book.name" :value="book.public_id" />
          </el-select>
        </div>
        <div class="top-actions">
          <el-button circle :title="t('消息')" @click="navigate('notifications')">🔔</el-button>
          <span class="user-name">{{ session.user?.nickname || session.user?.username || t('家庭成员') }}</span>
          <el-button text @click="session.logout()">{{ t('退出') }}</el-button>
        </div>
      </header>
      <section class="content">
        <el-alert v-if="session.notice" :title="session.notice" type="warning" show-icon closable style="margin-bottom: 16px" @close="session.notice = ''" />
        <PendingBookView v-if="!session.books.length && session.pendingBooks.length" />
        <OnboardingView v-else-if="session.onboarding" @navigate="finishOnboarding" />
        <component v-else :is="currentComponent" :key="`${page}-${session.bookId}-${reloadKey}`" :mode="page" @navigate="navigate" @reload="reloadKey++" />
      </section>
    </main>
  </div>
  </el-config-provider>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import en from 'element-plus/es/locale/lang/en'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useSessionStore } from './stores/session'
import LoginView from './views/LoginView.vue'
import PendingBookView from './views/PendingBookView.vue'
import OnboardingView from './views/OnboardingView.vue'
import { locale, t } from './i18n'

// 管理页面按需加载，避免首次登录就下载图表和导入导出代码。
const DashboardView = defineAsyncComponent(() => import('./views/DashboardView.vue'))
const TransactionsView = defineAsyncComponent(() => import('./views/TransactionsView.vue'))
const AccountsView = defineAsyncComponent(() => import('./views/AccountsView.vue'))
const BudgetView = defineAsyncComponent(() => import('./views/BudgetView.vue'))
const ReportsView = defineAsyncComponent(() => import('./views/ReportsView.vue'))
const ImportExportView = defineAsyncComponent(() => import('./views/ImportExportView.vue'))
const MembersView = defineAsyncComponent(() => import('./views/MembersView.vue'))
const CategoriesView = defineAsyncComponent(() => import('./views/CategoriesView.vue'))
const SettingsView = defineAsyncComponent(() => import('./views/SettingsView.vue'))
const NotificationsView = defineAsyncComponent(() => import('./views/NotificationsView.vue'))

const session = useSessionStore()
// Element Plus 的日期、分页、下拉框等内置文案跟随项目语言实时切换。
const elementLocale = computed(() => locale.value === 'en' ? en : zhCn)
const collapsed = ref(false)
const routeKeys = ['dashboard', 'transactions', 'recycle', 'accounts', 'budget', 'reports', 'importExport', 'members', 'categories', 'settings', 'notifications']
const hashPage = () => {
  const value = location.hash.replace(/^#\/?/, '').split(/[?&]/)[0]
  return routeKeys.includes(value) ? value : 'dashboard'
}
const page = ref(hashPage())
const reloadKey = ref(0)

const navItems = computed(() => [
  { key: 'dashboard', label: t('财务概览'), icon: '⌂' },
  { key: 'transactions', label: t('流水管理'), icon: '≡' },
  { key: 'recycle', label: t('回收站'), icon: '♲' },
  { key: 'accounts', label: t('账户管理'), icon: '▣' },
  { key: 'budget', label: t('预算管理'), icon: '◎' },
  { key: 'reports', label: t('报表分析'), icon: '⌁' },
  { key: 'importExport', label: t('导入导出'), icon: '⇄' },
  { key: 'members', label: t('家庭成员'), icon: '♧' },
  { key: 'categories', label: t('分类与标签'), icon: '◇' },
  { key: 'settings', label: t('账本设置'), icon: '⚙' },
])

const components: Record<string, any> = {
  dashboard: DashboardView, transactions: TransactionsView, recycle: TransactionsView,
  accounts: AccountsView, budget: BudgetView, reports: ReportsView, importExport: ImportExportView,
  members: MembersView, categories: CategoriesView, settings: SettingsView, notifications: NotificationsView,
}
const currentComponent = computed(() => components[page.value] || DashboardView)

const changeBook = (value: string) => { session.setBook(value); reloadKey.value++ }
const finishOnboarding = (target: string) => { session.completeOnboarding(); navigate(target) }
const navigate = (target: string) => {
  if (!routeKeys.includes(target)) return
  page.value = target
  if (hashPage() !== target) location.hash = `/${target}`
}
const syncHash = () => { page.value = hashPage() }
const authExpired = () => session.logout(false)
onMounted(async () => {
  window.addEventListener('hashchange', syncHash)
  window.addEventListener('family-auth-expired', authExpired)
  if (!location.hash) history.replaceState({}, '', `${location.pathname}${location.search}#/dashboard`)
  await session.initialize()
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncHash)
  window.removeEventListener('family-auth-expired', authExpired)
})
</script>
