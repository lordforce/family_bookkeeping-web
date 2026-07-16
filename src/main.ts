import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { ElMessage } from 'element-plus'
import 'element-plus/dist/index.css'
import App from './App.vue'
import './styles.css'
import { i18nPlugin, t } from './i18n'

const app = createApp(App)

// 兜底展示没有被页面单独处理的接口错误，避免点击操作后页面毫无反馈。
app.config.errorHandler = (error) => {
  const message = error instanceof Error ? error.message : String(error || '')
  // Element Plus 的弹窗取消也会以 Promise 拒绝返回，这属于正常操作，不显示错误提示。
  if (['cancel', 'close'].includes(message)) return
  ElMessage.error(message || t('操作失败，请稍后重试'))
}

app.use(createPinia()).use(ElementPlus).use(i18nPlugin).mount('#app')
