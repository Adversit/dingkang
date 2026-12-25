# 星海三章 · 风铃合奏验收

2026-12-25，北京时间，codex/v7-games，62b0625 上的本地改动。自动检查与独立 Chrome 真实交互，用户手动验收、实体手机、平台审核及部署另计。

- 22:07 运行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，返回 010-journey 与 tasks.md，已读总计划、清单和验收约束。
- 22:11 改前，独立 Chrome 360×696 触摸视口快速点击当前亮铃十二次，3 心、1590 分，保留基线 outputs/v8/arcade/before-bells.jpg。
- 22:16 Vite 将依赖缓存放入 work/v8/arcade/vite-cache 时，CommonJS 插件重复处理 react-server-dom-webpack，出现 multiple default exports。缓存改为隔离目录 work/v8/arcade/node_modules/.vite 后，127.0.0.1:49331 可联调。未改项目配置。
- 22:17 运行 node --test tests/arcade-bells.test.mjs，5/5。覆盖三档细拍与快速通关、错拍重试、音频调度与开关、PCM 逐样本/旋律频谱与 MIDI 对照、非法谱面。
- 22:17 运行 python -X utf8 work/v8/arcade/p1_guest.py http://127.0.0.1:49331 trilogy history practice lifecycle。该临时启动器载入 tests/arcade-browser.py，将 session 固定匿名、阻断其余 API 和外部请求并重定向证据，不改行为断言。Chrome 159.0.8154.113 的 390、812、1440 宽度均实际走完三章，三局各 3940 分，独立访客每局尝试和通关均 1。Web Audio 复听峰值分别为 0.30771、0.30771、0.29113。390 宽下载 132 字节 MIDI，12 音与谱面逐一对应。旧星级、历史分、旧远征、坏档隔离、经典循环、暂停、前后台、练习不写正式纪录、键盘和旋屏断言通过。图像及 MIDI 在 outputs/v8/arcade/p1/127.0.0.1。

## B1 至 B5 复核

22:19–22:20 运行 python -X utf8 scripts/verify-bells.py --base http://127.0.0.1:49331，Chrome 159.0.8154.113，匿名独立上下文，站内真实工作台及 iframe。旁路音频分析器读取游戏与回放的峰值。各场景都下载两种文件，核对 12 个音的频谱主峰、MIDI 音高和演奏顺序，核对链接释放和练习记录隔离。输出位于 outputs/v8/arcade/bells/，结果见 results.json。

| 视口与输入 | 结果 | 游戏、复听输出峰值 | WAV 峰值 |
| --- | --- | --- | --- |
| 320×568 触摸 | 钟身、提示和按键快速通关，1590 分 | 0.62809、0.14376 | 17556 |
| 390×844 触摸 | 首拍起奏，随后 11 拍合拍，3 心 2470 分 | 0.30877、0.23515 | 20635 |
| 812×375 横屏、减弱动态、静音 | 无复听键，可主动下载 | 0、0 | 17463 |
| 1440×900 键盘 | 三次错键后重试、暂停与续玩、1590 分 | 0.49121、0.13720 | 17785 |
| 360×740 关闭 AudioContext | HTML 音频回放时间前进且高亮，切后台停止 | 无合成分析通道 | 18522 |

五个场景均无脚本报错、无外发写请求，复听和下载无业务 API。控件命中区均至少 44×44 CSS 像素，检查 320 与 390 竖屏及 812 横屏结算，无裁切。试听 390-song.wav，动作主音清晰，低音回应后收尾。下载 240284 字节，24 kHz、16 位、单声道、5.005 秒。关闭 Web Audio 的回退路径只核验媒体播放状态及谱面，不以此推算扬声器效果。

执行 pnpm exec eslint 检查本项六个原生模块和 tests/arcade-bells.test.mjs，退出 0。node --test tests/arcade-*.test.mjs 合计 80/80。git diff --check 通过，Windows 提示 app.mjs 工作区换行。UTF-8 严格复读本项 11 份源码、脚本与文档，未见替换字符或连续问号。
