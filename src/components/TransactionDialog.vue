<template>
  <el-dialog
    :model-value="modelValue"
    :title="$t(form.public_id ? '编辑流水' : '记一笔')"
    width="620px"
    style="max-width: calc(100vw - 24px)"
    destroy-on-close
    @close="close"
  >
    <el-form label-position="top">
      <el-segmented
        v-model="form.type"
        :options="typeOptions"
        :disabled="!!form.public_id"
        block
        @change="setDefaults"
      />
      <div class="form-grid">
        <el-form-item :label="$t('金额（元）')" required
          ><el-input
            v-model="form.amount"
            inputmode="decimal"
            placeholder="0.00"
            ><template #prefix>¥</template></el-input
          ></el-form-item
        >
        <el-form-item :label="$t('发生时间')" required
          ><el-date-picker
            v-model="form.occurred_at"
            type="datetime"
            style="width: 100%"
        /></el-form-item>
      </div>
      <template v-if="form.type === 'transfer'">
        <div class="form-grid">
          <el-form-item :label="$t('转出账户')" required
            ><el-select v-model="form.from_account_id"
              ><el-option
                v-for="item in activeAccounts"
                :key="item.id"
                :label="`${item.name} · ¥${item.balance}`"
                :value="item.id" /></el-select></el-form-item
          ><el-form-item :label="$t('转入账户')" required
            ><el-select v-model="form.to_account_id"
              ><el-option
                v-for="item in activeAccounts"
                :key="item.id"
                :label="`${item.name} · ¥${item.balance}`"
                :value="item.id" /></el-select
          ></el-form-item>
        </div>
      </template>
      <template v-else>
        <div class="form-grid">
          <el-form-item :label="$t('分类')" required
            ><el-select v-model="form.category_id" filterable
              ><el-option
                v-for="item in filteredCategories"
                :key="item.id"
                :label="item.name"
                :value="item.id" /></el-select></el-form-item
          ><el-form-item :label="$t('账户')" required
            ><el-select v-model="form.account_id"
              ><el-option
                v-for="item in activeAccounts"
                :key="item.id"
                :label="`${item.name} · ¥${item.balance}`"
                :value="item.id" /></el-select
          ></el-form-item>
        </div>
      </template>
      <el-form-item class="tag-form-item">
        <template #label>
          <div class="tag-label">
            <span>{{ $t('标签') }}</span>
            <el-button
              v-if="canManageTags"
              link
              type="primary"
              :loading="addingTag"
              @click.stop="addTag"
            >{{ $t('新增标签') }}</el-button>
          </div>
        </template>
        <el-select
          v-model="form.tag_ids"
          multiple
          clearable
          filterable
          collapse-tags
          collapse-tags-tooltip
          :placeholder="$t('输入标签名称搜索并选择')"
          :no-match-text="$t('没有匹配标签')"
          :no-data-text="$t('暂无可用标签')"
        >
          <el-option
            v-for="item in activeTags"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-collapse
        ><el-collapse-item
          :title="$t('更多信息（成员、图片、对象和备注）')"
        >
          <el-form-item :label="$t('记录成员')"
            ><el-select v-model="form.record_member_id"
              ><el-option
                v-for="item in members"
                :key="item.id"
                :label="item.name"
                :value="item.id" /></el-select></el-form-item
          >
          <el-form-item :label="$t('交易对象 / 收入来源')"
            ><el-input v-model="form.payee" maxlength="100"
          /></el-form-item>
          <el-form-item :label="$t('备注')"
            ><el-input
              v-model="form.note"
              type="textarea"
              maxlength="500"
              show-word-limit
          /></el-form-item>
          <el-form-item :label="$t('图片附件（最多 9 张）')"
            ><input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              @change="pickFiles"
            />
            <div class="attachment-list">
              <el-tag
                v-for="(file, index) in attachmentFiles"
                :key="file.public_id || file.name"
                closable
                @close="attachmentFiles.splice(index, 1)"
                >{{ file.name }}</el-tag
              >
            </div></el-form-item
          >
        </el-collapse-item></el-collapse
      >
      <el-alert
        v-if="validationAttempted && validationMessage"
        :title="validationMessage"
        type="warning"
        :closable="false"
      />
    </el-form>
    <template #footer
      ><el-button @click="close">{{ $t("取消") }}</el-button
      ><el-button
        type="primary"
        :loading="saving"
        @click="save"
        >{{ $t("保存流水") }}</el-button
      ></template
    >
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api, makeIdempotencyKey } from "../api";
import { useSessionStore } from "../stores/session";
import { t } from "../i18n";

const props = defineProps<{ modelValue: boolean; initial?: any }>();
const emit = defineEmits(["update:modelValue", "saved"]);
const session = useSessionStore();
const accounts = ref<any[]>([]),
  categories = ref<any[]>([]),
  members = ref<any[]>([]),
  tags = ref<any[]>([]);
const saving = ref(false),
  addingTag = ref(false),
  validationAttempted = ref(false),
  attachmentFiles = ref<any[]>([]),
  idempotencyKey = ref("");
const emptyForm = () => ({
  public_id: "",
  version: 0,
  type: "expense",
  amount: "",
  category_id: 0,
  account_id: 0,
  from_account_id: 0,
  to_account_id: 0,
  record_member_id: 0,
  occurred_at: new Date(),
  payee: "",
  note: "",
  tag_ids: [] as number[],
});
const form = reactive<any>(emptyForm());
const typeOptions = computed(() => [
  { label: t("支出"), value: "expense" },
  { label: t("收入"), value: "income" },
  { label: t("转账"), value: "transfer" },
]);
const activeAccounts = computed(() =>
  accounts.value.filter((item) => item.status === "active"),
);
const filteredCategories = computed(() =>
  categories.value.filter(
    (item) => item.type === form.type && item.status === "active",
  ),
);
const activeTags = computed(() =>
  tags.value.filter((item) => item.status === "active"),
);
const canManageTags = computed(() =>
  ["owner", "admin"].includes(session.currentBook?.role || ""),
);
const validationMessage = computed(() => {
  if (!(Number(form.amount) > 0)) return t("请输入大于 0 的金额");
  if (!form.occurred_at) return t("请选择发生时间");
  if (!activeAccounts.value.length) return t("请先创建一个可用账户，再保存流水");
  if (form.type === "transfer") {
    if (activeAccounts.value.length < 2) return t("转账至少需要两个可用账户");
    if (!form.from_account_id) return t("请选择转出账户");
    if (!form.to_account_id) return t("请选择转入账户");
    if (form.from_account_id === form.to_account_id) return t("转出账户和转入账户不能相同");
    return "";
  }
  if (!filteredCategories.value.length) return t("请先创建当前收支类型的可用分类");
  if (!form.category_id) return t("请选择分类");
  if (!form.account_id) return t("请选择账户");
  return "";
});

const loadOptions = async () => {
  const book = session.bookId;
  const [a, c, m, t] = await Promise.all([
    api<any>("/api/family_account/index", "get", {}, book),
    api<any>("/api/family_category/index", "get", {}, book),
    api<any>("/api/family_member/index", "get", {}, book),
    api<any>("/api/family_tag/index", "get", {}, book),
  ]);
  accounts.value = a.items || [];
  categories.value = c.items || [];
  members.value = m.items || [];
  tags.value = t.items || [];
  setDefaults();
};
const setDefaults = () => {
  if (!activeAccounts.value.some((x) => x.id === form.account_id))
    form.account_id = activeAccounts.value[0]?.id || 0;
  if (!activeAccounts.value.some((x) => x.id === form.from_account_id))
    form.from_account_id = activeAccounts.value[0]?.id || 0;
  if (
    !activeAccounts.value.some((x) => x.id === form.to_account_id) ||
    form.to_account_id === form.from_account_id
  )
    form.to_account_id =
      activeAccounts.value.find((x) => x.id !== form.from_account_id)?.id || 0;
  if (!filteredCategories.value.some((x) => x.id === form.category_id))
    form.category_id = filteredCategories.value[0]?.id || 0;
  if (!members.value.some((x) => x.id === form.record_member_id))
    form.record_member_id =
      members.value.find((x) => x.status === "active")?.id || 0;
};
const openInitial = () => {
  Object.assign(form, emptyForm(), props.initial || {});
  validationAttempted.value = false;
  idempotencyKey.value = makeIdempotencyKey();
  attachmentFiles.value = (props.initial?.attachments || []).map(
    (item: any) => ({ ...item }),
  );
  if (typeof form.occurred_at === "number")
    form.occurred_at = new Date(form.occurred_at * 1000);
  if (props.initial?.tags)
    form.tag_ids = props.initial.tags.map((x: any) => x.id);
};
const pickFiles = (event: Event) => {
  const files = Array.from((event.target as HTMLInputElement).files || []);
  if (files.length + attachmentFiles.value.length > 9)
    return ElMessage.error(t("每笔流水最多上传9张图片"));
  attachmentFiles.value.push(
    ...files.map((file) => ({ name: file.name, file })),
  );
  (event.target as HTMLInputElement).value = "";
};
const addTag = async () => {
  const { value } = await ElMessageBox.prompt(
    t("请输入标签名称"),
    t("新增标签"),
    {
      confirmButtonText: t("确认"),
      cancelButtonText: t("取消"),
      inputValidator: (input) => {
        const name = String(input || "").trim();
        return name && Array.from(name).length <= 30
          ? true
          : t("标签名称不能为空且不能超过 30 个字");
      },
    },
  );
  const name = String(value || "").trim();
  const existing = activeTags.value.find((item) => item.name === name);
  if (existing) {
    if (!form.tag_ids.includes(existing.id)) form.tag_ids.push(existing.id);
    return ElMessage.info(t("标签已存在，已自动选中"));
  }

  addingTag.value = true;
  try {
    const tag = await api<any>(
      "/api/family_tag/create",
      "post",
      { name },
      session.bookId,
    );
    tags.value.push(tag);
    if (!form.tag_ids.includes(tag.id)) form.tag_ids.push(tag.id);
    ElMessage.success(t("标签已创建并选中"));
  } finally {
    addingTag.value = false;
  }
};
const save = async () => {
  validationAttempted.value = true;
  if (validationMessage.value) return ElMessage.warning(validationMessage.value);
  saving.value = true;
  try {
    const payload = {
      ...form,
      occurred_at: Math.floor(new Date(form.occurred_at).getTime() / 1000),
    };
    const detail = form.public_id
      ? await api<any>(
          "/api/family_transaction/update",
          "post",
          payload,
          session.bookId,
        )
      : await api<any>(
          "/api/family_transaction/create",
          "post",
          payload,
          session.bookId,
          { "Idempotency-Key": idempotencyKey.value },
        );
    form.public_id = detail.public_id;
    form.version = detail.version;
    const filePublicIds: string[] = [];
    for (const item of attachmentFiles.value) {
      if (item.public_id) {
        filePublicIds.push(item.public_id);
        continue;
      }
      const config = await api<any>("/api/family_file/uploadConfig");
      const data = new FormData();
      data.append("file", item.file);
      data.append("driver", config.driver);
      data.append("topic", config.topic);
      const uploaded = await api<any>("/api/ajax/upload", "post", data);
      const file = await api<any>(
        "/api/family_file/complete",
        "post",
        { attachment_id: uploaded.file.id },
        session.bookId,
      );
      item.public_id = file.public_id;
      filePublicIds.push(file.public_id);
    }
    await api(
      "/api/family_file/bindTransaction",
      "post",
      {
        transaction_public_id: detail.public_id,
        file_public_ids: filePublicIds,
      },
      session.bookId,
    );
    ElMessage.success(t("流水已保存"));
    emit("saved");
    close();
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    saving.value = false;
  }
};
const close = () => emit("update:modelValue", false);
watch(
  () => props.modelValue,
  async (value) => {
    if (value) {
      openInitial();
      await loadOptions();
    }
  },
);
</script>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 18px;
}
.el-select {
  width: 100%;
}
.tag-form-item { margin-top: 4px; }
.tag-label { display: flex; align-items: center; justify-content: space-between; width: 100%; }
.tag-label .el-button { padding: 0; }
.attachment-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
