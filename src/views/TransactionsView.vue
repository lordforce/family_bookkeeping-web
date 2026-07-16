<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ t(recycle ? "回收站" : "流水管理") }}</h1>
        <p>
          {{
            recycle
              ? t("作废流水不再影响余额，所有者或管理员可以恢复。")
              : t("按时间、分类、账户、成员和金额组合筛选，支持批量整理。")
          }}
        </p>
      </div>
      <div><el-popover placement="bottom-end" trigger="click" width="210"><template #reference><el-button>{{ $t('显示列') }}</el-button></template><el-checkbox-group v-model="visibleColumns" class="column-options" @change="saveColumns"><el-checkbox v-for="column in columnOptions" :key="column.value" :value="column.value">{{ column.label }}</el-checkbox></el-checkbox-group></el-popover><el-button v-if="!recycle && canWrite" style="margin-left: 10px" type="primary" @click="openCreate">{{ $t("＋ 记一笔") }}</el-button></div>
    </div>
    <div class="panel" style="margin-bottom: 16px">
      <div class="toolbar-row">
        <el-input
          v-model="filters.keyword"
          clearable
          :placeholder="$t('交易对象或备注')"
          style="width: 220px"
          @keyup.enter="load(1)"
        />
        <el-select
          v-model="filters.type"
          clearable
          :placeholder="$t('全部类型')"
          style="width: 130px"
          ><el-option :label="$t('支出')" value="expense" /><el-option
            :label="$t('收入')"
            value="income" /><el-option :label="$t('转账')" value="transfer"
        /></el-select>
        <el-select
          v-model="filters.category_id"
          clearable
          :placeholder="$t('全部分类')"
          filterable
          style="width: 150px"
          ><el-option
            v-for="item in categories"
            :key="item.id"
            :label="item.name"
            :value="item.id"
        /></el-select>
        <el-select
          v-model="filters.account_id"
          clearable
          :placeholder="$t('全部账户')"
          style="width: 150px"
          ><el-option
            v-for="item in accounts"
            :key="item.id"
            :label="item.name"
            :value="item.id"
        /></el-select>
        <el-select
          v-model="filters.member_id"
          clearable
          :placeholder="$t('全部成员')"
          style="width: 150px"
          ><el-option
            v-for="item in members"
            :key="item.id"
            :label="item.name"
            :value="item.id"
        /></el-select>
        <el-select
          v-model="filters.tag_ids"
          multiple
          clearable
          filterable
          collapse-tags
          collapse-tags-tooltip
          :max-collapse-tags="1"
          :placeholder="$t('全部标签')"
          :no-match-text="$t('没有匹配标签')"
          :no-data-text="$t('暂无可用标签')"
          style="width: 190px"
        >
          <el-option
            v-for="item in activeTags"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
        <el-input
          v-model="filters.min_amount"
          clearable
          :placeholder="$t('最低金额')"
          style="width: 110px"
        /><span>—</span
        ><el-input
          v-model="filters.max_amount"
          clearable
          :placeholder="$t('最高金额')"
          style="width: 110px"
        />
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          :range-separator="$t('至')"
          :start-placeholder="$t('开始日期')"
          :end-placeholder="$t('结束日期')"
        />
        <el-button type="primary" @click="load(1)">{{ $t("查询") }}</el-button
        ><el-button @click="reset">{{ $t("重置") }}</el-button>
      </div>
      <div v-if="selection.length && !recycle && canWrite" class="batch-bar">
        <span>{{ $t("已选择") }} {{ selection.length }} {{ $t("条") }}</span
        ><el-button size="small" @click="batchVisible = true">{{
          $t("批量整理")
        }}</el-button>
      </div>
    </div>
    <div class="table-panel">
      <el-table
        :data="items"
        v-loading="loading"
        @selection-change="selection = $event"
      >
        <el-table-column v-if="!recycle && canWrite" type="selection" width="48" />
        <el-table-column v-if="visibleColumns.includes('occurred_at')" :label="$t('发生时间')" width="165"
          ><template #default="s">{{
            formatTime(s.row.occurred_at)
          }}</template></el-table-column
        >
        <el-table-column v-if="visibleColumns.includes('type')" :label="$t('类型')" width="88"
          ><template #default="s"
            ><el-tag
              :type="
                s.row.type === 'income'
                  ? 'success'
                  : s.row.type === 'expense'
                    ? 'danger'
                    : 'info'
              "
              >{{ typeName(s.row.type, s.row.type_label) }}</el-tag
            ></template
          ></el-table-column
        >
        <el-table-column v-if="visibleColumns.includes('category')"
          prop="category_name"
          :label="$t('分类')"
          min-width="110"
        />
        <el-table-column v-if="visibleColumns.includes('payee')"
          prop="payee"
          :label="$t('交易对象')"
          min-width="130"
          show-overflow-tooltip
        />
        <el-table-column v-if="visibleColumns.includes('member')"
          prop="record_member_name"
          :label="$t('成员')"
          width="110"
        />
        <el-table-column v-if="visibleColumns.includes('account')" :label="$t('账户')" min-width="130"
          ><template #default="s">{{
            s.row.entries
              .map((entry: any) => entry.account_name)
              .filter(Boolean)
              .join(" / ")
          }}</template></el-table-column
        >
        <el-table-column v-if="visibleColumns.includes('tags')" :label="$t('标签')" min-width="120"
          ><template #default="s"
            ><el-tag
              v-for="tag in s.row.tags"
              :key="tag.id"
              size="small"
              effect="plain"
              >{{ tag.name }}</el-tag
            ></template
          ></el-table-column
        >
        <el-table-column v-if="visibleColumns.includes('amount')" :label="$t('金额')" width="150" align="right"
          ><template #default="s"
            ><b
              :class="
                s.row.type === 'income'
                  ? 'amount-income'
                  : s.row.type === 'expense'
                    ? 'amount-expense'
                    : ''
              "
              >{{
                s.row.type === "income"
                  ? "+"
                  : s.row.type === "expense"
                    ? "-"
                    : "⇄"
              }}
              ¥ {{ money(s.row.amount) }}</b
            ></template
          ></el-table-column
        >
        <el-table-column :label="$t('操作')" width="260" fixed="right"
          ><template #default="s"
            ><el-button link @click="showDetail(s.row)">{{
              $t("详情")
            }}</el-button
            ><template v-if="!recycle && canWrite"
              ><el-button link type="primary" @click="edit(s.row)">{{
                $t("编辑")
              }}</el-button
              ><el-button link @click="copy(s.row)">{{ $t("复制") }}</el-button
              ><el-button link type="danger" @click="voidRow(s.row)">{{
                $t("作废")
              }}</el-button></template
            ><el-button v-else-if="canWrite" link type="primary" @click="restore(s.row)">{{
              $t("恢复")
            }}</el-button></template
          ></el-table-column
        >
      </el-table>
      <div class="pagination-row">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :page-size="20"
          v-model:current-page="page"
          @current-change="load"
        />
      </div>
    </div>
    <TransactionDialog
      v-model="dialog"
      :initial="dialogInitial"
      @saved="load(page)"
    />
    <el-dialog v-model="batchVisible" :title="$t('批量整理流水')" width="480px"
      ><el-form label-position="top"
        ><el-form-item :label="$t('统一分类（可选）')"
          ><el-select v-model="batch.category_id" clearable filterable
            ><el-option
              v-for="item in categories"
              :key="item.id"
              :label="item.name"
              :value="item.id" /></el-select></el-form-item
        ><el-form-item :label="$t('统一成员（可选）')"
          ><el-select v-model="batch.record_member_id" clearable
            ><el-option
              v-for="item in members"
              :key="item.id"
              :label="item.name"
              :value="item.id" /></el-select></el-form-item
        ><el-form-item :label="$t('统一标签（可选）')"
          ><el-select
            v-model="batch.tag_ids"
            multiple
            clearable
            filterable
            collapse-tags
            collapse-tags-tooltip
            :placeholder="$t('输入标签名称搜索并选择')"
            :no-match-text="$t('没有匹配标签')"
            :no-data-text="$t('暂无可用标签')"
            ><el-option
              v-for="item in activeTags"
              :key="item.id"
              :label="item.name"
              :value="item.id" /></el-select></el-form-item></el-form
      ><template #footer
        ><el-button @click="batchVisible = false">{{ $t("取消") }}</el-button
        ><el-button type="primary" @click="submitBatch">{{
          $t("确认修改")
        }}</el-button></template
      ></el-dialog
    >
    <el-dialog
      v-model="detailVisible"
      :title="$t('流水详情与修改记录')"
      width="680px"
    >
      <el-descriptions :column="2" border
        ><el-descriptions-item :label="$t('类型')">{{
          typeName(detail.type, detail.type_label)
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('金额')"
          >¥ {{ money(detail.amount) }}</el-descriptions-item
        ><el-descriptions-item :label="$t('分类')">{{
          detail.category_name || "-"
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('成员')">{{
          detail.record_member_name
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('账户')">{{
          (detail.entries || [])
            .map((entry: any) => `${entry.account_name} ${entry.change}`)
            .join(" / ")
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('标签')">{{
          (detail.tags || []).map((tag: any) => `#${tag.name}`).join(" ") || "-"
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('对象')">{{
          detail.payee || "-"
        }}</el-descriptions-item
        ><el-descriptions-item :label="$t('备注')">{{
          detail.note || "-"
        }}</el-descriptions-item></el-descriptions
      >
      <h3>{{ $t("附件") }}</h3>
      <el-button
        v-for="file in detail.attachments || []"
        :key="file.public_id"
        link
        type="primary"
        @click="downloadAttachment(file)"
        >{{ file.name }}</el-button
      ><span v-if="!detail.attachments?.length" class="muted">{{
        $t("无附件")
      }}</span>
      <h3>{{ $t("修改记录") }}</h3>
      <el-timeline
        ><el-timeline-item
          v-for="revision in detail.revisions || []"
          :key="`${revision.version}-${revision.create_time}`"
          :timestamp="formatTime(revision.create_time)"
          >{{ actionName(revision.action, revision.action_label) }} ·
          {{ $t("版本") }} {{ revision.version
          }}<span v-if="revision.reason">
            · {{ revision.reason }}</span
          ></el-timeline-item
        ></el-timeline
      >
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api, downloadFamilyFile } from "../api";
import { useSessionStore } from "../stores/session";
import TransactionDialog from "../components/TransactionDialog.vue";
import { enumText, locale, t } from "../i18n";
const props = defineProps<{ mode?: string }>(),
  session = useSessionStore(),
  recycle = computed(() => props.mode === "recycle"),
  canWrite = computed(() => session.currentBook?.role !== "viewer");
const items = ref<any[]>([]),
  accounts = ref<any[]>([]),
  categories = ref<any[]>([]),
  members = ref<any[]>([]),
  tags = ref<any[]>([]),
  selection = ref<any[]>([]),
  total = ref(0),
  page = ref(1),
  loading = ref(false),
  dialog = ref(false),
  dialogInitial = ref<any>(),
  batchVisible = ref(false),
  detailVisible = ref(false),
  detail = ref<any>({}),
  dateRange = ref<[Date, Date]>();
const defaultColumns = ["occurred_at", "type", "category", "payee", "member", "account", "tags", "amount"];
const storedColumns = localStorage.getItem("family_transaction_columns");
const savedColumns = () => {
  try {
    const value = storedColumns ? JSON.parse(storedColumns) : defaultColumns;
    return Array.isArray(value) ? value.filter((item) => defaultColumns.includes(item)) : defaultColumns;
  } catch { return defaultColumns; }
};
const visibleColumns = ref<string[]>(savedColumns());
if (!visibleColumns.value.length) visibleColumns.value = [...defaultColumns];
const columnOptions = computed(() => [
  { value: "occurred_at", label: t("发生时间") }, { value: "type", label: t("类型") },
  { value: "category", label: t("分类") }, { value: "payee", label: t("交易对象") },
  { value: "member", label: t("成员") }, { value: "account", label: t("账户") },
  { value: "tags", label: t("标签") }, { value: "amount", label: t("金额") },
]);
const activeTags = computed(() => tags.value.filter((item) => item.status === "active"));
const saveColumns = () => {
  if (!visibleColumns.value.length) visibleColumns.value = ["occurred_at", "amount"];
  localStorage.setItem("family_transaction_columns", JSON.stringify(visibleColumns.value));
};
const filters = reactive<any>({
    keyword: "",
    type: "",
    category_id: "",
    account_id: "",
    member_id: "",
    tag_ids: [] as number[],
    min_amount: "",
    max_amount: "",
  }),
  batch = reactive<any>({ category_id: "", record_member_id: "", tag_ids: [] });
const loadOptions = async () => {
  const b = session.bookId;
  const [a, c, m, t] = await Promise.all([
    api<any>("/api/family_account/index", "get", {}, b),
    api<any>("/api/family_category/index", "get", {}, b),
    api<any>("/api/family_member/index", "get", {}, b),
    api<any>("/api/family_tag/index", "get", {}, b),
  ]);
  accounts.value = a.items || [];
  categories.value = c.items || [];
  members.value = m.items || [];
  tags.value = t.items || [];
};
const load = async (target = page.value) => {
  page.value = target;
  loading.value = true;
  try {
    const params: any = {
      ...filters,
      page: target,
      limit: 20,
      status: recycle.value ? "void" : "normal",
    };
    if (dateRange.value) {
      params.start_at = Math.floor(
        dateRange.value[0].setHours(0, 0, 0, 0) / 1000,
      );
      params.end_at = Math.floor(
        dateRange.value[1].setHours(23, 59, 59, 999) / 1000,
      );
    }
    Object.keys(params).forEach((k) => params[k] === "" && delete params[k]);
    const r = await api<any>(
      "/api/family_transaction/index",
      "get",
      params,
      session.bookId,
    );
    items.value = r.items || [];
    total.value = r.total || 0;
  } finally {
    loading.value = false;
  }
};
const reset = () => {
  Object.assign(filters, {
    keyword: "",
    type: "",
    category_id: "",
    account_id: "",
    member_id: "",
    tag_ids: [],
    min_amount: "",
    max_amount: "",
  });
  dateRange.value = undefined;
  load(1);
};
const openCreate = () => {
    dialogInitial.value = undefined;
    dialog.value = true;
  },
  edit = (row: any) => {
    const d: any = { ...row };
    if (row.type === "transfer") {
      d.from_account_id = row.entries.find(
        (x: any) => x.entry_type === "transfer_out",
      )?.account_id;
      d.to_account_id = row.entries.find(
        (x: any) => x.entry_type === "transfer_in",
      )?.account_id;
    } else d.account_id = row.entries[0]?.account_id;
    dialogInitial.value = d;
    dialog.value = true;
  };
const copy = async (row: any) => {
  dialogInitial.value = await api<any>(
    "/api/family_transaction/copy",
    "get",
    { public_id: row.public_id },
    session.bookId,
  );
  dialog.value = true;
};
const showDetail = async (row: any) => {
  detail.value = await api<any>(
    "/api/family_transaction/detail",
    "get",
    { public_id: row.public_id },
    session.bookId,
  );
  detailVisible.value = true;
};
const downloadAttachment = async (file: any) => {
  try {
    await downloadFamilyFile(file.public_id, session.bookId, file.name);
  } catch (error: any) {
    ElMessage.error(error.message);
  }
};
const voidRow = async (row: any) => {
  const { value } = await ElMessageBox.prompt(t("作废"), t("作废流水"), {
    confirmButtonText: t("确认"),
    cancelButtonText: t("取消"),
    inputValue: "",
    inputValidator: (input) => String(input || "").trim() ? true : t("请输入作废原因"),
  });
  await api(
    "/api/family_transaction/void",
    "post",
    { public_id: row.public_id, version: row.version, reason: value },
    session.bookId,
  );
  ElMessage.success(t("流水已作废"));
  load(page.value);
};
const restore = async (row: any) => {
  await ElMessageBox.confirm(t("恢复流水"), t("恢复流水"));
  await api(
    "/api/family_transaction/restore",
    "post",
    { public_id: row.public_id, version: row.version },
    session.bookId,
  );
  ElMessage.success(t("流水已恢复"));
  load(page.value);
};
const submitBatch = async () => {
  const changes: any = {};
  if (batch.category_id) changes.category_id = batch.category_id;
  if (batch.record_member_id) changes.record_member_id = batch.record_member_id;
  if (batch.tag_ids.length) changes.tag_ids = batch.tag_ids;
  // 空修改不会产生任何效果，应在前端明确告诉用户需要选择修改内容。
  if (!Object.keys(changes).length) return ElMessage.warning(t("请至少选择一项要批量修改的内容"));
  await api(
    "/api/family_transaction/batchUpdate",
    "post",
    { public_ids: selection.value.map((x) => x.public_id), changes },
    session.bookId,
  );
  ElMessage.success(t("批量整理完成"));
  batchVisible.value = false;
  load(page.value);
};
const money = (v: any) =>
    Number(v || 0).toLocaleString(locale.value === "en" ? "en-US" : "zh-CN", {
      minimumFractionDigits: 2,
    }),
  formatTime = (v: number) =>
    new Date(v * 1000).toLocaleString(
      locale.value === "en" ? "en-US" : "zh-CN",
      { hour12: false },
    ),
  typeName = (v: string, label?: string) => label || enumText(v),
  actionName = (v: string, label?: string) =>
    label ||
    t(
      (
        {
          create: "创建",
          update: "修改",
          void: "作废",
          restore: "恢复",
        } as Record<string, string>
      )[v] || v,
    );
onMounted(async () => {
  await loadOptions();
  const drill = sessionStorage.getItem("family_transaction_drill");
  if (drill) {
    const data = JSON.parse(drill);
    sessionStorage.removeItem("family_transaction_drill");
    Object.assign(filters, data.filters || {});
    if (data.start_at && data.end_at)
      dateRange.value = [
        new Date(data.start_at * 1000),
        new Date(data.end_at * 1000),
      ];
  }
  await load(1);
});
</script>

<style scoped>
.batch-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #f1f6e8;
}
.column-options { display: grid; }
.el-select {
  min-width: 0;
  width: 100%;
}
</style>
