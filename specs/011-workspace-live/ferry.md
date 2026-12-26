# 011 · T08 · 枣舟过河

## 范围与两轮走查

以 AGENTS.md、011 主规格、stops.md 第二批及第一批四作的接入验收为基线。Spec Kit 0.10.2，check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 指向 011-workspace-live，research.md、tasks.md 就绪。

1. 核对 corridor/main.mjs 的 visit → 空 section → openStop → exit、finish，route.mjs 的 games、pool、cards、ridge、guardian 的开局、动作和结算。单指瞄准一桨，双人分管方向、力度，借水流把船上的枣送到红灯码头。三处原创虚构渡口各自可通关，可接着挑战更急的水流与新布局。
2. 复查 styles.css、index.html 导入映射、离线脚本 build-hometown-kiosk.mjs、现有游戏卸载与失败处理。按需动态加载已有 three，代码内生成几何、山水和声音。游戏不联网，单局内存与主控 stamps 分开。主控接管 ferry 注册、分享、离线总包、外层生命周期与整体验收。

## 方案与六项约定

1. rules.mjs 管理关卡、船位、三篮枣、桨数、浮灯、流向与成绩。每桨根据方向与力度积分得到一条路径，瞄准预览和实际动画共用该结果。动画推进到对应步才兑现碰撞和拾灯。独立浏览器表现不反写物理。三维木舟、河岸、芦苇、码头与流纹相互对位，水面路点表现预期落点和危险。低动态停装饰，保留操作所需的位移。
2. main.mjs 同步导出 openStop(root,{reduced,exit,finish})，根 .xt-ferry，返回同步幂等清理函数。顶部返回、渡口、声音与人数，水中瞄准，底部显示桨数、枣篮、提示与出桨。单人点水面或拖动松手，双人一人调方向一人调力度并出桨，支持键盘、取消、提前收桨。灯补桨且下一桨改流。碰石或冲岸损失一篮，桨或枣耗尽失败。每次顺利送达红灯码头调用一次 finish(非负整数)，重来不结算上局，成功后可继续或重玩。
3. 改动限 public/apps/xilizhuang-koutou/stops/ferry/ 的规则、入口、内嵌样式、绘制与音色，tests/v9-ferry*.test.mjs 和本文件。局部试玩脚本 work/v9/ferry，证据 outputs/v9/ferry。
4. 新增独立站点，无旧分支或存档迁移。保留现有四作、纸鸢、主控导航及注册表。水流与碰撞只有一套，不另写演示轨迹、自动通关或屏幕命中捷径。
5. 正常与异常验收见下。采用俯斜视角和真实三维船体，让两岸目标、航线和障碍同时可见。连续摇杆要求一直按住且手指易挡住小船，选择离散划桨与随时收桨，玩家可以从容规划。
6. 未加载成功或图形上下文丢失保留返回和状态提示。隐藏停表、停声、清理手势，恢复后从原位置继续。退出时中止监听、尺寸观察、帧、音频和图形资源，异步回调不得重新挂载。声音由显式操作开启。无声、短行程、双指误入、取消手势、帧率波动、重复结算独立检查。

## 任务与验收清单

- [x] F1 规则测试覆盖水流偏移、捡灯换流、收桨、撞石落枣、耗尽、送达计分、复玩和多组布局可解性。
- [x] F2 手机 320×622、390×796 和桌面 1440×850 在主控预览的局部页面实际操作。截图复核无遮挡，文字正文 16px、辅助 14px，触控至少 44px，验证结算、重试、二刷。
- [x] F3 验证双人协作、键盘、音效、暂停恢复、减弱动态、加载失败、退出清理和录像。记录结果，隔离未验范围。

## 试玩与接入

入口 `public/apps/xilizhuang-koutou/stops/ferry/main.mjs`。导出函数同步返回清理函数，主控按现有 stops 方式加载即可。沿途游戏列表可写“拖动瞄准，借水流送枣”。本线在本机 49411 的同源临时页面模拟空 section，沿用 styles.css 和 index.html 的 Three 导入映射。未修改路由、注册表、站点、公共 CSS 或账本。美术为手写几何、程序绘制的山影水面和实时投影。音效为 Web Audio 五声音阶拨弦与滤波水声，无新增资源包。

- 等待 `.xt-ferry[data-phase="ready"]`。通过 `.xt-ferry .fr-river` 点水面，或按住瞄准、松手划桨。回到船心取消。红叉预示碰石或冲岸。直接点击 `.xt-ferry [data-action="row"]` 按展示航线划桨，途中再点提前收桨。第一次连续划三桨即可满载拾灯靠岸，每次等船停稳。
- `[data-action="team"]` 切双人。第一人拖动水面掌舵，第二人调 `.fr-power input` 桨力并点划桨，两个触点可同时用。键盘 A、D 每次转 7.5°，W、S 调力，空格出桨、收桨。方向键在滑杆聚焦时遵循滑杆原生操作。音效 `[data-action="sound"]`，返回 `[data-action="exit"]` 或 Esc。
- 手机第二渡可用右上约 30°、正前、左上偏西各一满桨。第三渡可按左偏 15° 八成力、保持向左满力、正前 48%、正右满力。瞄准线已经包含横流。金灯补一桨，后续水流反向。每篮 300 分，余桨每支 80 分，金灯另得 160 分，第二、三渡分别另加 200 和 400 分。
- `.xt-ferry[data-phase="won"]` 和 `[data-phase="lost"]` 区分结算。`[data-action="again"]` 重划当前渡口，`[data-action="next"]` 推进，第三渡后切镜像航程并调整礁石。胜局每次送达调用一次 finish，失败、重开、半途退出不调用。

## 试验记录

1. 首轮 390 屏触摸复现船身靠近栈桥一侧却被算作冲岸。改为按整段栈桥宽度、木舟船宽与船头方向的接近范围判定，水面金弧同步调整。镜头改为透视投影，水面按投影逆变换读取落点。键盘与桨力滑杆联测时，已聚焦的滑杆会消费方向键，协作测试使用独立 A、D 方向输入。第三渡初次石缝偏窄，调整了礁石位置与尺寸。
2. `node --test --test-reporter=spec tests/v9-ferry.test.mjs` 通过 5 项。覆盖三种目标尺寸与横屏触点投影往返、边缘靠岸、拾灯换流、收桨、碰撞、耗尽、镜像三渡及每秒 60 步与大步推进。八个相关文件（七个游戏模块和专项测试）执行 `pnpm exec eslint public/apps/xilizhuang-koutou/stops/ferry/*.mjs tests/v9-ferry.test.mjs` 通过。
3. Chrome 159.0.8154.113，SwiftShader。执行 `python -X utf8 work/v9/ferry/play.py video`。390×796 浏览器触摸模拟从水面点击开船，再以两触点同时改变航向和滑杆，配合键盘与按钮。三渡及新航程首渡依次 1300、1500、1620、1300 分。退出一次，页面异常为零。证据 outputs/v9/ferry/play.json、390-arrival.png、390-coop.png、390-eddy.png、390-third.png、390-complete.png、390-replay.png 与 390-trip.webm。录屏为无声浏览器画面，声音另测。
4. 执行 `python -X utf8 work/v9/ferry/check.py`。320×622 开减弱动态、1440×850 鼠标与键盘，检查触区、手势取消、提前收桨、耗尽失败、同渡重试、1300 分抵岸、离场与异步挂载前释放。两种尺寸用 visibilitychange 模拟切后台，帧停止且音频挂起，返回后播放恢复。音频分析仪均读到约 0.140 峰值。初测恢复时立即断言早于音频线程恢复，改为等待实际 running 状态后验证。无图形上下文提示和返回可用。见 outputs/v9/ferry/check.json 和对应尺寸的 ready、two、loss、win 截图。

5. 修正手势取消后保留误触方向的问题，首帧绘制后开放操作，释放渲染上下文。复跑上述规则、专项 ESLint 和三尺寸脚本均通过。390×796 无声录像可解码，25 帧每秒，共 682 帧。`python -X utf8 work/v9/ferry/lifecycle.py` 验证拖回船心取消后默认航线仍得 1300 分，再进入时模拟运行中丢失 WebGL 和开局缺 WebGL，均有提示且可返回，三次释放无页面异常。禁用 WebGL 时 Three 控制台按预期报图形上下文创建失败。记录见 outputs/v9/ferry/lifecycle.json、390-ready.png。

## 追加验收 F4 · 同一游客页连续集印

- 主控已接好 `/?app=xilizhuang-koutou&map=ferry`。核对 corridor/route.mjs → main.mjs 的 visit、finish 与 exit，以及 shell.mjs 的 .cr-games 盖印菜单。唯一状态仍由主控内存 stamps 维护。脚本通过可见结算和菜单确认结果。
- 新增范围为 `scripts/verify-trip-ferry.py`，自测证据 outputs/v9/run-ferry。导入函数 `earn(page)` 接收已打开首渡的 Playwright Python 同步 Page，按可见控件划三桨，获胜后正常点返回，等三维沙盘就绪，打开菜单确认枣舟一项已盖印，再关闭菜单并保留原页。返回本局分数、盖印文字和地图状态。独立命令行负责创建并关闭自己的测试浏览器。
- 本次无需删除旧路径。函数不直接读写游戏状态、存储、时钟和接口，不重载页面，不假定其他游戏印记数。加载失败、未获胜、印记缺失或沙盘未就绪均让检查失败，独立模式保留截图和错误摘要。
- [x] F4 390×844 Chrome 触屏与减弱动态，独立运行获得 1300 分及本局印，返回有建筑的三维沙盘。再由独立导入调用检查同页可继续选站。

### 主站实测记录

- 北京时间 2026-12-12 12:17，执行 `python -X utf8 -B scripts/verify-trip-ferry.py --base http://127.0.0.1:49411 --out outputs/v9/run-ferry`。Chrome 159.0.8154.113，390×844，has_touch 和 is_mobile 开启，reduced_motion 为 reduce。全新游客从带 map=ferry 的主站入口进入，在 `iframe[data-module="xilizhuang-koutou"]` 内点击三次“划一桨”，每次等“收桨”恢复成“划一桨”。结算为满载到岸、3 篮、3 桨、摘灯换流、1300 分。点游戏内返回，到三维沙盘查看“沿途游戏”，枣舟行显示“已盖印”，印记总数为 1 / 8。已复核 outputs/v9/run-ferry 下 start.png、arrival.png、stamp.png、sandbox.png，结果见 results.json，页面异常为零。
- 12:18，执行 `python -X utf8 -B work/v9/ferry/continue_trip.py`。在同一游客页从沙盘菜单两次选择枣舟，每次通过 `runpy.run_path("scripts/verify-trip-ferry.py")["earn"](page)` 的同一函数完成游玩。两次为 1300 分，均已盖印且总数保持 1 / 8。两次交还后菜单已关闭、沙盘可再次操作，主页面新增 load 事件为零，页面异常为零。见 outputs/v9/run-ferry/continue.json。
- 7 个游戏模块、1 个 Node 专项、1 个 Python 验收脚本和本文件共 10 个文件已按 UTF-8 回读。游戏未修改主控路由、注册、账号或存档。未运行全站构建、离线打包、八印串联和部署，未使用真机或人工听评。八印串联交主控，等待用户代码 review 与手动验收。
