# 家庭记账 Web 管理端

## 本地运行

```powershell
cd web
npm.cmd install
npm.cmd run dev
```

默认访问 `http://localhost:5174`，开发服务器会把 `/api` 代理到 `http://buildadmin.loc`。如需连接其他后端，把 `.env.example` 复制为 `.env.local`，再设置 `VITE_API_BASE_URL`。

登录页地址为 `http://localhost:5174/#/dashboard`。支持账号密码、手机号验证码和配置后的 Apple 登录；三种方式都使用同一个家庭会员账号。账号绑定、密码设置和退出全部设备位于“账本设置 → 账号安全”。运营后台管理员账号不能在这里登录。

页面使用 Hash 路由，可直接访问 `#/transactions`、`#/accounts`、`#/budget`、`#/reports`、`#/importExport`、`#/members`、`#/categories` 和 `#/settings`。邀请链接包含 `?invite=...`，登录完成后会先接受邀请再加载账本。

## 构建与检查

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd audit
```

生产环境应使用 HTTPS，并把 `dist/` 部署到 Web 站点。登录使用 BuildAdmin 会员账号，不使用后台管理员账号。

Apple 登录按钮由后端配置决定。必须在 `buildadmin/.env` 同时填写 `APPLE_CLIENT_ID` 和 Apple Developer 已登记的 `APPLE_REDIRECT_URI`，否则按钮不会显示。
