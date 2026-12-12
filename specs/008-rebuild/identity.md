# 05 · 每位访客用自己的 ChatGPT 登录

**功能**　008-rebuild / 05。**开发分支**　`codex/frontend-workspace-v1`。**日期**　2026-12-12。**走查基线**　`422b2dc`。

**状态**　总规格确认后完成登录与代理专项实现，进入联调。此页按仓库 Spec Kit 的 spec、plan、tasks 模板组织。05 负责身份和准入，04 负责业务处理与数据契约。正式提供方、生产部署、用户验收单独记录。

## 用户场景与独立验收

### US1 · P1　用自己的 ChatGPT 进入个人空间

普通访客需要在不同设备找回自己的日历、收藏和存档。已启用公开授权时，访客选择「使用 ChatGPT 继续」，在提供方完成授权，返回原空间、应用、主题与片段。再次访问复用有效站点会话。退出后保留云端记录。用 A、B 两个隔离会话分别进入相同日历和游戏，写入不同内容，重新登录各自只见自己的版本。

### US2 · P1　站主保留原有资料和管理权

站主通过既有密码进入原账号，资料和归属 ID 不变。普通用户登录后可使用个人功能，无法查看站主或另一用户的附件、记录、备份和工作台内容，无法审阅反馈、操作迁移、调用站主密钥或触发共享模型费用。匿名用户继续浏览公开作品、试玩和提交反馈。分别用站主、普通用户和匿名请求验证同一组入口。

### US3 · P1　授权尚未开放或中断

提供方未就绪时明确展示当前登录范围与返回入口，保留站主邮箱登录。拒绝授权、过期、重复回调、错误账号或服务中断后仍可返回。网络异常保留原会话和已有数据。分别验证未配置、取消授权与中断恢复。

## 两轮走查

1. **认证入口与会话**。V5 的 `app/auth/workspace/route.ts:21–23,59–80`、`login.ts:34–48`、`callback/route.ts:19–22` 及 `proxy.ts:17–56` 覆盖授权、回调、身份头清理与会话刷新。当前 OAuth 和会话都只认站主。`lib/platform/supabase-auth.ts:31–34,55–69` 核验已确认邮箱与可选 UUID，认证响应暂存 Cookie。`app/chatgpt-auth.ts` 和 `next.config.ts` 保留 Sites 身份与旧链接入口。
2. **数据与侧路**。`lib/hub/server.ts:20–35,88–120,126–178`、`lib/hub/state-route.ts`、`app/api/hub/calendar/route.ts:34–47` 依服务端用户 ID 查询状态、历史、文件和导出。`scripts/render-postgres-schema.mjs:34–35,55–74` 对业务库使用服务端角色，私有对象策略按账号目录过滤，业务 SQL 仍需逐条约束归属。晚灯的 `modules/wandeng-evening/lib/service.ts:78–108,139–155` 将个人资料与模型调用分开。`app/api/hub/recommend/route.ts:9–24` 及 `app/api/m/evopm-workbench/workbench/route.ts:66–88` 会向已登录用户开放配置的模型。`lib/feedback/server.ts:24–32,170–174` 和 `app/api/m/novel-studio/generate/route.ts:41–44` 单独限制站主。既有 `tests/workspace-auth.test.mjs`、`tests/hub-session-proxy.test.mjs` 主要覆盖站主，`tests/games-api.test.mjs` 覆盖存档归属与版本校验。

## 1. 状态归属与实体

- **FR-051**　Vercel 上 Supabase Auth 管理 OAuth 身份与 UUID。每次服务端请求从经验证的 Supabase 用户识别账号，用户 ID 使用其原始 UUID。外部身份绑定由唯一的 `custom:chatgpt` 提供方在固定发行者、客户端和主体范围内维护。公开登录需核验提供方身份归属、非空主体、确认邮箱及提供方返回的布尔验证标记。拒绝通过客户端身份头、用户可改资料、展示名、表单角色或邮件字符串指定归属。
- **FR-052**　角色为站主、普通用户、匿名。公开多用户环境固定站主历史 UUID 和已确认邮箱，两者需同时匹配。保留未开启多用户时原站主密码通路。其他账号不得占用站主 ID 或邮箱。普通用户须有独立、明确的已验证 ChatGPT 身份，拒绝来源不明或冲突的身份组合。站点不按输入邮箱合并账号。授权入口说明同邮箱身份关联的影响。
- **FR-053**　业务数据按既有服务器 ID 归属，统一存档沿用 CAS，晚灯和校园保留独立存储。登录、退出及切号不自动导入游客数据。Cookie 名、旧 ID、业务表、历史、备份格式保持。日志及错误信息不得记录密码、授权码、令牌、原始 Cookie 或其他用户资料。

## 2. 输入、输出和权限

| 入口 | 输入与成功结果 | 失败或关闭时 |
| --- | --- | --- |
| `GET /auth/workspace?action=signin或signout`、旧别名 | 安全站内 `return_to`，已登录访问登录页直接回跳，退出本机须确认 | 非法回跳回首页，服务暂不可用 503，Sites 使用平台原通路 |
| `POST /auth/workspace` | 同源表单，密码限站主。明确同意后走 Supabase PKCE，校验提供方、目标地址、回调和临时回跳 Cookie | 缺配置或同意 400，跨源 403，类型错误 415，凭证失败 401 |
| `GET /auth/workspace/callback` | 一次性事务和授权码换取 Supabase 会话，验证后才提交站点 Cookie 并 303 返回 | 配置不符 404，缺事务、取消或重放 400，交换失败 401，身份不符 403 |
| `GET /api/hub/session` | 保留 `authenticated`、`userId`、`displayName`，仅返回当前账号。代理先清理外来身份头，再传递验证后的个人身份 | 无会话或确定已过期进入匿名。会话校验网络错误 503。切号时 `X-Hub-User-Id` 不匹配拒绝 |
| 站点退出 | 本机会话范围退出后复查用户，确认成功才跳转 | 无法确认撤销时给出明确提示 |

**FR-054**　普通用户的身份只流向已核对的接口。下表与 04 的业务数据过滤一起生效。

| 范围 | 普通用户的操作 | 约束 |
| --- | --- | --- |
| 公开入口 | 浏览目录、作品和演示，查看自己的反馈身份，提交反馈，校园与游戏目录 | 校园维持自己的会话与账号绑定，反馈审阅留给站主 |
| 个人数据 | 会话、健康检查、偏好、收藏、日历、状态及历史、游戏存档、文件、备份导入导出 | 读写只按当前用户 ID 和原业务契约，保留来源、大小、版本校验 |
| 晚灯 | 读取和维护本人资料、记忆与手账 | 共享模型聊天单列受限 |
| 受限接口 | 反馈审阅、管理导入、共享推荐、模型配置与调用、尚未完成权限审查的业务接口 | 会员访问拒绝并返回 403，不触发底层服务。匿名保留原公开入口与原业务保护 |

## 3. 计划与文件联动

沿用 TypeScript、Next.js、锁定版本的 Supabase SSR 和 Node 测试。集中定义服务端身份策略，授权回调、登录复用、代理转发共用。授权及站主判定必须先于写会话和下游请求。无新数据库迁移，无新增模型调用。

| 变更或复核 | 文件 |
| --- | --- |
| 账号、配置与准入 | `lib/platform/supabase-auth.ts`、`proxy.ts` |
| 登录、回调和当前范围提示 | `app/auth/workspace/login.ts`、`route.ts`、`callback/route.ts`、`screen.ts` |
| 独立验证 | `tests/helpers/workspace-auth.mjs`、`tests/workspace-auth.test.mjs`、`tests/hub-session-proxy.test.mjs` |
| 04 联动复核 | `app/api/hub/**`、`app/api/m/**`、`lib/hub/server.ts`、`lib/platform/supabase-storage.ts`、`lib/feedback/server.ts`、对应原生服务和归属测试 |

## 4. 旧逻辑移除与外部前提

- 替换把「已登录」等同「站主」的登录页、回调、会话代理分支。移除面向所有人展示的原站主关联提示。保留旧别名、密码、原存档 ID、Sites、匿名试玩和站主专有接口。
- V5 站主专用环境维持原准入。新增服务端 `WORKSPACE_CHATGPT_MEMBERS=true` 显式启用公开身份。启用前须确认原站主 UUID、邮箱、Supabase 项目与密钥、精确 HTTPS `WORKSPACE_CHATGPT_CALLBACK_URL` 和已授权提供方。开关缺失或条件不符时禁止普通账号接入。撤销开关后原普通会话不得继续向业务接口传递身份。
- [OpenAI 网站授权](https://developers.openai.com/siwc/website)需[正式网站客户端](https://developers.openai.com/siwc/request-client-id)。向 OpenAI 登记 Supabase 提供方给出的精确回调，向 Supabase 登记站点 `/auth/workspace/callback`。按 [Supabase 自定义 OIDC](https://supabase.com/docs/guides/auth/custom-oauth-providers) 配置 `custom:chatgpt`、发行者、唯一客户端、PKCE、nonce、邮箱验证与注册策略，核对[身份自动关联](https://supabase.com/docs/guides/auth/auth-identity-linking)和站主旧 ID。生产凭据由平台控制，站点不索取用户的浏览器 Cookie 或 ChatGPT 密钥。
- 外部开通前校验提供方返回字段、注册约束与精确回调，再开启多用户开关。V5 记录未发现生产客户端，本轮尚未实测。真实授权、跨账号恢复及上线分别记录，不以测试夹具代替。

## 5. 验收、测试与清单

- [x] T050 [US1–3] 执行 `specify --version`，结果 `specify 0.10.2`。读仓库模板与宪章，完成两轮静态走查，记录依赖和旧行为。
- [x] T051 [US1–3] 总规格和契约完成且主控通知开工后，运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`。
- [x] T052 [US1] 在认证测试夹具及 `tests/workspace-auth.test.mjs` 验证 A、B 独立身份、短时 PKCE 授权、重复登录、原址恢复、退出与禁用开关。
- [x] T053 [US1–2] 在 `lib/platform/supabase-auth.ts` 和 `app/auth/workspace/` 实施可信账号、站主边界、登录提示与回跳。验收两人重登各自 ID 稳定，站主旧 ID 不变。
- [x] T054 [US2] 在 `tests/hub-session-proxy.test.mjs`、`proxy.ts` 覆盖会员授权矩阵，每条受限路径均被拦截。伪造头、站主同邮箱异 ID、同 ID 异邮箱、未核实或混杂身份均不得取得站主权。
- [x] T055 [US3] 覆盖缺配置、错误来源、过期、取消、重复回调、网络故障和撤销失败。检查认证提示在桌面及 375、390 宽可操作。
- [x] T056 [US1–3] 专项测试、类型检查及变更审读结果记录于此。构建、发布由主控单列。
- [ ] T057 [US1–3] 多用户真实授权前置条件具备后，隔离账号 A、B、站主和匿名验证完整体验。跨账号访问成功次数为零，站主密钥调用次数为零，原站主存档无变更。记录账号切换、日历、晚灯、附件、导入导出、历史、会话撤销的实际范围。

## 6. 异常、恢复和未验证项

空表单、错误回调、提供方缺失、私有浏览器禁用 Cookie、用户取消和授权中断都应给出可执行出口。签发失败不覆盖已有账号会话。网络故障保留原账号数据，不创建替代身份。无法确认身份时不转发用户权限。请求切号和保存冲突保留原有 401、409 处理。多用户开关关闭后保留站主和匿名通路，已保存的个人资料原样保留。Windows 文档使用 UTF-8 复读。未运行的检查均保留未勾选。

## 专项记录 · 2026-12-12

- 前置脚本成功定位 `specs/008-rebuild` 和 `tasks.md`。先加用例，旧实现执行 `node --experimental-strip-types --test tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs` 得到 14 项通过、3 项失败，缺失普通用户身份、权限边界和登录说明。实现后同命令 17/17 通过。使用锁定的 Supabase SSR 与 NextRequest/NextResponse，提供方网络用隔离响应。两位同名用户的不同 UUID 分别通过 17 组路由检查，11 个受限或未知端点的 GET、POST 均在代理拒绝。站主请求可进入原业务校验。
- `pnpm exec tsc --noEmit --pretty false --incremental false` 退出码 0。专项文件 `git diff --check` 无内容错误，Git 提示部分文件的工作副本将转为 CRLF。本轮未连接真实账号、生产认证、数据库或模型。跨用户业务请求的端到端结果由 04 和 T057 分别记录。
- `pnpm exec eslint app/auth/workspace lib/platform/supabase-auth.ts proxy.ts tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs tests/helpers/workspace-auth.mjs` 无报错。复核服务端准入，会员身份仅传至已审查路径，站主经原业务规则二次校验。公开开关须在配置正确站主 UUID 后启用，否则身份校验关闭。
- 用 `@playwright/cli 0.1.25` 在本地隔离静态页面检查实际认证处理器生成的两种 HTML。375×812、390×844、1440×900 各检查站主邮箱版和多用户版，6 组宽度溢出均为 0，会员入口下可点开密码表单，原模块与主题回跳均保留。截图位于 `work/v6identity/`。临时静态服务器缺少 favicon，控制台记录该文件 404。未在浏览器提交真实凭据。
