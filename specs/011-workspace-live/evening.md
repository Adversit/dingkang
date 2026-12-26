# 011 · 晚灯 · 三句小记与湖边小憩

2026-12-26 北京时间，`codex/v7-games`，起点 `a971084`。承接 [010 手账](../010-journey/evening-book.md) 与[本期计划](plan.md)。按本仓 Spec Kit 的 spec、plan、tasks 和 checklist 模板合并记录。主控维护本期公共文件。

## 体验和两轮核对

US1 · P1 下班累了，想在睡前只写一两句。可以直接写，也可以从「想记住」「想放下」「留给明天」中任选一栏落笔。填写后的内容可继续修改、下载手账、生成信笺、装订和主动保存。中途切换写法保留原有文字。
US2 · P1 在写字前或写到一半，点「歇一分钟」看湖边亮灯，按需打开雨声。随时暂停、回来写，或结束后再歇一会儿。计时和声音不依赖账号或模型。
US3 · P1 一眼能看到自评心情、书写入口、灯光和可带走的成果。桌面是一册打开的插画手账，左页湖光和小猫，右页写字。手机在同一只手可及处保留编辑区和主要操作。纸面亮度可调。减少动态时保留进度和所有操作。

- 第一轮核对 `lib/hub/catalog.ts` → `app/page.tsx` → `app/m/wandeng-evening/page.tsx` → ModuleStorageGate → GuestDiary 或 EveningApp → Letter。现状桌面只用中央 690 像素，电子书按钮挡住猫，只有自由输入和换问题。已在 49411 的全新拦截环境检查 1440×900 与 390×844，截图见 `outputs/v9/evening/before-*.png`。与另开引导向导相比，同页两种写法省去预览确认和二次抄写。与常驻倒计时相比，专门的小憩画面允许用户自己选择何时安静。
- 第二轮核对 useLetter、useToolExport、HubBeforeLeave、letter-paper、letter-art、BookButton、evening-state、原生 action 与 service 的 owner、history、文字上限和导出，以及 AvatarStage 的手动雨声与动效处理。复核原有 letter-product、evening-book 与 verify-tools-v7 的输入和回归检查。图形和声效沿用本仓原创湖景、绘本及雨声思路，自绘新构图，无第三方素材或新依赖。

## 六项契约

1. **状态归属**。useLetter 持有日期、心情、自由正文与本页可选三句。三句模式保留先前自由正文作为前文，输出统一派生为 Entry。自由编辑时以用户编辑的全文替代分栏。读取旧稿、保存清空或切换身份时不串入上份分栏。小憩只持有本次剩余时长、暂停状态和本机发音对象，无服务端记录。
2. **输入与输出**。任意一栏有效文字都可以成稿，按固定顺序给填写过的行加上行名。纯空白不生成标题。日期、心情、正文仍从同一 Entry 进入 Markdown、信笺、电子书与 page.save，保留 id、sources、原存储和离场保护。合并上限 12000 个 UTF-16 单位，保留前文和输入原样。按 Enter 移到下一栏，输入法合成时不跳转。体贴的提示随用户选择的心情变化。小憩 60 秒从用户点按开始，声音默认关闭，离开或失焦停下，恢复由用户触发。不分析私信、写入记忆、访问设备麦克风或传递草稿。
3. **文件**。`modules/wandeng-evening/app/` 的 letter.tsx、globals.css、book.module.css、手账生成和小憩组件、插画及必要的雨声共用逻辑。`tests/v9-evening*.test.mjs` 和本文。临时浏览器脚本和证据放 `work/v9/evening`、`outputs/v9/evening`。
4. **替换与保留**。移除紧窄的桌面顶部横幅布局、挡住猫的书本位置和单一自由写入口。保留访客、授权判断、可读旧稿、旧纸张与 EPUB 契约、相伴和记忆手账入口。无 API、持久字段、共享样式、迁移、原始静态文件或整库导出改动。
5. **验收**。E1 桌面、手机对照首屏，切心情与明暗、直接输入。E2 分栏选择、Enter、空栏、已有正文、自由编辑、长度边界、离场保护、下载与旧稿回读；信笺及电子书读取相同正文。E3 小憩开始、失焦或切后台、暂停继续、结束与重来、声音、退出回写；检查减弱动效与取消。E4 访客及合成会话仅在本机模拟，核对保存、失败后重试、停用历史和无意外网络写入。
6. **失败分支**。空输入与无效日期沿用不可保存状态；放不下的内容明确提示，不截掉旧稿。读取取消、不支持的文件或音频失败保留原稿。网络不可用仍可写和下载。窗口隐藏不补算离开时间。卸载清理定时器、监听和音源。Windows UTF-8 显式复读，完整构建和发布归主控。

## 清单

- [x] A1 核对分支、规则、010 文档、011 计划、旧版截图与两轮调用链。Spec Kit 0.10.2，首次运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 时共享配置为 010-journey，已读 tasks。
- [x] A2 实现与专项单元测试。
- [x] A3 桌面 1440、手机 390 实际操作、截图与故障复核。
- [x] A4 专项类型、ESLint 基线比对、UTF-8 复读和范围检查。既有诊断详见验证记录。
- [x] A5 主站集成、生产发布和五分钟伴读见 [测试记录](TEST-RECORD.md)。
- [ ] 真机和用户验收。

## 验证记录

本节为晚灯专项测试记录，时间为 2026-12-26 北京时间。所有浏览器数据来自新建的临时上下文和本地拦截的合成内容，使用主控提供的 127.0.0.1:49411，无真实会话、库表和在线模型。测试脚本和截图在 `work/v9/evening/` 和 `outputs/v9/evening/`。

- 11:17 编码前在 011-workspace-live 重新执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 011 工作目录、research.md 与 tasks.md，已核对本期规格、计划和分项。
- 11:31 E2/E3 · `node --experimental-strip-types --test --test-reporter=spec tests/v9-evening.test.mjs tests/letter-product.test.mjs tests/evening-book.test.mjs`，20/20 通过，本期新增 5 项。分栏、空白、往返、UTF-16 上限、提示与倒数取整，以及原有 Markdown、分页、信笺、旧稿和 EPUB。
- 11:29 E1 · `python -B -X utf8 work/v9/evening/look.py`，Chrome 159.0.8154.113 的 1440×900、390×844、375×667、820×740。首轮 375 短屏按钮遮住猫爪、提示贴下沿，调整画布和短屏间距后再次实测四档，均无横向溢出。375 引导页底部提示末端约 635px，390 约 784px，1440 约 772px。截图 `start-*`、`guided-*`、`dark-*`、`break-*`。
- 11:34 E1–E3 · `python -B -X utf8 work/v9/evening/check.py`。初轮 1440 遇到预览开发错误遮罩，诊断复现未出现，重新打开新上下文完整通过。Chrome 1440 鼠标和 390 模拟触屏在工作台内点按心情、明暗、写法、空栏、含中文输入法合成标志的 Enter 与实际 Enter，聚焦下一栏，三盏灯响应，切换不重复。用同一份合成原稿核对两端保存出的 MD 逐字相同、1500×2000 PNG 绘制与下载、EPUB 解包章节、离场保护、全文改写与旧稿回读。证据 `three-1440.*`、`three-390.*`、`three-*-preview.png`、`three-*-sheet.png`。
- 11:34 E3 · 两档验证音频初始未创建，用户点按后 Web Audio 运行，暂停、模拟失焦关闭音源，继续及回写聚焦不丢稿，减少动效时无运行中的动画。390 测试音频不可用和关闭回焦、纯空白不可导出、含表情文字符合 12000 上限与超限保留上次输入。1440 用 Playwright 快进验证倒数、模拟隐藏 70 秒不补算、到时关声、重来以及 Escape 退出。证据 `raining-390.png`、`raining-1440.png`、`finished-1440.png`。
- 11:37 E1–E4 · 首次直跑 `scripts/verify-letter-product.py` 在共享预览遇 12 秒页面导航超时。用 `python -B -X utf8 work/v9/evening/regress.py` 调用原脚本全部五组并将上下文导航等待调为 45 秒，保留所有原断言。layouts、local、album、account、faults 全部通过，覆盖 1366/390/320/568、离线打印和 PDF、旧稿错误与重试、模拟保存与导出、历史停用、启动延迟和 401/403。证据在 `legacy/`。
- 11:38 E1/E4 · `python -B -X utf8 work/v9/evening/member.py`。首轮模拟保存失败发现手机提示覆盖调灯区域，调整为独立行后重测。1440、390 实际点按通过，提示框下沿位于调灯按钮上方，提示打开时可正常切换明暗。模拟失败保留分栏，用户再次点「保存手账」后 payload 与 id 相同，保存成功清空分栏并在记忆手账看到原句。相伴切回写作时雨声已关，草稿保留，未调用对话。停用历史的 390 仍可下载 MD，未发写请求。四种主题 URL 的 320×568、568×320、1440×900 与 390×844 逐一进入小憩、核对对话框宽高和回写。截图 `mock-*.png`、`retry-*.png`、`rest-*.png`。调整后再执行 `python -B -X utf8 work/v9/evening/regress.py account faults`，两组全部通过。
- 11:38 专项类型 · 通过本仓 TypeScript API 按 tsconfig.json 启用 noEmit 并关闭 incremental，入口为晚灯 app 下 ts/tsx、ModuleStorageGate、storage-panel 和环境声明，20 个顶层文件与导入依赖共 0 项诊断。
- 11:33–11:38 专项 ESLint · letter.tsx、新增的四个源文件与专项测试单独检查通过。连同 avatar-stage.tsx 检查退出码 1。对比 `git show HEAD:modules/wandeng-evening/app/avatar-stage.tsx` 的 ESLint 原始结果，原有 react-hooks/refs 1 项、react-hooks/set-state-in-effect 2 项与当前一致，均在角色绘制及状态逻辑，新增诊断 0。本轮在该组件提取共用雨声，保留原角色交互逻辑。
- 11:39 范围 · 晚灯 8 个源码和样式文件、1 个专项测试文件和本文共 10 个文件，严格 UTF-8 解码回写比对，无替换字符、连续问号和行末空格。`git diff --check` 在分配路径通过，Git 提示 3 个现有文件后续按本机策略转换行尾。共享分支在此期间更新到 1b6ef3d，经检查分配路径的历史内容与起点相同。未暂存或提交。

## 独立开发阶段交接

- 等待用户代码 review。可在晚灯选「很不错」，填写「想记住」和「留给明天」，留空中间一栏，看湖面亮起两盏灯。开启小憩并点按雨声，暂停后回去写，切至「随手写」，核对下载文件与正文。
- 图景和文字提示由本模块独立编写。声音用本机已有 Web Audio 合成方法，沿用原生导出和保存路径。未连接真实账户或外部模型。真机输入法、实际扬声器听感、用户手动验收、全仓构建与发布留待后续确认。
