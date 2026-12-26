# 山谷合奏 · echo

沿途游戏第二批，承接 [统一契约](stops.md)、[US1 AC04](spec.md) 与 [T04](tasks.md)。分支 codex/v7-games。先运行 specify --version（0.10.2）及 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，已指向 011-workspace-live 与 tasks.md。

## 场景和取舍

1. 初次打开能试敲竹管和铜铃。单人先听一句，看山谷逐音传回的字和光，再按顺序敲。答对才推进，快慢自由，模仿句内节奏有加分。三句逐渐加长，收尾可听完整合奏。
2. 同屏双人分左右声部，句尾以竹和铃合音收束。可先后补齐，配合紧密加分。记忆模式靠听和看过一次的字作答，随时可重听。三首原创短曲分别写晨雾、山雨和夜里的归灯。
3. 以山脊、河谷、日月与归鸟做纵深，乐器和音浪直接回应动作。四个有字的实物敲击区适配单手与多点触摸。持续下落的音轨需要严格跟拍，手机容易漏拍。选用有停顿的问答短句，练习者可等到看清再接。保留沙盘和万花琴原有音乐系统，本站独立作曲、绘图与合成音色。山谷是艺术创作。

## 六项契约

1. 状态归属。规则模块拥有当句、节奏、待答声部、失误和成绩。入口管理当前选择与演奏时钟，画面和声音消费同一谱。已有 game.mjs 的 travelStamps 和 corridor/main.mjs 的 visit 保存当次最高分。无用户、存储、账号、迁移、日志或导出字段变更。
2. 输入输出。main.mjs 导出 openStop(root,{reduced,exit,finish})，同步返回清理函数。root 内最外元素 class 为 xt-echo，CSS 内置并限定作用域。reduced() 读取实时偏好。每次成功整曲调用一次 finish(非负整数)，重播不回传。返回按钮调用 exit()，由 visit 清理并回到沙盘。
3. 影响文件。本站目录 public/apps/xilizhuang-koutou/stops/echo/ 的 main、score、landscape、instrument、sound 和 style 模块，tests/v9-echo*.test.mjs，本记录。work/v9/echo 存局部验收脚本，outputs/v9/echo 存证据。主控持有路由、入口、分享和离线集成。
4. 清理与复查。第一遍核对 game → corridor/main.visit → pool、cards、ridge、guardian 的 openStop、finish、清理。第二遍核对样式、键盘、fair 音乐、route.games、旧档边界、kiosk 打包脚本与测试。新增独立游戏，无旧玩法删除。重播和重开撤销旧时间线，退出释放监听、动画、音源和节点，不残留旧局回调。
5. 验收条件。AC1 三曲有不同的节奏、音高走向和场景。AC2 单人能无声看字过关，双人需要两声部，节奏和同步额外奖励，重听不刷分。AC3 当句错三次暂停挑战，可重练该句，不重复计分。AC4 三种尺寸不裁主操作，实测点击、键盘、胜负、再玩和返回。AC5 低动效、隐藏、缺少音频或图形能力、快速退出均有明确行为。AC6 通过独立 Node 和 Chrome 试玩留证。
6. 失败处理。演示期间忽略答题。错误保留进度并指出正确音。没有声音也保留字谱与提示，首个用户操作之前无音频。后台中断时停声停画，回来手动继续，节奏基准重建。低动态保留离散灯态。无 Canvas 时保留可敲的 SVG 与控件。不依赖 WebGL、网络、素材服务或持久化。

## 任务与检查

- [x] E01 三段原创新曲与规则测试
- [x] E02 山谷远景、归鸟、竹管与铜铃、回声波纹
- [x] E03 交互、合奏、节奏反馈和暂停清理
- [x] E04 独立 Chrome 320×622、390×796、1440×850 试玩及截图视频
- [x] E05 差异与 UTF-8 复查，注明未验证范围
- [x] E06 主站同页跟灯接奏、查验本站印记、交还可交互三维沙盘

## 主站接续验收方案

补充脚本 `scripts/verify-trip-echo.py`。调用方用 Playwright Python sync Page 从完整主站打开山谷合奏开局，调用 `earn(page)` 后取得本局分数、印记与返回位置。同页同游客，调用方继续持有页面。命令行入口自建 390×844 Chrome 触屏、减弱动态，输出放在 outputs/v9/run-echo。

沿用主站的路由、iframe 与沙盘印记。按默认难度开始，每次“轮到你了”读出整句可见字谱，逐个触摸对应乐器，核对“三句合鸣”和至少 1200 分。点返回，核对 sandbox、三维建筑和可见地形，打开沿途游戏，滚动到山谷合奏一行核对“已盖印”，关闭后检查沙盘。印记数量取决于前面已游玩的项目。脚本不写存档、不触碰内部状态和时钟、不重载页面。游戏未打开、音符不匹配、结算失败、印记缺失或沙盘降为平面时明确失败。独立测试页保留做边界测试，主站脚本直接走真实路由。

## 试玩与定位

在空的全屏 section 上调用 openStop。局部页模板见 work/v9/echo/frame.html。父级只需处理返回和当次最高分。所有选择器位于 `.xt-echo` 内。

- 先点 `[data-note="0"]` 至 `[data-note="3"]` 试敲山、林、溪、月，键盘 A、S、J、K。选曲 `[data-song="0"]`、`"1"`、`"2"` 对应晨渡、松雨、归灯。点 `[data-duo="1"]` 开启双人，点 `[data-memory="1"]` 隐藏答题字谱，值 0 各自恢复单人或跟灯。点 `[data-start]`。
- `[data-phase="listen"]` 听一遍，`[data-phase="answer"]` 开始敲。默认模式依次按 `[data-note][data-cue]`，双音可先后敲或同时按。晨渡单人三句为「山林溪」「月溪林溪」「山林月溪山」。`[data-replay]` 重听，`[data-sound]` 切换音频，`[data-pause]` 或 P 暂停，`[data-resume]` 继续。
- 错三次到 miss，点 `[data-retry]` 重练本句。won 时 `[data-full]` 听全曲，`[data-again]` 再来一次。`[data-menu]` 回选曲，`[data-exit]` 返回沙盘。每次答对一拍计 100 分，记忆模式计 125 分，模仿相邻拍间隔加 20，双人句尾在 180 毫秒内合音加 25，错音扣当句 20 分，句分最低 0。每句第一拍不计速度，超时不判错。重听保留进度，清除计时基准。

## 初版检查记录

北京时间 12:02，执行 `node --test --test-reporter=spec tests/v9-echo.test.mjs`，4 项通过。首次手机自动化对禁用的乐器使用 locator.tap，Playwright 等到答题阶段才代点，测试预期的演示阶段已过。改用屏幕坐标直接触摸，保留原阶段断言。12:06 独立 Chrome 实测三曲，320×622 关闭声音和动效后跟灯完成晨渡 1200 分，含错三次、重练、暂停、重听。390×796 双指同屏完成归灯 1275 分。1440×850 用键盘完成松雨记忆模式 1500 分。三个用例均进入下一局、返回、复核计分次数与清理。

## 本轮验收记录

下列时间为北京时间，局部 Chrome 测试使用 work/v9/echo 的临时页与 Playwright 脚本，截图及视频位于 outputs/v9/echo。证据文件不纳入源码。

| 范围 | 测试与结果 | 证据 |
| --- | --- | --- |
| AC1、AC2 音画与合拍 | 12:07–12:09 执行 `python -X utf8 work/v9/echo/play.py 390-film 1440-show`。归灯双人 1455 分，合拍 9/9、齐奏 3/3。晨渡单人 1380 分，合拍 9/9。两局均回放全曲，结算一次 | 390-film-won.png、1440-show-won.png |
| AC2、AC3、AC4 交互 | 12:10–12:11 执行 `python -X utf8 work/v9/echo/play.py 320-solo 390-duo 1440-memory`。Chrome 320×622 静音减弱动态，错三次再重练、暂停继续、第二句重听后保留成绩，1200 分。390×796 双指触摸三次句尾合音，1275 分。1440×850 键盘隐藏字谱、暂停恢复，1500 分。三局回放、重开归零、返回后销毁音源和停止动画均通过 | 320-solo-won.png、390-duo-reply3.png、1440-memory-reply3.png |
| AC4、AC5 边界 | 12:11 执行 `python -X utf8 work/v9/echo/edge.py`。动态偏好切换、应答中断续敲、快速退出重挂通过。模拟缺少 Canvas 和 AudioContext 仍能敲完第一句。812×375、568×320 横屏的开局、接奏控件命中检查通过 | 320-fallback.png、390-hidden-return.png、568-landscape-answer.png、812-landscape-answer.png |
| AC6 规则 | 12:14 重跑 `node --test --test-reporter=spec tests/v9-echo.test.mjs` 4/4 通过。6 个游戏模块逐一 `node --check`，`pnpm exec eslint public/apps/xilizhuang-koutou/stops/echo/*.mjs tests/v9-echo.test.mjs` 通过 | 三曲、单人、双人两种次序、重复敲击、重听保留待答声部、错题重练与计分 |
| E06 主站直达 | 12:14–12:15 执行 `python -X utf8 scripts/verify-trip-echo.py --base http://127.0.0.1:49411 --out outputs/v9/run-echo`。完整主站 Chrome 390×844 触摸模拟，晨渡 1200 分。点击返回，核对山谷合奏已盖印和 1 / 8 枚印，关闭列表，回到 sandbox 三维画面，pageerror 为零 | outputs/v9/run-echo 下 start.png、won.png、stamp.png、sandbox.png、results.json |
| E06 沙盘进入 | 12:15 另起空白游客页经 `?app=xilizhuang-koutou&map=sandbox` → 沿途游戏 → 山谷合奏，直接调用 `runpy.run_path("scripts/verify-trip-echo.py")["earn"](page)`。调用前 0 / 8 枚印，返回后同页再次打开列表为 1 / 8 枚印，山谷合奏行只有一枚印，关闭列表成功 | 返回 `{"echo":1200,"stamp":"已盖印","map":"sandbox"}`，地址为 `/?map=sandbox&app=xilizhuang-koutou` |
| E05 文件复核 | 12:16 按作用域检查 Git 状态和差异。六个游戏模块、一个 Node 测试、一个接续脚本和本记录共九个新增文件，逐个严格 UTF-8 回读，未检出替换符、成片问号或行尾空白 | 没有暂存或提交 |

交互复查中处理了竖屏吊绳与横杆脱节、月亮与计分相交、横屏控件偏小、声音异常提示挤占标题的问题。验收脚本逐状态检查可见按钮落在视口内、中心可命中、宽高均至少 44 CSS 像素。

局部录像由 Chrome 录屏和 Web Audio 节点的 MediaRecorder 录音合成。12:12 运行 `python -X utf8 work/v9/echo/mux.py`，以音符起点同步，解码检查两条视频均含立体声。echo-390.mp4 长 37.68 秒，echo-1440.mp4 长 35.16 秒。录像采集后调整了无音频提示位置、读屏提示和节奏间隔取值写法，以 12:10 后复测和主站截图对应最终版本。

隐藏分支采用模拟 document.hidden 和 visibilitychange，Chrome 冻结与恢复没有触发真实切后台事件。实体手机、真实后台切换、实际扬声器听感、全程八印串联、全量构建、部署与用户验收待验。
