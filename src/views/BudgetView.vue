<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("预算管理") }}</h1>
        <p>{{ $t("设置月总预算和分类预算，记账后进度会自动更新。") }}</p>
      </div>
      <div>
        <el-date-picker
          v-model="month"
          type="month"
          :format="locale === 'en' ? 'MMM YYYY' : 'YYYY年MM月'"
          @change="load"
        /><el-button v-if="canManage" style="margin-left: 10px" @click="copyPrevious">{{
          $t("复制上月")
        }}</el-button
        ><el-button v-if="canManage" type="primary" @click="save">{{
          $t("保存预算")
        }}</el-button>
      </div>
    </div>
    <div class="panel-grid">
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("月总预算") }}</h3>
          <span class="muted">{{ $t("已用") }} {{ percentText(detail.ratio) }}%</span>
        </div>
        <el-input v-model="form.total" size="large"
          ><template #prepend>¥</template></el-input
        >
        <div style="margin: 30px 0 12px">
          <el-progress
            :percentage="progressPercent(detail.ratio)"
            :format="formatProgressPercent"
            :status="Number(detail.ratio) >= 100 ? 'exception' : undefined"
          />
        </div>
        <div class="budget-summary">
          <span
            >{{ $t("已使用") }} <b>¥ {{ money(detail.used) }}</b></span
          ><span
            >{{ $t("剩余") }} <b>¥ {{ money(detail.remaining) }}</b></span
          ><span
            >{{ $t("预计月末") }} <b>¥ {{ money(detail.projected) }}</b></span
          >
        </div>
      </div>
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("分类预算") }}</h3>
          <el-button v-if="canManage" text type="primary" @click="addItem">{{
            $t("＋ 添加分类")
          }}</el-button>
        </div>
        <div
          v-for="(item, index) in form.items"
          :key="index"
          class="budget-row"
        >
          <el-select v-model="item.category_id" filterable
            ><el-option
              v-for="c in availableCategories(Number(index))"
              :key="c.id"
              :label="c.name"
              :value="c.id" />
              <template #footer>
                <el-button
                  class="custom-category-button"
                  link
                  type="primary"
                  :loading="creatingCategory"
                  @click.stop="createCustomCategory(item)"
                >{{ $t('＋ 自定义分类') }}</el-button>
              </template>
            </el-select
          ><el-input v-model="item.amount"
            ><template #prefix>¥</template></el-input
          ><el-button v-if="canManage" text type="danger" @click="form.items.splice(index, 1)">{{
            $t("删除")
          }}</el-button
          ><el-progress :percentage="itemRatio(item)" :format="formatProgressPercent" />
        </div>
        <el-empty
          v-if="!form.items.length"
          :description="$t('尚未设置分类预算')"
        />
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../api";
import { useSessionStore } from "../stores/session";
import { locale, t } from "../i18n";
const session = useSessionStore(),
  month = ref(new Date()),
  detail = ref<any>({}),
  categories = ref<any[]>([]),
  creatingCategory = ref(false),
  form = reactive<any>({ total: "0.00", items: [], version: 0 });
const canManage = computed(() => ["owner", "admin"].includes(session.currentBook?.role || ""));
const ym = () =>
    `${month.value.getFullYear()}-${String(month.value.getMonth() + 1).padStart(2, "0")}`,
  load = async () => {
    const [d, c] = await Promise.all([
      api<any>(
        "/api/family_budget/detail",
        "get",
        { year_month: ym() },
        session.bookId,
      ),
      api<any>(
        "/api/family_category/index",
        "get",
        { type: "expense" },
        session.bookId,
      ),
    ]);
    detail.value = d;
    categories.value = c.items || [];
    Object.assign(form, {
      total: d.total,
      items: (d.items || []).map((x: any) => ({ ...x })),
      version: d.version,
    });
  },
  save = async () => {
    // 月总预算允许为零，分类预算一旦添加则必须选择分类并填写正数金额。
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理预算。"));
    if (!Number.isFinite(Number(form.total)) || Number(form.total) < 0) return ElMessage.warning(t("月总预算不能小于 0"));
    const invalidItem = form.items.find((item: any) => !item.category_id || !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0);
    if (invalidItem) return ElMessage.warning(t("请为每项分类预算选择分类并填写大于 0 的金额"));
    detail.value = await api<any>(
      "/api/family_budget/save",
      "post",
      {
        year_month: ym(),
        total: form.total,
        items: form.items,
        version: form.version,
      },
      session.bookId,
    );
    Object.assign(form, {
      version: detail.value.version,
      total: detail.value.total,
      items: detail.value.items,
    });
    ElMessage.success(t("预算已保存"));
  },
  copyPrevious = async () => {
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理预算。"));
    await ElMessageBox.confirm(t("将上月预算复制到当前月份"), t("复制预算"));
    detail.value = await api<any>(
      "/api/family_budget/copyPrevious",
      "post",
      { year_month: ym() },
      session.bookId,
    );
    await load();
    ElMessage.success(t("已复制上月预算"));
  },
  createCustomCategory = async (budgetItem: any) => {
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理预算。"));
    const { value } = await ElMessageBox.prompt(
      t("请输入分类名称"),
      t("自定义分类"),
      {
        confirmButtonText: t("确认"),
        cancelButtonText: t("取消"),
        inputValidator: (input) => {
          const name = String(input || "").trim();
          return name && Array.from(name).length <= 40
            ? true
            : t("分类名称不能为空且不能超过 40 个字");
        },
      },
    );
    const name = String(value || "").trim();
    const existing = categories.value.find(
      (category) => category.status === "active" && category.name === name,
    );
    if (existing) {
      const usedElsewhere = form.items.some(
        (item: any) => item !== budgetItem && item.category_id === existing.id,
      );
      if (usedElsewhere) return ElMessage.warning(t("该分类已经设置预算"));
      budgetItem.category_id = existing.id;
      return ElMessage.info(t("分类已存在，已自动选中"));
    }

    creatingCategory.value = true;
    try {
      const category = await api<any>(
        "/api/family_category/create",
        "post",
        { name, type: "expense", parent_id: 0, sort: 0 },
        session.bookId,
      );
      categories.value.push(category);
      budgetItem.category_id = category.id;
      ElMessage.success(t("自定义分类已创建并选中"));
    } finally {
      creatingCategory.value = false;
    }
  },
  addItem = () => {
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理预算。"));
    form.items.push({ category_id: 0, amount: "0.00", used: "0.00" });
  },
  availableCategories = (i: number) =>
    categories.value.filter(
      (c) =>
        c.status === "active" &&
        !form.items.some(
          (x: any, j: number) => j !== i && x.category_id === c.id,
        ),
    ),
  // 所有预算百分比统一四舍五入到两位，避免浮点数尾差直接显示给用户。
  roundPercent = (value: any) =>
    Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100,
  percentText = (value: any) => roundPercent(value).toFixed(2),
  progressPercent = (value: any) =>
    Math.min(100, Math.max(0, roundPercent(value))),
  formatProgressPercent = (value: number) => `${percentText(value)}%`,
  itemRatio = (item: any) =>
    progressPercent(
      Number(item.amount) > 0
        ? (Number(item.used || 0) / Number(item.amount)) * 100
        : 0,
    ),
  money = (v: any) =>
    Number(v || 0).toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
onMounted(load);
</script>
<style scoped>
.budget-summary {
  display: flex;
  justify-content: space-between;
  color: #77827a;
}
.budget-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr auto;
  gap: 10px;
  margin-bottom: 18px;
}
.budget-row .el-progress {
  grid-column: 1/-1;
}
.el-select {
  width: 100%;
}
.custom-category-button { width: 100%; justify-content: flex-start; }
@media (max-width: 760px) {
  .budget-summary { flex-direction: column; gap: 8px; }
  .budget-row { grid-template-columns: 1fr; }
  .budget-row .el-progress { grid-column: 1; }
}
</style>
