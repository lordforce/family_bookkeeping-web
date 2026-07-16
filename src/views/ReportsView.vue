<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("报表分析") }}</h1>
        <p>
          {{
            $t(
              "时间范围由你明确选择，各端使用同一统计口径；点击排行可下钻到对应流水。",
            )
          }}
        </p>
      </div>
      <div class="range-tools">
        <el-button-group
          ><el-button @click="quickRange('today')">{{ $t("今天") }}</el-button
          ><el-button @click="quickRange('week')">{{ $t("本周") }}</el-button
          ><el-button @click="quickRange('month')">{{ $t("本月") }}</el-button
          ><el-button @click="quickRange('year')">{{
            $t("本年")
          }}</el-button></el-button-group
        ><el-date-picker
          v-model="range"
          type="daterange"
          :range-separator="$t('至')"
        /><el-select v-model="granularity" style="width: 110px"
          ><el-option :label="$t('按日')" value="day" /><el-option
            :label="$t('按周')"
            value="week" /><el-option
            :label="$t('按月')"
            value="month" /></el-select
        ><el-button type="primary" @click="load">{{ $t("分析") }}</el-button>
      </div>
    </div>
    <div class="metric-grid">
      <div class="metric-card income">
        <div class="label">{{ $t("收入") }}</div>
        <div class="value">¥ {{ money(overview.income) }}</div>
      </div>
      <div class="metric-card expense">
        <div class="label">{{ $t("支出") }}</div>
        <div class="value">¥ {{ money(overview.expense) }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("结余") }}</div>
        <div class="value">¥ {{ money(overview.balance) }}</div>
      </div>
      <div class="metric-card">
        <div class="label">{{ $t("账户净变化") }}</div>
        <div class="value">¥ {{ money(overview.account_net_change) }}</div>
      </div>
    </div>
    <div class="panel" style="margin-top: 18px">
      <div class="panel-title">
        <h3>{{ $t("收支趋势") }}</h3>
        <span class="muted"
          >{{ rangeText }} · {{ $t("更新于") }} {{ updatedAt }}</span
        >
      </div>
      <div ref="trendRef" style="height: 330px"></div>
    </div>
    <div class="report-grid">
      <div class="panel">
        <el-tabs v-model="categoryTab"
          ><el-tab-pane :label="$t('支出去向')" name="expense"
            ><div ref="pieRef" style="height: 270px"></div>
            <el-table
              :data="expenseCategories.items || []"
              size="small"
              @row-click="drillExpenseCategory"
              ><el-table-column
                prop="name"
                :label="$t('分类')"
              /><el-table-column
                prop="amount"
                :label="$t('金额')"
                align="right"
              /><el-table-column prop="ratio" :label="$t('占比')" align="right"
                ><template #default="scope"
                  >{{ scope.row.ratio }}%</template
                ></el-table-column
              ></el-table
            ></el-tab-pane
          ><el-tab-pane :label="$t('收入来源')" name="income"
            ><el-table
              :data="incomeCategories.items || []"
              size="small"
              @row-click="drillIncomeCategory"
              ><el-table-column
                prop="name"
                :label="$t('来源')"
              /><el-table-column
                prop="amount"
                :label="$t('金额')"
                align="right"
              /><el-table-column prop="ratio" :label="$t('占比')" align="right"
                ><template #default="scope"
                  >{{ scope.row.ratio }}%</template
                ></el-table-column
              ></el-table
            ></el-tab-pane
          ></el-tabs
        >
      </div>
      <div class="panel">
        <el-tabs
          ><el-tab-pane :label="$t('按成员')"
            ><el-table :data="members.items || []" @row-click="drillMember"
              ><el-table-column
                prop="name"
                :label="$t('成员')" /><el-table-column
                prop="income"
                :label="$t('收入')" /><el-table-column
                prop="expense"
                :label="$t('支出')" /><el-table-column
                prop="balance"
                :label="$t('结余')" /></el-table></el-tab-pane
          ><el-tab-pane :label="$t('按账户')"
            ><el-table :data="accounts.items || []" @row-click="drillAccount"
              ><el-table-column
                prop="name"
                :label="$t('账户')" /><el-table-column
                prop="change"
                :label="$t('区间变化')" /><el-table-column
                prop="balance"
                :label="$t('当前余额')" /></el-table></el-tab-pane
        ></el-tabs>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { init, use, type EChartsType } from "echarts/core";
import { BarChart, LineChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { api } from "../api";
import { useSessionStore } from "../stores/session";
import { locale, t } from "../i18n";

use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
]);
const emit = defineEmits(["navigate"]);
const session = useSessionStore(),
  range = ref<[Date, Date]>([
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    new Date(),
  ]),
  granularity = ref("day"),
  categoryTab = ref("expense");
const overview = ref<any>({}),
  trend = ref<any>({}),
  expenseCategories = ref<any>({}),
  incomeCategories = ref<any>({}),
  members = ref<any>({}),
  accounts = ref<any>({});
const trendRef = ref<HTMLElement>(),
  pieRef = ref<HTMLElement>(),
  trendChart = ref<EChartsType>(),
  pieChart = ref<EChartsType>();
const params = () => ({
  start_at: Math.floor(new Date(range.value[0]).setHours(0, 0, 0, 0) / 1000),
  end_at: Math.floor(new Date(range.value[1]).setHours(23, 59, 59, 999) / 1000),
});
const displayLocale = () => (locale.value === "en" ? "en-US" : "zh-CN");
const rangeText = computed(
  () =>
    `${range.value[0].toLocaleDateString(displayLocale())} ${t("至")} ${range.value[1].toLocaleDateString(displayLocale())}`,
);
const updatedAt = computed(() =>
  overview.value.updated_at
    ? new Date(overview.value.updated_at * 1000).toLocaleString(
        displayLocale(),
        { hour12: false },
      )
    : "-",
);
const load = async () => {
  const current = params(),
    book = session.bookId;
  const [
    summary,
    trendResult,
    expenseResult,
    incomeResult,
    memberResult,
    accountResult,
  ] = await Promise.all([
    api<any>("/api/family_report/overview", "get", current, book),
    api<any>(
      "/api/family_report/trend",
      "get",
      { ...current, granularity: granularity.value },
      book,
    ),
    api<any>(
      "/api/family_report/categories",
      "get",
      { ...current, type: "expense" },
      book,
    ),
    api<any>(
      "/api/family_report/categories",
      "get",
      { ...current, type: "income" },
      book,
    ),
    api<any>("/api/family_report/members", "get", current, book),
    api<any>("/api/family_report/accounts", "get", current, book),
  ]);
  overview.value = summary;
  trend.value = trendResult;
  expenseCategories.value = expenseResult;
  incomeCategories.value = incomeResult;
  members.value = memberResult;
  accounts.value = accountResult;
  await nextTick();
  render();
};
const render = () => {
  const income = t("收入"),
    expense = t("支出"),
    balance = t("结余");
  trendChart.value ||= init(trendRef.value!);
  trendChart.value.setOption({
    tooltip: { trigger: "axis" },
    legend: { data: [income, expense, balance] },
    grid: { left: 55, right: 20, bottom: 35 },
    xAxis: {
      type: "category",
      data: (trend.value.items || []).map((item: any) => item.label),
    },
    yAxis: { type: "value" },
    series: [
      {
        name: income,
        type: "bar",
        data: (trend.value.items || []).map((item: any) => item.income),
        itemStyle: { color: "#4a9568" },
      },
      {
        name: expense,
        type: "bar",
        data: (trend.value.items || []).map((item: any) => item.expense),
        itemStyle: { color: "#d07166" },
      },
      {
        name: balance,
        type: "line",
        data: (trend.value.items || []).map((item: any) => item.balance),
        itemStyle: { color: "#344f3c" },
      },
    ],
  });
  pieChart.value ||= init(pieRef.value!);
  pieChart.value.setOption({
    tooltip: { trigger: "item" },
    series: [
      {
        type: "pie",
        radius: ["45%", "70%"],
        data: (expenseCategories.value.items || []).map((item: any) => ({
          name: item.name,
          value: item.amount,
        })),
      },
    ],
  });
};
const quickRange = (type: string) => {
  const end = new Date(),
    start = new Date(end);
  if (type === "today") start.setHours(0, 0, 0, 0);
  if (type === "week") {
    const day = end.getDay() || 7;
    start.setDate(end.getDate() - day + 1);
  }
  if (type === "month") start.setDate(1);
  if (type === "year") {
    start.setMonth(0, 1);
    granularity.value = "month";
  }
  range.value = [start, end];
  load();
};
// 报表下钻条件暂存在当前标签页，流水页读取后立即清理，避免污染后续查询。
const drill = (dimension: string, id: number, type = "") => {
  const current = params(),
    filters: any = {};
  if (dimension === "category") {
    filters.category_id = id;
    filters.type = type;
  }
  if (dimension === "member") filters.member_id = id;
  if (dimension === "account") filters.account_id = id;
  sessionStorage.setItem(
    "family_transaction_drill",
    JSON.stringify({ ...current, filters }),
  );
  emit("navigate", "transactions");
};
const drillExpenseCategory = (row: any) =>
    drill("category", row.category_id, "expense"),
  drillIncomeCategory = (row: any) =>
    drill("category", row.category_id, "income"),
  drillMember = (row: any) => drill("member", row.member_id),
  drillAccount = (row: any) => drill("account", row.account_id);
const money = (value: any) =>
  Number(value || 0).toLocaleString(displayLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
onMounted(load);
onBeforeUnmount(() => {
  trendChart.value?.dispose();
  pieChart.value?.dispose();
});
</script>

<style scoped>
.range-tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.report-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
  margin-top: 18px;
}
.el-table {
  cursor: pointer;
}
@media (max-width: 1000px) {
  .report-grid {
    grid-template-columns: 1fr;
  }
}
</style>
