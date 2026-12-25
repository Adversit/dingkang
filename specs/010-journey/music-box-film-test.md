# 010 T08D · 八拍音乐短片验证

对应 [专项规格](music-box-film.md)。以下均为 2026-12-26 北京时间。只用本机临时浏览器与通用曲谱。无实录麦克风或个人数据。

## 01:06 至 01:10 前置

确认 codex/v7-astra 干净，快进到 686cee6。运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 010-journey 和 tasks.md。核对现有纸谱与分享入口、三维视口、Web Audio 输出、行唐实时拍摄、旧离线工具与验证脚本。Chrome 159.0.8154.113 空白断网页检查到 Canvas captureStream、MediaRecorder 和 createMediaStreamDestination，isTypeSupported 返回 H.264/AAC 与 VP9/Opus、VP8/Opus。实际编码待成品复验。

## 01:13 至 01:20 首轮演奏与格式

在独立 Vite 49325 运行 MusicBoxStudio，使用 Chrome 159.0.8154.113 点击「录成短片」，手动测试脚本经真实保存链接读取临时样品，不从旧视频取画。首个默认谱 92 拍/分，1080×1920 H.264/AAC 48 kHz，8.587333 秒，247 帧约 28.76 帧/秒。首帧稳定起始，0.68 秒第一拍。音阶测得 262、330、392、523、440、330、294、392 Hz；八次起音相对谱面时刻偏移 1～2 毫秒。首拍灯亮始于 0.713 秒，末拍灯亮始于 5.288 秒。尾码回到本机原谱。初步离线构建脚本正常返回，HTML 2,945,060 字节。全仓 tsc 无诊断，专项 lint 初次有一条 Next Image 提示，后续更换本地卡片展示。正式样品与双宽验收见后文。

## 01:20–01:23 触屏与调整

首版 390×844 触屏模拟主动生成 MP4，720×1280，144 拍/分，6.722267 秒、约 3.0 MiB。目视对照发现预览播放器的原生下缘控制栏可能遮住右下角二维码。改用画面中轴的黄铜框，二维码上移并由 198 增至 276 个设计像素，完整留出下边距。取消重复的 PNG 预览图，直接保留本地画布。再跑 `node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false` 返回 0，专项 ESLint 无诊断，`node --experimental-strip-types --test tests/music-box.test.mjs tests/music-box-hum.test.mjs tests/music-box-sound.test.mjs tests/music-box-check.test.mjs tests/music-box-workshop.test.mjs tests/music-box-film.test.mjs tests/lantern-share-qr.test.mjs` 为 34/34。

## 01:23–01:27 旧体验回归

`verify-music-box.py` 在 1366 与 390 检查原演奏、分享、纸面二维码、回退和降动效。峰值 0.2518、144 拍/分的音距 416.667ms。`verify-music-box-sound.py --mido` 首次并行时，320 宽的第四拍文字断言从第三拍直接轮询到了第五拍。独立整轮重跑原脚本无改动，1366、390、320 等宽度与静音、导入通过，100 字节 MIDI、八孔纸面和声音符合原断言。`verify-music-box-hum.py` 在 1366/390 的合成、导入与模拟设备、320/812/1024 尺寸通过。截图与文件在 music-film 的 previous-play、old-sound-isolated、old-hum 目录。

## 01:29 当前谱读回

Chrome 159.0.8154.113 在 1366×850 本机夹具上，选「哼成纸谱」里的通用合成示例，第四拍降至 A4 后装入，键盘打开「录成短片」，暂停预览、播放、保存并模拟系统分享取消。`final/desktop.mp4` 为 6,340,556 字节，1080×1920，H.264/AAC 48 kHz，211 帧，末帧 8.2392 秒。按解码 PCM 与每帧灯位测得 262、330、392、440、440、392、294、262 Hz，灯位落后起音 4–30 毫秒。第 6.242、7.138、8.011 秒完整画面均读出同一 `1.0.57.43.97.02344310`，重开后八音和速度一致。测试将公开网址映射到 49325 本机夹具，所有网络请求由脚本接管，未访问生产或调起实际分享。关闭后没有残留的采集流、音频上下文和临时地址，未触发设备入口。

## 01:29–01:31 移动、离线和故障首轮

触屏模拟 390×844、DPR 2，开启现场静音后，720×1280 MP4 解码仍有 126 拍/分与八个预期音，最大灯光与起音差 81ms。关闭 WebGL、系统减弱动态、模拟无 MP4 编码时得到 720×1280 VP9/Opus WebM，八拍指示按拍切换，齿轮亮度变化由动态版 27.19 降至 0.38；两个片尾各三处整帧均识别同谱。320×640 和 812×375 下模拟启动取消、录制取消、隐藏、pagehide、声音超时、拒绝、编码器中断、缺失、预览损坏。首次恢复 MediaRecorder 时 Playwright 误将构造函数当回调，修正脚本后九项均通过；失效视频不提供下载，四张 PNG 扫码成功，MIDI 可识别，失败重试进入 WebM。各项关闭后流、临时地址、录制中实例、设备请求和打开的音频上下文均为 0。离线成品首次测得第 1 拍晚 137ms，超出 130ms 专项门限，后七拍在 21 至 49ms。保留原门限复测。

## 01:32–01:34 分离时钟与机芯预转

先去掉采集器上重复的 30Hz 节拍，按每拍整数画格刷新。移动短片最大灯位延迟降到 26ms，桌面和断网版首拍仍测得 165 / 203ms。以编码后画面查看，两段都在引子 0.49s 至约 0.86s 之间缺帧，恰逢第一批齿轮从静止变为旋转。将首个四分之一拍的走纸分摊到整段引子，使齿轮从开头匀速预转。重新建独立 `kiosk-roll`，断网双击后用户主动录制的 `roll/offline.mp4` 为 1080×1920、246 帧、29.58 fps，8 次起音与灯位偏差 39–50ms，通过同一门限。旧 `offline-check.py` 在第一版升级夹具 1366 与 390 无意外请求。

## 01:34–01:38 正式样品复核

预转后另一个桌面录制仍在第 1 拍测得 190ms 停顿。逐帧检查显示，1080p 大画面开头两次取帧之间会相隔超过 300ms。只给成片画布设置高频读取提示时仍观测到延迟。把静态图层和成片画布一起设置 `willReadFrequently`，避免采集过程在两种绘制路径上往返。采用相同压测门限和浏览器重新运行桌面、触屏、WebM、断网与故障组，证据在 `outputs/v8/exhibit/music-film/sample`。每轮从实际下载的视频独立解码音轨和画面，并从成片 3 个时刻以整帧重新扫码。系统分享由夹具拦截，确认只有一个文件且取消后预览仍在。移动端额外验证再录及取消，桌面端验证关窗焦点返回录制键。

| 规格 | 真实编码 | 画面与帧率 | 最大音画绝对偏差 | 片尾读回 |
| --- | --- | --- | --- | --- |
| 桌面 1366×850 | H.264 / AAC，97 拍 | 1080×1920，246 帧，29.69fps | 16ms | 6.234、7.148、7.997 秒扫码，重开后八拍及速度一致 |
| 触屏模拟 390×844 | H.264 / AAC，126 拍 | 720×1280，200 帧，28.06fps | 18ms | 5.093、6.005、6.856 秒扫码，重开一致 |
| 触屏，关闭 WebGL 与持续运动 | VP9 / Opus，144 拍 | 720×1280，196 帧，29.53fps | 48ms | 4.628、5.518、6.383 秒扫码，重开一致 |
| 断网 file 版 | H.264 / AAC，97 拍 | 1080×1920，245 帧，29.53fps | 7ms | 显示八音及节拍，无二维码 |

四组 PCM 采样率均为 48kHz，有八次完整起音，首尾各 250ms 静音。9 个故障分支和降级卡片均复测通过。桌面样品第 4 和第 5 拍都实测 440Hz，已按要求保留使用者在原谱上的修改。首份对外样品从该桌面实录逐字节复制，未转码或添加其他音画。

## 01:36–01:39 交付与复验

另存 `outputs/v8/exhibit/music-film/delivery/MusicBox.mp4`，SHA-256 `6454d89ce69433a666a2393ff051216fa5d979960e320a033edba09439299610`，7,207,206 字节，容器 8.286167 秒。出品说明 `MusicBox.txt` 附谱、制作过程及 Project Nayuki MIT 许可原文。样片中只有本项目合成旋律、程序图形和公开谱码。容器元数据检查只有时间、编解码与容器参数。新版 `delivery/MusicBox/index.html` 追加独立录制说明，2,945,951 字节，SHA-256 `f29164c6c1d311424ebcf1e7a3f97e9f028976bf1339f3f76039efb6a318a726`，另附来源与许可。旧 ZIP 保持原样。

`node G:/AI_projects/1124/work/v8/exhibit/music-film/offline-film.cjs <输出目录>` 使用本机交付工具独立构建。`python G:/AI_projects/1124/work/v8/exhibit/offline-check.py <独立副本目录>` 断网检查 1366/390 入口、纸谱、切割图、自动演奏、合成示例、说明和导入，未触发外部请求。另在交付原件 file 模式实际录制，结果在 `delivery-check/`，244 帧、29.42fps、最大偏差 14ms。全仓 tsc 及改动文件 ESLint 返回 0，原命令下所有 34 个 Node 用例再次通过。

复跑新验收用 `python -B -X utf8 scripts/verify-music-box-film.py http://127.0.0.1:49325 --public-qr --offline <独立工坊的index.html> --out <新证据目录>`。支持在本机工作台入口运行，也可映射仅挂载 MusicBoxStudio 的 Vite 页面。按 `--case desktop|mobile|webm|failure|offline` 选择。依赖 Python Playwright、Chrome、PyAV、OpenCV 与 NumPy。验收为本机 Windows 浏览器及触屏模拟。真实 iOS、安卓、系统分享面板、其他平台转码、机芯、部署与用户评价待另验。

## 01:39 客户端回放

对 `delivery/MusicBox.mp4` 用独立脚本 `work/v8/exhibit/music-film/test-sample.py` 关网打开。Chrome 159.0.8154.113 和 Edge 159.0.4402.78 分别在 720×1280 与 390×844 模拟触屏下 seek、播放、暂停，四次均取得 8.286167 秒。第 7.1 秒直接从浏览器播放器截图扫码，四次均为相同的公开八拍谱。无意外网络请求或页面异常。`delivery-check/playback.json` 及四张尾帧截图可查。
