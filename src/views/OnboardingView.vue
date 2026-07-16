<template>
  <div class="onboarding">
    <div class="page-head">
      <div><h1>{{ $t('欢迎使用家庭记账') }}</h1><p>{{ $t('系统已经准备好默认现金账户和常用分类，完成下面几步就可以开始。') }}</p></div>
    </div>
    <div class="onboarding-grid">
      <div class="panel step-card">
        <span class="step-number">1</span><h3>{{ $t('确认家庭账本名称') }}</h3>
        <p>{{ $t('取一个全家都能看懂的名称，以后还可以在设置中修改。') }}</p>
        <el-input v-model.trim="bookName" maxlength="60" />
        <el-button type="primary" :loading="saving" @click="saveBook">{{ $t('保存名称') }}</el-button>
      </div>
      <div class="panel step-card">
        <span class="step-number">2</span><h3>{{ $t('检查账户和初始余额') }}</h3>
        <p>{{ $t('系统已创建现金账户，你可以继续添加银行卡、微信或支付宝账户。') }}</p>
        <el-button @click="$emit('navigate', 'accounts')">{{ $t('管理账户') }}</el-button>
      </div>
      <div class="panel step-card">
        <span class="step-number">3</span><h3>{{ $t('邀请家庭成员（可选）') }}</h3>
        <p>{{ $t('生成一次性邀请链接，把家人加入同一本账。') }}</p>
        <el-button @click="$emit('navigate', 'members')">{{ $t('邀请成员') }}</el-button>
      </div>
      <div class="panel step-card featured">
        <span class="step-number">4</span><h3>{{ $t('记录第一笔收支') }}</h3>
        <p>{{ $t('只需要金额、分类和账户，保存后余额、预算和报表会同步更新。') }}</p>
        <el-button type="primary" @click="$emit('navigate', 'transactions')">{{ $t('开始记账') }}</el-button>
      </div>
    </div>
    <div class="onboarding-footer"><el-button @click="$emit('navigate', 'dashboard')">{{ $t('暂时跳过，进入概览') }}</el-button></div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { useSessionStore } from '../stores/session'
import { t } from '../i18n'

defineEmits<{ navigate: [target: string] }>()
const session = useSessionStore()
const bookName = ref(session.currentBook?.name || t('我的家庭账本'))
const saving = ref(false)
const saveBook = async () => {
  if (!bookName.value.trim()) return ElMessage.warning(t('请输入账本名称'))
  saving.value = true
  try {
    await api('/api/family_book/update', 'post', { name: bookName.value }, session.bookId)
    await session.loadBooks()
    ElMessage.success(t('账本名称已保存'))
  } catch (error: any) {
    ElMessage.error(error.message)
  } finally { saving.value = false }
}
</script>

<style scoped>
.onboarding { max-width: 1100px; margin: 0 auto; }
.onboarding-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.step-card { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.step-card h3, .step-card p { margin: 0; }
.step-card p { min-height: 48px; color: #77827a; line-height: 1.7; }
.step-card .el-input { max-width: 360px; }
.step-number { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%; color: #173f2b; background: #d7ee69; font-weight: 700; }
.featured { border-color: #9fc15b; background: #fbfff1; }
.onboarding-footer { display: flex; justify-content: center; margin-top: 24px; }
@media (max-width: 760px) { .onboarding-grid { grid-template-columns: 1fr; } }
</style>
