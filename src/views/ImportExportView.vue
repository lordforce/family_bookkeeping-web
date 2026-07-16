<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("导入导出") }}</h1>
        <p>
          {{
            $t("导入先预检再确认；重复候选不会自动入账。导出文件 7 天后过期。")
          }}
        </p>
      </div>
    </div>
    <el-tabs v-model="tab">
      <el-tab-pane :label="$t('导入向导')" name="import">
        <div class="panel">
          <el-steps
            :active="step"
            finish-status="success"
            style="margin-bottom: 28px"
            ><el-step :title="$t('上传文件')" /><el-step
              :title="$t('字段映射')" /><el-step
              :title="$t('预检确认')" /><el-step :title="$t('完成')"
          /></el-steps>
          <div v-if="step === 0" class="upload-box">
            <el-alert v-if="!canManage" :title="$t('只有账本所有者或管理员可以导入数据。')" type="warning" :closable="false" />
            <input type="file" accept=".csv,.xlsx" @change="pickFile" />
            <p class="muted">
              {{ $t("支持标准 CSV/XLSX，单次最多 5000 行、10MB。") }}
            </p>
            <el-button
              type="primary"
              :loading="working"
              @click="upload"
              >{{ $t("上传并继续") }}</el-button
            >
          </div>
          <div v-else-if="step === 1">
            <el-alert
              :title="$t('请为每个业务字段选择文件中对应的列。')"
              type="info"
              :closable="false"
            />
            <div class="mapping-grid">
              <el-form-item
                v-for="field in mappingFields"
                :key="field.key"
                :label="$t(field.label)"
                :required="field.required"
                ><el-select v-model="mapping[field.key]" clearable filterable style="width: 100%" :placeholder="$t('请选择文件列')"><el-option v-for="header in importHeaders" :key="header" :label="header" :value="header" /></el-select></el-form-item>
            </div>
            <div class="form-actions">
              <el-button @click="step = 0">{{ $t("上一步") }}</el-button
              ><el-button
                type="primary"
                :loading="working"
                @click="validateImport"
                >{{ $t("预检数据") }}</el-button
              >
            </div>
          </div>
          <div v-else-if="step === 2">
            <div class="preview-summary">
              {{ $t("共") }} {{ preview.task?.total_rows || 0 }}
              {{ $t("行，预检错误") }} {{ preview.task?.failed_rows || 0 }}
              {{ $t("行") }}
              <el-button
                v-if="preview.task?.failed_rows"
                link
                type="danger"
                @click="downloadErrors"
                >{{ $t("下载错误行") }}</el-button
              >
            </div>
            <el-table :data="preview.items || []" border
              ><el-table-column
                prop="row_number"
                :label="$t('行号')"
                width="70"
              /><el-table-column prop="status" :label="$t('状态')" width="100"
                ><template #default="scope">{{
                  $enumText(scope.row.status, scope.row.status_label)
                }}</template></el-table-column
              ><el-table-column :label="$t('导入内容')" min-width="300"
                ><template #default="scope">
                  <div class="preview-fields">
                    <span
                      v-for="field in previewFields(scope.row.raw)"
                      :key="field.label"
                      ><b>{{ field.label }}：</b>{{ field.value }}</span
                    >
                    <span
                      v-if="!previewFields(scope.row.raw).length"
                      class="muted"
                      >{{ $t("该行没有可显示的内容") }}</span
                    >
                  </div></template
                ></el-table-column
              ><el-table-column :label="$t('错误')" min-width="200"
                ><template #default="scope"
                  ><span class="amount-expense">{{
                    (scope.row.errors || []).join("；")
                  }}</span></template
                ></el-table-column
              ></el-table
            >
            <el-pagination v-if="preview.total > 100" background layout="total, prev, pager, next" :total="preview.total" :page-size="100" :current-page="preview.page || 1" style="justify-content: flex-end; margin-top: 14px" @current-change="loadPreview" />
            <el-checkbox v-model="includeDuplicates" style="margin-top: 16px">{{
              $t("重复候选也导入")
            }}</el-checkbox>
            <div class="form-actions">
              <el-button @click="step = 1">{{ $t("返回映射") }}</el-button
              ><el-button
                type="primary"
                :loading="working"
                @click="confirmImport"
                >{{ $t("确认导入") }}</el-button
              >
            </div>
          </div>
          <el-result
            v-else
            icon="success"
            :title="$t('导入处理完成')"
            :sub-title="`${$t('成功')} ${preview.task?.success_rows || 0}, ${$t('失败')} ${preview.task?.failed_rows || 0}`"
            ><template #extra
              ><el-button type="primary" @click="resetImport">{{
                $t("继续导入")
              }}</el-button></template
            ></el-result
          >
        </div>
      </el-tab-pane>
      <el-tab-pane :label="$t('导出中心')" name="export">
        <div class="panel">
          <el-alert v-if="!canExport" :title="$t('只有账本所有者或管理员可以导出数据。')" type="warning" :closable="false" style="margin-bottom: 16px" />
          <div class="toolbar-row">
            <el-select v-model="exportForm.export_type" style="width: 160px"
              ><el-option
                :label="$t('流水明细')"
                value="transactions" /><el-option
                :label="$t('账户余额')"
                value="accounts" /></el-select
            ><el-select v-model="exportForm.format" style="width: 120px"
              ><el-option label="CSV" value="csv" /><el-option
                label="Excel"
                value="xlsx" /></el-select
            ><el-date-picker
              v-if="exportForm.export_type === 'transactions'"
              v-model="exportRange"
              type="daterange"
            /><el-button
              type="primary"
              :loading="working"
              @click="createExport"
              >{{ $t("创建导出") }}</el-button
            ><el-button @click="loadExports">{{ $t("刷新状态") }}</el-button>
          </div>
          <el-table :data="exports"
            ><el-table-column
              prop="create_time"
              :label="$t('创建时间')"
              width="170"
              ><template #default="scope">{{
                time(scope.row.create_time)
              }}</template></el-table-column
            ><el-table-column prop="export_type" :label="$t('内容')"
              ><template #default="scope">{{
                scope.row.export_type_label || scope.row.export_type
              }}</template></el-table-column
            ><el-table-column prop="format" :label="$t('格式')"
              ><template #default="scope">{{
                scope.row.format_label || scope.row.format
              }}</template></el-table-column
            ><el-table-column prop="status" :label="$t('状态')"
              ><template #default="scope">{{
                $enumText(scope.row.status, scope.row.status_label)
              }}</template></el-table-column
            ><el-table-column prop="expires_at" :label="$t('过期时间')"
              ><template #default="scope">{{
                time(scope.row.expires_at)
              }}</template></el-table-column
            ><el-table-column :label="$t('操作')"
              ><template #default="scope"
                ><el-button
                  v-if="scope.row.file?.public_id"
                  link
                  type="primary"
                  @click="downloadExport(scope.row)"
                  >{{ $t("安全下载") }}</el-button
                ><span v-else class="muted">{{
                  scope.row.error_message || $t("等待生成")
                }}</span></template
              ></el-table-column
            ></el-table
          >
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api, downloadFamilyFile } from "../api";
import { useSessionStore } from "../stores/session";
import { locale, t } from "../i18n";

const session = useSessionStore(),
  tab = ref("import"),
  step = ref(0),
  working = ref(false),
  selectedFile = ref<File>(),
  taskId = ref(""),
  importHeaders = ref<string[]>([]),
  preview = ref<any>({}),
  includeDuplicates = ref(false),
  exports = ref<any[]>([]);
const canManage = computed(() => ["owner", "admin"].includes(session.currentBook?.role || ""));
const canExport = computed(() => canManage.value);
const exportRange = ref<[Date, Date]>([
  new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  new Date(),
]);
const exportForm = reactive({ export_type: "transactions", format: "xlsx" });
const mapping = reactive<any>({
  type: "类型",
  amount: "金额",
  occurred_at: "发生时间",
  category: "分类",
  account: "账户",
  from_account: "转出账户",
  to_account: "转入账户",
  payee: "交易对象",
  note: "备注",
  member: "成员",
});
const mappingFields = [
  { key: "type", label: "类型", required: true },
  { key: "amount", label: "金额", required: true },
  { key: "occurred_at", label: "发生时间", required: true },
  { key: "category", label: "分类" },
  { key: "account", label: "账户" },
  { key: "from_account", label: "转出账户" },
  { key: "to_account", label: "转入账户" },
  { key: "payee", label: "交易对象" },
  { key: "note", label: "备注" },
  { key: "member", label: "成员" },
];

// 导入预览只展示用户能理解的“表头：内容”，不把内部 JSON 直接暴露在页面上。
const previewFields = (raw: Record<string, unknown> | undefined) =>
  Object.entries(raw || {}).map(([label, value]) => ({
    label,
    value:
      value === null || value === undefined || value === ""
        ? t("未填写")
        : String(value),
  }));

const pickFile = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!/\.(csv|xlsx)$/i.test(file.name)) {
    selectedFile.value = undefined;
    input.value = "";
    return ElMessage.warning(t("请选择 CSV 或 XLSX 文件"));
  }
  if (file.size > 10 * 1024 * 1024) {
    selectedFile.value = undefined;
    input.value = "";
    return ElMessage.warning(t("文件不能超过 10MB"));
  }
  selectedFile.value = file;
};
const upload = async () => {
  if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以导入数据。"));
  if (!selectedFile.value) return ElMessage.warning(t("请先选择要导入的文件"));
  working.value = true;
  try {
    const config = await api<any>("/api/family_file/uploadConfig");
    const data = new FormData();
    data.append("file", selectedFile.value);
    data.append("driver", config.driver);
    data.append("topic", config.topic);
    const uploaded = await api<any>("/api/ajax/upload", "post", data);
    const file = await api<any>(
      "/api/family_file/complete",
      "post",
      { attachment_id: uploaded.file.id },
      session.bookId,
    );
    const task = await api<any>(
      "/api/family_import/create",
      "post",
      { file_public_id: file.public_id },
      session.bookId,
    );
    taskId.value = task.public_id;
    importHeaders.value = task.headers || [];
    // 常见中文或英文字段同名时自动选中，用户只需核对不需要重新填写。
    for (const field of mappingFields) {
      const candidates = [field.label, field.key];
      mapping[field.key] = candidates.find((name) => importHeaders.value.includes(name)) || "";
    }
    step.value = 1;
  } catch (error: any) {
    ElMessage.error(error.message);
  } finally {
    working.value = false;
  }
};
const validateImport = async () => {
  const missing = mappingFields.filter((field) => field.required && !mapping[field.key]);
  if (missing.length) return ElMessage.warning(`${t("请先完成必填字段映射")}: ${missing.map((field) => t(field.label)).join("、")}`);
  working.value = true;
  try {
    preview.value = await api<any>(
      "/api/family_import/mapping",
      "post",
      { public_id: taskId.value, mapping },
      session.bookId,
    );
    step.value = 2;
  } catch (error: any) {
    ElMessage.error(error.message);
  } finally {
    working.value = false;
  }
};
const loadPreview = async (page: number) => {
  preview.value = await api<any>("/api/family_import/preview", "get", { public_id: taskId.value, page, limit: 100 }, session.bookId);
};
const confirmImport = async () => {
  working.value = true;
  try {
    preview.value.task = await api<any>(
      "/api/family_import/confirm",
      "post",
      { public_id: taskId.value, include_duplicates: includeDuplicates.value },
      session.bookId,
    );
    step.value = 3;
  } catch (error: any) {
    ElMessage.error(error.message);
  } finally {
    working.value = false;
  }
};
const downloadErrors = async () => {
  const result = await api<any>(
    "/api/family_import/errors",
    "get",
    { public_id: taskId.value },
    session.bookId,
  );
  const rows: any[] = result.items || [];
  if (!rows.length) return ElMessage.info(t("没有错误行"));
  const headers: string[] = Array.from(
    new Set<string>(
      rows.flatMap((row: any): string[] => Object.keys(row.raw || {})),
    ),
  );
  const escape = (value: any) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    `${t("行号")},` + headers.map(escape).join(",") + `,${t("错误原因")}`,
    ...rows.map((row: any) =>
      [
        row.row_number,
        ...headers.map((key) => row.raw?.[key] ?? ""),
        (row.errors || []).join("；"),
      ]
        .map(escape)
        .join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${t("导入错误行")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};
const resetImport = () => {
  step.value = 0;
  selectedFile.value = undefined;
  taskId.value = "";
  importHeaders.value = [];
  preview.value = {};
};
const loadExports = async () => {
  const result = await api<any>(
    "/api/family_export/index",
    "get",
    { page: 1, limit: 50 },
    session.bookId,
  );
  exports.value = result.items || [];
};
const createExport = async () => {
  if (!canExport.value) return ElMessage.warning(t("只有账本所有者或管理员可以导出数据。"));
  if (exportForm.export_type === "transactions" && (!exportRange.value || exportRange.value.length !== 2)) {
    return ElMessage.warning(t("请选择导出时间范围"));
  }
  working.value = true;
  try {
    const filters: any = {};
    if (exportForm.export_type === "transactions" && exportRange.value) {
      filters.start_at = Math.floor(
        exportRange.value[0].setHours(0, 0, 0, 0) / 1000,
      );
      filters.end_at = Math.floor(
        exportRange.value[1].setHours(23, 59, 59, 999) / 1000,
      );
    }
    await api(
      "/api/family_export/create",
      "post",
      { ...exportForm, filters },
      session.bookId,
    );
    ElMessage.success(t("导出文件已生成"));
    await loadExports();
  } catch (error: any) {
    ElMessage.error(error.message);
  } finally {
    working.value = false;
  }
};
const downloadExport = async (row: any) => {
  try {
    await downloadFamilyFile(
      row.file.public_id,
      session.bookId,
      row.file.original_name || `${t("家庭账务")}.${row.format}`,
    );
  } catch (error: any) {
    ElMessage.error(error.message);
  }
};
const time = (value: number) =>
  value
    ? new Date(value * 1000).toLocaleString(
        locale.value === "en" ? "en-US" : "zh-CN",
        { hour12: false },
      )
    : "-";
onMounted(loadExports);
</script>

<style scoped>
.upload-box {
  padding: 50px;
  text-align: center;
  border: 1px dashed #bfc8c1;
  border-radius: 12px;
}
.mapping-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 20px;
}
.preview-summary {
  margin-bottom: 12px;
  font-weight: 600;
}
.preview-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  line-height: 1.7;
}
.preview-fields span {
  max-width: 100%;
  overflow-wrap: anywhere;
}
@media (max-width: 800px) {
  .mapping-grid {
    grid-template-columns: 1fr;
  }
}
</style>
