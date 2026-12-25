# 010 T08 · 从声音到纸谱验收记录

2026-12-26 北京时间。范围及验收项见[专项规格](music-box-sound.md)。现场输入限本地合成样本与模拟设备。证据置于 outputs/v8/exhibit/ 的 sound-* 目录，临时夹具在 work/v8/exhibit。

## 00:02 前置

原工作树 codex/v7-astra，HEAD 3ee0934，工作区干净。运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 specs/010-journey 和 tasks.md。已与作品集分支核对两个挂载点的契约与可访问名。

## 00:04 S1 首轮

先写 tests/music-box-sound.test.mjs，运行 `node --experimental-strip-types --test tests/music-box-sound.test.mjs` 先报缺少本轮模块。补齐模块后，波形断言把 580 毫秒当成静音。样本首个音从 140 到 610 毫秒，实际静音到 690 毫秒，切换到 640 毫秒验证音间的空白。重跑 4/4，涵盖正负峰、尾部、不齐起音、修前后同速、改变第 4 拍、空拍和 MIDI 60/97/144 拍。独立解析器 mido 1.3.3 安装在 work/v8/exhibit/midi-check，未改项目依赖。

## 00:08 S1、S2 旧通道初查

在 work/v8/exhibit/serve.cjs 通过 Vite 挂载当前工作树，127.0.0.1:49325。首轮关联 Node 58/58、改动相关 ESLint 和全仓 `tsc --noEmit --incremental false` 退出 0。运行 `python -B -X utf8 scripts/verify-music-box-hum.py http://127.0.0.1:49325 --out G:/AI_projects/1124/outputs/v8/exhibit/sound-hum`，桌面、触屏模拟、模拟录音和低动效合计 9 个情境退出 0。首次单击示例会增加 24 个拨弦声部，先核对该段，重新分段捕获原声和后续两组各 32 个声部，原测试对数量、间隔、改音、URL 和 SVG 孔位的断言保留。截图复核发现示例长音响度过于平整，波形相似。下一轮调整实际信号响度，再测发生时刻和声音。

## 00:11 S2、S3 声图首轮与来源

- 增加真实的强弱起伏后音区、各拍起始帧和每分钟 97 拍保持稳定。以临时 PYTHONPATH 指向 mido 目录，运行 `scripts/verify-music-box-sound.py http://127.0.0.1:49325 --mido --out G:/AI_projects/1124/outputs/v8/exhibit/sound-main`，Chrome 159.0.8154.113 桌面 1366×850、模拟 390×844、320×640 和 812×375 两组低动效、合成 WAV 缺拍和音频不可用合计 6/6。Web Audio 第 4 拍实测频率移调后拨 495.106 Hz，八音取轨拨 523.251 Hz，手动降音后拨 440 Hz。四宽均有六次非零音频输出。mido 读取各 100 字节单轨 MIDI，改后八音与下载 SVG 八个孔对应。详见 sound-main/evidence.json。
- 阅读 OpenAI 官方 Skydive 和开发者社区 Romain Huet 原帖。临时 `work/v8/exhibit/astra-review.py http://127.0.0.1:49325 --out G:/AI_projects/1124/outputs/v8/exhibit/sound-learn` 复测 1366、390 的两期案例、编排修订、口令、手动接管和第三拍。两端确认「ChatGPT 桌面端」和本地模拟说明，设备调用 0。见 sound-learn/review.json。专项使用无剪贴板夹具，未运行含剪贴板读写的整套 verify-astra.py。
- 复核发现，修后若仍用原声的非等距横轴，访客很难理解均匀孔距。下一轮替换播放图层，凸显实际的孔位变化。

## 00:16 S1–S4 纸带图层与离线成品

- 00:14 首次比对真实纸带图层，`scripts/verify-music-box-sound.py` 同上，输出换到 sound-paper。6/6。修前显示波形与实测曲线，修后图层第 4 孔在 20.5 毫米的 C5 轨，降一音后移至 24.5 毫米的 A4 轨。重听、手调、隐藏和切换可释放原音频。合成 WAV 缺拍时纸带确有 7 孔，第 4 拍空白，手工补入后该孔对应 34.5 毫米，保留无原音提示。调整拍号和音名间距后重新检查。
- 最终产品代码用 `node --experimental-strip-types --test` 运行 tests 的 music-box、music-box-hum、music-box-sound、music-box-check、music-box-workshop、lantern-share-qr、astra-studio、astra-kiosk、porcelain-mesh 共 9 文件，58/58。专项组件、音乐盒逻辑与测试 ESLint 无诊断，`node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false` 退出 0。原 `scripts/verify-music-box-hum.py` 全项再次退出 0，证据 sound-original/all.json。含 4 类无效输入、7 音补拍、拒绝和迟到、模拟设备自动和手动停止、取消、分享与刷新、打样。
- 离线成品沿用本机 esbuild 和 React 入口。临时夹具 `work/v8/exhibit/offline-sound.cjs` 打包 HDR 与许可，替换返回为「说明」，离线版不含录音和外跳入口，移除线上分享与失效二维码，保留原纸带尺寸。`offline-check.py` 断网 Chrome 双宽打开、帮助、播放、纸面和 SVG、导入、示例改谱，无网络请求和设备访问。脚本首次在离线版等待音频结束时，Playwright 的 `wait_for_function` 被 CSP 拒绝动态执行字符串，见 sound-offline。保持原 CSP，改为等待真实控件变化并读取音频上下文关闭状态。临时 PYTHONPATH 指向 work/v8/exhibit/midi-check，`scripts/verify-music-box-sound.py file:///G:/AI_projects/1124/outputs/v8/exhibit/MusicBox-Sound-to-Paper/index.html --mido --out G:/AI_projects/1124/outputs/v8/exhibit/sound-file`，6/6。包括键盘、手指模拟、两组降动效、缺拍和无音频。
- `pack-sound.py` 生成独立交付 `outputs/v8/exhibit/MusicBox-Sound-to-Paper.zip`，2,266,662 字节，SHA-256 `a2d0a3edcf7c28fec4aedb674f3c1c35aae5f818b3ed80732d59121a3d405994`。ZIP 六文件逐字节回读与完整性核对。index.html 2,922,541 字节。含先读我、来源与许可、A4 试制纸谱、SVG 切割图、八音盒-97bpm.mid。示例原信号由网站自制合成，随包三份谱面和初始八音盒均为访客把第四拍从自动建议 C5 下调到 A4 后的版本。前期纸带工坊包保留。

## 00:17 解包、重测和边界

- 运行 `work/v8/exhibit/offline-check.py outputs/v8/exhibit/sound-reopen check outputs/v8/exhibit/MusicBox-Sound-to-Paper.zip`，解到新目录。Chrome 双宽断网重新取得试制纸谱和 SVG，单页 A4 尺寸校验通过，无非预期请求。已查看校准线、曲名、纸带方向、孔轨与纪念卡。
- 最终脚本 `python -B -X utf8 scripts/verify-music-box-sound.py http://127.0.0.1:49325 --mido --out G:/AI_projects/1124/outputs/v8/exhibit/sound-vite`，Chrome 159.0.8154.113 的 6/6。`file:///G:/AI_projects/1124/outputs/v8/exhibit/sound-reopen/index.html --mido --browser msedge` 输出 sound-edge，Edge 159.0.4402.78 的 6/6。每组都比对播放图层与切割图八孔的 x、y 和半径，核对 MIDI 时值、速度、孔位对应音高和修后重听。专业读谱软件的编曲体验未代验。
- 已复核 1366、390、320、812 桌面和模拟触屏截图。键盘确认和触屏操作均在临时访客浏览器完成。现场线路从「哼成纸谱」点「试试合成示例」，听第三到第五拍，等待修后出现纸带，再把第四拍降至 A4，点「听修前后」。点击「存 MIDI」下载或点「装入纸谱」和「做纸带」导出。现场录音与机芯仍需客户使用自己的设备实测。手机为浏览器模拟，未接入真实麦克风。没有发布、线上验收、用户代码评审或手动验收。由主控集成后验证入口及回程。

## 00:19 站内动效开关

原离线包和网站都按系统 prefers-reduced-motion 停用装饰动画。站内另有 app/page.tsx 的 data-motion 开关，已在专属 CSS 增加一条作用于该祖先的规则。断网包没有工作台祖先，保留上面已解压验收的版本。浏览器脚本在本地夹具模拟该属性后核对动画数量为零、拨弦和图层高亮仍有效。重跑同一条 Chrome 命令，输出换为 sound-motion，6/6，四宽均有 hubMotionOff 记录。全案仅 13 个专项文件，未修改入口契约、存档、后端、共享路由和用户账本。
