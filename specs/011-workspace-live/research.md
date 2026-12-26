# 011 · 知流情报简报台与知证文献阅读台

2026-12-26 北京时间，`codex/v7-games`，起点 `a971084`。按 .specify/templates 的 spec、plan、tasks、checklist 模板组织，承接 [011 计划](plan.md) 与 [010 单份摘录](../010-journey/return-entry.md)。执行 specify --version 得到 0.10.2。初查时仓库前置脚本随共享 feature.json 指向 010，主控管理总规格，分项使用本文件。

## 故事和设计

**US1（P1）** 编辑收到多方链接、表格或短消息，想在几分钟内整理一份带来源和导读的简报。打开就能粘贴、导入或试编示例。在同一屏选稿、核对出处、改标题与摘要、填写导读。筛选只改变视图，用户可以明确把当前结果设为选稿范围。先预览读者会拿到的网页版，再下载或复制。采用双栏报刊编辑台，左侧收集原稿和筛看来源，右侧审校整期，手机上下排列并保留交付栏。把交付预览放在编辑器里，避免为校样反复下载文件。参考 [Ghost 的预览流程](https://ghost.org/help/publishing-content/)，采用独立绘制的报刊插画和本机预览。

**US2（P1）** 研究者需要读一份长资料、围绕数字找证据，并把带页码或行号的批注带回写作工具。第一步从本地选原件或使用示例 PDF。保留重开、双 PDF 和短引文。文件展开后提供按章节、页或行定位，支持在命中段落上直接做批注。保留带原件复核数据的 HTML，补充可直接用于写作的 Markdown。访客粘贴首段只输出本人材料，第二段起可对照，示例独立切回。参考 [Zotero 的批注和笔记联动](https://www.zotero.org/support/pdf_reader)，以书桌插画、书页与页边笔记呈现。只借鉴流程，未引入第三方素材、跟踪或依赖。

## 两轮复核与契约

1. **状态归属**。第一轮核对 hub/catalog、app/m 入口、home → Press、workbench → EvidenceSpread → LocalPicker → ExcerptDesk。知流 usePressDesk 的原稿、顺序、排除项、修订、标题和导读是唯一编排记录，筛选和预览不复制稿件。知证由 Workbench 持有原生课题与本机 Desk，选段键沿用未筛选的原文段落索引。目录、统计与交付来自本局数据。
2. **输入输出**。知流保留 TXT、MD、CSV、TSV、网页版导入规则，选稿范围作用于导出内容。选填导读最多 500 字，随 Markdown、剪贴板、网页版和惰性 zhiliu-v1 数据输出，旧版无导读按空处理。预览使用同一生成器，隔离渲染，不加载用户 HTML。知证接收已有 PDF、TXT、MD、摘录单和访客粘贴内容。示例取项目自带原创 PDF。Markdown 含资料名、原件指纹、定位、已选原文和批注，仍用 HTML 配原件重开。示例与个人粘贴分组仅影响访客的证据对照与配套报告。
3. **变更面**。知流 app/{home.tsx,press.tsx,globals.css}、lib/{press.ts,press-report.ts}。知证 app/{workbench.tsx,evidence-spread.tsx,local-review.tsx,local-excerpts.tsx,globals.css,local-review.module.css}、lib/{citation.ts,local-excerpts.ts}。按需在模块内部拆出插画。测试 tests/v9-research*.test.mjs，浏览器过程与截图在 work/v9/research、outputs/v9/research。
4. **删除与保留**。第二轮核对 tool-draft、tool-report、压缩与恢复、local-pdf、原件校验、原生 radar/workspace、数据库版本、历史、导出和 verify-press-product、verify-excerpts、verify-tools-v7 等。去掉访客首段混入示例、仅从已选稿中列来源、筛选后只能逐一勾选和必须先下载才可预览的限制。保留原导出按钮、失败提示、离场保护、帐号与访客分支。无 API、账户字段、数据库、版本历史、日志、共享文件、模型或持久化迁移。
5. **验收**。见下方清单。11:15 在共享预览 49411 用隔离访客夹具拍摄 1440×900、390×844 的改前截图，分别为 outputs/v9/research/before-*.png。
6. **失败**。无选稿、无匹配、未附来源、导入格式损坏、超长导读、原件不符、无文字层、取消和晚到请求不得误交付。加载示例失败允许改用本人文件。筛选与预览不清除批注，复制失败仍可下载。保留重连、拒绝访问、未保存离场与当前课题边界。减少动态时保留全部操作。浏览器只用合成数据与本站公开示例，拦截业务和外部请求。

## 验收清单

- [x] R01 走查 010、011、入口、前端状态、业务边界和旧测试，记录现状和方案。
- [x] R02 US1 导入、去重、按来源查看、只选匹配、导读、预览、导出与重开一致。拒绝损坏的导读与越权链接。
- [x] R03 US2 可从首屏试读，单份资料定位和批注后导出 Markdown、重开 HTML。粘贴一段和两段均排除示例。
- [x] R04 运行定向 Node、类型与 lint，检查 UTF-8，核对限定 diff。
- [x] R05 在共享预览实际操作两档视口，截图、记录结果、失败与未验证项。主控负责全仓、提交和发布。

## 过程记录

- 共享 011 建好后、改源码前，重新运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，确认 FEATURE_DIR 指向 011-workspace-live，并列出 research.md 和 tasks.md。
- 11:18 先运行新增专项，缺少 comparisonRows 时失败。补全筛选、分组、目录和交付函数后，五个新增用例通过。11:25 对两个页面的依赖图和改动文件运行定向 TypeScript 和 ESLint，均退出 0。六个相关 Node 测试文件合计 54 项通过，后续调整需复跑。
- 11:27–11:30 首次浏览器验收中，摘要字段和编辑按钮有相似名称，改用精确标签。重开前测试脚本改了示例 PDF 文件名，重新使用原件名后，重开前后 Markdown 一致。手机切到桌面校样时仍按窄屏排版，补充缩放与真实版心宽度断言。Playwright 阻止 Service Worker 的默认注入与隔离预览冲突，改为仅在 HTTP 页面禁用注册，保留简报空沙箱。测试页隔离开发热更新连接，拦截 API、站外和写请求。共享开发预览一次返回 Miniflare internal error，记录后单独复测。
- 11:31 增补长文行号、中文章节与保留正在编辑的行，修正末尾孤行的目录标签。六份 Node 文件再次执行为 55/55。共享预览恢复，直达页两档知流和桌面知证已完成整条实测链路，选中态在触屏停留时保持深色背景。
- 11:32 双端两页直达流程一次完整执行 4/4。11:32–11:33 在隔离请求的浏览器中运行仓库原有 verify-press-product.py 的 reader、owner 两档，工作台内嵌入口、完整打印、重新导入、模拟站主混编、本机稿件与私有来源隔离、冲突和来源表单均通过。invalid_input 的格式、体积、恶意数据、取消与晚到输入通过。
- 11:34 额外跑通 503 重连，以及 verify-excerpts-transfer.py 的 390 访客交接和 verify-excerpts.py 的 1440 模拟站主阅读。生成原件或使用公开示例，模拟回应在浏览器上下文完成。验证了错误原件、改名、HTML 改动、取消晚到读取、重复行号、PDF 原页、离场保护和课题备份隔离。调整知证粘贴说明，知流按导入类型判断是否恢复标题与导读，确认框说明覆盖范围。
- 11:35–11:36 内嵌入口两档知证、桌面知流通过。390 下工作台菜单遮挡了校样首个按钮，Playwright 的真实触摸被父页拦截。知流的弹窗工具栏依据已有 `html[data-hub-embedded=true]` 留出菜单位置，增加菜单与按钮边界断言。修改限于知流样式。
- 11:37 工作台内知流 1440、390、320 三档通过菜单边界和真实触摸／点击断言。额外核对 320 时看到两个标题栏有换行，超窄屏收起模块副标题并收紧知流交付按钮间距。

## 专项验证

本轮 2026-12-26，北京时间。V9 增量在两个模块内共 14 个文件，另外新增本规格和一个 Node 测试文件。两个插画均为直接编写的 SVG，知证单独放在 app/reading-lamp.tsx。

| 项目 | 命令或入口 | 结果与覆盖 |
| --- | --- | --- |
| 规则与回归 | `node --experimental-strip-types --test --test-concurrency=1 tests/v9-research.test.mjs tests/press-product.test.mjs tests/evidence-product.test.mjs tests/excerpts.test.mjs tests/excerpts-transfer.test.mjs tests/tools-v7.test.mjs` | 11:34–11:35 共 55 项通过，失败、跳过均为 0。其中新增 6 项，覆盖筛选与编辑、导读和旧稿、示例隔离、PDF 和章节、长文行号与 Markdown 交付。 |
| 定向类型 | `node node_modules/typescript/bin/tsc --project work/v9/research/tsconfig.json --pretty false` | 退出 0。继承根配置，检查 home.tsx、workbench.tsx、依赖和浏览器声明，关闭增量和输出。 |
| ESLint | `node node_modules/eslint/bin/eslint.js` 加 11 个模块 TS/TSX 文件和 tests/v9-research.test.mjs | 退出 0，含未跟踪的 reading-lamp.tsx。 |
| 兼容用例 | `python work/v9/research/compat.py` | 11:32–11:34 七组通过。使用仓库三个既有 Python 脚本，补充本地请求隔离，将产物定向 outputs/v9/research/compat。 |

浏览器用 Chrome 159.0.8154.113、Python Playwright 与共享预览 `http://127.0.0.1:49411`。每个模块和视口使用隔离上下文，390×844 开启触控与减少动态，1440×900 使用键盘和鼠标。所有用户输入均为测试夹具或项目公开 PDF。内嵌路径为 `/?app=<模块 ID>&style=classic`。

| 入口 | 实际动作与结果 |
| --- | --- |
| 知流 | CSV 导入、同链接合并、来源与缺摘要联筛、编辑完成后移出筛选、调序、只选两条、全不选禁用、恢复全选、编写导读、手机和桌面校样及关闭、下载 Markdown 和 HTML、重开后再次下载并逐字对比、坏文件保留现场。两档直达页、内嵌 1440×900、390×844 与 320×700 通过。 |
| 知证 | 试读公开 PDF、定位第二页并查找、直接写批注、下载 MD 和 HTML、用示例原件重开后逐字对比、Markdown 章节定位与含数字联筛、核对重复句第 6 行、键盘关闭原文弹窗并还原焦点、单条和双条粘贴与示例互切、检查报告排除示例、桌面模拟示例 503 后保留手稿。两档直达页、内嵌 1440×900、390×844 与 320×700 通过。 |
| 隔离与布局 | 每个成功场景只有一次被截获的模块初始化请求，无写请求、无站外请求或未处理页面异常。检查页面与嵌入段的滚动宽度，未超出视口。11:37–11:38 完成菜单边界与超窄屏复测，查看两档首屏与 320 补充截图，菜单和校样按钮可分别点击。 |

复跑用 `python work/v9/research/verify.py` 检查直达页，追加 `hub` 检查工作台入口，追加 `hub narrow` 检查 320。受影响流程单独复跑了 `hub brief`、`hub brief narrow`、`mobile brief`。开发辅助脚本和截图均放在临时目录，由主控决定归档。截图在 `outputs/v9/research/`，内嵌入口首屏为 `hub-zhiliu-radar-{1440,390,320}-start.png` 和 `hub-zhizheng-research-{1440,390,320}-start.png`。同前缀的 selection、proof-desktop、proof-mobile 记录选稿与校样，sample-pdf、note、interview、personal 记录试读、批注、写作和个人对照。before、draft、error 图片是改前和排查过程。

11:38 在限定路径执行 `git diff --check`，未发现空白问题。Python UTF-8 严格复读 16 份项目文件与 3 份临时验证文件，检查替换字符、连续问号和冲突标记。分支为 `codex/v7-games`，本组文件无暂存。未改共享代码、数据库、接口、原件或凭据，未进行真实账号联调、真机或其他浏览器验证，未运行全仓构建、提交或发布。等待用户代码 review 与手动验收。
