# 010 T06D · 灯塔邮航回放验收

北京时间 2026-12-26 01:20–01:35，基线 d99d152 的本地改动。Windows，Chrome 159.0.8154.113，Playwright，无头浏览器，127.0.0.1:49331。拦截所有站外及写请求，GET /api/hub/session 返回模拟访客。证据目录为本机忽略的 `outputs/v8/voyage-replay`。

## 动作和成品

执行 `python -X utf8 -u scripts/verify-voyage-replay.py --base http://127.0.0.1:49331`。结果见 `check/results.json`。每组以输入事件走完首航特意加入的底部绕行，没等回放结束就按下一航，再过暮潮湾。两局分别得 390 和 480 分。逐次检查最后一指零误点、按钮最小 44 × 44、海图九点命中和视口边界。表中下一航耗时从发出点击或按键到观测到 0 分，含本机自动化开销。

| 视口与条件 | 下一航 | 回放实测 |
|---|---:|---|
| 320 × 568 夜港触控 | 41 ms | 夜海图完整可见，信封带光经过第一盏金标，终局三色航迹均在 |
| 390 × 844 夜港触控 | 59 ms | 三维模型、连续重放、保存、静音、切换标签与重开 |
| 812 × 375 经典横屏 | 40 ms | 禁用 WebGL，减少动态，整条路线静止，重听船号有声，静音时该键禁用 |
| 1440 × 900 暖居 | 29 ms | 鼠标走航，回车切图、回放、重新开局 |
| 320 × 568 灵感轨道 | 38 ms | 禁用 WebGL 和 AudioContext，静音回放正常，音频峰值零 |

- D1、D2。前后三份关键画面 `check/390-record-{letter,beacon,reply}.png` 和 `320-touch-still.png`。目视确认操作在图外，模型、海图和船号的终局可看全。横屏初版光晕盖住二维船身，调整图层后复查 `812-reduced-still.png`。实玩录屏 `check/finale-390.webm` 为无声画面，纯游戏音轨单列 `check/song.webm`。听取本机解码的 WAV，低音起拍，三次到港后两声短答。未采集麦克风、桌面或账户内容。
- D3。有声四组首次输入前无音频输出。回放前后 2D 像素摘要会变化，减少动态始终相同。完成后帧计数不再增长。关闭声音和切回时采样为零，未恢复旧乐句。点击回放能重新出声。Playwright 默认模拟焦点，关闭模拟后，用新标签触发 Chrome 的真实 blur/focus。无头 Chrome 切标签仍报告 visible，另以合成 visibilitychange 和 hidden 属性检查隐藏分支，事件来源在 JSON 中单独记录。
- D3 的异常分支。初次禁用音频时，旧提示独占一行，320 宽首触后海图上沿由 193.83 下移至 221.59 CSS 像素，同一路线误撞礁，见 `debug/320-silent-fail0.png`。将故障提示放到已有行的 status，并保留主指令、重试按钮和可访问说明。移除多余 ARIA 属性后以 `--mode silent` 定向重跑，按下前与送达第一封后地图边界完全一致，首封 130 分，下一航 44 ms。见 `check/silent.json` 与 `check/320-silent-quiet.png`。已查可访问名称、说明和状态节点，未代验系统读屏器。
- D4。实际按钮下载 1080 × 1440 PNG。390 回放中及结束后的图片 SHA-256 均为 `058d221d2b0e86445f8ddd95785a154e18a104a0f49197ea8f460e41e38c248e`。812 两份均为 `9874107bf6c25fdca23101dda03bd9a300262acb3e6b389681fcb7f1083b71be`。见 `check/*-{during,after}.png`。全程未触发额外 API、外网、写请求或页面报错。

## 回归和边界

- D1、D3、D5。新增 Node 四项用例写完后、改动前 1 通过 3 失败。改后含新增专项的八个文件共 56 项通过，详见 `node.tap`。其中绕行航迹总长 600 逻辑单位，在第 1/12 拍检验信封位置，比较失败重试、不同金标组合、重复回放、静图与船位。船号检查 1、2、3、3.5、4 拍、漏标休止和旧音取消。
- D5。运行 `python -X utf8 -u scripts/verify-voyage.py --base http://127.0.0.1:49331 --out outputs/v8/voyage-replay/browser`，320 的重试及 390、812、1440 三次完整四图循环符合旧分数、提示、近礁轻点、键盘、失败、静音、保存及新局断言。结果见 `browser/results.json`。
- D2、D5。以 `work/v8/arcade/rounds_guest.py` 及 `vo_short_guest.py` 临时包装原有 `scripts/verify-rounds-b.py` 和 `scripts/verify-short-rounds.py`，仅本地地址、匿名拦截和输出目录调整。两个短局的触摸与鼠标通关、重试、背景配器、关停旧上下文、暂停后换主题保留画布、390 进入各自原作及退回均通过。横屏 812 和桌面 1440 亦检查短局入口与返回。
- D5。运行 `python -X utf8 -u scripts/verify-rescue-next.py --base http://127.0.0.1:49331 --width 320 --out outputs/v8/voyage-replay/rescue`，经典主题 320 × 568 缺音频及图集、320 × 640 正常音频两组均通过，包含同盘五组布局、PNG、7.839 秒的双方 WAV、无写入。九份交接文件按 UTF-8 复读。
- D5。运行 `pnpm exec eslint components/ShortGame.tsx lib/short-games/types.ts lib/short-games/audio.ts lib/short-games/mistbound-letters.ts tests/short-voyage-replay.test.mjs --max-warnings 0` 和 `pnpm exec tsc --project work/v8/arcade/tsconfig-voyage.json` 通过。类型配置继承根目录，覆盖 ShortGame、短局目录和 Next.js 全局声明。ESLint 首轮提示测试替身别名和后续提示冗余 aria-description，均已修正。

```powershell
node --experimental-strip-types --test tests/short-voyage.test.mjs tests/short-mistbound-letters.test.mjs tests/short-host.test.mjs tests/legacy-game-import.test.mjs tests/short-voyage-replay.test.mjs tests/short-rescue-next.test.mjs tests/short-rescue-product.test.mjs tests/short-starfall-creature-isles.test.mjs
```

本机 Chrome 触屏仿真与软件 WebGL，未用真机。全站构建和部署由主控负责。生产环境、抖音和快手 SDK、用户手动验收不在本次验证内。
