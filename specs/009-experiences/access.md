# 009 · 登录入口与访客文件体验

## 场景与联查

部署在 Vercel 的应用由 Supabase 验证自己的会话，页面本身不读取 chatgpt.com 凭据。2026 年 12 月 19 日晚核对的生产版本为 70a01c2，仅展示站主邮箱。OpenAI 的[网站登录协议](https://developers.openai.com/siwc/website)与[客户端申请规则](https://developers.openai.com/siwc/request-client-id)要求应用自己的登记和授权，正式网站开放给普通成员还依赖审核。Supabase 的[自定义 OIDC 提供方](https://supabase.com/docs/guides/auth/custom-oauth-providers)负责发行者、客户端和用户主体的绑定。[008 身份](../008-rebuild/identity.md)的 PKCE、回调、白名单与独立身份限制仍生效。核对过 Supabase 更新索引。本次无 SDK、存储签名或数据库迁移。网站登录不授予模型调用或用户套餐使用权。

旧访客总会看到“登录你的工作空间”。点击后才发现自己进入了站主通道。文件列表、导入和刷新在访客页上全部禁用。拟将身份入口、可用的本地功能和已登录云端文件分开处理。

## 契约

1. proxy.ts 复用 lib/platform/supabase-auth.ts 的 chatgptConfig 判断，Vercel 的 GET /api/hub/session 响应增加 X-Workspace-Login，owner 表示站主通道，chatgpt 表示允许成员授权，原 Sites 未设置时保持原生入口。仅决定文案，客户端不传回此字段，不用它授权。会话 JSON、数据库、归属检查、用户切换、版本和缓存策略不变。访问根路径的公开 show 页面无需取用身份。只有独立展示页的根文档略过这次读取，进入原应用和每个 API 请求仍独立验证。
2. app/page.tsx 读取返回头，设置页和数据中心按会话、可用性呈现。WorkspaceCalendar、WorkspaceCalendarComposer 与 HubStoragePanel 接收可选的按钮名。原站主邮箱登录始终保留；只向启用提供方的部署展示 ChatGPT 授权按钮。app/auth/workspace/screen.ts 包含访客返回路径，原 consent、失败和退出处理不变。错误或会话不可验证时显示重连。分享页不显示账户菜单。
3. 文件页面在游客模式不请求云端，直接展示本地备份检查和可带走的内容，登录用户原有恢复、导出、导入、刷新和文件处理保留。components/GuestFiles.tsx、GuestFiles.module.css 在本地复用 lib/hub/backup-preview.ts，34 MiB 初筛与正式预览同源，支持原版 JSON 和已支持的旧档，摘要仅展示可信的模块名和条数，忽略任意附件、格式片段和身份字段。用户可清空。禁止把这份游客选择自动带到登录后、重发文件、当成导入承诺或替换数据。切换空间后本地预览清空。数据中心的云端分页单独核验。
4. 删除对所有匿名用户承诺云端同步的提示、访客数据中心无法点的整套管理界面和展示页加载即读个人状态的入口。覆盖请求代理、设置、收藏、日历、独立账号页、登录回调、工作台内模块、访客文件、认证文件、上传与备份，保留按钮动作、原保存边界和清单。联动 lib/hub/README.md、tests/{hub-session-proxy,workspace-auth,identity-isolation}.test.mjs、对应浏览器脚本。

## 清单

- [x] A1 匿名、站主、两个独立成员、失效授权、提供方配置不完整、模式关闭、访问其他模块和越权操作。真实授权和模拟回执分列。连续访问不把访客识别成站主。
- [x] A2 展示页不主动请求个人资源，导航离开后按需进入。账户页说明与当前可用方法一致。访客入口说明文件归属并保留本地使用路径。
- [x] A3 本地打开有效、空内容、格式错误、过大、匿名旧存档、有恶意字符串的文件，不发送内容或生成执行脚本。回退、切换外观、匿名和准入状态的浏览器验证。
- [x] A4 正式域名核实开放状态和服务健康，账号开户与外部 OAuth 审核不代签。不得创建密钥或规避第三方准入。
