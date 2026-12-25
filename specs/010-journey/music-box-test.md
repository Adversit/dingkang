# 010 T08 · 手摇八音盒验收

对应 [专项规格](music-box.md)。时间为北京时间，独立工作树 codex/v7-astra。主站发布、真实手机、实体打印、机芯进纸、连击和客户签收另验。

## 2026-12-25 22:24 · 首个联调切片

- 先在项目指定的 010-journey 下运行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks。找到本期规格与任务，先提交音乐盒 URL 和试制接口 89623a3，接收共享二维码许可 77a1cea。
- 执行 node --experimental-strip-types --test tests/music-box.test.mjs tests/lantern-share-qr.test.mjs，共 11 项通过。执行 tsc --noEmit --incremental false --pretty false 和针对组件、入口、音乐盒 TS 与 Node 测试文件的 ESLint，退出码为 0。
- 独立 Vite 49325 与 Chrome 受控浏览器。首版桌面 1366 × 850 和模拟触屏 390 × 844 已查看。点击自动演奏、做纸带，实际下载一页 A4 PDF 和 180 × 41 毫米 SVG。PyMuPDF 的 MediaBox 为 595.27557 × 841.88977 pt。OpenCV ArUco 在整页 144、200、300、304.8 dpi 读到正确的本机旋律链接。OpenCV 默认检测器在首版高分辨率整页上有漏读，需复核。证据在 outputs/v8/exhibit 的 desk1、mob1、proof、sample 等文件。其余动作和性能待完整测试。
