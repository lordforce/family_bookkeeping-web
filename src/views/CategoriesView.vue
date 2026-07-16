<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("分类与标签") }}</h1>
        <p>
          {{
            $t(
              "分类用于稳定统计，标签用于灵活整理；历史分类可合并但不会物理删除。",
            )
          }}
        </p>
      </div>
    </div>
    <el-tabs v-model="tab"
      ><el-tab-pane :label="$t('支出分类')" name="expense"
        ><CategoryTable
          :items="expense"
          :can-manage="canManage"
          @create="openCategory('expense')"
          @status="statusCategory"
          @edit="editCategory"
          @merge="mergeCategory" /></el-tab-pane
      ><el-tab-pane :label="$t('收入分类')" name="income"
        ><CategoryTable
          :items="income"
          :can-manage="canManage"
          @create="openCategory('income')"
          @status="statusCategory"
          @edit="editCategory"
          @merge="mergeCategory" /></el-tab-pane
      ><el-tab-pane :label="$t('流水标签')" name="tags"
        ><div class="panel">
          <div class="panel-title">
            <h3>{{ $t("标签") }}</h3>
            <el-button v-if="canManage" type="primary" @click="openTag">{{
              $t("＋ 新增标签")
            }}</el-button>
          </div>
          <el-table :data="tags"
            ><el-table-column prop="name" :label="$t('名称')" /><el-table-column
              prop="status"
              :label="$t('状态')"
              ><template #default="s">{{ $enumText(s.row.status, s.row.status_label) }}</template></el-table-column
            ><el-table-column :label="$t('操作')"
              ><template #default="s"><template v-if="canManage"
                ><el-button link type="primary" @click="editTag(s.row)">{{
                  $t("编辑")
                }}</el-button
                ><el-button
                  link
                  :type="s.row.status === 'active' ? 'danger' : 'success'"
                  @click="toggleTag(s.row)"
              >{{ t(s.row.status === "active" ? "停用" : "恢复") }}</el-button
                ></template></template
              ></el-table-column
            ></el-table
          >
        </div></el-tab-pane
      ></el-tabs
    >
    <el-dialog
      v-model="categoryVisible"
      :title="$t(categoryForm.id ? '编辑分类' : '新增分类')"
      width="430px"
      ><el-form label-position="top"
        ><el-form-item :label="$t('分类名称')"
          ><el-input v-model="categoryForm.name" maxlength="40" /></el-form-item
        ><el-form-item v-if="!categoryForm.id" :label="$t('上级分类')"
          ><el-select
            v-model="categoryForm.parent_id"
            clearable
            :placeholder="$t('不选择则为一级分类')"
            ><el-option
              v-for="parent in items.filter(
                (item: any) =>
                  item.type === categoryForm.type &&
                  item.parent_id === 0 &&
                  item.status === 'active',
              )"
              :key="parent.id"
              :label="parent.name"
              :value="parent.id" /></el-select></el-form-item
        ><el-form-item :label="$t('排序')"
          ><el-input-number
            v-model="categoryForm.sort" /></el-form-item></el-form
      ><template #footer
        ><el-button @click="categoryVisible = false">{{ $t("取消") }}</el-button
        ><el-button type="primary" @click="saveCategory">{{
          $t("保存")
        }}</el-button></template
      ></el-dialog
    >
    <el-dialog
      v-model="tagVisible"
      :title="$t(tagForm.id ? '编辑标签' : '新增标签')"
      width="400px"
      ><el-form-item :label="$t('标签名称')"
        ><el-input v-model="tagForm.name" maxlength="30" /></el-form-item
      ><template #footer
        ><el-button @click="tagVisible = false">{{ $t("取消") }}</el-button
        ><el-button type="primary" @click="saveTag">{{
          $t("保存")
        }}</el-button></template
      ></el-dialog
    >
    <el-dialog v-model="mergeVisible" :title="$t('合并分类')" width="430px">
      <el-alert :title="$t('合并后，原分类的历史流水会统一归入目标分类。此操作不可撤销。')" type="warning" :closable="false" />
      <el-form label-position="top" style="margin-top: 16px">
        <el-form-item :label="$t('原分类')"><el-input :model-value="mergeSource?.name" disabled /></el-form-item>
        <el-form-item :label="$t('目标分类')"><el-select v-model="mergeTarget" style="width: 100%" :placeholder="$t('请选择目标分类')"><el-option v-for="item in mergeCandidates" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="mergeVisible = false">{{ $t('取消') }}</el-button><el-button type="primary" @click="confirmMerge">{{ $t('确认合并') }}</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, defineComponent, h, onMounted, reactive, ref } from "vue";
import { ElButton, ElMessage, ElTable, ElTableColumn } from "element-plus";
import { api } from "../api";
import { useSessionStore } from "../stores/session";
import { t } from "../i18n";
const CategoryTable = defineComponent({
  props: { items: { type: Array, required: true }, canManage: { type: Boolean, default: false } },
  emits: ["create", "edit", "status", "merge"],
  setup(p, { emit }) {
    return () =>
      h("div", { class: "panel" }, [
        h("div", { class: "panel-title" }, [
          h("h3", t("分类列表")),
          p.canManage ? h(
            ElButton,
            { type: "primary", onClick: () => emit("create") },
            () => t("新增分类"),
          ) : null,
        ]),
        h(ElTable, { data: p.items }, () => [
          h(ElTableColumn, { prop: "name", label: t("名称") }),
          h(ElTableColumn, {
            prop: "parent_id",
            label: t("层级"),
            formatter: (r: any) => t(r.parent_id ? "二级" : "一级"),
          }),
          h(ElTableColumn, { prop: "sort", label: t("排序") }),
          h(
            ElTableColumn,
            { label: t("操作") },
            {
              default: ({ row }: any) => p.canManage ? [
                h(
                  ElButton,
                  {
                    link: true,
                    type: "primary",
                    onClick: () => emit("edit", row),
                  },
                  () => t("编辑"),
                ),
                h(
                  ElButton,
                  {
                    link: true,
                    type: row.status === "active" ? "danger" : "success",
                    onClick: () => emit("status", row),
                  },
                  () => t(row.status === "active" ? "停用" : "恢复"),
                ),
                h(
                  ElButton,
                  { link: true, onClick: () => emit("merge", row) },
                  () => t("合并"),
                ),
              ] : [],
            },
          ),
        ]),
      ]);
  },
});
const session = useSessionStore(),
  tab = ref("expense"),
  items = ref<any[]>([]),
  tags = ref<any[]>([]),
  categoryVisible = ref(false),
  tagVisible = ref(false),
  mergeVisible = ref(false),
  mergeSource = ref<any>(),
  mergeTarget = ref<number>(),
  categoryForm = reactive<any>({}),
  tagForm = reactive<any>({}),
  expense = computed(() => items.value.filter((x) => x.type === "expense")),
  income = computed(() => items.value.filter((x) => x.type === "income"));
const canManage = computed(() => ["owner", "admin"].includes(session.currentBook?.role || ""));
const mergeCandidates = computed(() => items.value.filter((x) => x.type === mergeSource.value?.type && x.id !== mergeSource.value?.id && x.status === "active"));
const load = async () => {
    const [c, t] = await Promise.all([
      api<any>("/api/family_category/index", "get", {}, session.bookId),
      api<any>("/api/family_tag/index", "get", {}, session.bookId),
    ]);
    items.value = c.items || [];
    tags.value = t.items || [];
  },
  openCategory = (type: string) => {
    Object.assign(categoryForm, {
      id: 0,
      type,
      name: "",
      parent_id: 0,
      sort: 0,
    });
    categoryVisible.value = true;
  },
  editCategory = (r: any) => {
    Object.assign(categoryForm, r);
    categoryVisible.value = true;
  },
  saveCategory = async () => {
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理分类和标签。"));
    if (!String(categoryForm.name || "").trim()) return ElMessage.warning(t("请输入分类名称"));
    await api(
      categoryForm.id
        ? "/api/family_category/update"
        : "/api/family_category/create",
      "post",
      categoryForm,
      session.bookId,
    );
    categoryVisible.value = false;
    load();
  },
  statusCategory = async (r: any) => {
    await api(
      "/api/family_category/status",
      "post",
      { id: r.id, status: r.status === "active" ? "disabled" : "active" },
      session.bookId,
    );
    load();
  },
  mergeCategory = async (r: any) => {
    mergeSource.value = r;
    mergeTarget.value = undefined;
    mergeVisible.value = true;
  },
  confirmMerge = async () => {
    if (!mergeTarget.value) return ElMessage.warning(t("请选择目标分类"));
    await api(
      "/api/family_category/merge",
      "post",
      { source_id: mergeSource.value.id, target_id: mergeTarget.value },
      session.bookId,
    );
    mergeVisible.value = false;
    load();
  },
  openTag = () => {
    Object.assign(tagForm, { id: 0, name: "" });
    tagVisible.value = true;
  },
  editTag = (r: any) => {
    Object.assign(tagForm, r);
    tagVisible.value = true;
  },
  saveTag = async () => {
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以管理分类和标签。"));
    if (!String(tagForm.name || "").trim()) return ElMessage.warning(t("请输入标签名称"));
    await api(
      tagForm.id ? "/api/family_tag/update" : "/api/family_tag/create",
      "post",
      tagForm,
      session.bookId,
    );
    tagVisible.value = false;
    load();
  },
  toggleTag = async (r: any) => {
    await api(
      "/api/family_tag/update",
      "post",
      { id: r.id, status: r.status === "active" ? "disabled" : "active" },
      session.bookId,
    );
    load();
  };
onMounted(load);
</script>
