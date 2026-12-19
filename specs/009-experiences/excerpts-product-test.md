# 009 · T65 单份摘录验证

对应[产品规格](excerpts-product.md)。2026-12-20 北京时间 01:25 基线，WorkBench 的 ESLint --no-cache 结果为 5 个错误、5 个警告。四处显式 any、一处同步 effect 写入、两处无消费状态以及三处依赖警告。下文按本次实际验证补充。

## 首轮

- 01:40，`node --experimental-strip-types --test tests/excerpts.test.mjs` 先暴露缺失实现，加入本机处理后 5/5。校验 BOM、换行、代理对、检索、高亮、重复句、页行定位、选中项导出和限额。
- 01:43，`pnpm exec tsc --noEmit --incremental false --pretty false` 返回 1。现有 `.next/types/validator.ts:5` 从 routes.js 引用的四个类型未生成。已通知主控，待重新生成路由类型后复测。
- 01:45，`python -X utf8 scripts/verify-excerpts.py --area reader --width 390` 初次运行检测到按 Esc 关闭核对原文后，焦点未回归触发按钮。弹窗关闭时归还焦点后复跑通过。访问由本机测试上下文拦截，观察到模拟会话和课题 GET。

01:46，`python -X utf8 scripts/verify-excerpts.py --area reader` 已通过 1280×840、820×920、390×844、375×812、320×680、812×375 六档访客浏览器。实际选择合成 Markdown，检索全角数字、跨行反查、勾选、批注、切标签、退出取消、离线打印与下载内容均已检查。样张保存在本机忽略目录 `outputs/v7/excerpts/`。后续工作台改动需复跑。

01:48，`python -X utf8 scripts/verify-excerpts.py --area contracts` 在修改原工作台前复现。两次模拟写入后，状态栏已显示版本 v5，选择器仍显示 v3。原有 `scripts/verify-tools-v7.py` 与 `scripts/verify-evidence-product.py` 的课题模拟数据补齐真实响应中的时间戳、必填状态、文献和证据字段，两个脚本共用一份带合成 UUID 的索引。既有断言不变。

01:50，`pnpm exec next typegen` 恢复同一主树中的路由声明，`pnpm exec tsc --noEmit --incremental false --pretty false` 通过。contracts 首轮修复后通过，含两篇文献迟到回执、同文献标识跨课题、冲突保留、无效成功响应拒绝、手工重试、返回真实创建版本和索引重连。专项 ESLint 发现渲染期读取原创建请求标识，迁移至主动创建时分配。后续需复测。

01:52，新增快速切换综述检查。首次填“一句话理解”不属于规则综述的五个维度，调整到确有映射的“主要发现”后，在自动保存等待期内切换并生成，仍复现新内容未进入初稿。

01:53，contracts 通过。新增在确认冲突后读取真实下载的备份字符串，包含未同步精读卡；在 650 ms 内编辑“主要发现”后立即生成综述，实际输出包括本轮输入；移除当前文献后，下一篇的笔记和选中文献同步切换。触达的客户端、模块与 Node 脚本 ESLint --max-warnings 0 首次通过。

01:55，`python -X utf8 scripts/verify-excerpts.py --area pdf` 三档、`--area errors` 一档、`--area roles` 三种角色各两条路径通过。从双 PDF 选入第一份后直接摘录，按空格勾选、回到 PDF 第 2 页、打开原始版面、回收对象 URL。模拟剪贴板在途编辑、拒绝与重试，下载真实 HTML，包含正确指纹和物理页，未选句剔除。覆盖替换取消、损坏、无文字层、仅部分页面有文字、加密、二进制、编码与大小、取消解析以及粘贴后打开精读。受限成员、已有课题与空课题均能本机处理。主人和空课题另有模拟 AI 配置 GET，无模型提交。

01:58，`--area workbench` 通过原六工具脚本内知证 15 条路径（访客、主人、普通成员、离线、空课题各 1280、390、320）。`--area legacy` 通过原双份 PDF 的布局、原页、交付、反序恢复、故障与四类身份检查。两份旧脚本分别补足课题列表、真实项目数据结构和可选模拟身份，沿用原检查。日志在 outputs/v7/excerpts/workbench.log、legacy.log。

01:59，新增回归先定位两处风险。形如 `Cafe\u0301` 的资料能检索到但缺少原文高亮，Node 初次 4/5。将合成卡片设置为独立 id 时，写回被改成 paper1，初次浏览器在持久化 id 断言失败。日志 early-canonical.log、early-old-card.log。

02:01，专项与既有六份 Node 测试 77/77。工作台 `--area contracts` 再次通过，覆盖 5 次方向键、Home / End、键盘焦点、独立卡片 id 和备份确认版本；组合重音及连字高亮测例通过。ESLint 零诊断。

02:02，正式课题模拟上传路径通过。第一次错归属回执被拒且课题无写入，第二次核对 FormData 中文名、字节数、SHA-256、3 页和文字状态，成功绑定；第 2 页实际文字选区保存，离开后“查看原页”回第 2 页。tsc 退出 0。首次键盘标签改动后，主人路径直接向隐藏 input 写文件时标签仍有焦点，未通过查找框获焦断言。改用可见按钮 Enter 打开系统选择器，并补回到旧会话的箭头焦点断言。

02:03，`--area roles` 和 `--area errors` 再次通过。模拟访问者按 Enter 从单份摘录选择资料时聚焦查找框，按方向键从文献库返回后焦点保留在标签。正式课题导出的备份 JSON 不包含本机单份摘录文件名、摘录单标题、批注与指纹。核对 390 的 PDF 筛选和已选手记截图。

02:04，390 主站在本机文档批注中依次切换四主题，随后选择返回再取消，保留同一批注。模拟创建成功但回执损坏时，实际错误藏在对话框遮罩后，首次新建框内 alert 断言失败，见 early-native-modal.log。

02:05，`--area contracts` 通过。表单内显示错误和保留填写内容；同次创建重试复用相同 requestId、只有一个新课题，显示回执版本 v4。模拟模型就绪后取消费用确认，无模型 POST。快速生成综述检查放在确认测试之前，保留 650 ms 等待窗口。

02:06，原生精读合成数据在文献只有书目时停留第 4 页，绑定 3 页 PDF 后切换文献再切回，PDF 显示第 3 页而精读卡显示第 4 页。服务端根据附件真实页数检查证据，此差异会让新证据保存失败。首次断言失败见 early-page.log。

02:07，`--area native` 与 `--area contracts` 复测通过。原生阅读器与精读卡共同显示第 3 页，输入 99 后保存的是 3；切到第 2 页截取原文、转到第 3 页、从证据对照点“查看原页”回到 2。创建时课题名称初始为空，明确输入后提交。

## 定稿检查

2026-12-20 北京时间 02:07–02:08，在主树 codex/v7-games 使用既有依赖。临时目录设为 G:/AI_projects/1124/work/v7/temp。所有测试通过本地模拟 API 截断真实业务请求。

```powershell
node --experimental-strip-types --test tests/excerpts.test.mjs tests/evidence-product.test.mjs tests/tools-v7.test.mjs tests/storage-panel.test.mjs tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs
pnpm exec tsc --noEmit --incremental false --pretty false
pnpm exec eslint --max-warnings 0 modules/zhizheng-research/lib/workbench-contract.ts modules/zhizheng-research/lib/local-excerpts.ts modules/zhizheng-research/app/local-excerpts.tsx modules/zhizheng-research/app/workbench.tsx modules/zhizheng-research/app/local-pdf.ts modules/zhizheng-research/app/local-reader.tsx modules/zhizheng-research/app/evidence-spread.tsx modules/zhizheng-research/app/local-review.tsx tests/excerpts.test.mjs
git diff --check -- modules/zhizheng-research scripts/verify-tools-v7.py scripts/verify-evidence-product.py
```

Node 77 项通过，0 跳过和失败，输出在 `outputs/v7/excerpts/node.log`。TypeScript、触达模块及专项用例 ESLint、已跟踪文件 diff 空白检查均无诊断。

02:07–02:09，`python -X utf8 scripts/verify-excerpts.py http://127.0.0.1:5173` 在 Chrome 159.0.8154.112 退出 0，记录在 `outputs/v7/excerpts/all.log`。使用主控既有 Vite，合成报告、主站访客、直达受限身份和拥有课题的账号全部隔离。组合脚本通过后新增模拟题录校验，`python -X utf8 scripts/verify-excerpts.py --area native` 单独复跑，拒收不完整检索结果、加入合成书目、真实解析 RIS、检查下载 BibTeX 含新题录且不含证据全文与附件指纹。输出在 `outputs/v7/excerpts/native-and-bib.log`。未接触外网检索、真实附件、模型和付费接口。

| 验收 | 证据与范围 |
| --- | --- |
| R1 | 6 个视口 1280×840、820×920、390×844、375×812、320×680、812×375 完成文本检索、原文、批注和导出。三档单 PDF 均打开真实文字层、物理页和画布。访客实际 HTML 摘录单文字版 3,460 字节、PDF 摘录版 3,248 字节。离线重新打开，并在 print 媒体规则下检查内容可见。 |
| R2 | 401、403、已登录有课题和空课题。对本地文件操作监测浏览器请求、Web Storage、缓存和 IndexedDB 数据库名。1280、390 经四主题切换、返回取消仍保留批注。保留错误与重连、替换失败、离开未导出确认及键盘路径。 |
| R3 | 单独启动 `--area native` 或 `--area contracts` 可复现授权附件、回执归属、页码、书目、409、延迟写入、多文献、同文献 id 跨课题、非法成功回执、创建幂等、规则综述、取消模型提交及下载完整草稿。 |
| R4 | 原 `verify-tools-v7.py` 的知证 15 个场景和原 `verify-evidence-product.py` 的完整双 PDF 矩阵由组合脚本调用。保留原检查并重定向产物至本次目录，没有执行六工具中其他模块。Node、TypeScript、ESLint 结果见上。 |

### 图片、交付样张与复核路径

证据目录在 `outputs/v7/excerpts/`。可查看 `guest-1280-notes.png`、`guest-390-read.png`、`guest-390-notes.png`、`guest-390-pdf.png`、`guest-390-dialog.png`、`guest-320-home.png`、`conflict.png` 和 `upload.png`。本机重新打开 `guest-390-quote.html` 或 `guest-390-pdf-report.html` 检查交付内容。旧版检查输出在 `previous-workbench/` 及 `previous-pdf/`。这些都是合成数据与忽略目录内的本地测试产物，早期 `*-failure.png`、`early-*.log` 保存初次失败现场。以 `all.log` 与扩展的 `native-and-bib.log` 为定稿记录。

1. 在“证据对照”点“单份摘录”，选择有文字层的公开 PDF 或 UTF-8 文档，查一个数值，勾选两段，切换“已选”给其中一段批注。点击页码或行号核对，再用 Esc 返回。
2. 切换主题、进入文献库再返回。在未带走摘录时退出并选择取消，核对原件、批注与选择。下载打开，检查只包含选中的段落，页、行和半开区间能对回原件。
3. 手动检查双份对读可从第一份直接改做单份，并能照常选入第二份。需要测试云端时使用获授权的隔离课题；本轮自动测试采用模拟回执，未写生产资料。

当前工作树核对时 HEAD 为 12a0963，起点 5dcc9b6 至此的其他并发提交未改动本专项模块和两份旧夹具。未使用真实用户会话、远程接口、付费服务、系统剪贴板、实体打印机或真实移动设备；未验证实机输入法、辅助读屏、外部账号、部署与用户手动验收。没有运行生产构建。等待用户代码 review 和手动验收，提交与后续集成由主控负责。
