# 账号、数据、服务与托管契约

本文于 2026-12-02 从 `b169cf4` 的源代码回溯补录。范围包括用户从首页和直接 URL 进入的服务，以及构建、迁移和管理员入口。以下“现行”指该提交的实现。2026 年 10 月迁移报告与后续 V4 验收各自有时间和覆盖范围。本次只核对源码、路由、测试定义和这些记录，未执行线上部署、私有数据读取或跨库迁移。[历史统一方案](../../../docs/unification.md) · [10 月迁移](../../../docs/migration-2026-10-23.md) · [10 月核验](../../../docs/verification-2026-10-24.md) · [V4 测试记录](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md)

## 谁决定账号和数据归属

| 入口 | 身份来源与行为 | 源码 |
|---|---|---|
| Sites 平台、门户会话 | 托管平台注入已认证的身份标头。门户要求同时有用户 ID 与邮箱。`GET /api/hub/session` 对游客返回 `authenticated:false`。私有操作从请求取 owner。客户端可选的 `X-Hub-User-Id` 只用于发现账号切换，若与当前会话不符则返回 401。 | [会话](../../../app/api/hub/session/route.ts) · [统一身份与同源检查](../../../lib/hub/server.ts) · [原生页面身份](../../../app/chatgpt-auth.ts) |
| Vercel 的登录和退出 | 保留 `/signin-with-chatgpt`、`/signout-with-chatgpt` 兼容 URL，由 `/auth/workspace` 处理。代理在受保护的动态请求上清除外部身份标头，用 Supabase 的 `getUser()` 验证 Cookie，会话属于配置的、已确认的负责人账号后才注入可信身份。登录表单检查来源和站内返回路径。 | [重写](../../../next.config.ts) · [代理](../../../proxy.ts) · [登录路由](../../../app/auth/workspace/route.ts) · [Cookie 和负责人判断](../../../lib/platform/supabase-auth.ts) |
| 本地开发 | Vite 的开发中间件提供本地模拟身份；构建及托管使用各自的信任入口。本地模拟账号只能证明该环境行为。 | [开发中间件](../../../scripts/vite/sites-vite-plugin.ts) · [Vite 配置](../../../vite.config.ts) |

门户 `app/page.tsx` 编排账号、当前应用、主题、收藏、最近使用和导入。四种外观与命令面板都从同一注册表导航。切换主题保留同一个 iframe；换模块、返回或离开站点要先处理当前模块未保存的数据。小说历史页面发给父窗口的菜单、返回消息还须匹配当前应用 ID、同源地址和当前 iframe 窗口。[门户](../../../app/page.tsx) · [目录](../../../lib/hub/catalog.ts) · [消息契约](../../../lib/hub/module-navigation.ts) · [导航测试](../../../tests/module-navigation.test.mjs)

## 账号数据、私有文件与恢复边界

| 操作 | 输入、输出和冲突处理 | 可核对的实现 |
|---|---|---|
| 当前存档、版本和历史 | `GET /api/hub/state/{moduleId}` 返回 `{values,revision,updatedAt}`。`?history=1` 列出最近最多 20 个历史版本；`?revision=N` 取指定快照。`PUT` 接受字符串键值的 `values` 和 `expectedRevision`。同源、owner、模块白名单均由服务端检查。单模块至多 200 键、单值 512 KiB、合计 2 MiB。当前行按 `(owner_id,module_id)` 隔离，条件写入与历史归档在同批执行，过期版本返回 409 和当前快照。 | [状态路由](../../../app/api/hub/state/%5BmoduleId%5D/route.ts) · [持久化与版本](../../../lib/hub/server.ts) · [表结构](../../../db/schema.ts) · [行为测试](../../../lib/hub/server.test.mjs) |
| 内部状态与游戏接口 | 17 个目录项中有 16 个接受统一存档，加上 `hub-preferences` 与 `hub-workspace-calendar` 共 18 个白名单 ID。七款单人游戏的 `/api/games/{gameId}/state` 与原状态 API 读写同一快照；校园的房间、玩家与实时动作有独立 API。日历的一项编辑使用 `PATCH /api/hub/calendar`，上传稳定 ID、操作及预期版本，复用统一状态历史，支持跨月移动和回执丢失后重试。 | [可写 ID](../../../lib/hub/state-modules.ts) · [游戏路由](../../../app/api/games/%5BgameId%5D/state/route.ts) · [校园服务](../../../lib/campus/server.ts) · [日历契约](../../002-kinetic-spatial-ux-v4/contracts/calendar.md) |
| iframe 和浏览器存储桥 | 接入 `hub-storage.js` 的旧模块把浏览器存档键同步到当前账号和模块，保留待同步数据和冲突时的恢复副本。门户按模块区分存储桥与原生保存，识别加载中、已保存、待同步、冲突和登录状态；桥的 flush 或原生 `HubBeforeLeave` 失败时应保留页面，导航取消可撤销一次性离开许可。 | [存储桥](../../../public/hub-storage.js) · [存储面板与离开协调](../../../lib/hub/storage-panel.ts) · [面板历史说明](../../../docs/storage-panel.md) · [存储桥测试](../../../tests/storage-bridge.test.mjs) |
| 门户文件 | `GET /api/hub/files` 可按模块筛选，最多返回 200 项与 `hasMore`。`POST` 收 `multipart/form-data` 的 `moduleId` 和非空 `file`，单文件上限 25 MiB。私有元数据进 `hub_files`、字节进对象存储；元数据写失败会尝试清理已上传对象。`GET/DELETE /api/hub/files/{id}` 先以 ID 与当前 owner 查元数据，跨账号或不存在返回 404。下载强制附件。删除先删对象再删元数据，两个系统没有共同事务。 | [列表、上传](../../../app/api/hub/files/route.ts) · [下载、删除](../../../app/api/hub/files/%5Bid%5D/route.ts) · [服务](../../../lib/hub/server.ts) |
| 当前账号 JSON 备份 | `GET /api/hub/export` 下载 `dingkang-hub-state-backup` v1，`modules[]` 含 ID、当前 `values`、版本和更新时间。备份范围是白名单内的当前状态。历史、对象字节和模块原生业务表各有自己的所有者及恢复路径。导入界面支持文件、粘贴、旧游戏转换，最多 34 MiB；预览冻结目标版本、保留未被导入覆盖的键。确认后逐模块 `POST /api/hub/import`，使用目的端版本。中途失败保留已成功项，须重新读取剩余目标；日历若已导入会刷新已提交数据并保留当前草稿。 | [导出](../../../app/api/hub/export/route.ts) · [导入](../../../app/api/hub/import/route.ts) · [预览](../../../lib/hub/backup-preview.ts) · [原格式映射](../../../lib/hub/legacy-import.ts) · [导入编排](../../../app/page.tsx) · [预览测试](../../../tests/backup-preview.test.mjs) |

已登录的 `GET /api/hub/health` 分别探测状态表读取和对象存储的 `head`；返回两项就绪状态，任一不可用则为 503。这项探测没有检查模型供应商、模块原生表，也没有执行上传。[健康探测](../../../app/api/hub/health/route.ts)

## 访客反馈与负责人审阅

1. `/feedback` 接受游客与已登录用户反馈，门户入口保留来源。`POST /api/hub/feedback` 要求同源 JSON，限制正文大小、字段及频率。成功返回回执；相同请求 ID 与相同内容可安全重试，已用 ID 匹配其他内容返回 409，触发频率限制返回 429。新记录从 `pending_review`、版本 1 开始。[反馈入口](../../../components/FeedbackEntry.tsx) · [提交页面](../../../app/feedback/page.tsx) · [处理器](../../../lib/feedback/server.ts)
2. `GET /api/hub/feedback/session` 提供参与者的身份状态。`/feedback/review` 调用 `GET /api/hub/feedback/review` 作筛选，`GET /api/hub/feedback/review/approved` 筛出批准项；两者限经过服务端校验的负责人访问。`POST /api/hub/feedback/review` 携带 ID、决定、说明与 `expectedVersion`，原子更新当前状态并写入 `hub_feedback_reviews`，并发失配返回 409。处理器支持 `approved`、`rejected` 和 `needs_evidence`。[审阅页面](../../../app/feedback/review/page.tsx) · [反馈表](../../../lib/feedback/schema.ts) · [API 契约测试](../../../tests/feedback-api.test.mjs)
3. 历史日报约定在 ChatGPT 汇总前一个完整北京时间自然日。访客内容、联系人和路径作为数据处理；日报可归类、建议，正式开发前须重读当前状态、版本及批准范围。审阅接口返回 `developmentStarted:false`，部署与向提交人联系另有授权边界。[日报约定](../../../docs/feedback-daily.md) · [仓库协作规则](../../../AGENTS.md)

## 目录之外的业务入口及模型服务

| 服务和 URL | 已接线的职责与限制 | 来源 |
|---|---|---|
| 知流 `/api/m/zhiliu-radar/{radar,service}` | 前台与采集服务分开。`service` 的同源已认证 POST 接受更新、导入源目录、查询状态、登记调度状态。登记状态是数据库记录，源码未以此证明存在外部定时任务；单独的服务 bearer 不能代替平台访客身份。 | [采集派发](../../../modules/zhiliu-radar/app/api/service/route.ts) · [前台](../../../modules/zhiliu-radar/app/api/radar/route.ts) |
| 知证 `/api/m/zhizheng-research/{workspace,search,files,ai}` | 课题、资料检索、项目私有附件与 AI 分析按原生服务分工。AI 请求须同源、校验课题归属、显式同意；供应商未配置返回 503，阅读整理仍可用。状态中的 OCR、runner、Zotero 显式为未接入。 | [研究 API](../../../modules/zhizheng-research/app/api) · [归属检查](../../../modules/zhizheng-research/lib/server.ts) · [历史迁入说明](../../../docs/research-migration.md) |
| 晚灯 `/api/m/wandeng-evening/{state,chat,action}` | 原生状态、动作与流式对话为不同请求。模型状态区分“已配置待实测”和“未连接”；对话通过服务端供应商模块流式获取。 | [路由](../../../app/api/m/wandeng-evening) · [运行时](../../../modules/wandeng-evening/lib/runtime.ts) · [对话供应商](../../../modules/wandeng-evening/lib/provider.ts) |
| SpecKit 研发工作台 `/api/m/evopm-workbench/workbench` | 证据分析可配置独立分析引擎或兼容模型。服务端限制超时和响应大小，结果还须通过领域校验；当前 provider 状态将 runner、GitHub 集成置为未连接。另存的 AI PM 静态工作室可让用户复制任务到 ChatGPT。 | [工作台入口](../../../app/api/m/evopm-workbench/workbench/route.ts) · [引擎适配](../../../modules/evopm-workbench/lib/providers.ts) · [AI PM 的手动交接](../../../public/apps/aipm-studio-dk/validation-ui.js) |
| 小说工坊 `/api/m/novel-studio/*` | 写作画布、模型设置、提示词库及一致性等页面共用工坊。服务端包括作品正典、草稿、计划、生成、上下文/时间线、审校、封面、回溯、受控变更和批准、自动运行、旧存储迁移及恢复副本。模型连接探测只访问元数据，管理连接需站点负责人身份；模型选择、连接状态、生成结果分别维护。原生 SQL 存储和模型调用的边界独立于门户备份。 | [全部服务路由](../../../app/api/m/novel-studio) · [工作室页面](../../../public/apps/novel-studio) · [正典存储](../../../modules/novel-studio/server/store.mjs) · [模型策略](../../../modules/novel-ai/provider-policy.mjs) · [自动编排](../../../modules/novel-orchestration/auto-run.mjs) · [恢复与备份测试](../../../tests/novel-backup-security.test.mjs) |
| 原 AI 研发协作工作台与同住服务 | `/m/ai-dev-collaboration-workbench/*` 和 `/api/m/ai-dev-collaboration-workbench/*` 都保留派发；协作、交付、验收和管理员页各有职责。`/admin` 要模块管理员身份，可只读查看保存项目，访问留痕。打得开静态页面不能授予管理员 API 权限。同住虽标记归档，原 Worker 逻辑仍由 `/api/m/roommate-housekeeper/*` 调用。 | [协作 Worker](../../../modules/ai-dev-collaboration-workbench/server/worker.mjs) · [交付服务](../../../modules/ai-dev-collaboration-workbench/server/delivery-api.mjs) · [管理员测试](../../../modules/ai-dev-collaboration-workbench/tests/admin.test.mjs) · [同住 Worker](../../../modules/roommate-housekeeper/src/worker.mjs) |
| 校园、多入口内容与示例 | `/api/campus/*` 与 `/api/games/jlu-campus/*` 共用校园服务。校园的官方资料核对页、规划页，Agent 架构教学分章，星屿署名页与街机子游戏均是已有模块的子入口。仓库另有 D1 笔记示例，位于 `examples/d1`，正式路由由根 `app` 目录注册。 | [校园协议](../../../lib/campus/protocol.ts) · [校园资料页](../../../public/apps/jlu-campus/official-data-review.html) · [架构教学](../../../public/apps/agent-architecture-journey/architecture/index.html) · [星屿署名](../../../public/apps/starfall-creature-isles/credits.html) · [街机子入口](../../../public/apps/pocket-arcade-ten/rogue/index.html) · [D1 示例](../../../examples/d1/app/api/notes/route.ts) |

## 构建、资源和跨平台迁移

| 层次 | 现行契约与失败边界 | 复查入口 |
|---|---|---|
| Sites 与开发预览 | 使用锁文件和项目脚本启动 Vinext/Vite、Cloudflare Worker；业务层消费 `DB`（D1）和 `BUCKET`（R2）。Worker 为其余路由将连接器能力放入当前请求上下文；开发预览可借助辅助服务模拟，设 60 秒上下文时限。生产能力来自宿主实际授予的绑定，存在适配层不能证明某个连接器已获授权。 | [锁文件](../../../pnpm-lock.yaml) · [框架入口](../../../scripts/run-framework.mjs) · [Sites 配置](../../../.openai/hosting.json) · [Worker](../../../worker/index.ts) · [连接器契约](../../../lib/connector-contract.mts) · [预览适配](../../../scripts/connector-preview) |
| Vercel 与 Supabase | `pnpm build:vercel` 先还原资源，再以专用目标运行 Next.js webpack 构建。同一组业务路由通过服务端 alias 取得 `DB` 与 `BUCKET`。Postgres 适配层处理 D1 形式的预处理语句、批处理和部分 SQLite 语法；对象适配层使用 Supabase Storage。缺少目标配置时绑定不可用。两个目标有各自部署和数据库，修改源码或构建通过均不代表另一托管的数据已经迁移。 | [Vercel 配置](../../../vercel.json) · [构建脚本](../../../scripts/build-vercel.mjs) · [服务绑定](../../../lib/platform/vercel-bindings.ts) · [数据库适配](../../../lib/platform/postgres-binding.ts) · [SQL 转译](../../../lib/platform/sqlite-query.ts) · [对象适配](../../../lib/platform/supabase-storage.ts) |
| 结构演进 | `db/schema.ts` 汇总统一、反馈、校园及模块表。Drizzle 日志记录该基线的 `0000` 至 `0008` 迁移；Postgres 建表语句可以由迁移脚本转换。可以复核目标需要的结构，实际数据库采用到哪一步须单独验明。 | [当前结构](../../../db/schema.ts) · [迁移顺序](../../../drizzle/meta/_journal.json) · [Postgres 结构生成](../../../scripts/render-postgres-schema.mjs) |
| 私有业务数据迁移 | 临时 `/api/hub/admin-import` 要求配置并核验专用迁移令牌。GET 返回允许的 33 个原生业务表及计数；POST 采用 `sourceProjectId`、带前缀的表名和完整类型化行，每次最多 100 行、2 MiB。同主键同内容跳过，同主键不同内容在写入前返回 409，事务内约束冲突回滚。仅原 AI 协作工作台有受保护的“空工作区恢复”例外，精确匹配旧行、同事务备份并递增版本。统一状态、文件及对象字节走各自路径；账号间无通用映射。 | [管理路由](../../../app/api/hub/admin-import/route.ts) · [处理器](../../../lib/hub/migration.ts) · [表清单](../../../lib/hub/migration-manifest.ts) · [操作说明](../../../docs/admin-migration-import.md) · [迁移测试](../../../lib/hub/migration.test.mjs) |
| 大型静态资源 | 可再分发的项目资源按清单保存为仓库分片。`pnpm assets:restore` 离线拼装并校验哈希，遇到不同本地文件即停止；有意修改源资源后，`pnpm assets:pack` 重新生成分片和清单。大型原件按仓库规则忽略。用户存档、私有上传与真实迁移回执不属于可打包资产。 | [清单](../../../asset-pack/manifest.json) · [还原与打包](../../../scripts/asset-pack.mjs) · [测试](../../../tests/asset-pack.test.mjs) |

## 回归时可复用的观察点

- 使用两个隔离测试账号确认文件与状态按 owner 分开，再使用过期版本提交，核对 409、历史快照和草稿留存。切换主题、切出 iframe、断网恢复分别观察当前模块、待同步标志和重试结果。[存储面板测试](../../../tests/storage-panel.test.mjs) · [账号存档测试](../../../lib/hub/server.test.mjs) · [日历测试](../../../tests/workspace-calendar.test.mjs)
- 用合成反馈核对重复提交、频率限制、非负责人读取与两次并发审阅；用合成迁移行核对重复导入和事务回滚。负责人审阅、协作工作台管理员和临时迁移令牌分别验证。[反馈测试](../../../tests/feedback-api.test.mjs) · [管理员测试](../../../modules/ai-dev-collaboration-workbench/tests/admin.test.mjs) · [迁移测试](../../../lib/hub/migration.test.mjs)
- 对两个目标分别记录资源还原、构建、登录来源、数据库和对象存储可用性。模型未配、已配置、命令成功产生结果分别取证。既有 V4 记录只覆盖其中列出的日期、环境和场景。[模型连接错误用例](../../../tests/novel-connection-errors.test.mjs) · [既有验证记录](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md)
