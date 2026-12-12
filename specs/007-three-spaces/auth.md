# 007 · 工作空间登录与回跳

## 背景与协议

现有 Vercel 登录使用 Supabase SSR，代理清理客户端身份头并按已经确认的站主邮箱转交 Supabase 用户 ID。Sites 继续使用平台身份。收藏、日历、附件、游戏、写作与工作台数据都按已验证 ID 归属。登录改造保留这些 ID、Cookie 名与原有表结构。

第二轮检查覆盖 `app/chatgpt-auth.ts`、`app/page.tsx`、`next.config.ts` 的旧路径、模块与反馈回跳、`proxy.ts`、会话 API、`lib/platform/supabase-auth.ts`、附件和存档；现有表单打开时未复用已登录状态，退出未检查服务端结果。登录脚本禁止打印授权码、密码、Cookie 和第三方令牌。

### 官方能力核对（2026-12-12）

- [OpenAI 网站登录](https://developers.openai.com/siwc/website)使用 OIDC 授权码和 PKCE。[发现文档](https://auth.openai.com/.well-known/openid-configuration)公布授权、令牌、JWKS 和用户信息端点。正式网站须[登记客户端及精确回调地址](https://developers.openai.com/siwc/request-client-id)。
- [Supabase 自定义 OIDC](https://supabase.com/docs/guides/auth/custom-oauth-providers)支持发现、PKCE、nonce 和签名验证。面向现有用户的[身份链接](https://supabase.com/docs/guides/auth/auth-identity-linking)可能按相同的已核实邮箱自动完成。须由站主主动确认关联。生产须关闭新用户注册，保持邮箱验证并限制到已授权的站主。用户资料中的可编辑字段不参与授权。
- [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/advanced-guide)为应用到 Supabase 这一段维护 PKCE 和 Cookie。核对本地锁定 SDK 的 custom: 类型、身份字段、Cookie 更新、会话过期及网络错误。前端无需取得 OpenAI 凭据。

## 实施契约

1. `GET /auth/workspace?action=signin|signout&return_to=...` 读取服务端会话。已登录访问登录页直接返回原空间；未登录访问退出页直接返回。保留旧 /signin-with-chatgpt、/signout-with-chatgpt 两个 Vercel 重写及 Sites 原流程。查询参数、主题、模块、片段随站内相对地址返回，外站、歧义斜线和认证循环返回首页。
2. `POST /auth/workspace` 接受同源表单。密码路径保持既有认证；退出采用本次会话范围并确认结果。认证服务不可用、校验失败、未配置、取消和过期均给出操作提示。
3. 可选 ChatGPT 路径仅在 Supabase 已配、已有站主 UUID 与 HTTPS 精确回调均在配置中声明且与当前部署一致时展示。本人通过独立按钮同意使用相同已验证邮箱关联，向 `custom:chatgpt` 发起授权。回跳目的地用短时 HttpOnly、Secure、SameSite=Lax Cookie 保存。
4. `GET /auth/workspace/callback` 校验环境、一次性返回标记及授权码，再用 Supabase PKCE 交换。检查既有站主 UUID、已确认邮箱和 custom:chatgpt 已验证身份。通过后才将认证 Cookie 应用到响应，失败保留邮箱入口。拒绝未验证的身份和用户自行输入的回调目标。
5. 文件范围为 `app/auth/workspace/`、`lib/platform/supabase-auth.ts`、`proxy.ts` 及对应测试。移除旧内联简易表单、未核验退出、重复会话错误判断。站内应用、业务表、存档、数据库迁移和生产配置保持现状。

## 启用条件

现有邮箱密码继续使用 WORKSPACE_OWNER_EMAIL、SUPABASE_URL、SUPABASE_PUBLISHABLE_KEY。需先确认上述外部条件，再在对应环境设置 WORKSPACE_OWNER_ID 为当前站主已有的 Supabase UUID，WORKSPACE_CHATGPT_CALLBACK_URL 为该站点的精确 HTTPS 地址，路径为 `/auth/workspace/callback`。地址须加入 [Supabase 回跳白名单](https://supabase.com/docs/guides/auth/redirect-urls)。

在 OpenAI 客户端登记的回调应使用 Supabase 提供方界面显示的地址，通常是项目的 `/auth/v1/callback`。在 Supabase 中配置标识 `custom:chatgpt`、发行者 `https://auth.openai.com`、由站主获批的客户端和机密、openid/profile/email。开启 PKCE 及 nonce 检查，要求邮箱。Supabase 的公开设置接口不列出自定义提供方，站点依据已部署的显式配置控制入口。保留生产实测为独立验收。

## 任务

- [x] AUTH1 会话续用、邮箱登录、退出与服务故障回归。原生 Sites 和别名配置沿用。
- [x] AUTH2 站内深链和异常回跳，跨站、伪造身份与失败响应不发登录单据。
- [x] AUTH3 本地模拟授权发起、取消、过期、ID 与邮箱不匹配、合法回调。实际生产授权链路另列。
- [x] AUTH4 桌面与窄屏检查主题、输入、提示、取消和返回。
- [x] AUTH5 清查晚灯、知流、知证、SpecKit、AI 开发协作、小说工坊、反馈审阅以及接口返回的登录提示。使用“登录工作空间”，保留站主限制、第三方授权同意、模型说明和反馈摘要来源。模块首页回到 `/?app=<id>`，具体子页和反馈链接保留原路由及参数。
- [x] AUTH6 未登录打开晚灯，展示登录按钮并能从内嵌页面回到工作空间。身份服务异常显示重试。Agent 实验室保留匿名演示，笔记暂存本页内存，登录后按原协议恢复账号存档。

## 模块入口补充契约

第一轮沿主页 iframe、晚灯 `ModuleStorageGate`、共享存档、Agent 实验室入口和旧兼容重写核对登录调用。第二轮核对各模块原生接口、静态登录页、归档、小说模型设置、反馈审阅、学习章节和多账号桥接测试。站内身份仍以服务端为准。原有 `sign_in`、`signIn`、`return_to` 等字段、401 状态和 Sites 路径不变。React 入口共用模块登录链接，静态页面沿用兼容入口。旧的强制指定身份提供方文案和登录后离开外层工作空间的默认模块路径移除。

`public/hub-storage.js` 对 `agent-architecture-journey` 的 `data-guest="memory"` 单独开放当前文档内存。仅首次会话明确匿名才启用，不读账户缓存、会话存储和云端，不上传或自动合并。七款游戏的标签页存档规则保持原样。晚灯和其他私人模块拒绝访客写入。未登录、账号变化和身份服务异常分开显示。实验室 `index.html` 在存档就绪后读笔记，保存提示按结果显示。参考章节 `assets/notes.js` 的目录、复制和代码演示与阅读位置保存分开。验证含网络异常、临时笔记、切换用户、账号数据保护和安全跳转。

React 模块使用 `lib/hub/auth-path.ts` 生成兼容登录地址。`ModuleStorageGate` 只在未加载任何账号存档、已明确登出时提供登录操作，`HubStoragePanel` 跟随实际存档状态识别临时笔记、访客试玩和同步故障。晚灯、知流、知证、研发工作台、AI 开发协作、小说、反馈、日历分别调整入口或鉴权提示。小说主画布、高级创作和一致性视图在会话服务故障时显示重试，明确匿名后再提供登录。原生账号、模型、反馈审批、私人数据读写策略不变。

## 验证记录

2026-12-12 本机验证。完整接口与登录回归命令和总数见 [接口记录](api.md)。登录与代理用例用已锁定的 Supabase SSR SDK 生成 PKCE、校验授权码交换参数并执行会话 Cookie 读写。远端身份服务由本地测试夹具替代。SDK 的 local 退出会先清除本机 Cookie；远端撤销请求失败时单独提示该结果。

另外通过临时本机服务与 Playwright CLI 在 1440×900 查看夜航、375×812 查看暖居、390×844 查看脉冲与澄明。模拟的已配置入口展示 ChatGPT，默认配置展示邮箱表单。窄屏初次登录暴露浏览器在 no-referrer 策略下隐藏 POST 来源，服务器返回 403。表单页改用 same-origin 后复验，通过模拟邮箱登录回到 `/?space=play&style=cozy#continue`，确认退出回到首页。错误邮箱返回 401 并显示提示，点击返回保留 `style=classic`。浏览器仅使用隔离测试身份。

主控在 Vercel 生产环境未发现 ChatGPT 客户端相关配置。真实第三方授权、身份链接、生产登录和 Supabase 会话撤销未验证。

### 模块入口复验

2026-12-12 09:55 本地 Sites 开发环境，Playwright CLI 在 375×812 打开 `/?app=wandeng-evening`。未登录时页面显示“打开晚灯”和“登录工作空间”。点击后顶层到达兼容入口，查询参数解码为 `/?app=wandeng-evening`。跨入外部身份服务前以本机占位响应截断。打开 Agent 实验室时，访客可记录临时笔记，切换其他模块再返回仍可读，刷新后为空，运行推演能进入下一步。页面没有请求 Agent 账号存档。第一次入口回归 116/116 通过，全量 `pnpm exec tsc --noEmit --incremental false --pretty false` 退出 0。局部 ESLint 检出 Gate 与 Panel 在 Effect 内重置状态、测试变量命名问题，继续处理。

09:58–10:00 将视图状态绑定到当前模块与已连接的存档。Playwright CLI 在 390×844 确认六个内嵌模块的链接均指定 `_top` 且回到对应的 `/?app=` 路由。模拟会话 503，晚灯显示重试，实验室停用笔记录入，架构和步骤浏览仍可用。模拟延迟返回账号笔记，加载前输入框禁用，加载后展示原笔记，编辑后恰好一次写入，携带原版本 5。访客复测未访问账号存档。手机笔记提示移到顶部，保持底部按钮可用。小说会话异常回归初次 10/11 通过，调整后在主画布、高级创作、一致性视图模拟 503，三处均未引导更换账号，点击重试并收到匿名响应后出现正确入口。

10:02–10:03 在忽略目录中运行临时 `node work/v5auth/check-alias.mjs`，使用项目 Next 16、原重写和代理、原登录路由、本机隔离的模拟 Supabase 服务。Next 保留请求原路径，旧退出别名下缺少重写目的地的 action，初次拿到 303 而未展示确认页。两项新回归均先失败。按入口路径识别兼容动作，代理将会话查询交由认证路由执行。复验旧登录入口 200、模拟密码登录 303、复用会话 303、旧退出入口 200 且有确认表单、提交退出 303，三次跳转均保留 `/?app=wandeng-evening&style=cozy`。严格同源校验保留，隔离开发服务器使用 localhost，混用 127.0.0.1 与 localhost 返回 403。

10:04 最终本机检查。以下入口与业务回归 428/428 通过。全量 TypeScript 及列明文件的 ESLint 均退出 0。

```powershell
node --experimental-strip-types --test tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs "tests/novel*.test.mjs" tests/personal-storage.test.mjs tests/feedback-api.test.mjs modules/ai-dev-collaboration-workbench/tests/auth.test.mjs lib/hub/server.test.mjs tests/workspace-calendar.test.mjs
pnpm exec tsc --noEmit --incremental false --pretty false
pnpm exec eslint lib/hub/auth-path.ts components/ModuleStorageGate.tsx components/HubStoragePanel.tsx tests/workspace-auth.test.mjs tests/storage-bridge.test.mjs tests/hub-session-proxy.test.mjs app/auth/workspace proxy.ts lib/platform/supabase-auth.ts
```

### 复核边界

登录请求按服务端身份和同源校验处理，未核实的邮箱、客户端自报账号、可编辑资料都不能授予所有者权限。PKCE 回调与写入 Cookie 前再次检查站主 ID 和验证信息。真实第三方客户注册、链接策略和授权服务均属于部署配置，实际提供方登录需单独验收。实验室访客笔记在页面刷新、离开和登录时主动丢弃，当前页面已提示保存时限。原有登录账号的离线缓存、版本检查、冲突恢复和失败离开守卫继续有效。

### 手机项目页补充规格

两轮检查覆盖 390×844 生产截图、三个页面的初次加载与匿名分支、示例和真实账号入口、各自样式以及共用菜单的预留边距。此段限定 `modules/evopm-workbench/app/{page.tsx,styles.css}`、`modules/zhizheng-research/app/{workbench.tsx,globals.css}`、`modules/zhiliu-radar/app/{home.tsx,globals.css}`。原接口的 401、成功和错误结果决定展示状态，保留共享登录回跳、示例数据、保存机制和菜单，不修改 API、数据库或工作流程。

- [x] AUTH7 SpecKit 移动端保留菜单安全区与单行标题。登录区让说明与操作分别占一行，保留五个阶段和示例能力说明。移除访客无法使用的创建操作。
- [x] AUTH8 知证访客直接打开预置示例或登录，清晰说明示例修改的保存范围。个人课题创建需要登录。网络故障提供重试。登录后保留原有新建、切换和导出。
- [x] AUTH9 知流在身份确认前和 401 后不显示采集、导入或空信源提示。明确告知登录用途，数据请求异常可重试，已登录空信源仍显示接入操作。
- [x] AUTH10 在 5173 开发环境核对窄屏与账户分支。生产只读查看 [小说工坊](https://dingkang.vercel.app/?app=novel-studio) 公开画布是否完成加载。

10:21 生产公开页通过独立未登录浏览器查看。390×844 下创作画布、小说创作导航、工作空间返回入口和登录按钮均完成渲染，控制台错误与警告均为 0。截图保存在本机 `work/v5auth/novel-prod.png`。未进入私人作品。

10:24–10:27 本机 5173 上通过 Playwright CLI 检查 320×640、375×812、390×844 和 1440×900。三个页面各尺寸均无横向溢出，主标题单行，登录按钮高 48 px，原工作空间菜单留白保留。知证点击示例成功载入两篇文献，示例内仍有登录入口。知流访客可见采集按钮为 0。截图见本机 `work/v5auth/guest-*-*.png` 和 `work/v5auth/research-demo.png`。

375×812 模拟三个模块初次 503 后重试收到正常空数据，分别恢复新建课题、接入信源、从空白需求开始，未写入业务数据。另用完全拦截的知流模拟请求，分别在采集 POST 和采集后的 GET 返回 401。两次均清空旧页面数据、显示登录入口，旧操作栏和采集按钮数量均为 0。未向实际采集接口发出请求。真实账号数据另验。

`node --experimental-strip-types --test tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs` 13/13 通过。最终 `pnpm exec tsc --noEmit --incremental false --pretty false` 和本段文件的 `git diff --check` 均退出 0。
