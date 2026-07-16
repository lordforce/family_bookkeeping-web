<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("账户管理") }}</h1>
        <p>{{ $t("账户余额由有效流水自动计算，校准余额会生成调整流水。") }}</p>
      </div>
      <el-button v-if="canManage" type="primary" @click="openCreate">{{
        $t("＋ 新增账户")
      }}</el-button>
    </div>
    <div class="metric-grid" style="margin-bottom: 18px">
      <div class="metric-card">
        <div class="label">{{ $t("计入资产账户余额") }}</div>
        <div class="value">¥ {{ money(totalAssets) }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("启用账户") }}</div>
        <div class="value">{{ activeCount }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("停用账户") }}</div>
        <div class="value">{{ items.length - activeCount }}</div>
      </div>
    </div>
    <div class="table-panel">
      <el-table :data="items" v-loading="loading"
        ><el-table-column
          prop="name"
          :label="$t('账户名称')"
          min-width="150"
        ><template #default="s"><el-link type="primary" @click="openTransactions(s.row)">{{ s.row.name }}</el-link></template></el-table-column><el-table-column :label="$t('类型')" width="120"
          ><template #default="s">{{
            typeName(s.row.type, s.row.type_label)
          }}</template></el-table-column
        ><el-table-column :label="$t('当前余额')" align="right" width="160"
          ><template #default="s"
            ><b>¥ {{ money(s.row.balance) }}</b></template
          ></el-table-column
        ><el-table-column :label="$t('计入资产')" width="100"
          ><template #default="s"
            ><el-tag :type="s.row.include_in_assets ? 'success' : 'info'">{{
              t(s.row.include_in_assets ? "是" : "否")
            }}</el-tag></template
          ></el-table-column
        ><el-table-column :label="$t('状态')" width="100"
          ><template #default="s">{{
            t(s.row.status === "active" ? "启用" : "停用")
          }}</template></el-table-column
        ><el-table-column :label="$t('操作')" width="220"
          ><template #default="s"
            ><template v-if="canManage"><el-button link type="primary" @click="edit(s.row)">{{
              $t("编辑")
            }}</el-button
            ><el-button link type="warning" @click="adjust(s.row)">{{
              $t("校准")
            }}</el-button
            ><el-button
              link
              :type="s.row.status === 'active' ? 'danger' : 'success'"
              @click="toggle(s.row)"
              >{{ t(s.row.status === "active" ? "停用" : "恢复") }}</el-button></template
            ></template
          ></el-table-column
        ></el-table
      >
    </div>
    <el-dialog
      v-model="visible"
      :title="$t(form.id ? '编辑账户' : '新增账户')"
      width="480px"
      ><el-form label-position="top"
        ><el-form-item :label="$t('账户名称')" required
          ><el-input v-model="form.name" maxlength="60" /></el-form-item
        ><el-form-item v-if="!form.id" :label="$t('账户类型')"
          ><el-select v-model="form.type"
            ><el-option
              v-for="item in types"
              :key="item.value"
              :label="item.label"
              :value="item.value" /></el-select></el-form-item
        ><el-form-item v-if="!form.id" :label="$t('初始余额')"
          ><el-input
            v-model="form.initial_balance"
            inputmode="decimal" /></el-form-item
        ><el-form-item :label="$t('排序值')"
          ><el-input-number v-model="form.sort" :min="-9999" :max="9999" /><span
            class="sort-tip"
            >{{ $t("数值越大越靠前") }}</span
          ></el-form-item
        ><el-form-item :label="$t('计入家庭总资产')"
          ><el-switch
            v-model="form.include_in_assets" /></el-form-item></el-form
      ><template #footer
        ><el-button @click="visible = false">{{ $t("取消") }}</el-button
        ><el-button type="primary" @click="save">{{
          $t("保存")
        }}</el-button></template
      ></el-dialog
    >
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api, makeIdempotencyKey } from "../api";
import { useSessionStore } from "../stores/session";
import { t } from "../i18n";
const session = useSessionStore(),
  items = ref<any[]>([]),
  loading = ref(false),
  visible = ref(false),
  form = reactive<any>({}),
  types = computed(() => [
    { label: t("现金"), value: "cash" },
    { label: t("银行卡"), value: "bank" },
    { label: t("信用账户"), value: "credit" },
    { label: t("微信"), value: "wechat" },
    { label: t("支付宝"), value: "alipay" },
    { label: t("储值账户"), value: "stored_value" },
    { label: t("其他"), value: "other" },
  ]);
const activeCount = computed(
    () => items.value.filter((x) => x.status === "active").length,
  ),
  totalAssets = computed(() =>
    items.value
      .filter((x) => x.status === "active" && x.include_in_assets)
      .reduce((s, x) => s + Number(x.balance), 0),
  );
const canManage = computed(() => ["owner", "admin"].includes(session.currentBook?.role || ""));
const emit = defineEmits(["navigate"]);
const openTransactions = (row: any) => {
  sessionStorage.setItem("family_transaction_drill", JSON.stringify({ filters: { account_id: row.id } }));
  emit("navigate", "transactions");
};
const load = async () => {
    loading.value = true;
    try {
      const r = await api<any>(
        "/api/family_account/index",
        "get",
        {},
        session.bookId,
      );
      items.value = r.items || [];
    } finally {
      loading.value = false;
    }
  },
  openCreate = () => {
    Object.assign(form, {
      id: 0,
      name: "",
      type: "cash",
      initial_balance: "0.00",
      include_in_assets: true,
      sort: 0,
    });
    visible.value = true;
  },
  edit = (row: any) => {
    Object.assign(form, row);
    visible.value = true;
  };
const save = async () => {
  // 保存前先用用户能理解的文案拦截错误，不把原始接口异常留给用户猜测。
  if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理账户。"));
  if (!String(form.name || "").trim()) return ElMessage.warning(t("请输入账户名称"));
  if (!form.id && !Number.isFinite(Number(form.initial_balance))) return ElMessage.warning(t("请输入正确的初始余额"));
  if (form.id)
    await api(
      "/api/family_account/update",
      "post",
      {
        id: form.id,
        name: form.name,
        include_in_assets: form.include_in_assets,
        sort: form.sort,
        version: form.version,
      },
      session.bookId,
    );
  else await api("/api/family_account/create", "post", form, session.bookId);
  ElMessage.success(t("账户已保存"));
  visible.value = false;
  load();
};
const toggle = async (row: any) => {
  await ElMessageBox.confirm(
    `${t(row.status === "active" ? "停用" : "恢复")}: ${row.name}`,
    t("账户状态"),
  );
  await api(
    "/api/family_account/status",
    "post",
    { id: row.id, status: row.status === "active" ? "disabled" : "active" },
    session.bookId,
  );
  load();
};
const adjust = async (row: any) => {
  const { value } = await ElMessageBox.prompt(
    `${t("当前余额")} ¥${row.balance}`,
    t("余额校准"),
    { inputValue: row.balance, inputPattern: /^-?\d+(\.\d{1,2})?$/, inputErrorMessage: t("请输入最多两位小数的金额") },
  );
  const reason = await ElMessageBox.prompt(t("请输入校准原因"), t("校准原因"), {
    inputValidator: (input) => String(input || "").trim() ? true : t("校准原因不能为空"),
  });
  await api(
    "/api/family_account/adjust",
    "post",
    { id: row.id, target_balance: value, reason: reason.value },
    session.bookId,
    { "Idempotency-Key": makeIdempotencyKey() },
  );
  ElMessage.success(t("余额校准完成"));
  load();
};
const money = (v: any) =>
    Number(v || 0).toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  typeName = (v: string, label?: string) => label || types.value.find((x) => x.value === v)?.label || v;
onMounted(load);
</script>
<style scoped>
.el-select {
  width: 100%;
}
.sort-tip {
  margin-left: 10px;
  color: #8a948d;
  font-size: 12px;
}
</style>
