# T06B · 星屿大营救移动工程验证

## 首轮离线试玩

2026-12-26 北京时间，隔离源目录 `work/v8/rescue-mobile/`，交付目录 `outputs/v8/rescue-mobile/`。此处记录开发中的浏览器预演，最终结果按末节归档。

- 在真实 Chrome 文件页执行 `python verify.py douyin-390 kuaishou-320`。抖音宿主触摸通过、歌曲按顺序播放到结束、同盘复现、九步失利后交接通过。快手 320 宽的移开、多点、后台取消、闭环、关声、缺图且无音频通过。宿主为本地模拟，画布、触摸和 WAV 解码使用 Chrome。
- 初次网页结算发生岛民赠礼路径无法绘制，原因是相对曲线缺失。补全相对曲线后，真实手机视口触摸保存又触发合成 click，误点开窗后的关闭按钮。把阻止合成点击限定在游戏画布，加测拜访与下载。随后运行 `python verify.py offline-390 offline-320 offline-844 offline-1440` 六项通过，覆盖导出、横屏、后台取消、缺图声、静音、键盘、胜负与同盘。
- 尚未连接真实平台、账户和实体手机。网页保存按钮的浏览器预演包含真实 PNG 与 WAV 下载，系统相册长按待手机确认。

## 正式目录验证

2026-12-26 00:10 北京时间，主树 `codex/v7-games` 的独立移动工程。归位到 `scripts/mini-games/rescue/` 后重新执行下列检查。无站点或正式账号调用。

| 条目 | 命令或证据 | 结果 |
|---|---|---|
| A | `node --experimental-strip-types scripts/mini-games/rescue/build.mjs`，再带 `--check` | 两次构建和归档逐字节一致。解压复核抖音 39 文件、3,062,409 字节，快手 38 文件、3,062,353 字节。每包 35 个 24 kHz 单声道 WAV |
| A–D | `node --experimental-strip-types --test --test-reporter=spec tests/rescue-mobile.test.mjs tests/short-rescue-next.test.mjs` | 12/12，含两个独立无 DOM 宿主、包内音色和缺失资源、500 对同盘逻辑及原有双星行为 |
| A–F | `python scripts/mini-games/rescue/verify.py` | Chrome 159.0.8154.113，临时独立离线上下文，14/14 场景。三份成品各测 390 × 844 胜局与同盘、320 × 568 触摸与后台、320 × 640 同时无声无图、390 × 720 步尽。网页再测 844 × 390 横屏拖圈和 1440 × 900 低动态键盘 |
| B、C | `outputs/v8/rescue-mobile/evidence/report.json`，各宿主截图含 armed、island、same、after-loss | 第一次长按 8 只 105 分，聚圈后双星重充，五步 43 只 630 分。重玩前五次发牌序列一致，结果同分。另一路九步 38 只 435 分，好友接手显示 435 分。逐个拜访四位岛民，有独立回应 |
| D | 同目录 drag、broken 截图 | 先移开，再取消，再多点，长按中切后台，手动继续，仍 9 步。关声拖回起点救 11 只 210 分。开声恢复，再暂停重开。无图以森、焰、潮、霜区分，无音频可完成胜局。页面没有 HTTP 请求、Web 存储写入或未处理脚本异常 |
| E、F | `offline-390-win.png`、`offline-390-win.wav`，各宿主 song 截图和轨迹 | 浏览器真实下载 1080 × 1440 PNG、24 kHz 双声道 WAV，长度约 7.84 秒。原生模拟宿主通过 Chrome 音频实际解码播放。抖音模拟轨迹依次 p03、p0r、p21、p3s、p1s、end。快手模拟中途切后台停止 |
| G | `pnpm exec eslint scripts/mini-games/rescue tests/rescue-mobile.test.mjs` 与 `pnpm exec tsc -p work/v8/rescue-mobile/tsconfig.json --pretty false` | 两项通过。类型检查临时配置继承根 tsconfig，入口为正式目录的四个 TS 文件。全仓类型检查及集成由主控管理 |

### 交付

目录 `outputs/v8/rescue-mobile/` 下 `Starfall-Mobile.zip` 为 6,252,315 字节，总包内有 `README.md`、`douyin.zip`、`kuaishou.zip` 和 `index.html`。浏览器独立页 1,065,003 字节。总包 SHA-256 为 `05bde7785d7feb952e57817ee6b601ee5029aa7047302a0997a1651154bd4b2d`，各项校验见 `build.json`。证据和测试宿主独立存放，未装入交付物。

### 未验证

真实开发工具的项目身份、平台包真机底层图集格式及透明度、胶囊遮挡、音轨时延、OS 级静音和打断、相册长按、平台资质、版权核验和人工审核待发布方实测。模拟宿主展示 SDK 约定与 Chrome 运行结果。该包无广告和付费代码。
