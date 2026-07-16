<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ $t("账本设置") }}</h1>
        <p>{{ $t("账本所有权转让和删除属于高风险操作，需要再次确认。") }}</p>
      </div>
    </div>
    <div class="settings-grid">
      <div class="panel">
        <div class="panel-title">
          <h3>{{ t("界面语言") }}</h3>
        </div>
        <el-select :model-value="locale" @change="changeLocale">
          <el-option :label="t('中文')" value="zh-cn" />
          <el-option :label="t('英文')" value="en" />
        </el-select>
      </div>
      <div class="panel">
        <div class="panel-title"><h3>{{ $t('个人资料') }}</h3></div>
        <el-form label-position="top">
          <el-form-item :label="$t('登录用户名')"><el-input :model-value="session.user?.username || '-'" disabled /></el-form-item>
          <el-form-item :label="$t('昵称')" :error="profileNicknameError"><el-input v-model.trim="profileForm.nickname" maxlength="30" /></el-form-item>
          <el-form-item :label="$t('绑定手机号')"><el-input :model-value="session.user?.mobile || $t('未绑定')" disabled /></el-form-item>
          <el-form-item :label="$t('邮箱')"><el-input :model-value="session.user?.email || $t('未填写')" disabled /></el-form-item>
          <el-button type="primary" @click="saveProfile">{{ $t('保存个人资料') }}</el-button>
        </el-form>
      </div>
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("基本信息") }}</h3>
        </div>
        <el-form label-position="top"
          ><el-form-item :label="$t('账本名称')" :error="bookNameError"
            ><el-input v-model="book.name" maxlength="60" /></el-form-item
          ><el-form-item :label="$t('基础币种')"
            ><el-input
              :model-value="book.base_currency"
              disabled /></el-form-item
          ><el-form-item :label="$t('时区')"
            ><el-input :model-value="book.timezone" disabled /></el-form-item
          ><p v-if="!canManage" class="muted permission-tip">{{ $t('只有账本所有者或管理员可以修改账本名称。') }}</p
          ><el-button type="primary" @click="save">{{
            $t("保存名称")
          }}</el-button></el-form
        >
      </div>
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("所有权") }}</h3>
        </div>
        <p class="muted">
          {{ $t("转让后，你将变为管理员，新所有者可以删除账本。") }}
        </p>
        <p v-if="book.role !== 'owner'" class="muted permission-tip">{{ $t('只有账本所有者可以转让所有权。') }}</p>
        <el-select v-model="targetMember" :disabled="book.role !== 'owner'"
          ><el-option
            v-for="m in transferable"
            :key="m.id"
            :label="`${m.name} (${enumText(m.role, m.role_label)})`"
            :value="m.id" /></el-select
        ><el-button
          style="margin-left: 10px"
          type="warning"
          @click="transfer"
          >{{ $t("转让所有权") }}</el-button
        >
      </div>
      <div class="panel danger-panel">
        <div class="panel-title">
          <h3>{{ $t("删除账本") }}</h3>
        </div>
        <p>
          {{
            $t(
              "提交后进入 30 天待删除期，可在到期前撤销。客户端不提供直接物理删除。",
            )
          }}
        </p>
        <p v-if="book.role !== 'owner'" class="muted permission-tip">{{ $t('只有账本所有者可以申请删除账本。') }}</p>
        <el-button
          type="danger"
          @click="requestDelete"
          >{{ $t("申请删除账本") }}</el-button
        >
      </div>
      <div class="panel">
        <div class="panel-title">
          <h3>{{ $t("账号安全") }}</h3>
        </div>
        <div class="identity-list">
          <div v-for="identity in identities.items" :key="identity.type" class="identity-row">
            <div><strong>{{ identityName(identity.type) }}</strong><small>{{ identity.display || $t('已绑定') }}</small></div>
            <el-button v-if="['wechat', 'apple'].includes(identity.type)" text type="danger" @click="openUnbind(identity.type)">{{ $t('解绑') }}</el-button>
          </div>
          <el-empty v-if="!identities.items?.length" :description="$t('暂无已绑定的登录方式')" :image-size="50" />
        </div>
        <div class="security-actions">
          <el-button v-if="session.providers.sms" @click="openPhoneDialog">{{ identities.mobile_masked ? $t('更换手机号') : $t('绑定手机号') }}</el-button>
          <el-button @click="openPasswordDialog">{{ identities.has_password ? $t('修改密码') : $t('设置密码') }}</el-button>
          <el-button v-if="session.providers.apple && !hasIdentity('apple')" :loading="appleLoading" @click="bindApple">{{ $t('绑定 Apple ID') }}</el-button>
        </div>
        <p class="muted">
          {{ $t("退出全部设备后，所有访问令牌和刷新令牌都会失效。") }}
        </p>
        <el-button type="danger" plain @click="logoutAll">{{
          $t("退出全部设备")
        }}</el-button>
      </div>
    </div>

    <el-dialog v-model="phoneVisible" :title="$t('绑定手机号')" width="440px">
      <el-form label-position="top">
        <el-form-item :label="$t('手机号')" :error="phoneMobileError"><el-input v-model.trim="phoneForm.mobile" maxlength="11" inputmode="numeric" /></el-form-item>
        <el-form-item :label="$t('短信验证码')" :error="phoneCodeError"><div class="sms-row"><el-input v-model.trim="phoneForm.code" maxlength="6" inputmode="numeric" /><el-button :disabled="phoneCountdown > 0" @click="sendPhoneCode">{{ phoneCountdown ? `${phoneCountdown}s` : $t('获取验证码') }}</el-button></div></el-form-item>
        <el-alert v-if="phoneForm.debugCode" :title="`${$t('本地调试验证码')}: ${phoneForm.debugCode}`" type="info" :closable="false" />
      </el-form>
      <template #footer><el-button @click="phoneVisible = false">{{ $t('取消') }}</el-button><el-button type="primary" @click="bindPhone">{{ $t('确认绑定') }}</el-button></template>
    </el-dialog>

    <el-dialog v-model="passwordVisible" :title="identities.has_password ? $t('修改密码') : $t('设置密码')" width="440px">
      <el-form label-position="top">
        <el-form-item v-if="identities.has_password" :label="$t('当前密码')" :error="currentPasswordError"><el-input v-model="passwordForm.current" type="password" show-password /></el-form-item>
        <el-form-item :label="$t('新密码')" :error="newPasswordError"><el-input v-model="passwordForm.next" type="password" show-password maxlength="32" /></el-form-item>
        <el-form-item :label="$t('确认新密码')" :error="confirmNewPasswordError"><el-input v-model="passwordForm.confirm" type="password" show-password maxlength="32" /></el-form-item>
        <p class="muted">{{ $t('密码需要 8 到 32 个字符') }}</p>
      </el-form>
      <template #footer><el-button @click="passwordVisible = false">{{ $t('取消') }}</el-button><el-button type="primary" @click="savePassword">{{ $t('保存') }}</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../api";
import { useSessionStore } from "../stores/session";
import { enumText, locale, setLocale, t, type AppLocale } from "../i18n";
import { authorizeApple } from "../apple";
const session = useSessionStore(),
  book = reactive<any>({}),
  members = ref<any[]>([]),
  targetMember = ref(),
  identities = reactive<any>({ items: [], has_password: false, mobile_masked: "" }),
  phoneVisible = ref(false),
  passwordVisible = ref(false),
  appleLoading = ref(false),
  phoneCountdown = ref(0),
  phoneForm = reactive({ mobile: "", code: "", debugCode: "" }),
  passwordForm = reactive({ current: "", next: "", confirm: "" }),
  profileForm = reactive({ nickname: "" }),
  profileAttempted = ref(false),
  bookAttempted = ref(false),
  phoneMobileAttempted = ref(false),
  phoneBindAttempted = ref(false),
  passwordAttempted = ref(false),
  canManage = computed(() => ["owner", "admin"].includes(book.role)),
  transferable = computed(() =>
    members.value.filter((x) => x.status === "active" && x.role !== "owner"),
  );
// 账号设置中的校验直接显示在对应输入框下方，按钮点击时再给出醒目提示。
const profileNicknameError = computed(() => profileForm.nickname || !profileAttempted.value ? "" : t("请输入昵称"));
const bookNameError = computed(() => String(book.name || "").trim() || !bookAttempted.value ? "" : t("请输入账本名称"));
const phoneMobileError = computed(() => /^1[3-9]\d{9}$/.test(phoneForm.mobile) || (!phoneMobileAttempted.value && !phoneBindAttempted.value && !phoneForm.mobile) ? "" : t("请输入正确的手机号"));
const phoneCodeError = computed(() => /^\d{6}$/.test(phoneForm.code) || (!phoneBindAttempted.value && !phoneForm.code) ? "" : t("请输入六位验证码"));
const passwordValid = computed(() => passwordForm.next.length >= 8 && passwordForm.next.length <= 32 && !/[&<>"'\n\r]/.test(passwordForm.next));
const currentPasswordError = computed(() => !identities.has_password || passwordForm.current || !passwordAttempted.value ? "" : t("请输入当前密码"));
const newPasswordError = computed(() => passwordValid.value || (!passwordAttempted.value && !passwordForm.next) ? "" : t("密码必须为 8 到 32 个字符，且不能包含危险符号"));
const confirmNewPasswordError = computed(() => passwordForm.confirm === passwordForm.next && passwordForm.confirm || (!passwordAttempted.value && !passwordForm.confirm) ? "" : t("两次输入的密码不一致"));
const changeLocale = (value: AppLocale) => setLocale(value);
let phoneTimer: number | undefined;
const openPhoneDialog = () => {
  phoneMobileAttempted.value = false;
  phoneBindAttempted.value = false;
  Object.assign(phoneForm, { mobile: "", code: "", debugCode: "" });
  phoneVisible.value = true;
};
const openPasswordDialog = () => {
  passwordAttempted.value = false;
  Object.assign(passwordForm, { current: "", next: "", confirm: "" });
  passwordVisible.value = true;
};
const load = async () => {
    profileForm.nickname = session.user?.nickname || session.user?.username || "";
    Object.assign(
      book,
      await api<any>("/api/family_book/detail", "get", {}, session.bookId),
    );
    const r = await api<any>(
      "/api/family_member/index",
      "get",
      {},
      session.bookId,
    );
    members.value = r.items || [];
    Object.assign(identities, await api<any>("/api/family_auth/identities"));
  },
  saveProfile = async () => {
    profileAttempted.value = true;
    if (!profileForm.nickname) return ElMessage.warning(t("请输入昵称"));
    const result = await api<any>("/api/family_auth/profile", "post", { nickname: profileForm.nickname });
    session.user = result.user;
    ElMessage.success(t("个人资料已保存"));
  },
  save = async () => {
    bookAttempted.value = true;
    if (!canManage.value) return ElMessage.warning(t("只有账本所有者或管理员可以修改账本名称。"));
    if (!String(book.name || "").trim()) return ElMessage.warning(t("请输入账本名称"));
    Object.assign(
      book,
      await api<any>(
        "/api/family_book/update",
        "post",
        { name: book.name },
        session.bookId,
      ),
    );
    await session.loadBooks();
    ElMessage.success(t("账本名称已保存"));
  },
  transfer = async () => {
    if (book.role !== "owner") return ElMessage.warning(t("只有账本所有者可以转让所有权。"));
    if (!targetMember.value) return ElMessage.warning(t("请选择新的账本所有者"));
    await ElMessageBox.confirm(
      t("转让后你将不再是所有者，确定继续？"),
      t("转让所有权"),
    );
    await api(
      "/api/family_book/transferOwner",
      "post",
      { member_id: targetMember.value },
      session.bookId,
    );
    await session.loadBooks();
    load();
  },
  requestDelete = async () => {
    if (book.role !== "owner") return ElMessage.warning(t("只有账本所有者可以申请删除账本。"));
    const { value } = await ElMessageBox.prompt(
      `${t("账本名称")}: ${book.name}`,
      t("申请删除账本"),
    );
    await api(
      "/api/family_book/deleteRequest",
      "post",
      { confirm_name: value },
      session.bookId,
    );
    await session.loadBooks();
    ElMessage.success(t("已进入 30 天待删除期"));
  },
  logoutAll = async () => {
    await ElMessageBox.confirm(
      t("所有设备都需要重新登录，确定继续？"),
      t("退出全部设备"),
    );
    await api("/api/family_auth/logoutAll", "post");
    await session.logout(false);
  },
  hasIdentity = (type: string) => identities.items.some((item: any) => item.type === type),
  identityName = (type: string) => ({ password: t("密码登录"), phone: t("手机号验证码"), wechat: t("微信小程序"), apple: "Apple ID" }[type] || type),
  sendPhoneCode = async () => {
    phoneMobileAttempted.value = true;
    if (!/^1[3-9]\d{9}$/.test(phoneForm.mobile)) return ElMessage.warning(t("请输入正确的手机号"));
    const result = await api<any>("/api/family_sms/send", "post", { mobile: phoneForm.mobile, purpose: "bind" });
    phoneForm.debugCode = result.debug_code || "";
    phoneCountdown.value = result.resend_after || 60;
    window.clearInterval(phoneTimer);
    phoneTimer = window.setInterval(() => { if (--phoneCountdown.value <= 0) window.clearInterval(phoneTimer); }, 1000);
  },
  bindPhone = async () => {
    phoneBindAttempted.value = true;
    if (!/^1[3-9]\d{9}$/.test(phoneForm.mobile)) return ElMessage.warning(t("请输入正确的手机号"));
    if (!/^\d{6}$/.test(phoneForm.code)) return ElMessage.warning(t("请输入六位验证码"));
    await api("/api/family_sms/bind", "post", { mobile: phoneForm.mobile, code: phoneForm.code });
    phoneVisible.value = false;
    Object.assign(identities, await api<any>("/api/family_auth/identities"));
    ElMessage.success(t("手机号绑定成功"));
  },
  savePassword = async () => {
    passwordAttempted.value = true;
    if (identities.has_password && !passwordForm.current) return ElMessage.warning(t("请输入当前密码"));
    if (!passwordValid.value) return ElMessage.warning(t("密码必须为 8 到 32 个字符，且不能包含危险符号"));
    if (passwordForm.next !== passwordForm.confirm) return ElMessage.warning(t("两次输入的密码不一致"));
    await api("/api/family_auth/password", "post", { current_password: passwordForm.current, new_password: passwordForm.next });
    passwordVisible.value = false;
    passwordForm.current = passwordForm.next = passwordForm.confirm = "";
    Object.assign(identities, await api<any>("/api/family_auth/identities"));
    ElMessage.success(t("密码保存成功"));
  },
  bindApple = async () => {
    appleLoading.value = true;
    try {
      const authorization = await authorizeApple(session.providers.apple_client_id, session.providers.apple_redirect_uri);
      const result = await api<any>("/api/family_apple/login", "post", { identity_token: authorization.identityToken, nonce: authorization.nonce });
      if (!result.need_bind) throw new Error(t("该 Apple ID 已经绑定其他账号"));
      await api("/api/family_apple/bind", "post", { bind_ticket: result.bind_ticket });
      Object.assign(identities, await api<any>("/api/family_auth/identities"));
      ElMessage.success(t("Apple ID 绑定成功"));
    } finally { appleLoading.value = false; }
  },
  openUnbind = async (type: string) => {
    const payload: any = { type };
    if (identities.has_password) {
      const { value } = await ElMessageBox.prompt(t("请输入当前密码确认解绑"), t("解绑登录方式"), { inputType: "password" });
      payload.password = value;
    } else {
      const mobile = await ElMessageBox.prompt(t("请输入完整手机号接收验证码"), t("解绑登录方式"), { inputPattern: /^1[3-9]\d{9}$/, inputErrorMessage: t("请输入正确的手机号") });
      const sent = await api<any>("/api/family_sms/send", "post", { mobile: mobile.value, purpose: "unbind" });
      const code = await ElMessageBox.prompt(sent.debug_code ? `${t("本地调试验证码")}: ${sent.debug_code}` : t("请输入短信验证码"), t("解绑登录方式"), { inputPattern: /^\d{6}$/, inputErrorMessage: t("请输入六位验证码") });
      payload.code = code.value;
    }
    await api("/api/family_auth/unbind", "post", payload);
    Object.assign(identities, await api<any>("/api/family_auth/identities"));
    ElMessage.success(t("解绑成功"));
  };
onMounted(load);
onBeforeUnmount(() => window.clearInterval(phoneTimer));
</script>
<style scoped>
.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.el-select {
  width: 260px;
}
.danger-panel {
  border-color: #f1c8c3;
  background: #fffafa;
}
.identity-list { display: grid; gap: 8px; margin-bottom: 14px; }
.identity-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border: 1px solid #e1e6e0; border-radius: 8px; }
.identity-row small { display: block; margin-top: 3px; color: #818b84; }
.security-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.sms-row { display: grid; grid-template-columns: 1fr auto; gap: 10px; width: 100%; }
.permission-tip { color: #b26a00; }
@media (max-width: 900px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
