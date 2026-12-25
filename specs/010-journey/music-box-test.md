# 010 T08 · 手摇八音盒验收

对应 [专项规格](music-box.md)。时间为北京时间，独立工作树 codex/v7-astra。主站发布、真实手机、实体打印、机芯进纸、连击和客户签收另验。

## 2026-12-25 22:24 · 首个联调切片

- 先在项目指定的 010-journey 下运行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks。找到本期规格与任务，先提交音乐盒 URL 和试制接口 89623a3，接收共享二维码许可 77a1cea。
- 执行 node --experimental-strip-types --test tests/music-box.test.mjs tests/lantern-share-qr.test.mjs，共 11 项通过。执行 tsc --noEmit --incremental false --pretty false 和针对组件、入口、音乐盒 TS 与 Node 测试文件的 ESLint，退出码为 0。
- 独立 Vite 49325 与 Chrome 受控浏览器。首版桌面 1366 × 850 和模拟触屏 390 × 844 已查看。点击自动演奏、做纸带，实际下载一页 A4 PDF 和 180 × 41 毫米 SVG。PyMuPDF 的 MediaBox 为 595.27557 × 841.88977 pt。OpenCV ArUco 在整页 144、200、300、304.8 dpi 读到正确的本机旋律链接。OpenCV 默认检测器在首版高分辨率整页上有漏读，需复核。证据在 outputs/v8/exhibit 的 desk1、mob1、proof、sample 等文件。其余动作和性能待完整测试。

## 22:26 · 首轮主站联调

在主控已整合 616f659 的 49331 本地 Vite 工作台，执行 python -B -X utf8 scripts/verify-music-box-hub.py http://127.0.0.1:49331 并指定独立输出目录。阻止写入请求，拦截站点的会话请求返回访客。1366 × 850 及 390 × 844 触控模拟均成功。直达 1.2.15.21.116.01234567，改首音、拍速后刷新仍为 1.2.15.21.73.11234567，自动演奏、暂停和纸带打样预览能用。万花琴导入公开 CC0 图片作私人输入样例和音乐瓷的青釉钵改谱，均打开真实八音盒页。新页无 opener 和 referrer，链接只有 space、demo、lens，分别是 1.0.57.100.92.04330634 和 1.2.15.21.116.11234567。原来访客页保留图片或器形，原窗口与新页均无写请求、文件名外传和页面异常。证据在 outputs/v8/exhibit/hub。

## 22:32 · 二维码尺寸与纠错复核

- 主控授权把音乐盒的二维码改用原库 M 级并保留白名单。项目原编码器输出比对脚本在临时目录 work/v8/exhibit/qr-check.py。Node 22.14 --experimental-transform-types 调用仓库 QrCode.encodeText，以 444 px 正方形、四模组以上净空、黑白本地数组生成，OpenCV INTER_AREA 缩放到 150、200、291、337、444、551 px，再由 QRCodeDetector 读取，计非空次数。
- 测试正式域名 https://dingkang.vercel.app 及本机 127.0.0.1 的 49325、49331 端口。六曲为首套预置、连续八音、改首拍慢曲、私图流程的纯曲谱、全低音、第二套预置。Q 分别读出 36、26、31 个，共 93/108。M 分别为 36、36、36，共 108/108。此项为二维码内容变化触发的数字图案试验，未联网访问生产，纸面成品在浏览器下载部分另验。

## 22:33 · 机械手势

首测 390 触控快速拉纸后直接点回卷，得到 pointerdown、pointerup 且缺少随后 click，回卷没有发生。给机芯表面添加与音乐瓷同样的 touchstart 原生触摸接管。无延迟地重跑 scripts/verify-music-box.py --case play，1366 与 390 两组均通过。按实际画面红色手柄定位，手转一圈触发四拍。144 拍/分的测试音阶 C4、D4、E4、G4、A4、C5、D5、E5，量取 Web Audio 八组实际振荡器的基频和 .start 计划，七个间隔均 416.667 ms。输出旁路峰值 0.2518，八次界面高亮对应音频时钟偏差 0–11 ms。证据为 outputs/v8/exhibit/trials/play.json。

## 22:34–22:37 · 完整专项回归

运行 Chrome 159.0.8154.113、Python Playwright、OpenCV 与 PyMuPDF。使用独立 Vite 的三个真实组件和隔离访客环境。命令 python -B -X utf8 scripts/verify-music-box.py http://127.0.0.1:49325 --out <本地独立证据目录>，同样可对集成工作台运行。命令支持 --case play、print、layout、failure 与 --browser msedge。默认 all 退出码 0。证据为 outputs/v8/exhibit/final/all.json、桌面和触控截图、两份 PDF 与 SVG。

| 验收 | 已观察的结果 |
| --- | --- |
| M1、M2 | 手动一圈、快拉后立即复位、暂停接管、左右键、Enter、Home、静音、改谱、恢复和分享通过。模拟页面隐藏，输出衰减后为静音。1366 和 390 的基音依次为 261.63、293.66、329.63、392、440、523.25、587.33、659.26 Hz。间隔 416.667 ms，旁路峰值 0.2518，界面高亮相对计划时刻两组最大偏差 16 和 11 ms。 |
| M3 | 320 × 640、390 × 844、812 × 375、1024 × 768、1440 × 900 均可换曲，无横向溢出。主操作至少 44 × 44 CSS px，八个滑轨宽至少 34 px。横屏控制放到琴身右侧。低动效完整播放期间记录到 16 次 WebGL clear，结束后停止重绘。拦截环境光后保留方向光，主动丢失上下文后原拍继续、无 WebGL 时可操作。模拟剪贴板拒绝、无声卡接口及 PDF 编码失败后恢复重试成功。 |
| M4 | 两份实际导出各为 1,121,443 和 1,119,381 字节，覆盖全音阶演奏与一排低音连续打孔。重读单页 210 × 297 毫米 PDF，检查 12 px/mm 下两条带的外边、光栅孔圆心与孔径、50 × 20 毫米校准线及 SVG 的毫米外框和八个圆。每份的 144、300 dpi 整页和裁卡分别经普通 QRCodeDetector 与 ArUco，16 项全部读回本地同一曲谱地址。用 Poppler 和 PyMuPDF 检查每页排版、试音说明、赠言位置。扫码目的地址取生成时的本地开发端口，测试文件不用于对外投放。 |
| M5 | node --experimental-strip-types --test tests/music-box.test.mjs tests/lantern-share-qr.test.mjs tests/astra-studio.test.mjs tests/astra-kiosk.test.mjs tests/porcelain-mesh.test.mjs 共 40 项通过。node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false 与音乐盒源码、万花琴及瓷器入口、共享二维码和新增 Node 用例的 ESLint 退出码 0。 |

22:38 增加离开时 AudioContext 已关闭和 URL 已清理两项。初版集成的两个视口完成上述退出后，触摸模拟在新开的万花琴页面首次触碰“我的展品”未能展开。本分支沿用音乐瓷的 useHydrated，在浏览器接管前锁定万花琴操作，测试复用原万花琴验收的镜片已载入条件。待集成复测。

未进行实体机芯进纸、纸厚与延音判断、打印机校准、用户手动验收、物理手机和生产发布。双构建与站点交付由主控记录。

## 22:41–22:44 · 2d66887 整合回归

- 在主控 49331、Chrome 159.0.8154.113 上运行 scripts/verify-music-box.py 的 all，退出码 0。M1–M4 同条件，1366 与 390 的音频峰值 0.2518，七个间隔均 416.667 ms，界面触发对齐音频的绝对偏差 0–11 ms。取得 1,122,735 与 1,120,082 字节两份 PDF，16 项扫码均读回当前曲谱。五个宽度、低动效 16 次、两种降级和拒绝分支均通过。独立 49325 在 Edge 159.0.4402.78 以 --browser msedge --case print 复查两份 PDF 与切割 SVG，16 项扫码全读回。证据为 outputs/v8/exhibit/integrated-box 及 edge。
- 运行 scripts/verify-music-box-hub.py 复查从万花琴和音乐瓷开新窗。首测对还在加载的音乐瓷发方向键，旋律没有变。脚本明确检查两件作品的 inert 已为 false 以及音乐瓷首拍由 0 变 1。次测捕获一次 React Suspense 服务端未完成的页面错误，保留报错校验并加上出错页面地址。随后两次完整测试的桌面和触控均通过，未再触发该错误，原因未确认。2d66887 统一站点直达、编辑、重载、播放、暂停、打样、退出后声音上下文关闭并移除 lens、从两原作传乐谱且保留原页、无写入均通过。曲谱同首轮，证据为 outputs/v8/exhibit/integrated-v3 和 integrated-v4。
