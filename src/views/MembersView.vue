<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("家庭成员") }}</h1>
        <p>
          {{ $t("角色权限由服务端校验，隐藏按钮不能替代真正的权限控制。") }}
        </p>
      </div>
      <el-button v-if="canManage" type="primary" @click="inviteVisible = true">{{
        $t("＋ 邀请成员")
      }}</el-button>
    </div>
    <el-alert
      :title="
        $t(
          '所有者可管理全部设置；管理员可整理账务；成员只能维护自己的流水；只读成员只能查看。',
        )
      "
      type="info"
      :closable="false"
      style="margin-bottom: 16px"
    />
    <div class="table-panel">
      <el-table :data="items"
        ><el-table-column
          prop="name"
          :label="$t('成员')"
          min-width="160"
        /><el-table-column prop="role" :label="$t('角色')"
          ><template #default="s"
            ><el-select
              v-if="s.row.role !== 'owner' && canManage"
              :model-value="s.row.role"
              @change="changeRole(s.row, $event)"
              ><el-option :label="$t('管理员')" value="admin" /><el-option
                :label="$t('成员')"
                value="member" /><el-option
                :label="$t('只读成员')"
                value="viewer" /></el-select
            ><el-tag v-else>{{ roleName(s.row.role, s.row.role_label) }}</el-tag></template
          ></el-table-column
        ><el-table-column prop="status" :label="$t('状态')"><template #default="s">{{ $enumText(s.row.status, s.row.status_label) }}</template></el-table-column><el-table-column
          :label="$t('加入时间')"
          ><template #default="s">{{
            time(s.row.joined_at)
          }}</template></el-table-column
        ><el-table-column :label="$t('操作')" width="120"
          ><template #default="s"
            ><el-button
              v-if="
                s.row.role !== 'owner' && canManage && s.row.status === 'active'
              "
              link
              type="danger"
              @click="remove(s.row)"
              >{{ $t("移除") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
    </div>
    <div style="margin-top: 18px">
      <el-button
        v-if="session.currentBook?.role !== 'owner'"
        type="danger"
        plain
        @click="leave"
        >{{ $t("退出当前账本") }}</el-button
      >
    </div>
    <el-dialog
      v-model="inviteVisible"
      class="invite-dialog"
      :title="$t('邀请家庭成员')"
      width="450px"
      style="max-width: calc(100vw - 24px)"
      ><el-form label-position="top"
        ><el-form-item :label="$t('邀请角色')"
          ><el-select v-model="inviteRole"
            ><el-option :label="$t('管理员')" value="admin" /><el-option
              :label="$t('成员')"
              value="member" /><el-option
              :label="$t('只读成员')"
              value="viewer" /></el-select></el-form-item></el-form
      ><el-alert v-if="inviteResult.token" type="success" :closable="false"
        ><template #title>{{ $t("邀请链接 24 小时内有效") }}</template>
        <div ref="inviteLinkElement" class="invite-link" tabindex="0">{{ inviteUrl }}</div>
        <el-button class="copy-invite-button" size="small" @click="copyLink">{{
          $t("复制邀请链接")
        }}</el-button></el-alert
      ><template #footer
        ><el-button @click="inviteVisible = false">{{ $t("关闭") }}</el-button
        ><el-button type="primary" @click="invite">{{
          $t("生成邀请")
        }}</el-button></template
      ></el-dialog
    >
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../api";
import { useSessionStore } from "../stores/session";
import { enumText, locale, t } from "../i18n";
const session = useSessionStore(),
  items = ref<any[]>([]),
  inviteVisible = ref(false),
  inviteLinkElement = ref<HTMLElement>(),
  inviteRole = ref("member"),
  inviteResult = reactive<any>({}),
  canManage = computed(() =>
    ["owner", "admin"].includes(session.currentBook?.role || ""),
  ),
  inviteUrl = computed(() =>
    inviteResult.token
      ? `${location.origin}${location.pathname}?invite=${encodeURIComponent(inviteResult.token)}`
      : "",
  );
const load = async () => {
    const r = await api<any>(
      "/api/family_member/index",
      "get",
      {},
      session.bookId,
    );
    items.value = r.items || [];
  },
  invite = async () =>
    Object.assign(
      inviteResult,
      await api<any>(
        "/api/family_member/invite",
        "post",
        { role: inviteRole.value },
        session.bookId,
      ),
    ),
  copyLink = async () => {
    const text = inviteUrl.value;
    if (!text) return ElMessage.warning(t("邀请链接尚未生成"));

    let copied = false;
    // HTTPS 和支持现代剪贴板接口的浏览器优先使用原生复制。
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }

    // HTTP、旧版浏览器和部分手机浏览器使用隐藏输入框完成兼容复制。
    if (!copied) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.readOnly = true;
      textarea.style.position = "fixed";
      textarea.style.inset = "-9999px auto auto -9999px";
      textarea.style.fontSize = "16px";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      } finally {
        textarea.remove();
      }
    }

    if (copied) return ElMessage.success(t("邀请链接已复制"));

    // 浏览器彻底禁止自动复制时选中可见链接，方便手机长按或电脑右键复制。
    const element = inviteLinkElement.value;
    if (element) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      element.focus();
    }
    ElMessage.warning(t("复制失败，请长按或右键手动复制邀请链接"));
  },
  changeRole = async (row: any, role: string) => {
    await api(
      "/api/family_member/role",
      "post",
      { member_id: row.id, role },
      session.bookId,
    );
    load();
  },
  remove = async (row: any) => {
    await ElMessageBox.confirm(`${t("移除成员")}: ${row.name}`, t("移除成员"));
    await api(
      "/api/family_member/remove",
      "post",
      { member_id: row.id },
      session.bookId,
    );
    load();
  },
  leave = async () => {
    await ElMessageBox.confirm(t("退出当前账本"), t("退出账本"));
    await api("/api/family_member/leave", "post", {}, session.bookId);
    await session.loadBooks();
  },
  roleName = (v: string, label?: string) => enumText(v, label),
  time = (v: number) =>
    v ? new Date(v * 1000).toLocaleDateString(locale.value === "en" ? "en-US" : "zh-CN") : "-";
onMounted(async () => {
  const token = new URLSearchParams(location.search).get("invite");
  if (token) {
    await api("/api/family_member/accept", "post", { token });
    history.replaceState({}, "", location.pathname);
    await session.loadBooks();
    ElMessage.success(t("已加入家庭账本"));
  }
  await load();
});
</script>
<style scoped>
.el-select {
  width: 100%;
}
.invite-link {
  padding: 10px;
  margin: 10px 0;
  border-radius: 6px;
  background: #f3f5f1;
  word-break: break-all;
  cursor: text;
  user-select: all;
}
@media (max-width: 600px) {
  .invite-link {
    padding: 12px;
    font-size: 13px;
    line-height: 1.6;
  }
  .copy-invite-button {
    width: 100%;
    min-height: 40px;
  }
}
</style>
