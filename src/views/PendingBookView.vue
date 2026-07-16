<template>
  <div class="panel pending-book">
    <el-result icon="warning" :title="$t('家庭账本正在等待删除')" :sub-title="$t('在删除期限到达前，账本所有者仍可以撤销删除。')">
      <template #extra>
        <div v-for="book in session.pendingBooks" :key="book.public_id" class="pending-item">
          <div><strong>{{ book.name }}</strong><p>{{ $t('计划删除时间') }}：{{ formatTime(book.delete_after) }}</p></div>
          <el-button v-if="book.role === 'owner'" type="primary" :loading="loading === book.public_id" @click="restore(book.public_id)">{{ $t('撤销删除') }}</el-button>
          <el-button v-else type="danger" plain :loading="loading === book.public_id" @click="leave(book.public_id)">{{ $t('退出该家庭') }}</el-button>
        </div>
      </template>
    </el-result>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { locale, t } from '../i18n'
import { useSessionStore } from '../stores/session'
const session = useSessionStore(), loading = ref('')
const formatTime = (value: number) => new Date(value * 1000).toLocaleString(locale.value === 'en' ? 'en-US' : 'zh-CN')
const restore = async (publicId: string) => {
  loading.value = publicId
  try {
    await api('/api/family_book/deleteCancel', 'post', { book_public_id: publicId })
    await session.loadBooks()
    ElMessage.success(t('账本删除已撤销'))
  } finally { loading.value = '' }
}
const leave = async (publicId: string) => {
  loading.value = publicId
  try {
    await api('/api/family_member/leavePending', 'post', { book_public_id: publicId })
    await session.loadBooks()
    ElMessage.success(t('已退出待删除家庭'))
  } finally { loading.value = '' }
}
</script>

<style scoped>
.pending-book { max-width: 760px; margin: 40px auto; }
.pending-item { width: min(560px, 80vw); display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px; border: 1px solid #e2e6df; border-radius: 10px; text-align: left; }
.pending-item p { margin: 5px 0 0; color: #7b857e; }
</style>
