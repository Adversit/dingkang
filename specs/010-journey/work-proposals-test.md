# T09E · 方案交付验收

2026-12-26，北京时间。本机 codex/v7-tools，起始提交 e3a0ea4。证据目录 G:/AI_projects/1124/outputs/v8/tools/proposals/。使用 Vite 49318 和隔离浏览器。公开域名由拦截模拟，脚本只从本机读取模块。

## 前置与探测

01:27 先运行 tests/work-proposals.test.mjs，旧版缺少 proposalFor（red.txt）。01:31 复用 scripts/verify-qr-reading.py，jsQR 1.4.0 在专用目录 npm pack --ignore-scripts，实际文件摘要 bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859 与原脚本要求一致。

- Chrome 159 初轮见 qr1.txt。三种阅读器均从 19 张网页实际显示和 19 张 A4 的码区读回正确的完整地址。51 份生成原图中，jsQR 与 OpenCV ArUco 均读出 51，普通 OpenCV 读出 50。失配目标是本地模拟地址 http://localhost:49318/?space=portfolio&view=show&work=agent&style=cozy 的 360 像素原图。正式域名组合与 127.0.0.1:49318 组合均读出。保留原判据，按旧测试的 49331 参照地址另验。

## 首次视觉复核

01:33–01:35 预览四件作品的真实封面。首版 A4 家乡页留有过多底色和空白，第二版调整打印底色、图文占比、字号与表格间距。qa2.txt 中 12 份案例单页均解码到正确的公开网址，四种 600 字备注均打印为两页。v7.txt 原入口脚本四主题各 320、1440 共八种页面环境通过。按规格补充现场核对后另作正式验收。

01:35 使用 work/v8/tools/proposal-reader/legacy-probe.py 和原脚本的 charts、layout、print_check、readers、download。使用原参照地址的 48 张样片，全部模块仍由本工作树 49318 加载，另有 3 张直接从本工作树下载的现场样片。三种读码器的原图 51/51、网页 19/19、纸面区域 19/19。见 qrref.txt。另测 localhost:49318 的暖居架构实验室原图，连续三次 SHA-256 为 81b4688de7b73df414368a0a87e22fb4b5132007a2002d33e5d23d269d17465d，普通 OpenCV 三次均未读到值，另两种读码器均正确。保留 reference-chrome/localhost-49318-cozy-agent.png 和失败证据，未修改共享二维码算法。

## 纸样操作

01:37 第三轮中，十二份纸面效果图补齐了 36 个按场景拟定的核对点，手动视觉复查发现第一个输入框的键盘焦点轮廓也随纸面保留。已在打印介质隐藏焦点环，保留屏幕键盘提示。ESLint 首次报告一处原生图片警告，预览改用 Next Image 的 unoptimized 模式直接显示原始 WebP，未引入站外图片处理。01:38 第四轮十二份 PDF 先后通过单页、二维码和图文不重叠断言。每份空白与首项勾选版用 144 DPI 灰度图逐像素检查，差异只位于首项勾选框内，重开恢复初始空值。见 qa4.txt。

## 可交付样片

2026-12-26 01:41。outputs/v8/tools/proposals/交付/ 下保留 12 种场景的 HTML 与 A4 PDF，共 24 份。对应为触屏互动展柜、活动现场大屏、品牌短片制作、文旅推广网页、研学活动、乡村展厅、研究组共读、项目尽调、技术选型评审、研发复盘、产品方案评审、课堂演示。使用同一浏览器模板生成空备注公开样片，网址按正式域名构造，封面取本仓库内的公开缩图。没有联系外部客户或访问真实账号。

- 每份 HTML 22,157 至 35,212 字节，PDF 162,564 至 266,133 字节。逐份摘要和字节数见 samples.txt，预览图见 previews/。印刷样片都带正式站域名，核对每个 PDF 的所有可点击目标，无作者账号字段。
- 输出文件「丁康-十二份产品方案.zip」为 2,575,981 字节，SHA-256 为 6bc3ce0b336097b640eaa2f11eb4e028a3d3d350d2a203403f48a9641b52f1a4。压缩包 24 个文件已逐个解压并同成品比对，中文文件名和字节均一致。样片按本轮代码生成，当时各产品访问和站点部署另行验证。
- verify-portfolio-v7.py --cases gallery --widths 320 390 1440 --scan 配合 jsQR，在 12 个浏览器环境验证四种风格入口、原预览、下拉切换、二维码与断网文件，见 v7-final.txt。verify-portfolio-route.py --area identity 的 classic、night-harbor 各 390 与 1440 模拟账号 A/B 和访客切换，旧对话框收起、备注清空，见 identity.txt。
- 正式模板的二维码复核见 repeat-chrome.txt 和 edge.txt。Chrome 159.0.8154.113、Edge 159.0.4402.78 分别用普通 OpenCV、OpenCV ArUco 与 jsQR 验证。两浏览器每个读码器各通过源图 51/51、显示图 19/19、打印图 19/19。每套 48 项参照源图来自旧脚本的 3 个域名配置、4 个主题、4 件作品。16 份公开网址模拟对象使用旧版单图调用。3 份直接下载的双图件来自本地 49318，分别为研究 320 / 1440、家乡 390。单图与双图分别断言 1 与 2 张图片，并核对码图边界。Chrome 先有一次 Vite 错误遮罩阻挡点击，见 qr-final.txt。独立检查和完整重跑不再出现。额外 localhost:49318 探测的单一 360 像素组合在两浏览器各复现三次普通 OpenCV 失败，未计算进原有参照组。

## 实际入口和检查步骤

- 以 Node 22.14.0 运行 node --experimental-strip-types --test，范围 tests/ 下 work-proposals、portfolio、portfolio-route、portfolio-touch、portfolio-take 的 .test.mjs，23 项通过（node-final.txt）。pnpm exec next typegen 和 pnpm exec tsc --noEmit --pretty false --incremental false 退出码 0，见 ts-final.txt。对 WorkBrief.tsx、product-sheet.ts、work-proposals.test.mjs 使用 ESLint --max-warnings 0，退出码 0（lint-final.txt）。
- python -X utf8 -u scripts/verify-work-proposals.py --base http://127.0.0.1:49318，使用 --out 指定上述证据目录。qa4.txt 为交付样片和本机已下载文件的离线重开。每件作品分别切换三个场景，逐条核对弹窗的成果和三项操作说明与导出正文一致，切换保留自填要求，关闭即清空。两种尺寸合计 24 次下载，另有 320 宽度下的无封面、无二维码场景，保留文字提示与公开链接。所有实用正文和本地打勾功能无需联网。页面没有脚本，未自动访问网络，手动打开公开链接需要网络。
- 现场复核可在任一主题打开作品集，进入「产品方案」，选三种场景，对比预览和验收办法。填一条要求，点「下载方案」。断网打开 HTML 后使用空格或点选三项核对框，打印 PDF，重新打开原 HTML 确认勾选空白。超长或超过三行的要求进入附页。扫码和链接应回到同一件作品与同一套主题。
- 本轮没有在生产站点下载、联机跟随链接或扫码，没有操作真实账号、实体终端、打印机或客户设备，未执行外部审核或分发。模板采用公开体验入口，未对现场服务、客户委托、实物纸带、当地路况或真实项目结论作保证。

01:43 追加 --area live，见 live-final.txt。四件作品短备注含换行、引号和伪脚本，打印均为一页且显示原文。600 字合成输入完整保留，打印均为两页，第二页可读到末尾。封面尚在读取时取消生成，核实 AbortSignal 触发、中止后无文件下载，关闭重开后输入为空。初期取消夹具分别遇到按钮切换忙态名称、拦截请求已中止后再次写回和悬挂的请求处理器，改用受控挂起的专属封面读取，直接监听产品传入的 AbortSignal。未改业务取消逻辑。
