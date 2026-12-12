# 工作台与历史归档契约

本基线回溯到 `b169cf4`（2026-12-02）。目录中有六个活跃工作台和三个历史归档。模块 ID 同时用于首页深链接 `/?app=<id>`。更换主题保留同一个模块文档，离开时门户调用模块的离开守卫并处理待保存内容。[应用注册表](../../../lib/hub/catalog.ts) · [门户实现](../../../app/page.tsx) · [导航验收脚本](../../../tests/module-navigation.test.mjs)

**证据口径。** 下文的“既有规格”指已有模块说明或 V4 规范。“本轮回溯”指从页面、真实路由和持久层重建的接口说明。“历史回执”仅指当时实际记录的范围。本文编写时没有重跑业务测试、采集外部数据或调用模型。每节末尾列出的脚本供复验使用。[早期工作台规范目录](../../../docs/spec-plan-task/README.md) · [V4 规格](../../002-kinetic-spatial-ux-v4/spec.md) · [V4 验收记录](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md)

| 模块与入口 | 用户在这里保存什么 | 权威数据位置 |
| --- | --- | --- |
| `evopm-workbench` · `/m/evopm-workbench` | 反馈、需求、计划、审批、交付与效果记录 | 账号工作区快照、动作回执和分析租约 |
| `novel-studio` · `/apps/novel-studio/canvas.html` | 作品、章节、定稿、设定、审批与分支 | 账号小说原生档案，封面单独存为对象 |
| `zhiliu-radar` · `/m/zhiliu-radar` | 情报信源、报道与事件，以及个人收藏、反馈和简报 | 站点共享采集表和按账号筛选的个人表 |
| `zhizheng-research` · `/m/zhizheng-research` | 课题、论文、精读卡、证据、版本与原件 | 课题原生表、文件元数据与私有对象 |
| `agent-architecture-journey` · `/apps/agent-architecture-journey/index.html` | 学习笔记、掌握状态、示例轨迹和阅读位置 | 当前账号与模块的 Hub 键值存档 |
| `wandeng-evening` · `/m/wandeng-evening` | 对话、手账、明确确认的记忆和偏好 | 晚灯业务表，角色动效偏好另用 Hub 桥 |
| `roommate-housekeeper` · `/apps/roommate-housekeeper/index.html` | 各账号的演示家庭 | 原生家庭快照，当前角色另用 Hub 桥 |
| `aipm-studio-dk` · `/apps/aipm-studio-dk/index.html` | 产品判断、验证项目、反馈与决策 | 当前账号与模块的 Hub 键值存档 |
| `ai-dev-collaboration-workbench` · `/m/ai-dev-collaboration-workbench` | 旧协作画布、交付项目、事件、模型调用与管理员审计 | 原生协作表与交付表，旧浏览器键继续隔离 |

下文以模块能看到的逻辑绑定 `DB`、`BUCKET` 表述 SQL 与对象存储。部署适配层决定它们实际落在哪个物理服务。Hub 存档白名单中的模块 ID 只表示该模块可使用通用同步接口；小说档案、知证 PDF 和晚灯对话的实际存储见各模块说明。[数据适配层](../../../lib/platform/vercel-bindings.ts) · [白名单](../../../lib/hub/state-modules.ts) · [存储桥](../../../public/hub-storage.js) · [共享状态处理](../../../lib/hub/server.ts)

## SpecKit 研发工作台

**既有规格。** EvoPM 的产品、信号、问题簇、需求决策、审批与评估模型在整合后继续服务于新工作台。V4 用反馈、规范草案、实施计划、架构画布和交付核验五个阶段组织这些对象。画布节点可查看对应的证据和实体，并可切换列表。原 AI PM Studio 和研发协作仍可按原 ID 打开。[早期 EvoPM 规格](../../../docs/spec-plan-task/modules/evopm-workbench.md) · [迁移与表映射](../../../docs/product-migration.md) · [工作台与五阶段](../../../modules/evopm-workbench/app/page.tsx)

**本轮回溯。** `GET /api/m/evopm-workbench/workbench` 返回 `{state, revision, user, connections}`，新账号从空状态和版本 0 开始。浏览器把 `{revision, requestId, action:{type,…}}` 以同源 JSON POST 至同一路由。成功响应带更新快照及该动作的结果或提示。服务端用会话选取 `owner_id`，在同一 DB 批次中写快照与回执。相同 ID 和相同动作可读取原结果，新动作复用旧 ID 或基线落后返回 409。分析中的相同请求受租约保护。空体或动作不合法返回 400，超过 512 KiB 返回 413。审核、CI 结果、发布和效果观测各有字段；当前连接状态将 runner 和 GitHub 标为未连接，导出交接包不能证明代码已运行或部署。[HTTP 路由](../../../app/api/m/evopm-workbench/workbench/route.ts) · [动作与快照类型](../../../modules/evopm-workbench/lib/contracts.ts) · [领域转移](../../../modules/evopm-workbench/lib/domain.ts) · [连接状态](../../../modules/evopm-workbench/lib/providers.ts)

**验收。** 载入示例后，进入架构画布、选节点、放大、切到列表应看到同一批节点。写入侧可从同一版本打开两窗口，检查旧窗口不会覆盖审批或计划。V4 有画布操作的浏览器回执；旧迁移另记 EvoPM 的 33 项领域测试。库内可复验动作回执数据的迁移保护，但该脚本覆盖的是表迁移。[V4 回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review) · [迁移历史](../../../docs/product-migration.md#verification) · [迁移脚本测试](../../../lib/hub/migration.test.mjs)

## AI 小说工坊

**既有规格。** 主入口是三栏写作台，可从正文切换为六节点流程。侧栏还能进入资料、审阅、提示词与模型设置；`consistency.html` 有独立的领域操作，`index.html` 保留老作品与备份入口。旧规范把整套服务能力列在“画布”名下，本轮按当前调用者区分。主画布的续写和审阅先 POST `context`，再调用返回 JSON 的 `draft` 或 `review`。自动多幕创作另走流式接口。作者可先保存正文再定稿，未采纳的候选和已确认的事实有不同的生命周期。[既有规格](../../../docs/spec-plan-task/modules/novel-studio.md) · [主画布](../../../public/apps/novel-studio/canvas.js) · [领域操作页面](../../../public/apps/novel-studio/consistency.js) · [旧版导入与备份](../../../public/apps/novel-studio/app.js) · [开源工作流的历史对照](../../../docs/novel-workflow-comparison.md)

**本轮回溯。** 下表接口均以 `/api/m/novel-studio/` 为前缀。账号档案由服务端身份决定。使用 `inputFor` 的生成、模型预览等路由另查站点负责人，普通登录与模型授权应分别验收。[账号档案入口](../../../app/api/m/novel-studio/canon/route.ts) · [AI 请求权限和公开错误](../../../modules/novel-ai/route-support.ts)

| 路径与所属子系统 | 输入、输出、持久化与失败行为 |
| --- | --- |
| `GET/POST canon` · [novel-studio 领域](../../../modules/novel-studio/server/domain.mjs) | GET 读账号档案和版本。POST 传 `{commandId, expectedVersion, command}`，保存作品、场景、草稿、定稿版本、提案等。返回 `{version,state,receipt}`。同一已成功命令按回执重放；新操作在旧版本上提交会冲突。普通档案命令还受受控写入门限制。[命令存储](../../../modules/novel-studio/server/store.mjs) |
| `POST migrate-storage / restore-copy` · [存储适配器](../../../modules/novel-studio/server/d1-adapter.mjs) | 旧 `novel_canon_states` 行与扩容后的 `novel_archive_heads/chunks` 按账号读取。扩容用 `expectedVersion`，核对存储守卫并校验分块。恢复先提交 `action:preview`、备份、命令 ID 和目标版本，拿到摘要和哈希，再提交 `restore`。恢复会新增独立作品副本；原事实作为待审资料，历史审批、分支、时态事件、附件等列在省略清单。[迁移](../../../app/api/m/novel-studio/migrate-storage/route.ts) · [恢复清单与实现](../../../modules/novel-studio/server/restore-copy.mjs) |
| `POST context / draft / review`，`POST analyze / generate` · [novel-ai 上下文](../../../modules/novel-ai/context.mjs) | 上下文把作品、正式版本、时间、视角、选中事实和写作约束编译为消息，返回选入／排除依据及 `previewHash`。续写或审阅会重编译、核对档案和连接版本。前者给候选正文，后者给结构化问题供作者处理。另有单独的事实提取／检查与兼容生成入口，各有自己的请求校验。单次场景分析不能证明全书语义一致。[续写](../../../app/api/m/novel-studio/draft/route.ts) · [审阅](../../../app/api/m/novel-studio/review/route.ts) · [提取与分析](../../../app/api/m/novel-studio/analyze/route.ts) · [兼容生成](../../../app/api/m/novel-studio/generate/route.ts) |
| `POST plan-preview / plan / auto-preview / auto-run` · [novel-orchestration](../../../modules/novel-orchestration/auto-run.mjs) | 规划预览和连续写作预览返回将使用的输入和哈希。规划运行核对哈希后生成计划。连续写作按创意或已有场景组织起草、提取、检查，响应是 `text/event-stream`，包含阶段结果，也可能发出模型切换或错误。输入、模型、连接或档案变化要求重新预览。流中断可能已有费用，页面不应自动重跑整次生成。大纲和计划修订可追到独立实现。[大纲](../../../modules/novel-orchestration/book-outline.mjs) · [修订](../../../modules/novel-orchestration/plan-revision.mjs) · [预览](../../../app/api/m/novel-studio/auto-preview/route.ts) · [流式路由](../../../app/api/m/novel-studio/auto-run/route.ts) |
| `POST guarded-approval / guarded-change` · [novel-approval 规格](../../../modules/novel-approval/README.md) | 使用相同命令信封，依次 `prepare → approve → commit`。服务端保存提案／报告哈希及版本，作者填写未验证语义项的确认理由；提交前重新核对证据、报告与基线。事实批准和最终入档是两个动作。变更端另支持受控时态转移、知情、话语与修订合并。旧请求可按已存在回执重放。[事实服务](../../../modules/novel-approval/service.mjs) · [变更服务](../../../modules/novel-approval/change-service.mjs) |
| `POST temporal`，`GET retcon?projectId=&branchId=` · [时态投影](../../../modules/novel-studio/temporal.mjs) 与 [novel-retcon](../../../modules/novel-retcon/branch.mjs) | 前者从服务器档案按故事时间和全知／有限视角读事实、知情及话语投影；后者返回档案版本与分支报告。修订前保存目标场景版本，合并进入受控变更路径，重验原基线与分支头。[时间查询](../../../app/api/m/novel-studio/temporal/route.ts) · [分支查询](../../../app/api/m/novel-studio/retcon/route.ts) |
| `GET/POST model-status / model-preference`，`POST model-connection`，`GET models` · [novel-ai 模型连接](../../../modules/novel-ai/key-preference.ts) | 来源标识、来源修订号、账户默认模型是可区分的状态。连接测试先检查模型元数据，成功后才切换；默认模型修改核对版本。密钥由服务端绑定提供。可列出模型与真实写作能力应分别验证，实际文本运行有模型选择与切换规则。[连接测试](../../../app/api/m/novel-studio/model-connection/route.ts) · [模型偏好](../../../app/api/m/novel-studio/model-preference/route.ts) · [发现](../../../app/api/m/novel-studio/models/route.ts) · [回退](../../../modules/novel-ai/fallback-service.mjs) |
| `GET/PUT/POST cover?project=<id>` · [novel-cover](../../../modules/novel-cover/core.mjs) | 按账号和作品选择私有对象。GET 支持元数据与图片，PUT 校验 PNG/JPEG、6 MiB 上限及 `X-Cover-Version`。POST 按模型与提示生成候选 JPEG；保存是独立的版本化 PUT。[封面路由](../../../app/api/m/novel-studio/cover/route.ts) · [图片交互](../../../public/apps/novel-studio/cover.js) |

**验收。** 正常入口应能新建、写入并重读正文，取消离开时保留输入，流程图六节点可选。服务端分别复验陈旧版本、重复命令、预览哈希变化、旧来源证据、审批与恢复副本。V4 Chrome 验收记录了正文往返、退出保护和六节点缩放。五组较早小说 UI 测试在原版与 V4 对照均为 7 项通过、47 项失败，不能将相关用例计为通过。[历史差分](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-regression-scope-and-ui-corrections)

| 复验范围 | 对应脚本 |
| --- | --- |
| 旧档案、命令与恢复 | [SQLite CAS](../../../tests/novel-sqlite-acceptance.test.mjs) · [扩容](../../../tests/novel-expanded-storage.test.mjs) · [副本恢复](../../../tests/novel-restore-copy.test.mjs) |
| 创作、资料与编排 | [写作工作流](../../../tests/novel-writing-workflow-acceptance.test.mjs) · [上下文](../../../tests/novel-context-acceptance.test.mjs) · [分幕运行](../../../tests/novel-auto-run.test.mjs) · [整书修订](../../../tests/novel-book-revision.test.mjs) · [DOCX 导入](../../../tests/novel-docx.test.mjs) · [提示词库](../../../tests/novel-prompt-library.test.mjs) |
| 权限、时态和来源 | [事实批准](../../../tests/novel-approval.test.mjs) · [独立变更](../../../tests/novel-guarded-change-independent.test.mjs) · [时态](../../../tests/novel-temporal.test.mjs) · [分支](../../../tests/novel-retcon.test.mjs) |
| 外部服务和替代路径 | [模型连接](../../../tests/novel-connection.test.mjs) · [模型回退](../../../tests/novel-model-fallback.test.mjs) · [封面](../../../tests/novel-cover.test.mjs) |

## 知流

**既有规格。** 知流采集信息源、整理报道和事件，按阅读偏好组织今日精选、全部情报、收藏和简报。信源、报道、事件、采集轮次和模型摘要是共享资料；个人阅读反馈、偏好与简报带 `owner`。访问者的收藏不会改变他人的阅读进度。编辑共享事件会影响其他有权访问该站点的人。[早期规格](../../../docs/spec-plan-task/modules/zhiliu-radar.md) · [迁移和共享数据边界](../../../docs/research-migration.md) · [实际页面](../../../modules/zhiliu-radar/app/home.tsx)

**本轮回溯。** `GET /api/m/zhiliu-radar/radar` 仅对登录者返回事件、来源、运行、反馈、偏好、简报、模型与调度状态。POST 接受同源 JSON `{action,requestId,…}`，支持初始化／采集、信源增测与切换、事件拆并与编辑、阅读反馈、简报和摘要。幂等键含账号、动作和请求 ID，重复的在途请求返回 409，完成后复用原响应。来源为 RSS、JSON 或网页，服务端校验 URL、处理归一化和重复报道。采集轮次与模型调用使用各自锁，失败和部分完成可从运行记录回查。[主接口](../../../modules/zhiliu-radar/app/api/radar/route.ts) · [采集和快照](../../../modules/zhiliu-radar/lib/server.ts) · [抓取边界](../../../modules/zhiliu-radar/lib/ingest.ts) · [表映射](../../../modules/zhiliu-radar/table-map.json)

独立 `POST /api/m/zhiliu-radar/service` 要求登录、同源，识别 `update / catalog-import / status / schedule-status`。状态字段记录外部调度是否已接入；该路由自身不会定时运行。主接口的 `requestId` 契约不要套到此接口。[服务入口](../../../modules/zhiliu-radar/app/api/service/route.ts)

**验收。** 无数据时应有初始化动作。已有事件可打开来源抽屉，个人收藏可从收藏夹找回。历史 V4 使用本地合成事件验证阅读抽屉；旧迁移记有表结构与 SQL 检查。公网全量采集、现网调度和模型摘要成功率需要独立运行证据。[历史浏览器回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review) · [含信源唯一键回滚的迁移测试](../../../lib/hub/migration.test.mjs)

## 知证

**既有规格。** 研究者维护课题和文献库，导入 PDF、整理论文摘录、分析证据与复刻记录。当前入口提供选题检索、文献精读、证据矩阵与成稿三步。示例课题供体验；持久课题绑定账号，精读字段、标签和页码写入该课题的研究状态。[早期规格](../../../docs/spec-plan-task/modules/zhizheng-research.md) · [当前工作台](../../../modules/zhizheng-research/app/workbench.tsx) · [状态模式](../../../modules/zhizheng-research/lib/study-schema.ts)

**本轮回溯。** 前缀为 `/api/m/zhizheng-research/`。项目、文件和模型用量按服务端身份过滤。[身份、归属与失败响应](../../../modules/zhizheng-research/lib/server.ts) · [迁移表映射](../../../modules/zhizheng-research/table-map.json)

| 入口 | 请求、产物与失败行为 |
| --- | --- |
| [workspace](../../../modules/zhizheng-research/app/api/workspace/route.ts) | GET 列当前账号课题；带 `id` 返回 `project,files,versions`。POST 支持 `create(requestId,…)`、`save(id,revision,state)`、`restore(id,revision,version)`。创建使用 UUID，已有项目取回时再次核对归属。保存和恢复校验实体 ID、文件归属和版本，在 DB 批次中保存旧快照并推进版本；陈旧版本 409，用户可先导出草稿再合并。 |
| [search](../../../modules/zhizheng-research/app/api/search/route.ts) | GET `?q=题名或DOI`，返回含来源、作者、题名、DOI 和摘要的规范化 Crossref 元数据；未找到 DOI 或上游故障有显式错误，可转手工录入或文件导入。 |
| [files](../../../modules/zhizheng-research/app/api/files/route.ts) | POST multipart 表单，传课题、文件、种类 `pdf/result/log` 及 PDF 页数等。最多 15 MiB，按账号、项目、哈希和类型去重。私有对象保存原件，DB 保存元数据。GET `?id=` 校验归属后返回字节。需分别确认文件行和原件可读，元数据迁移不等同于原件搬迁。 |
| [ai](../../../modules/zhizheng-research/app/api/ai/route.ts) | GET 查配置及课题最近成功结果。POST 需拥有该课题，提供文本、任务和 `consent:true`；按请求记录调用状态、模型与用量。未配置返回 503。OCR、runner、Zotero 在当前能力响应中显示未接入。 |

**验收。** 正式课题内添加论文、写精读标签后刷新应读回内容。跨账号读取项目或附件应拒绝；陈旧修订号不能覆盖新稿。V4 记录了正式课题标签的浏览器回读，早期迁移记有数据库表和查询检查；两者均不足以证明当前第三方搜索、文件迁移或付费研究任务可用。[V4 研究工作台回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review) · [旧迁移检查](../../../docs/research-migration.md#验证)

## Agent 架构实验室

**既有规格。** 本地教材按阶段组织概念、代码与阅读位置。V4 首页增加可选的流程节点、推演步骤和示例负载，`stage/01`、`stage/02`、架构图与代码索引仍有独立入口。[早期规格](../../../docs/spec-plan-task/modules/agent-architecture-journey.md) · [流程与交互](../../../public/apps/agent-architecture-journey/index.html) · [工具阶段](../../../public/apps/agent-architecture-journey/stage/01/index.html) · [记忆阶段](../../../public/apps/agent-architecture-journey/stage/02/index.html)

**本轮回溯。** 首页把 `activeModuleId, mastered, notes, scenario, traceIndex` 写入 `dk_agent_lab_v3_state`。原教材用 `agent-reading-position` 保存路径、滚动位置和时间，代码由同源静态文件加载，失败可重开或手动选取。Hub 桥层将键值按账号／模块读写 `GET/PUT /api/hub/state/agent-architecture-journey`。示例轨迹中展示的工具调用与响应是教学数据，点“运行一步”推进页面状态。[教材脚本](../../../public/apps/agent-architecture-journey/assets/notes.js) · [代码索引](../../../public/apps/agent-architecture-journey/assets/code-index.json) · [存储桥](../../../public/hub-storage.js)

**验收。** 检查节点与单步轨迹联动、阶段教材与代码链接可达、笔记和阅读位置跨刷新保留。V4 记录了图和单步控制；原教材链接与桥冲突／离线另有脚本。[V4 回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review) · [教材与隔离存储测试](../../../tests/personal-storage.test.mjs) · [存储桥测试](../../../tests/storage-bridge.test.mjs)

## 晚灯

**既有规格。** 用户可进行晚间对话、写手账、确认或撤回记忆、暂停历史和导出个人资料。聊天、消息、手账、记忆、抑制记录、服务偏好和运行由原生表按 `owner` 管理。角色动画开关 `wandeng-visual-motion` 通过外层 Hub 桥同步。[既有规格](../../../docs/spec-plan-task/modules/wandeng-evening.md) · [账号与原表映射](../../../docs/personal-migration.md) · [模块宿主](../../../app/m/wandeng-evening/page.tsx) · [业务服务](../../../modules/wandeng-evening/lib/service.ts)

**本轮回溯。** `GET /api/m/wandeng-evening/state` 读取账号视图，`?export=1` 提供个人导出。POST `action` 处理设置、手账增删、记忆确认与删除、对话删除、取消运行等。POST `chat` 接收模式、输入、临时会话、历史和 `requestId`，按 SSE 输出 `meta/delta/done/error`。模型未配置返回 503，缺少同意返回 403，同一请求或并行忙碌返回 409。临时对话或暂停历史时由请求携带临时上下文，不读取已确认记忆，不持久保存对话正文；短期运行记录仍用于去重。长期对话的记忆上下文受偏好、确认状态与归属限制。[状态入口](../../../modules/wandeng-evening/app/api/state/route.ts) · [操作入口](../../../modules/wandeng-evening/app/api/action/route.ts) · [流式入口](../../../modules/wandeng-evening/app/api/chat/route.ts) · [上下文](../../../modules/wandeng-evening/lib/context.ts)

**验收。** 使用两个测试账号分别写入手账并检查隔离；对话另测未配置、拒绝授权、取消、正常和临时模式。历史 V4 对登录首屏与控制台有记录，未调用付费模型。[存储隔离测试](../../../tests/personal-storage.test.mjs) · [历史浏览器回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review)

## 三个历史归档

三项默认在首页归档区折叠，旧 `?app=<id>` 深链接与业务入口保留。目录中的“已并入”标记描述产品入口演进；原存档仍按下表归属，不能据该标记把旧快照覆盖进 SpecKit。[归档目录实现](../../../components/HubLaunchpad.tsx) · [产品迁移与历史存储](../../../docs/product-migration.md) · [归档入口及返回的历史回执](../../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review)

| 归档与既有规格 | 本轮回溯的产品、接口与数据边界 | 验收定位 |
| --- | --- | --- |
| **同住** · [早期规格](../../../docs/spec-plan-task/modules/roommate-housekeeper.md) | 合租演示家庭含账单与结算、家务、库存、公约、维修和搬离计划。`GET /api/m/roommate-housekeeper/state` 取 `{state,version}`。同源 `POST action` 传 `{requestId,version,actor,action,data}`；`POST reset` 重建当前演示空间。`actor` 是演示角色，服务端以认证账号作家庭行主键。最近 80 个请求 ID 用于去重；陈旧版本返回 409。旧匿名 Cookie 家庭不能自动映到任意账号。 | [业务 Worker](../../../modules/roommate-housekeeper/src/worker.mjs) · [家庭领域](../../../modules/roommate-housekeeper/src/product.mjs) · [账号与浏览器桥测试](../../../tests/personal-storage.test.mjs) · [迁移约束](../../../docs/personal-migration.md) |
| **AI PM Studio** · [早期规格](../../../docs/spec-plan-task/modules/aipm-studio-dk.md) | 以预设产品方法组织项目、判断、证据、验证和决策，可导出、恢复项目。静态页面等待 Hub 桥恢复后才读取 `aipm-studio.v1`。偏好和项目沿 `GET/PUT /api/hub/state/aipm-studio-dk` 带账号与版本同步；更新入队时界面应区分待保存和已确认。页面上的预置参考问题无需实时模型。 | [项目状态与备份](../../../public/apps/aipm-studio-dk/app.js) · [验证模型](../../../public/apps/aipm-studio-dk/validation-model.js) · [启动与状态标签测试](../../../tests/aipm-storage.test.mjs) · [旧存档迁移](../../../docs/aipm-migration.md) |
| **AI 研发协作** · [早期规格](../../../docs/spec-plan-task/modules/ai-dev-collaboration-workbench.md) | 保留协作画布、`/m/ai-dev-collaboration-workbench/delivery` 交付子页和管理员审计。适配器用服务器身份替换请求身份头，再分发给原 Worker。`/api/m/ai-dev-collaboration-workbench/workspace` 的 GET 返回 `{data,revision}`，PUT 校验同源及版本。交付项目、事件、模型调用独立按 owner 保存；变更携带 `operation_id`，事件和交付包可读取、导出。管理员查询由原生权限和审计约束。旧浏览器键 `adc-language`、`adc-projects-v2` 与正式业务表分别处理。 | [分发适配](../../../modules/ai-dev-collaboration-workbench/dispatch.ts) · [工作区与管理员权限](../../../modules/ai-dev-collaboration-workbench/server/worker.mjs) · [交付接口](../../../modules/ai-dev-collaboration-workbench/server/delivery-api.mjs) · [账号同步](../../../modules/ai-dev-collaboration-workbench/tests/account-sync.test.mjs) · [交付](../../../modules/ai-dev-collaboration-workbench/tests/delivery.test.mjs) · [管理员审计](../../../modules/ai-dev-collaboration-workbench/tests/admin.test.mjs) |

**本轮文档验收。** 核对六个活跃入口和三个归档标识、小说二十一个原生路由及六个 `modules/novel-*` 子系统，逐条检查本文本地链接目标。变更范围为本契约。各业务用例仍按对应回执和脚本分别追踪。
