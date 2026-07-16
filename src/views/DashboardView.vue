<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("财务概览") }}</h1>
        <p>{{ periodText }}，{{ $t("数据更新时间") }} {{ updatedText }}</p>
      </div>
      <el-button v-if="canWrite" type="primary" size="large" @click="dialog = true">{{
        $t("＋ 记一笔")
      }}</el-button>
    </div>
    <div class="metric-grid" v-loading="loading">
      <div class="metric-card income">
        <div class="label">{{ $t("本月收入") }}</div>
        <div class="value">+ ¥ {{ money(summary.monthly_income) }}</div>
      </div>
      <div class="metric-card expense">
        <div class="label">{{ $t("本月支出") }}</div>
        <div class="value">- ¥ {{ money(summary.monthly_expense) }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("本月结余") }}</div>
        <div class="value">¥ {{ money(summary.monthly_balance) }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("家庭总资产") }}</div>
        <div class="value">¥ {{ money(summary.total_assets) }}</div>
      </div>
    </div>
    <div class="panel-grid">
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("本周收支趋势") }}</h3>
          <el-button
            text
            type="primary"
            @click="$emit('navigate', 'reports')"
            >{{ $t("查看完整报表") }}</el-button
          >
        </div>
        <div ref="chartRef" style="height: 280px"></div>
      </div>
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("本月预算") }}</h3>
          <el-button v-if="canManage" text type="primary" @click="$emit('navigate', 'budget')">{{
            $t("设置预算")
          }}</el-button>
        </div>
        <div class="budget-value">
          <strong>¥ {{ money(budget.used) }}</strong
          ><span>/ ¥ {{ money(budget.total) }}</span>
        </div>
        <el-progress
          :percentage="Math.min(100, Number(budget.ratio || 0))"
          :status="Number(budget.ratio) >= 100 ? 'exception' : undefined"
        />
        <p class="muted">
          {{ $t("还可使用") }} ¥ {{ money(budget.remaining) }}
        </p>
      </div>
    </div>
    <div class="panel" style="margin-top: 18px">
      <div class="panel-title">
        <h3>{{ $t("最近流水") }}</h3>
        <el-button
          text
          type="primary"
          @click="$emit('navigate', 'transactions')"
          >{{ $t("全部流水") }}</el-button
        >
      </div>
      <el-table :data="summary.recent_items || []"
        ><el-table-column prop="occurred_at" :label="$t('时间')" width="150"
          ><template #default="s">{{
            formatTime(s.row.occurred_at)
          }}</template></el-table-column
        ><el-table-column
          prop="category_name"
          :label="$t('分类')"
        /><el-table-column
          prop="payee"
          :label="$t('交易对象')"
        /><el-table-column
          prop="record_member_name"
          :label="$t('成员')"
        /><el-table-column :label="$t('金额')" align="right"
          ><template #default="s"
            ><b
              :class="
                s.row.type === 'income'
                  ? 'amount-income'
                  : s.row.type === 'expense'
                    ? 'amount-expense'
                    : ''
              "
              >{{ sign(s.row) }} ¥ {{ money(s.row.amount) }}</b
            ></template
          ></el-table-column
        ></el-table
      >
    </div>
    <TransactionDialog v-model="dialog" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { init, use, type EChartsType } from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { api } from "../api";
import { locale, t } from "../i18n";
import { useSessionStore } from "../stores/session";
import TransactionDialog from "../components/TransactionDialog.vue";
use([LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);
defineEmits(["navigate"]);
const session = useSessionStore(),
  loading = ref(false),
  dialog = ref(false),
  chartRef = ref<HTMLElement>(),
  chart = ref<EChartsType>();
const canWrite = computed(() => session.currentBook?.role !== "viewer");
const canManage = computed(() => ["owner", "admin"].includes(session.currentBook?.role || ""));
const summary = ref<any>({ recent_items: [] }),
  budget = ref<any>({ used: "0", total: "0", remaining: "0", ratio: 0 }),
  updatedAt = ref(Date.now());
const displayLocale = () => (locale.value === "en" ? "en-US" : "zh-CN");
const periodText = computed(() =>
  summary.value.period
    ? `${formatDate(summary.value.period.start_at)} ${t("至")} ${formatDate(summary.value.period.end_at)}`
    : t("本月"),
);
const updatedText = computed(() =>
  new Date(updatedAt.value).toLocaleTimeString(displayLocale(), {
    hour12: false,
  }),
);
const money = (v: any) =>
  Number(v || 0).toLocaleString(displayLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const formatDate = (v: number) =>
  new Date(v * 1000).toLocaleDateString(displayLocale());
const formatTime = (v: number) =>
  new Date(v * 1000).toLocaleString(displayLocale(), { hour12: false });
const sign = (row: any) =>
  row.type === "income" ? "+" : row.type === "expense" ? "-" : "⇄";
const load = async () => {
  loading.value = true;
  try {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const end = Math.floor(Date.now() / 1000),
      start = end - 7 * 86400;
    const [s, b, t] = await Promise.all([
      api<any>("/api/family_dashboard/summary", "get", {}, session.bookId),
      api<any>(
        "/api/family_budget/detail",
        "get",
        { year_month: ym },
        session.bookId,
      ),
      api<any>(
        "/api/family_report/trend",
        "get",
        { start_at: start, end_at: end, granularity: "day" },
        session.bookId,
      ),
    ]);
    summary.value = s;
    budget.value = b;
    updatedAt.value = Date.now();
    await nextTick();
    render(t.items || []);
  } finally {
    loading.value = false;
  }
};
const render = (items: any[]) => {
  const income = t("收入"),
    expense = t("支出");
  chart.value ||= init(chartRef.value!);
  chart.value.setOption({
    tooltip: { trigger: "axis" },
    legend: { data: [income, expense] },
    grid: { left: 45, right: 15, top: 40, bottom: 30 },
    xAxis: { type: "category", data: items.map((x) => x.label) },
    yAxis: { type: "value" },
    series: [
      {
        name: income,
        type: "line",
        smooth: true,
        data: items.map((x) => x.income),
        itemStyle: { color: "#2f8756" },
      },
      {
        name: expense,
        type: "line",
        smooth: true,
        data: items.map((x) => x.expense),
        itemStyle: { color: "#c45c52" },
      },
    ],
  });
};
onMounted(load);
onBeforeUnmount(() => chart.value?.dispose());
</script>

<style scoped>
.budget-value {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 38px 0 18px;
}
.budget-value strong {
  font-size: 30px;
}
.budget-value span {
  color: #879188;
}
</style>
