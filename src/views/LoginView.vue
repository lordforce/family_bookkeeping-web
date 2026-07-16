<template>
  <div class="login-page">
    <el-select class="login-language" :model-value="locale" @change="setLocale">
      <el-option :label="$t('中文')" value="zh-cn" />
      <el-option :label="$t('英文')" value="en" />
    </el-select>
    <div class="login-copy">
      <div class="login-logo">{{ $t('家') }}</div>
      <h1>{{ $t('每一笔，都让家的未来更清楚') }}</h1>
      <p>{{ $t('共同记录家庭收支，从时间、分类、成员和账户四个角度看懂资金变化。') }}</p>
      <div class="login-points"><span>{{ $t('✓ 多成员共同记账') }}</span><span>{{ $t('✓ 预算与多维报表') }}</span><span>{{ $t('✓ 数据可导入导出') }}</span></div>
    </div>
    <el-card class="login-card" shadow="never">
      <h2>{{ cardTitle }}</h2>
      <p>{{ appleTicket ? $t('Apple ID 尚未绑定，可登录已有账号或创建新账号后完成绑定。') : cardDescription }}</p>

      <template v-if="screen === 'login'">
        <el-tabs v-model="loginMethod" stretch>
          <el-tab-pane v-if="session.providers.password" :label="$t('密码登录')" name="password" />
          <el-tab-pane v-if="session.providers.sms" :label="$t('验证码登录')" name="sms" />
        </el-tabs>
        <el-form label-position="top" @submit.prevent="submit">
          <template v-if="loginMethod === 'password'">
            <el-form-item :label="$t('账号')" :error="accountError"><el-input v-model.trim="form.account" size="large" autocomplete="username" :placeholder="$t('手机号 / 用户名 / 邮箱')" /></el-form-item>
            <el-form-item :label="$t('密码')" :error="loginPasswordError"><el-input v-model="form.password" size="large" type="password" show-password autocomplete="current-password" @keyup.enter="submit" /></el-form-item>
          </template>
          <template v-else>
            <MobileCodeFields />
          </template>
          <el-alert v-if="debugCode" :title="`${$t('本地调试验证码')}: ${debugCode}`" type="info" :closable="false" />
          <el-alert v-if="error" :title="error" type="error" :closable="false" />
          <el-button class="login-button" type="primary" size="large" :loading="loading" @click="submit">{{ appleTicket ? $t('登录并绑定') : $t('登录') }}</el-button>
        </el-form>
        <div class="auth-links">
          <el-button v-if="session.providers.password_reset" link type="primary" @click="switchScreen('reset')">{{ $t('忘记密码') }}</el-button>
          <el-button v-if="session.providers.register" link type="primary" @click="switchScreen('register')">{{ $t('没有账号？立即注册') }}</el-button>
        </div>
        <template v-if="session.providers.apple && !appleTicket">
          <el-divider>{{ $t('其他登录方式') }}</el-divider>
          <el-button class="apple-button" size="large" :loading="appleLoading" @click="appleLogin"> {{ $t('使用 Apple 登录') }}</el-button>
        </template>
      </template>

      <template v-else-if="screen === 'register'">
        <el-tabs v-model="registerMethod" stretch>
          <el-tab-pane :label="$t('用户名注册')" name="password" />
          <el-tab-pane v-if="session.providers.sms" :label="$t('手机号注册')" name="mobile" />
        </el-tabs>
        <el-form label-position="top" @submit.prevent="submit">
          <template v-if="registerMethod === 'password'">
            <el-form-item :label="$t('用户名')" :error="usernameError"><el-input v-model.trim="form.username" size="large" maxlength="16" autocomplete="username" :placeholder="$t('字母开头，3 到 16 位')" /></el-form-item>
            <el-form-item :label="$t('邮箱（选填）')" :error="emailError"><el-input v-model.trim="form.email" size="large" maxlength="100" autocomplete="email" /></el-form-item>
          </template>
          <template v-else><MobileCodeFields /></template>
          <el-form-item :label="$t('昵称')"><el-input v-model.trim="form.nickname" size="large" maxlength="30" :placeholder="$t('家庭成员看到的名称')" /></el-form-item>
          <PasswordFields />
          <div class="agreement-row"><el-checkbox v-model="agreed">{{ $t('我已阅读并同意') }}</el-checkbox><el-button link type="primary" @click="openPolicy('terms')">{{ $t('用户协议') }}</el-button><span>{{ $t('和') }}</span><el-button link type="primary" @click="openPolicy('privacy')">{{ $t('隐私政策') }}</el-button></div>
          <p v-if="agreementError" class="form-error">{{ agreementError }}</p>
          <el-alert v-if="debugCode" :title="`${$t('本地调试验证码')}: ${debugCode}`" type="info" :closable="false" />
          <el-alert v-if="error" :title="error" type="error" :closable="false" />
          <el-button class="login-button" type="primary" size="large" :loading="loading" @click="submit">{{ appleTicket ? $t('注册并绑定') : $t('创建账号') }}</el-button>
        </el-form>
        <div class="auth-links"><el-button link type="primary" @click="switchScreen('login')">{{ $t('已有账号？返回登录') }}</el-button></div>
      </template>

      <template v-else>
        <el-form label-position="top" @submit.prevent="submit">
          <MobileCodeFields />
          <PasswordFields />
          <el-alert v-if="debugCode" :title="`${$t('本地调试验证码')}: ${debugCode}`" type="info" :closable="false" />
          <el-alert v-if="error" :title="error" type="error" :closable="false" />
          <el-button class="login-button" type="primary" size="large" :loading="loading" @click="submit">{{ $t('重置密码') }}</el-button>
        </el-form>
        <div class="auth-links"><el-button link type="primary" @click="switchScreen('login')">{{ $t('返回登录') }}</el-button></div>
      </template>
      <div class="security-tip">{{ $t('🔒 登录令牌只保存在当前浏览器；公共电脑使用后请退出。') }}</div>
    </el-card>

    <el-dialog v-model="policyVisible" :title="policyTitle" width="min(620px, 92vw)">
      <div class="policy-content"><p v-for="paragraph in policyParagraphs" :key="paragraph">{{ paragraph }}</p></div>
      <el-link v-if="policyUrl" :href="policyUrl" target="_blank" type="primary">{{ $t('查看运营方发布的完整版本') }}</el-link>
      <template #footer><el-button type="primary" @click="policyVisible = false">{{ $t('我知道了') }}</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, reactive, ref } from 'vue'
import { ElButton, ElFormItem, ElInput, ElMessage } from 'element-plus'
import { api } from '../api'
import { authorizeApple } from '../apple'
import { useSessionStore } from '../stores/session'
import { locale, setLocale, t } from '../i18n'

const session = useSessionStore()
const screen = ref<'login' | 'register' | 'reset'>('login')
const loginMethod = ref(session.providers.sms && !session.providers.password ? 'sms' : 'password')
const registerMethod = ref<'password' | 'mobile'>('password')
const form = reactive({ account: '', username: '', nickname: '', email: '', password: '', confirmPassword: '', mobile: '', code: '' })
const loading = ref(false), sending = ref(false), appleLoading = ref(false)
const error = ref(''), debugCode = ref(''), countdown = ref(0), agreed = ref(false)
const attempted = ref(false), mobileAttempted = ref(false)
const appleTicket = ref('')
const policyVisible = ref(false), policyType = ref<'terms' | 'privacy'>('terms')
let timer: number | undefined

const mobileValid = computed(() => /^1[3-9]\d{9}$/.test(form.mobile))
const codeValid = computed(() => /^\d{6}$/.test(form.code))
const passwordValid = computed(() => form.password.length >= 8 && form.password.length <= 32 && !/[&<>"'\n\r]/.test(form.password))
const visibleError = (value: string, message: string) => attempted.value || value !== '' ? message : ''
const accountError = computed(() => form.account ? '' : visibleError(form.account, t('请输入登录账号')))
const loginPasswordError = computed(() => form.password ? '' : visibleError(form.password, t('请输入登录密码')))
const usernameError = computed(() => /^[a-zA-Z][a-zA-Z0-9_]{2,15}$/.test(form.username)
  ? '' : visibleError(form.username, t('用户名必须以字母开头，并由 3 到 16 位字母、数字或下划线组成')))
const emailError = computed(() => !form.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? '' : t('请输入正确的邮箱地址'))
const mobileError = computed(() => mobileValid.value ? '' : attempted.value || mobileAttempted.value || form.mobile ? t('请输入正确的手机号') : '')
const codeError = computed(() => codeValid.value ? '' : visibleError(form.code, t('请输入六位验证码')))
const passwordError = computed(() => passwordValid.value ? '' : visibleError(form.password, t('密码必须为 8 到 32 个字符，且不能包含危险符号')))
const confirmPasswordError = computed(() => form.confirmPassword && form.confirmPassword === form.password
  ? '' : visibleError(form.confirmPassword, form.confirmPassword ? t('两次输入的密码不一致') : t('请再次输入密码')))
const agreementError = computed(() => screen.value === 'register' && attempted.value && !agreed.value ? t('请先阅读并同意用户协议和隐私政策') : '')

// 始终允许用户点击主按钮；点击后明确指出第一个未满足的条件，避免“灰色按钮却不知道原因”。
const firstValidationError = () => {
  if (screen.value === 'login') {
    if (loginMethod.value === 'password') return !form.account ? t('请输入登录账号') : !form.password ? t('请输入登录密码') : ''
    return !mobileValid.value ? t('请输入正确的手机号') : !codeValid.value ? t('请输入六位验证码') : ''
  }
  if (screen.value === 'reset') {
    return !mobileValid.value ? t('请输入正确的手机号')
      : !codeValid.value ? t('请输入六位验证码')
        : !passwordValid.value ? t('密码必须为 8 到 32 个字符，且不能包含危险符号')
          : form.password !== form.confirmPassword ? t('两次输入的密码不一致') : ''
  }
  if (registerMethod.value === 'password') {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{2,15}$/.test(form.username)) return t('用户名必须以字母开头，并由 3 到 16 位字母、数字或下划线组成')
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return t('请输入正确的邮箱地址')
  } else {
    if (!mobileValid.value) return t('请输入正确的手机号')
    if (!codeValid.value) return t('请输入六位验证码')
  }
  if (!passwordValid.value) return t('密码必须为 8 到 32 个字符，且不能包含危险符号')
  if (form.password !== form.confirmPassword) return t('两次输入的密码不一致')
  if (!agreed.value) return t('请先阅读并同意用户协议和隐私政策')
  return ''
}
const cardTitle = computed(() => screen.value === 'register' ? t('创建家庭账号') : screen.value === 'reset' ? t('找回密码') : appleTicket.value ? t('绑定家庭账号') : t('登录家庭账本'))
const cardDescription = computed(() => screen.value === 'register' ? t('注册后会自动创建默认家庭账本') : screen.value === 'reset' ? t('验证绑定手机号后设置新密码') : t('同一账号可在 Web、小程序和 APP 之间互通'))
const policyTitle = computed(() => policyType.value === 'terms' ? t('用户协议') : t('隐私政策'))
const policyUrl = computed(() => policyType.value === 'terms' ? session.providers.terms_url : session.providers.privacy_url)
const policyParagraphs = computed(() => policyType.value === 'terms' ? [
  t('本服务用于家庭成员共同记录和管理收支，不提供支付、借贷、投资建议、会计或报税服务。'),
  t('你应妥善保管账号，并确保录入和共享的数据真实、合法；家庭成员可按角色查看账本数据。'),
  t('你可以导出数据或申请删除账本。高风险操作设有确认和等待期。'),
] : [
  t('系统会处理账号资料、家庭账务记录、设备与安全日志，用于登录、记账、报表、协作和风险防护。'),
  t('家庭账务仅向同一家庭中有权限的成员展示；管理员敏感访问会留下审计记录。'),
  t('手机号、微信和 Apple 标识采用摘要或加密保存。正式运营方应在完整隐私政策中说明保存期限和联系方式。'),
])

// 复用手机号验证码和密码输入，避免三个流程出现不同的校验规则。
const MobileCodeFields = defineComponent(() => () => [
  h(ElFormItem, { label: t('手机号'), error: mobileError.value }, () => h(ElInput, { modelValue: form.mobile, 'onUpdate:modelValue': (v: string) => form.mobile = v.trim(), size: 'large', maxlength: 11, inputmode: 'numeric', placeholder: t('请输入手机号') })),
  h(ElFormItem, { label: t('短信验证码'), error: codeError.value }, () => h('div', { class: 'sms-row' }, [
    h(ElInput, { modelValue: form.code, 'onUpdate:modelValue': (v: string) => form.code = v.trim(), size: 'large', maxlength: 6, inputmode: 'numeric' }),
    h(ElButton, { size: 'large', disabled: countdown.value > 0, loading: sending.value, onClick: sendCode }, () => countdown.value > 0 ? `${countdown.value}s` : t('获取验证码')),
  ])),
])
const PasswordFields = defineComponent(() => () => [
  h(ElFormItem, { label: t('密码'), error: passwordError.value }, () => h(ElInput, { modelValue: form.password, 'onUpdate:modelValue': (v: string) => form.password = v, size: 'large', type: 'password', showPassword: true, maxlength: 32, autocomplete: 'new-password', placeholder: t('8 到 32 个字符') })),
  h(ElFormItem, { label: t('确认密码'), error: confirmPasswordError.value }, () => h(ElInput, { modelValue: form.confirmPassword, 'onUpdate:modelValue': (v: string) => form.confirmPassword = v, size: 'large', type: 'password', showPassword: true, maxlength: 32, autocomplete: 'new-password' })),
])

const startCountdown = (seconds: number) => {
  countdown.value = seconds
  window.clearInterval(timer)
  timer = window.setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) window.clearInterval(timer)
  }, 1000)
}

const sendCode = async () => {
  if (!mobileValid.value) {
    mobileAttempted.value = true
    return ElMessage.warning(t('请输入正确的手机号'))
  }
  sending.value = true; error.value = ''; debugCode.value = ''
  try {
    const purpose = screen.value === 'register' ? 'register' : screen.value === 'reset' ? 'reset' : 'login'
    const result = await api<any>('/api/family_sms/send', 'post', { mobile: form.mobile, purpose })
    if (result.debug_code) debugCode.value = result.debug_code
    startCountdown(result.resend_after || 60)
  } catch (e: any) { error.value = e.message }
  finally { sending.value = false }
}

const submit = async () => {
  attempted.value = true
  mobileAttempted.value = true
  const validationError = firstValidationError()
  if (validationError) {
    error.value = validationError
    return ElMessage.warning(validationError)
  }
  loading.value = true; error.value = ''
  try {
    if (screen.value === 'login') {
      if (loginMethod.value === 'password') await session.login(form.account, form.password, !appleTicket.value)
      else await session.smsLogin(form.mobile, form.code, !appleTicket.value)
      await completeAppleBinding()
    } else if (screen.value === 'register') {
      if (registerMethod.value === 'password') await session.registerWithPassword({ username: form.username, nickname: form.nickname, email: form.email, password: form.password, accepted: agreed.value })
      else await session.registerWithMobile({ mobile: form.mobile, code: form.code, nickname: form.nickname, password: form.password, accepted: agreed.value })
      await completeAppleBinding()
    } else {
      await session.resetPassword(form.mobile, form.code, form.password)
      form.account = form.mobile
      switchScreen('login')
      ElMessage.success(t('密码已重置，请使用新密码登录'))
    }
  } catch (e: any) { error.value = e.message }
  finally { loading.value = false }
}

const appleLogin = async () => {
  appleLoading.value = true; error.value = ''
  try {
    const authorization = await authorizeApple(session.providers.apple_client_id, session.providers.apple_redirect_uri)
    const result = await session.appleLogin(authorization.identityToken, authorization.nonce)
    if (result.need_bind) {
      appleTicket.value = result.bind_ticket
      loginMethod.value = session.providers.sms ? 'sms' : 'password'
      screen.value = 'login'
    }
  } catch (e: any) { error.value = e.message || t('Apple 登录失败') }
  finally { appleLoading.value = false }
}

const completeAppleBinding = async () => {
  if (!appleTicket.value) return
  try {
    await api('/api/family_apple/bind', 'post', { bind_ticket: appleTicket.value })
    appleTicket.value = ''
    await session.tryAcceptPendingInvite()
    await session.loadBooks()
    session.activateSession()
  } catch (error) {
    // Apple 绑定未完成时回到登录页，不能留下只有令牌却没有账本环境的半登录状态。
    await session.logout(false)
    throw error
  }
}
const switchScreen = (value: 'login' | 'register' | 'reset') => {
  screen.value = value; attempted.value = false; mobileAttempted.value = false; error.value = ''; debugCode.value = ''; form.code = ''; form.password = ''; form.confirmPassword = ''
  window.clearInterval(timer); countdown.value = 0
}
const openPolicy = (type: 'terms' | 'privacy') => { policyType.value = type; policyVisible.value = true }

onBeforeUnmount(() => window.clearInterval(timer))
</script>

<style scoped>
.sms-row { display: grid; grid-template-columns: 1fr auto; gap: 10px; width: 100%; }
.apple-button { width: 100%; color: #fff; border-color: #111; background: #111; }
.el-alert { margin-top: 12px; }
.auth-links { display: flex; justify-content: space-between; margin-top: 10px; }
.agreement-row { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; font-size: 14px; }
.agreement-row .el-button { padding: 2px; }
.form-error { margin: 6px 0 0; color: var(--el-color-danger); font-size: 12px; }
.policy-content { line-height: 1.8; color: #536058; }
</style>
