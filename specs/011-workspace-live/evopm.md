# V9 · SpecKit 研发工作台

2026-12-26 北京时间。共享分支 codex/v7-games，开始时为 a971084。先读 [010 目标](../010-journey/spec.md)、[计划](../010-journey/plan.md)、[清单](../010-journey/tasks.md)、[提案交付](../010-journey/work-proposals.md) 与 [原工程包](../009-experiences/brief-product.md)。本机 specify --version 为 0.10.2。11:14 执行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 返回 010-journey 与 tasks.md。011 的总目录指向由主控管理。按仓库 spec、plan、tasks 模板先写本范围。

## 场景与走查

- US1 · P1 首访者用自己的会议稿或一份可改的示例，看到功能和验收如何配对，直接拿到可用的工程材料。
- US2 · P1 复核人要分清有引文和可排实施的功能，快速定位冲突，带着问题和验收原文离线开会，填写记录后打印。
- US3 · P1 项目维护人筛出未归组的原话，检查已选范围，切到需要补证或拟方案的需求，带走评审报告。原有项目说明、审批和历史须保留。

首遍核对 /m/evopm-workbench、Hub iframe、page、BriefBoard、EngineeringDesk 及五个项目页签。在本机 49411 用隔离的 Chrome 和合成资料留存 1440×900、390×844 改前图于 outputs/v9/evopm/before。原首屏静态讲解与禁用按钮占用右半页。工程包把有关联的数目当作主要信号，关联了两条冲突验收时容易误读。项目页的原文搜索不能单独复查选中项，产品配置少了 description 表单项，更新会发送空串。

复查原生 API、contracts、domain、projectSeed、meeting、brief、engineering-package、AI 复核、存档与离开、项目文档导出、历史脚本及测试。既有七文件和 [Spec Kit 仓库模板](https://github.com/github/spec-kit/tree/main/templates) 中规格、计划、任务的分工沿用 [009 的参考记录](../009-experiences/brief-product.md)。现场记录参考本仓 [010 现场核对](../010-journey/work-proposals.md)。视觉以自绘工程分解图、图纸与校样为主，保持同屏修改和核对。多屏向导会增加来回操作。

## 实施契约

1. **权威状态** 正式项目由服务端 Snapshot、revision 和已有 currentApproval 判定。临时简报以本机 source、title 为准，工程草稿由 Draft 与 review 派生。筛选只影响当前列表，勾选限定当前项目。离线文件的勾选与填写只存在阅读器页面内。
2. **接口与输出** 401/403 进入本机操作。TXT、MD、review.json、粘贴和示例均用原有校验。示例只有主动选择才参与处理。保留 Markdown、简报报告与 ZIP 的七个路径及 JSON 版本，单独下载的复核单和包内 review.html 同源。正式项目的 GET 和 POST 仍走 /api/m/evopm-workbench/workbench，POST 带原 action、requestId 和 revision，创建与编辑复用原字段。反馈、方案和审批操作都须显式触发。
3. **联动文件** 限 modules/evopm-workbench/app 下 brief-board、engineering-desk、page、styles.css、engineering.module.css 和必要的独立组件，lib 下本地演示、筛选、engineering-package 展示逻辑，tests/v9-evopm*.test.mjs 及本文。临时脚本和证据置 work/v9/evopm、outputs/v9/evopm。后端、数据库、路由、权限、全站样式、存档、迁移及任务账本均不改。
4. **替换项** 去除空白时占位的三段说明、无内容时的伪预览、混用关联与就绪的标识、仅文本的离线核对、未区分筛选无结果和空项目的提示。分开新建与编辑项目，删除从现有项目继承新建值及编辑清空说明的路径。沿用旧导入、建议、下载、五阶段、审批、画布和退出保护。
5. **验收** AC1 空稿下载禁用，示例可直接打开，输入后显示自己的简报，原文可定位。AC2 数字冲突、缺少验收时明确阻塞，能从功能直达对应疑点，回看来源并调整。复核单可在离线浏览器填写和打印，保持草稿状态，排除项、脚本、网络请求和正式审批均不得出现。AC3 筛选待归组、复查与清空已选、切换项目、修订已保存说明、409 保留表单，报告与本机工程包只带允许材料。AC4 1440 和 390 长短文本、键盘与触摸操作、无横向溢出，中文正文 16px、辅助至少 14px。
6. **失败与保护** 空输入、无效编码、超量、无匹配、手工取消、未下载退出、上下文变化与离开保留既有保护。读取中避免后到结果覆盖编辑。503 保留重试，409 不覆盖远端或丢掉本地表单。离线复核单无脚本、无表单发送，明确填写后需打印保存。减少动态时取消非必要动画。改动可按上述文件范围反向撤出，无数据迁移。

## 任务

- [x] E1 [US1] 重排本机编辑、示例、原稿定位和简报交付。
- [x] E2 [US2] 复核详情、问题直达与离线记录单。
- [x] E3 [US3] 正式项目详情、筛选、操作与数据保护。
- [x] E4 针对性 Node、类型、lint、浏览器实操和 UTF-8 读回复核，记录未验项。

## 开发期发现与复核

- 11:18 主控登记新规格后，重新执行前置检查，返回 011-workspace-live、research.md 与 tasks.md。之前的 010 输出已留在上文。执行中按同一交付目标补查了方案、任务、画布和项目文档。原先页面每份方案从 T01 重新编号，文档跨方案从 T001 连排。改为三处共用编号、审批判断与来源版本，文档补齐验收条款。
- 开发期先跑 tests/v9-evopm.test.mjs，因新模块未建立失败。实现后连同 brief-product.test.mjs 在 11:17 得到 18 项通过。专项类型检查初次缺少共享的 Window 扩展，纳入 lib/hub/storage-panel.ts 后 noEmit 通过。第二次以 Chrome 159 检查桌面和 390、320 布局后，新增复核单填写及长稿校验。11:30 试看门店样本，离线填入记录并勾选，PDF 第一页保留对勾和文字，未发起网络请求。49 行稿选择首行时浏览器 scrollTop 仍为 1386，已改为按文本实际折行高度定位。中间试跑另遇共享预览 12 秒导航超时及临时脚本未登记 900 宽度，后续单进程复跑，临时脚本导航时限 45 秒。
- 11:31 首行定位复跑仍偏移 85 像素。查看实际 DOM 得知空内容控件继承了多行占位符。测量用独立的同宽 textarea，避免首行被占位文本挤出。
- 11:32 共享预览曾有一次 vinext 内部错误遮挡按钮。新建隔离浏览器上下文后 11:33 双宽正式项目合成样本测试通过，包含筛选复查、审批时效、跨方案编号、导出范围与 409 后保留编辑。根据截图将移动端页签切换后的视野移至对应工具，收拢方案创建行并将表单错误提示移出保存键。11:34 复测双宽均通过，另包含访客 49 行定位、复核表勾选和打印。项目全局 Workers 类型覆盖了 DOM 的 after 参数定义，改用 insertAdjacentElement 指定相同插入位置。真实账号、真机、发布和用户验收由主控另记。

## 验证记录

本地预览 127.0.0.1:49411，Chrome 159.0.8154.113，Python Playwright。访客经首页 classic iframe，正式项目经 /m/evopm-workbench。1440×900 鼠标与键盘、390×844 触摸模拟，关闭非必要动态。临时脚本在 work/v9/evopm，截图、离线文件和日志在 outputs/v9/evopm，无账号或真实项目。接口走隔离的浏览器路由，模拟写入只做请求断言。

| 范围 | 操作和结果 | 证据 |
| --- | --- | --- |
| AC1 与 AC2 | 11:36 执行 python -X utf8 -u work/v9/evopm/verify.py guest。两宽均通过。空稿禁用下载，切换到门店对账并打开工程包，优先级调整后仍停留在原功能。会议预约可填入修改。49 行稿能定位首行与倒数第二行。Ctrl+Enter 进入工程包，从数值冲突跳至 Q003 和 S006。直接进入工程说明，补齐三项后标记 3/3。 | guest-final.log、verified/guest-{1440,390}-{home,brief,sample,question,files}.png |
| AC2 离线交接 | 两宽独立下载 HTML 与 ZIP 对应文件逐字节相同。单独下载保留草稿提醒。无冲突时勾选并录入 A0042，冲突时无勾选框，记录 B1024。离线 Chrome 打印四份双页 A4 PDF，PyMuPDF 读回记录，检查打印图中的勾选，离线页面 HTTP 请求均为 0。 | verified/guest-{1440,390}-{sheet,pending}.{html,pdf,png}、guest-1440-sheet-print.png |
| AC3 项目详情 | 11:35 执行 python -X utf8 -u work/v9/evopm/verify.py guest owner 的项目场景。两宽通过。切换筛选不丢勾选，空结果可清除。评审报告附勾选原文，项目文档含当期项目全部反馈，切换项目重置。新建为空，编辑带出原说明。模拟 409，核对 revision、requestId、productId、两行原说明和新目标，仍可继续编辑。 | verified.log、verified/owner-{1440,390}-{home,chosen,project,conflict}.png |
| AC3 方案与交付 | 两份合成方案中，旧背景下的批准不可用于审批或导出，新背景有效批准可导出。能选定已批准的第二条需求拟方案，回查关联需求。页面、画布、任务清单统一 T001 到 T006。方案文件含输入版本、风险、验收与审批有效性。 | verified/owner-{1440,390}-{plans,canvas,handoff}.png 及对应 handoff.md |
| AC4 回归 | 11:37 执行 python -X utf8 -u work/v9/evopm/regression.py tools。复用 scripts/verify-tools-v7.py 的研发模块访客与项目场景。双宽四组通过，覆盖粘贴、重分类、去除勾选、报告、退出、画布、需求修改和模拟冲突。检查页面宽度。专项截图还逐一检查可见文本不小于 14px。 | tools.log、regression/*evopm-workbench* |
| 自动检查 | 11:32 执行 node --experimental-strip-types --test tests/v9-evopm.test.mjs tests/brief-product.test.mjs tests/tools-v7.test.mjs，35/35。11:35 至 11:36 执行 node work/v9/evopm/type.cjs，使用项目配置和入口、storage-panel、next-env 的 TypeScript 5.9.3 noEmit 检查通过。改动的 5 个 TS/TSX 和新增测试用项目 ESLint --max-warnings 0 通过。 | node.log、type.log、lint.log |
| AC1 至 AC4 既有流程 | 11:37 执行 python -X utf8 -u work/v9/evopm/regression.py scoped delivery-390 ready-1440 identity-owner corrections-390 identity-retry identity-member identity-empty layout-320 errors limits advice-390，复用 scripts/verify-brief-product.py。11 组通过。本版导入再导出七个文件逐字节相同。覆盖独立原稿、权限降级、503 重试、空项目、误退出保护、11 类文件错误、6 类伪造清单、180 段上限与本地复核建议校验。 | scoped.log、regression/guest-390-restored.png、regression/guest-1440-ready-package.zip |
| 窄屏、迟到读取、模拟新建 | 11:38 执行 python -B -X utf8 -u work/v9/evopm/edge.py。900×820 双栏及 375×812 访客与合成项目通过。延迟文件读取完成时保留手动输入，17 行折行长稿定位至第 9 行。390×844 新建项目时表单各字段为空，响应中的新项目位于首项，界面按返回的 productId 切至该项目。 | edge.log、verified/guest-375-wrapped.png、verified/owner-390-new.png |
| 历史兼容 | 11:39 核对 a971084 的 meeting.ts 与当前一致。node --experimental-strip-types work/v9/evopm/old.mjs 从该提交提取原导出器，生成合成的旧版工程包。python -B -X utf8 -u work/v9/evopm/old.py 在 390 宽界面导入旧 review.json，原有人工建议与工程说明保留。ZIP 路径全部一致，五份 Markdown 和 JSON 字节相同，review.html 更新为可填写格式。 | legacy.log、verified/a971084-*.zip、verified/guest-390-legacy.png |

## 交接

改动集中在 app/brief-board.tsx、app/engineering-desk.tsx、app/page.tsx、app/styles.css、app/engineering.module.css、lib/engineering-package.ts 和新增 lib/workbench.ts，均位于 modules/evopm-workbench。另有 tests/v9-evopm.test.mjs 和本文。九个文件均经 UTF-8 严格读回，无替换字符、连续问号或行末空白，git diff --check 通过。脚本及证据留在本机。评审时可依次打开示例、调优先级、下载复核单并填写，再导出 ZIP。项目页勾选原文后切换“已选”，检查报告内容，通过“待拟方案”定位已批准的需求，切至方案页核对任务编号和审批状态。

未使用真实账号或数据，未连接付费分析、真实项目写入及生产服务。未验证实体手机、其他浏览器和实体打印机。未进行全站构建、全仓测试、提交、推送、部署或用户验收。等待用户代码 review 和手动验收。
