# 010 · 知证制作、只读报告与回稿验证

在独立工具分支上使用本机 Chrome、合成资料与身份。临时证据保存在 `G:/AI_projects/1124/outputs/v8/tools/return-entry/`。工作目录按 [专项规格](return-entry.md) 执行。

| 编号 | 验收输入 | 观察 |
| --- | --- | --- |
| R1 | 四个主题进入知证，桌面、手机、窄屏及键盘 | 首屏顺序、可点击性、文本和尺寸 |
| R2 | 直接改默认对照批注，用报告尝试重开 | 下载、断网浏览、正确提示及恢复 |
| R3 | 原件、只读报告、真摘录单、修改过的材料 | 正确分支、原件核验、拒绝、重开及再交付 |
| R4 | 模拟账户、旧单份与双 PDF 用例、原生 API 夹具 | 身份隔离、故障、语义与类型检查 |

### 实施前

主树 49331 的 390 夜航及 1440 经典复现见 `../integrated/discover.txt`。在本工作树新增“只读 HTML 给出准确恢复路径”的 Node 回归后，`node --experimental-strip-types --test tests/excerpts-transfer.test.mjs` 显示 5 通过、1 失败，旧消息要求选择新版，缺少正确的“下载摘录单”指引。见 `node-before.txt`。本机 Vite 初次启动在独立缓存目录触发 CommonJS 二次默认导出，改用本工作树隔离的 node_modules 缓存路径，无产品配置变更。

在改动前调用原 verify-excerpts-transfer 夹具，390×844 访客用“重开摘录单”单选原件逐字稿.md，进入新建工作区且已勾选 0 项。见 `guest-390-{previous-entry,before-wrong}.png`。该行为与重开原先批注的目标相悖。

### 首轮核对

`node --experimental-strip-types --test tests/excerpts*.test.mjs tests/evidence-product.test.mjs tests/tools-v7.test.mjs` 42 项通过。初次 390 浏览器检查拦截了 MD、HTML 小于 14 像素的格式标签。修正后 `verify-excerpts-transfer.py` 在 1280、390、320 的单份编辑、只读误选、错原件、再选、断网及双格式摘录单共 12 次隔离会话通过。见 node.txt、initial.txt、first.txt 及 first/。复看 320 的“粘贴自己的摘录”仍会断字，后续改为“粘贴摘录”并对齐工具入口。

### 00:50 北京时间 · 主站入口与交付

- 独立分支 Vite 49317，Chrome 159.0.8154.113。临时脚本 `G:/AI_projects/1124/work/v8/tools/return-pass.py` 使用原身份夹具，从首页进入技术作品集和知证。四主题各 320×568、390×844、1440×900，另补轨道 375×812 和夜航 812×375，共 14 组全部退出 0。制作和重开同排，位于只读报告之前，零横向溢出。默认夜航 390 两按钮从原来 y=284 提前至 y=185，触控高度 74 像素。见 `journey.txt` 与 `themes/*-research.png`。
- 390 夜航和 1440 经典分别下载带合成批注的知证对照报告.md 和 .html，报告断网独立打开，含“只读对照报告”、原件指纹、来源和批注，仅请求该文件。再开工具误选该 HTML 出现“下载摘录单”指引，未要求更换版本。见 `themes/night-harbor-390-{demo-reopen,readonly-offline}.png`。暖居 320 与轨道 375 在同一流程完成真摘录单、错误原件、正确原件、定位原文、改批注、再下载。
- 暖居 390 和轨道 1440 在未交付的本机摘录中分别模拟访客 → 甲 → 乙 → 访客。原 iframe 移除，当前 DOM、表单、Web Storage、IndexedDB、页面地址中无上一轮标记，未发写入。见 `themes/*-switch-*.png`。
- `python -X utf8 -u scripts/verify-excerpts-transfer.py http://127.0.0.1:49317 --out <证据目录>/final-transfer` 退出 0。1280、390、320 下共 12 个独立会话，覆盖键盘/触控、只读错件后原批注保留、原件误选、重新选择成功、断网单份和 PDF 回稿。见 `final-transfer.txt` 和对应目录。
- `scripts/verify-evidence-product.py` 全部场景退出 0，临时重定向 OUT 到 `pdf/`。验证对读两份 PDF、扫描与加密件、来源与页码、错件、大小限制、取消、重开、身份和临时 URL 回收。见 `pdf.txt`。

### 00:52 北京时间 · 兼容性与自审

- 运行 `scripts/verify-excerpts.py` 的完整入口，临时重定向 OUT 到 `prior/`，退出 0。覆盖 1280、820、390、375、320、812 宽度，合成检索、失败响应、RIS、BibTeX、文献精读、原页摘录、账户交接、冲突、取消重试、双 PDF 与旧工作台的访客、成员、站主、空课题及断线。包含对 `verify-tools-v7.py` 知证分支的直接调用。见 `prior.txt`。另用 `verify-excerpts-transfer.py --width 812` 验证 812×375 横屏，4 个会话通过，见 `wide-short.txt`。
- 用原浏览器夹具对知证正文施加 125% CSS 缩放，可用宽度 320、390、1280，逐个验证横向溢出量为 0。键盘从制作按 Tab 到重开，Enter 误选 MD 后焦点仍在重开，Shift+Tab 返回制作，Enter 打开原件，焦点落到查找原文。窄屏放大后部分提示会分行，按钮均可用。见 `magnified/zoom-*.png`。这是 CSS 放大场景，未模拟真实系统辅助字体设置。
- `pnpm exec next typegen`、`pnpm exec tsc --noEmit --pretty false --incremental false`、`node node_modules/eslint/bin/eslint.js --max-warnings 0` 针对改动的 3 个 TS / TSX 与 Node 测试文件，退出 0，见 `types.txt` 与 `lint-final.txt`。Node 42/42，含陌生 HTML 拒绝、旧版格式、篡改、原件和选段复核，见 `node.txt`。核对最终变更，四个旧脚本中原有知证按钮改为对应的新可访问名称，保留原断言。未改公共报告生成器或数据协议。
- 改动共 12 个文件，按 UTF-8 复读未检出替换字符或连续问号。git diff --check 退出 0，Windows 提示后续换行为 CRLF。
- 本轮使用本机开发端、真实 Chrome 的自动化窗口及合成资料，未使用真实 OAuth、生产数据库、外部模型或互联网传输个人正文。生产构建和部署由主控确认。真机、用户代码 review 和用户手动验收待核。

## 手动路径

1. 首页 → 技术作品集 → 证据对照 → 打开证据对照。在“对照两段原文”改一条批注，点“只读报告 HTML”。浏览器打开知证对照报告.html，可离线阅读和打印。选“重开摘录单”误选这份报告，应提示正确文件，保留刚才的内容。
2. 点“制作摘录单”，选择有文字层的 PDF 或 UTF-8 的 TXT、MD。勾选原文，手机点“已选”，写批注后点“下载摘录单”。保留原件和下载的 HTML。
3. 从左上工作台菜单返回技术作品集，再进知证，选“重开摘录单”。可同时选原件和 HTML，也可先选 HTML 再按提示选原件。核对原文位置、标题、批注，修改后二次交付。
