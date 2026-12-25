# 010 · T09 知证首屏与摘录单交付

2026-12-26 北京时间，基于 `2fb68c3`。运行项目 Spec Kit 的 `check-prerequisites.ps1 -RequireTasks -IncludeTasks -Json`，确认 010-journey 和 tasks.md。承接 [随稿复核](return-tools.md) 的 US4、US5。先复现，再写回归、改操作分区与读入错误、检查主站和断网原件。

## 两轮复核

1. 新访客从技术作品集进知证，首屏“下载摘录”“对照报告”在制作入口之前，下面紧接“单份摘录”“重开摘录单”。按首段批注后下载“对照报告”，得到知证摘录.html。再次选择这个文件提示“请选择新版知证下载的 HTML”。同一版本新下载的报告会进入这个错误分支。夜航 390×844 和经典 1440×900 的复现见主树 `outputs/v8/tools/integrated/CHECK.md` 与 discover.txt。
2. 复核 EvidenceSpread → useToolExport / renderReport 及 LocalPicker → readExcerpts / readArchive → ExcerptDesk → excerptArchive。对照报告含已选出处、批注和指纹，可独立阅读打印。回稿需额外的位置与摘要，只有摘录单携带。两个入口共用原件选择框，导致从“重开”单选 MD 时可能误建一份空白摘录。入口还用于空账号、文献精读、双 PDF 与已打开的摘录单。核对 Workbench 身份、原生数据保存、离开保护、导出回执、失败取消、附件与旧脚本。站内账号和建课题接口不参与本机交付。回稿只能读取纯文本结构，经 V1 数据和原件校验后恢复。

## 操作与契约

- 首屏先放两种明确的文件操作。“制作摘录单”可直接选 PDF、TXT 或 MD。“重开摘录单”支持选“下载摘录单”生成的 HTML 和原件，或先选 HTML 接着选原件。双 PDF 和粘贴入口保留。标题和可访问名称一致，手机支持触控与键盘。
- 对照两段原文的标题、批注及交付按钮成组。区分 Markdown 文本和 HTML 只读报告。文件名表达对照，保留 Markdown、HTML 的内容、原文标记、来源、用户批注及输出结构。读者可离线阅读和打印。
- 首次选择“重开”需有一份 HTML。误选单独原件时告知如何重选文件及从头制作。HTML 缺少复核数据时明确写出“下载摘录单”及所需原件，给出可直接重选的动作。无需推断 HTML 来源、年份或版本。失败后保留未交付工作。继续接受从“制作”一次选取原件与摘录单的原有用法。
- 当前选段、批注和编辑状态由 Desk 维护。沿用 8 MiB、UTF-8、版本、数量、校验摘要、原文、位置与字节指纹核验。禁止挂载、执行或导入任意 HTML。无新增上传、缓存、模型、登录接口、账号字段、数据库、日志或迁移。

## 取舍与清理

回读所有 HTML 无从验证未携带的来源与原文位置，新增中转页面也会增加操作。本次把入口分开、用现有严格读取路径继续工作。移除把缺少标记归因于旧版的文案、重开时单选原件隐式新建、原先把示例交付压在制作入口上方的顺序。保留示例、手动录入和历史只读报告。

仅调整 `modules/zhizheng-research/app/{evidence-spread.tsx,local-review.tsx,globals.css,local-review.module.css}`、`lib/local-excerpts.ts`、`tests/excerpts-transfer.test.mjs` 和相关浏览器验收脚本。更新 verify-excerpts、verify-excerpts-transfer、verify-evidence-product、verify-tools-v7 中知证的按钮名定位。共享报告、系统入口、站内注册和身份鉴别保持原契约。

## 验收清单

- [x] R1 四主题桌面和窄屏实测。制作、重开在对照下载上方，首屏可点，中文、文件格式、触控和文字缩放可读，无水平滚动。
- [x] R2 同版本下载的对照报告与 Markdown 含名实相符的内容，合成批注、原页和来源齐全。只读报告可独立离线打开。误选该 HTML 后有可操作提示，保留当前进度。
- [x] R3 单选原件误入重开时可改选。真正的 HTML 与原件可一次或分次重开，行号定位和批注保留，可修改后二次下载。坏件、篡改、取消和陌生 HTML 拒绝路径继续覆盖。
- [x] R4 访客、模拟账户、空课题、已有项目、单份摘录、双 PDF、旧精读、未保存离开保护和账户交接检查。Node、TypeScript、ESLint、UTF-8 检查据实记录。真实账户、生产、真机与用户手动验收另计。
