# 004 回归诊断记录

**2026-12-02，北京时间，Windows，Node.js v22.14.0。** 在项目根目录、提交 `b169cf42a4cbe6a2e276d1b6e1397cf96a88805a` 使用发行时命令。动作仅为读取和诊断，生产代码和仓库测试文件均未改动。

```powershell
$files = @(rg --files tests lib/hub modules | Where-Object { $_ -match '\.test\.mjs$' })
node --experimental-strip-types --test --test-concurrency=3 @files
```

| 运行 | 测试数 | 通过 | 失败 | 说明 |
| --- | ---: | ---: | ---: | --- |
| V4 之前的 `4a2f20d`，历史 TAP | 650 | 583 | 67 | 66 个现存失败名都在其中，多出的旧失败是 `all catalog modules can round-trip in one unified backup`。 |
| V4 发布候选，历史 TAP | 664 | 598 | 66 | [正式仓库记录](../002-kinetic-spatial-ux-v4/TEST-RECORD.md#joint-sign-off)。 |
| 本次全量，退出码 1 | 664 | 598 | 66 | 84 个文件，0 跳过、取消或待办，10.19 秒。与发行 TAP 双向比较，失败名称、频数和源码位置完全一致。 |

原始 TAP 和诊断中间产物保存在本机被 Git 忽略的目录。新检出可按上方命令重现；下方逐项表保存在仓库中。[文件清单](../../.sites-runtime/004-regression-recovery-20261202/files.txt) · [本次 TAP](../../.sites-runtime/004-regression-recovery-20261202/current.tap) · [V4 发行 TAP](../../.sites-runtime/v4-acceptance-20261202/approved.tap) · [发布前 TAP](../../.sites-runtime/v4-acceptance-20261202/base.tap) · [机器比对](../../.sites-runtime/004-regression-recovery-20261202/comparison.json)

## 修复后复验

- 对账基线为上方 b169cf4 的 66 个原始结果。[逐项对照](recheck.md)保留原名、组别与 Windows 结论。原 44 个小说失败已全部通过，另有八个新增的 V4 保存、断线、冲突、账号和候选恢复用例通过。[小说浏览器与单元记录](novel-verification.md)
- A、B、C、E、F、G 组分别修复了模块根目录、Windows 文件 URL、CRLF 桩匹配、提示词下载原始字节、SQLite 测试连接生命周期以及课程链接的相对路径判断。D 组保留两个真实文件系统测试。普通 Windows 用户可用 NTFS junction 测目录，创建文件符号链接时返回 EPERM。
- 2026-12-03 在本机无网络、无窗口的 QEMU TCG 临时实例运行同一套 Node 资产包测试。Ubuntu 24.04.5 用户空间，Linux 6.1.0-50-amd64，Node 22.14.0，夹具在内核 tmpfs 创建。完整套件 **20 通过，0 失败、跳过或取消**，耗时 6.664 秒。文件链接用例和父项均通过。已保留[原始 TAP](verification/asset-pack-linux.tap)。

在 2026-12-03 的最终全量回归中，Windows 87 个测试文件得到 685/687 通过，另两个结果来自同一个文件链接夹具。随后使用 Ubuntu 22.04.5 WSL2、同版 Node 22.14.0 及锁定并校验 SHA-512 的 Linux workerd 执行全部 87 个文件，**687/687 通过，0 失败、取消或跳过**。对原 66 个失败逐名匹配，66/66 均在 Linux 全量中通过。[运行摘要及两个原始 TAP 的 SHA-256](verification/full-runs.json)

在 Vercel 构建、Sites 构建先后成功后直接运行裸 tsc，复现生成物混用，提示 Next 验证器找不到 AppRoutes、LayoutRoutes。统一类型检查入口为 `pnpm typecheck`，会先运行 `next typegen` 生成匹配的路由声明，再运行 TypeScript。在相同构建顺序下执行该命令已退出 0。

## 如何判定根因

| 代号 | 分类、复现与边界 |
| --- | --- |
| A | **测试从仓库根目录误读迁移目录。** 管理员夹具调用 `readdirSync('migrations')`，实际 SQL 在归档模块下。根目录运行四项在建库时 ENOENT；切到模块目录运行原封不动的同一文件，4/4 通过。[夹具](../../modules/ai-dev-collaboration-workbench/tests/admin.test.mjs) · [模块目录复验](../../.sites-runtime/004-regression-recovery-20261202/admin-module-cwd.tap) |
| B | **Windows 文件 URL 转路径错误。** 游戏适配器测试用 `new URL(…).pathname` 拼出多一重盘符的路径，测试文件在执行存档断言前整体终止。实际目标文件存在。[测试文件](../../modules/moonlit-immortal-chronicle/tests/storage-adapter.test.mjs) · [游戏实现](../../public/assets/moonlit-immortal-chronicle/game.js) |
| C | **依赖 LF 的 VM 测试工具。** AI PM 桩用 `/^import .+;\n/gm` 删除 import，在 CRLF 工作树匹配 0 个，LF 文件匹配 3 个。老小说备份桩以区分换行的源码尾部字符串注入测试 API，CRLF 下 `window.__test` 未生成。用相同 Git 提交的原始 blob 替代隔离副本里的工作树字节，两个套件及 E 中提示词库合计从 2/14 变为 14/14。此诊断没有修改任何既有断言。[AI PM 桩](../../tests/aipm-storage.test.mjs) · [旧备份桩](../../tests/novel-backup-security.test.mjs) · [Git blob 对照 TAP](../../.sites-runtime/004-regression-recovery-20261202/git-blob-fixtures.tap) |
| D | **Windows 环境不允许创建测试用文件／目录符号链接。** 两次 `fs.symlink` 抛 EPERM，父用例汇总两个子项失败。共计 3 个 TAP 结果。在具备权限的环境中仍需执行真实防越界断言。[原测试](../../tests/asset-pack.test.mjs) |
| E | **原始下载文件的字节在 Windows 检出时改变。** `core.autocrlf=true`，六个上游原件 Git blob 的 SHA-256 与清单相符，且逐文件等于 ZIP 条目；它们的工作树版本均含多出的 CR。例：规划源码在 Git/ZIP 中是 5,856 字节，在本工作树是 6,002 字节。测试对独立 blob 标识和 ZIP 比较正确，若由该工作树直接构建，可能交付不同字节。未下载线上部署文件作远端比对。[独立原始标识断言](../../tests/novel-prompt-library.test.mjs) · [原件清单](../../public/apps/novel-studio/prompt-sources/manifest.json) |
| F | **SQLite 测试适配器的连接寿命。** 单独重跑两项，1 过 1 败。主断言第二次账号操作前 `StatementSync.get` 抛 `ERR_INVALID_STATE: statement has been finalized`。Node 22.14 的最小内存 SQLite 实验强制 GC 后，只保留 statement 会产生同一错误；同时持有 DatabaseSync 时返回 1。该失败不说明线上账号隔离或 CAS 崩溃。[夹具](../../tests/novel-sqlite-acceptance.test.mjs) · [独立 TAP](../../.sites-runtime/004-regression-recovery-20261202/sqlite-alone.tap) |
| G | **链接仍到同一教材，测试限定源字符串必须是绝对路径。** 实际首页使用 `href="stage/01/index.html"`，从 `/apps/agent-architecture-journey/index.html` 解析后就是目标教材，文件存在。V4 有阶段入口和图的浏览器回执。[首页](../../public/apps/agent-architecture-journey/index.html) · [目标页](../../public/apps/agent-architecture-journey/stage/01/index.html) · [旧断言](../../tests/personal-storage.test.mjs) |
| H | **旧产品工作流缺少现行交互入口。** 多幕流、整书规划、运行中阶段输出和按章恢复等旧用例使用 `data-act`。现行 `data-nv-act` 处理正文和单场景助手；静态前端检索不到 `auto-preview/auto-run/plan-preview` 的调用。后端入口仍在。是否完整恢复高级工作流属于范围决策，不能仅凭旧桩失败推断服务端故障。[当前入口](../../public/apps/novel-studio/canvas.js) · [现有编排](../../modules/novel-orchestration/auto-run.mjs) |
| I | **需要在当前界面独立验收的写入、错误与恢复保护。** 旧选择器不会触发新动作。真实当前页面用合成响应复现了下文的保存冲突后继续生成、网络错误反馈和新命令 ID。部分子项（如纯正文离开保护）已有独立 V4 回执；流式未保存结果、会话恢复和超时还需分别验证。[命令服务](../../modules/novel-studio/server/store.mjs) · [V4 现行保护的历史回执](../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-regression-scope-and-ui-corrections) |
| J | **测试限定了旧版的默认视图、控制位置或结果面板。** V4 改为正文优先、可切换六节点，桌面 100% 全图、手动 110% 有浏览器实证。不能把更名一律等价成需求消失；节点细节、旧移动首屏、可到达性须按确认后的交互验收。[V4 设计](../002-kinetic-spatial-ux-v4/design.md) · [现行回执](../002-kinetic-spatial-ux-v4/TEST-RECORD.md#final-module-review) |
| K | **模型交互的部分能力与旧版不同。** 当前页从后端获取模型列表、默认值，用 select 选择；请求失败时异常被忽略。设置从侧栏同页打开。旧桩依赖独立 picker、手工输入以及新标签页等。失败说明测试和界面不再相符，其中错误反馈、手工输入和保留原稿的产品要求要单独评审。[模型选择](../../public/apps/novel-studio/canvas.js) · [侧栏](../../public/apps/novel-studio/studio-shell.js) · [模型服务](../../app/api/m/novel-studio/models/route.ts) |

## 画布版本对照与真实界面诊断

固定同一版本的六个测试文件及它们导入的领域模块，在本地隔离副本中只替换 `public/apps/novel-studio/canvas.js`。三次均使用相同 Node 与并发 3，供应商由原测试的模拟器代替。六个文件是自动画布、画布验收、创作流程 UI、画布、模型选择 UI 和计划便携性。

| 注入的画布版本 | 结果 | 解读 |
| --- | --- | --- |
| `8ce3933`，V3 前 | 51/51 通过 | 原用例对应曾经可运行的产品入口和事件协议。 |
| `9f2df9c`，V3 重写 | 7/51 通过，44 失败 | 44 个名字全部属于本次全量失败。 |
| `b169cf4`，当前 | 7/51 通过，44 失败 | 与 V3 的 44 个名称及顺序一致。旧桩有部分负断言在旧动作无效时也会通过，不能据其 7 个成功推断新 UI 已覆盖相同语义。 |

[三组对照汇总](../../.sites-runtime/004-regression-recovery-20261202/canvas-history.json) · [V3 前 TAP](../../.sites-runtime/004-regression-recovery-20261202/canvas-8ce3933.tap) · [V3 TAP](../../.sites-runtime/004-regression-recovery-20261202/canvas-9f2df9c.tap) · [当前画布 TAP](../../.sites-runtime/004-regression-recovery-20261202/canvas-HEAD.tap)

Chrome 加载真实当前静态页面，通过拦截所有请求提供合成账号、章节及已定稿版本 `r`。先编辑新稿，令 `canon` 回 409，再点击“续写”：实际请求顺序为 `canon → context → draft`，`context.revisionId` 仍为 `r`。断开 `draft` 响应后提示为 `Failed to fetch`。再次保存时使用新命令 ID，sessionStorage 未见待确认命令。模型列表返回 503 后仍只有默认模型选项，页面未呈现该列表的错误。此试验确认了新页面的实际控制流；未触发真实模型调用、真实费用或生产写入。[受控浏览器记录](../../.sites-runtime/004-regression-recovery-20261202/modern-canvas-synthetic.json)

## 逐条失败清单

以下按全量 TAP 的顺序分组。“原名”可直接用于搜索两个发布版本与本次 TAP；数字是本次 TAP 行号。三个符号链接结果分别列出，文件级启动失败保留 Node 报告的文件名。各组脚本链接相对仓库解析。

### admin.test.mjs

[测试源文件](../../modules/ai-dev-collaboration-workbench/tests/admin.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 169 | 8 | `admin APIs deny anonymous and ordinary users, including spoofed body roles` | A | 未执行到权限断言；模块 cwd 同一用例通过。 |
| 186 | 9 | `admin reads are scoped, reasoned and audited without modifying project data` | A | 未执行到权限断言；模块 cwd 同一用例通过。 |
| 205 | 10 | `admin pagination bounds and direct HTML routes are protected` | A | 未执行到权限断言；模块 cwd 同一用例通过。 |
| 224 | 11 | `audit failure prevents disclosure of project contents` | A | 未执行到权限断言；模块 cwd 同一用例通过。 |

### storage-adapter.test.mjs

[测试源文件](../../modules/moonlit-immortal-chronicle/tests/storage-adapter.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 442 | 1 | `modules\\moonlit-immortal-chronicle\\tests\\storage-adapter.test.mjs` | B | 测试文件在载入游戏脚本前因双盘符退出。 |

### aipm-storage.test.mjs

[测试源文件](../../tests/aipm-storage.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 533 | 27 | `AI PM Studio waits for restored account state before its first retained-key read` | C | CRLF 使 VM 代码仍带 import；Git blob 对照通过。 |
| 553 | 36 | `AI PM Studio labels follow confirmed bridge states and never confirm a queued write` | C | CRLF 使 VM 代码仍带 import；Git blob 对照通过。 |

### asset-pack.test.mjs

[测试源文件](../../tests/asset-pack.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 662 | 234 | `asset directory` | D | 两次权限错误各计一项，父项另计。 |
| 678 | 245 | `part file` | D | 两次权限错误各计一项，父项另计。 |
| 694 | 233 | `symlinked asset directories and encoded parts cannot escape the root` | D | 两次权限错误各计一项，父项另计。 |

### novel-auto-canvas-ui.test.mjs

[测试源文件](../../tests/novel-auto-canvas-ui.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 1704 | 16 | `blank idea streams only actual stages, accepts model and saves candidate as draft only on confirmation` | H | 创意起步、逐阶段流事件与作者确认采纳 |
| 1718 | 21 | `stream disconnect is unknown and never auto-retries` | I | 流中断后的不确定结果及不自动重跑 |
| 1992 | 22 | `editing model invalidates current preview before request` | I | 模型改变时应使旧预览失效 |
| 2014 | 23 | `multi-scene streaming preserves each candidate and saves all received scenes together` | H | 多幕候选保留与整组采纳 |
| 2293 | 25 | `planning preflight exposes prompt and draft plan requires explicit apply` | H | 规划的真实预览、运行、明确采纳 |
| 2567 | 26 | `unsaved automatic candidate warns before page unload` | I | 未保存的自动流候选退出保护 |
| 2593 | 28 | `planning unreadable response is explicitly treated as possibly billed` | I | 不可读响应的未知结果及可能已计费说明 |
| 2614 | 30 | `book-mode canvas plans a full book, revises the actual returned version, then applies only reviewed chapter cards` | H | 整书规划、基于实际返回版本修订、按章采纳 |
| 2635 | 39 | `planning failure remains visible on the canvas after the toast and stores only safe site diagnostics` | I | 规划失败后仍可看的诊断及最小披露 |
| 2909 | 43 | `planner fallback preserves its preflight and returned cards, uses the working manual selection for the next run without replanning` | H | 规划回退的预览、已收卡片与模型选择保留 |
| 3183 | 51 | `switch during execution updates the canvas, keeps the original run payload, and does not replay a failed step` | H | 运行中模型切换与失败步骤去重 |

### novel-backup-security.test.mjs

[测试源文件](../../tests/novel-backup-security.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 3517 | 23 | `backup accepts actual records and rejects injected IDs and invalid evidence references` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3531 | 32 | `previously stored untrusted IDs are escaped when rendering attributes` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3545 | 40 | `over-capacity backup is rejected before modifying the current state` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3559 | 45 | `valid import adds a distinct project; duplicate IDs leave state untouched` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3573 | 51 | `partial storage failure restores the prior saved values and does not add a project` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3587 | 58 | `heading split preserves all original text including CRLF and shows single-scene option` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3601 | 64 | `UTF-8 import previews without writing, and confirmation preserves original and adds split scenes` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |
| 3615 | 71 | `invalid UTF-8 rejects import without showing a confirmation or changing state` | C | VM 注入 API 缺失；Git blob 对照执行原断言通过。 |

### novel-canvas-acceptance.test.mjs

[测试源文件](../../tests/novel-canvas-acceptance.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 3659 | 26 | `unconfigured model reports a real failure without displaying a candidate` | I | 未配置的拒绝状态和无候选；现行页面走另一动作 |
| 3685 | 38 | `a network disconnect while generating is an unknown result, not a confirmed failure` | I | 断线后提示未知；现代页面合成试验只显示 Failed to fetch |
| 4084 | 50 | `a concurrent server-side edit rejects candidate application without claiming a save` | I | 并发写入保护；已复现保存冲突后仍使用旧版上下文请求生成 |
| 4478 | 57 | `session expiry after submitting the draft retains the same recovery command` | I | 会话失效后保留同一命令；现代页面手动重试的命令 ID 发生变化 |
| 4872 | 65 | `model timeout is reported as unknown rather than a completed result` | I | 504 超时作为需确认的结果单独复验 |

### novel-canvas-workflow-ui.test.mjs

[测试源文件](../../tests/novel-canvas-workflow-ui.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 5266 | 20 | `primary start prepares and runs once; graph shows real stages and optional planner stays skipped` | H | 主动作实际运行阶段与可选规划 |
| 5540 | 21 | `output tabs have distinct content and prompt edits survive switching tabs and page boot` | H | 独立输出、可编辑角色提示和标签切换后持久化 |
| 5814 | 22 | `node selection opens the actual stage input and output, without model requests` | J | 六节点可选已有历史回执；真实阶段输入输出需独立确认 |
| 6088 | 23 | `network interruption changes the active node to unknown instead of leaving a spinning state` | I | 中断后的节点结果应区分未知和处理中 |
| 6362 | 24 | `mobile initially shows canvas with collapsed setup and zoom preserves viewport position` | J | 移动端旧默认画布与设置折叠；用户缩放位置仍需保护 |
| 6636 | 25 | `host navigation can be canceled when outputs are unsaved, and allowed navigation suppresses duplicate unload` | I | 工作稿取消离开已有 V4 证据；旧自动流候选须另测 |
| 6657 | 28 | `mobile canvas primary action opens and focuses an empty brief, then starts creation after typing` | J | 旧版移动端空大纲主动作与焦点规则 |
| 6931 | 39 | `optional planning stays dashed with direct bypass until a real plan is adopted` | H | 可选规划的采用、跳过与真实路径呈现 |
| 6952 | 53 | `narrow layout and settings toggles preserve readable 100 percent zoom until explicit fit` | J | 窄屏与显式适配；V4 新视图已有桌面缩放证据 |
| 7226 | 61 | `expanded desktop settings own the primary action and collapsing moves it into the toolbar` | J | 设置展开或折叠时主按钮的旧位置 |
| 7500 | 71 | `public constraints and scheduled reveals travel with planner and writer; private solutions never leave the browser` | H | 公开约束、分幕可揭示信息与私密内容分隔 |
| 7521 | 77 | `new stories, accounts, books and scenes receive only their own notes and prompts` | H | 按账户、作品与场景隔离提示及笔记 |
| 7915 | 84 | `changing public profile invalidates preview while private-only edits do not change requests; a fresh brief clears old fiction` | H | 公开变化使预览失效、私密编辑与重置边界 |
| 7936 | 88 | `book canvas shows the mandatory planning path, two chapters and the full call count even while the plan is running` | H | 全书进行中的规划、章节数与真实调用量 |
| 8211 | 99 | `a refresh recovers the exact failed chapter, submits only a bound continuation, and keeps earlier review gaps` | H | 刷新后从指定失败章继续，保留原有审阅缺口 |
| 8485 | 103 | `manual author recovery explicitly keeps original text, refuses competing pasted text and never treats prior review as complete` | H | 作者手动恢复并区分贴入稿、旧稿与已审结论 |
| 8759 | 106 | `candidate checkpoints are isolated by account, active book/scene, draft identity, original brief and chapter plan` | H | 候选检查点按账户、作品、场景、原始构思与计划隔离 |
| 9153 | 111 | `partial SSE reports failed check and preserves later successful evidence without starting another model call or claiming a pass` | H | 部分成功的 SSE 仍保留证据与失败状态 |
| 9427 | 115 | `aggregate analysis nodes reserve failure for confirmed failures in every requested chapter` | H | 多章分析节点汇总必须按真实阶段结果 |

### novel-canvas.test.mjs

[测试源文件](../../tests/novel-canvas.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 9702 | 18 | `画布仅在真实响应后显示候选；采用通过版本检查保存草稿` | I | 采用候选与确认落库；V4 先改正文、再单独保存 |
| 10080 | 19 | `发起后网络断开标为结果未知，且不自动重试` | I | 请求发出后断线、禁止自动重试与明示未知 |
| 10458 | 20 | `预览后修改输入不能调用旧预览；生成后 409 标示结果未知` | I | 输入变更与冲突导致失效，需核对真实状态 |

### novel-model-picker-ui.test.mjs

[测试源文件](../../tests/novel-model-picker-ui.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 11470 | 18 | `connection list supplies actual IDs and selecting one binds request, preserves manual entry` | K | 实际模型目录、手工输入与请求绑定 |
| 11491 | 19 | `failed list leaves manual input and avoids invented options` | K | 目录失败的可见提示和人工输入；当前 503 被忽略 |
| 11517 | 22 | `refresh after changing account default invalidates a pending default-model preview` | K | 刷新账户默认模型时旧预览失效 |
| 11543 | 25 | `model settings opens in a separate tab and does not replace the editing canvas` | K | 旧设置要求新标签页；当前侧栏在本页导航 |

### novel-portable-plan.test.mjs

[测试源文件](../../tests/novel-portable-plan.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 11957 | 25 | `closing the whole tab drops sessionStorage; fresh tab with same account restores generated round 2, excludes private inputs, other account and project cannot see it, clear lasts` | H | 跨标签页的整书修订恢复与账号隔离 |
| 11971 | 34 | `pasted/imported plans never claim planner identity or start a model call; only chapter notes are passed on adoption, clear and replacement are explicit` | H | 导入规划内容的来源、采纳、替换及清除 |

### novel-prompt-library.test.mjs

[测试源文件](../../tests/novel-prompt-library.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 12250 | 15 | `downloaded upstream originals match independent pinned Git blob identities and carry full license and source` | E | 检出原件与固定字节／ZIP 的差异已逐件核实。 |
| 12273 | 26 | `each original download is unchanged in the all-in-one archive; v41 contains distinct modes and the original shared analysis system text` | E | 检出原件与固定字节／ZIP 的差异已逐件核实。 |

### novel-sqlite-acceptance.test.mjs

[测试源文件](../../tests/novel-sqlite-acceptance.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 25290 | 19 | `SQLite initial insert and subsequent update reject stale writers and isolate users` | F | 独立复现 Node 22.14 statement 生命周期。 |

### personal-storage.test.mjs

[测试源文件](../../tests/personal-storage.test.mjs)

| TAP 行 | 源码行 | 原名 | 归因 | 本项核对 |
| ---: | ---: | --- | --- | --- |
| 25532 | 56 | `learning chapter pages and code references stay in the unified module` | G | 相对链接解析到同一目标，正则只接受绝对形式。 |

共 66 项。按代号计数为 A 4、B 1、C 10、D 3、H 20、I 15、J 5、K 4、E 2、F 1、G 1。源码诊断后的决定与实施顺序见[规格](./spec.md)、[计划](./plan.md)与[任务清单](./tasks.md)。
