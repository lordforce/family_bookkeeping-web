<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("消息中心") }}</h1>
        <p>{{ $t("预算、成员加入、导入导出完成和账号安全提醒。") }}</p>
      </div>
      <div><el-select v-model="status" clearable style="width: 130px; margin-right: 10px" :placeholder="$t('全部状态')" @change="load(1)"><el-option :label="$t('未读')" value="unread" /><el-option :label="$t('已读')" value="read" /></el-select><el-button @click="readAll">{{ $t("全部已读") }}</el-button></div>
    </div>
    <div class="panel">
      <el-empty v-if="!items.length" :description="$t('暂无消息')" />
      <div
        v-for="item in items"
        :key="item.id"
        class="notice"
        :class="{ unread: item.status === 'unread' }"
        @click="read(item)"
      >
        <div class="notice-dot"></div>
        <div>
          <h3>{{ $t(item.title) }}</h3>
          <p>{{ cleanContent(item.content) }}</p>
          <span>{{ time(item.create_time) }}</span>
        </div>
      </div>
      <el-pagination v-if="total > pageSize" background layout="prev, pager, next" :total="total" :page-size="pageSize" :current-page="page" @current-change="load" />
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../api";
import { locale, t } from "../i18n";
const emit = defineEmits(["navigate"]);
const items = ref<any[]>([]),
  page = ref(1),
  pageSize = 20,
  total = ref(0),
  status = ref(""),
  unreadCount = ref(0),
  unread = computed(
    () => unreadCount.value,
  );
const load = async (target = page.value) => {
    page.value = target;
    const r = await api<any>("/api/family_notification/index", "get", {
      page: target,
      limit: pageSize,
      status: status.value,
    });
    items.value = r.items || [];
    total.value = r.total || 0;
    unreadCount.value = r.unread_count || 0;
  },
  read = async (item: any) => {
    if (item.status === "unread") {
      await api("/api/family_notification/read", "post", { id: item.id });
      item.status = "read";
      unreadCount.value = Math.max(0, unreadCount.value - 1);
    }
    const target = item.type?.startsWith("budget_") ? "budget"
      : ["import_finished", "export_finished"].includes(item.type) ? "importExport"
      : item.type === "member_joined" ? "members"
      : item.type?.includes("security") ? "settings" : "";
    if (target) emit("navigate", target);
  },
  readAll = async () => {
    if (!unread.value) return ElMessage.info(t("当前没有未读消息"));
    await api("/api/family_notification/readAll", "post");
    load(1);
  },
  cleanContent = (v: string) => t(v?.replace(/^period=\d{4}-\d{2};/, "") || ""),
  time = (v: number) =>
    new Date(v * 1000).toLocaleString(
      locale.value === "en" ? "en-US" : "zh-CN",
      { hour12: false },
    );
onMounted(load);
</script>
<style scoped>
.notice {
  position: relative;
  display: flex;
  gap: 14px;
  padding: 18px;
  border-bottom: 1px solid #edf0eb;
  cursor: pointer;
}
.notice.unread {
  background: #f7faef;
}
.notice-dot {
  width: 9px;
  height: 9px;
  margin-top: 8px;
  border-radius: 50%;
  background: #c9d1cb;
}
.notice.unread .notice-dot {
  background: #4b8b57;
}
.notice h3 {
  margin: 0 0 6px;
  font-size: 15px;
}
.notice p {
  margin: 0 0 7px;
  color: #667169;
}
.notice span {
  font-size: 12px;
  color: #98a099;
}
.el-pagination { justify-content: flex-end; margin-top: 18px; }
</style>
