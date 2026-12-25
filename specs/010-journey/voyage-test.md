# 灯塔邮航 · 潮路验收

2026-12-25，北京时间，codex/v7-games 的本地工作树，服务 127.0.0.1:49331。Playwright 使用独立匿名 Chrome 触摸视口，阻断外部请求及业务接口，session 返回匿名。实体手机、用户手动验收与生产站另计。

- 22:22 首航旧界面和送达后面板保存在 outputs/v8/arcade/before-voyage.jpg、before-delivery.jpg。按原路线送三封得 390 分。
- 22:27 390×844 触摸首航后进入暮潮湾，经过三处金标并交信得 480 分。
- 22:28 320×568 触摸时发现提示换行引起海图下移。暮潮湾先从 (60,350) 直撞底部暗礁，再走 (120,250)、(300,270) 到右下港，金标漏判只得 120 分。精简提示使操作前后海图边框保持 x=25.45、y=192.83、宽 269.09、高 313.94 CSS 像素，再测同一手势得 150 分。图见 outputs/v8/arcade/mobile-retry.jpg 和 mobile-next.jpg。专项浏览器脚本增加位置与分数断言。
- 22:30 运行 node --experimental-strip-types --test --test-reporter=spec tests/short-voyage.test.mjs。首轮时间差断言出现 IEEE 浮点减法末位误差，改用严格比较绝对调度时刻，5/5 通过。独立路线搜索在 20 单位键盘网格对三张新图逐图遍历 8 种金标选择，24 种均可全船体送达，航迹与危险半径至少再留 10 单位。另核验四海图重试线、同段重复点亮、取消后续划、触礁回退、沉船无下一航、静态快照、静音及船号休止位。
- 22:32 初次附加音频采集时将 MediaStreamAudioDestinationNode 直接传给 MediaRecorder，脚本报参数类型错误，改用该节点的 stream。首轮浏览器巡检发现部分金标光圈靠近礁石，调整 4 个坐标，增加中心到各危险圈和港区边缘间距大于 31 的校验，Node 6/6。补充暮色反光、夜海星屑与雾中鱼群，复查色彩与遮挡。
- 22:34 Chrome 自动回归。python -X utf8 work/v8/arcade/p1_guest.py http://127.0.0.1:49331 short webgl lifecycle 和 python -X utf8 work/v8/arcade/rounds_guest.py --base http://127.0.0.1:49331（含 --desktop 再跑一次）退出码 0。临时启动器只给 tests/arcade-browser.py 及 scripts/verify-rounds-b.py 限定匿名会话、拦截业务与外部请求、重定向证据。原断言保留。验到触摸鼠标投递、静音、暂停与重开、编码失败再试、WebGL 禁用、船模请求失败、上下文丢失后续航、桌面与手机营救重开。旧首航 390 分且完成触摸不会误点新面板。证据 outputs/v8/arcade/p1/127.0.0.1。

## V1 至 V5 复核

22:34 运行 python -X utf8 scripts/verify-voyage.py --base http://127.0.0.1:49331，Chrome 159.0.8154.113。证据位于 outputs/v8/arcade/voyage/。采用电脑上的 Chrome 触摸/鼠标与键盘事件，WebGL 允许使用 SwiftShader。每场检查出航前没有音频实例、按钮最小 44×44 CSS 像素、可见区域和页宽、每封信分数、无页面错误、无写请求及游玩导出过程中无业务 API。

| 主题、视口 | 实际流程和分数 | Web Audio 采样峰值 |
| --- | --- | --- |
| 夜港 320×568 | 首航 390。暮潮湾触礁、重试拿 150，暂停重开，触摸取消后续划，沉船重开与静音恢复，满灯 480，留在本图重玩 | 0.33633 |
| 灵感 390×844 | 3D 触摸完整四航，390、480、480、480，下一航回到晴帆港 | 0.26318 |
| 经典 812×375 | 禁用船模请求、减弱动态，二维海图触摸完整四航，390、480、480、480 | 0.34206 |
| 暖居 1440×900 | 3D 鼠标航行，暮潮湾首封用真实方向键投递，完整四航 390、480、480、480 | 0.34060 |

保存 390-chart-0.png 至 390-chart-3.png 和 812-chart-1.png，均为 1080×1440，无 PNG tEXt 和 iTXt 块。目视复核暮潮湾纪念卡的航迹、邮戳三处亮标、最终泊船和 480 分。390-open-2.png 为星夜峡，390-open-3.png 为薄雾岛，812-signals-1.png 为无模型时的浮标与航向。试听 signal.wav，2.22 秒暮潮湾末封实际游戏音轨，含三灯信号与结尾双音。该文件只采集浏览器游戏的 Web Audio 节点，无系统和麦克风录音。

22:35 专项 pnpm exec eslint 检查 lib/short-games 内本项四份 TS、components/ShortGame.tsx 与 tests/short-voyage.test.mjs，退出 0。临时隔离 tsconfig 最初未导入 Next 的 CSS 模块声明，显式列入 files 后识别到水雾画笔需允许渐变。将 stroke 的颜色参数声明为 string | CanvasGradient，运行时行为不变。pnpm exec tsc --project work/v8/arcade/tsconfig-voyage.json 退出 0。node --experimental-strip-types --test --test-reporter=spec tests/arcade-*.test.mjs tests/short-*.test.mjs tests/game-refresh.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs 共 196/196，0 跳过。日志见 outputs/v8/arcade/arcade-node-results.log。git diff --check 和本项 10 份文件 UTF-8 复读通过。全仓构建和生产部署交主控。
