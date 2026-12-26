# 011 · 蓝印对花

承接 [途中玩一局](stops.md) 第二批、US1 沿途单手游戏。基线 ee0efe9，codex/v7-games。执行机北京时间 2026-12-26 11:56 核实 specify 0.10.2，运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 011-workspace-live，返回 research.md 与 tasks.md。

## 方案

把“颗粒度对齐”做成由大到小的空间拼图。全幅方巾原位操作。团花练放置，两条鲤鱼分辨游向，两只燕子辨细羽。每次落印飞起靛蓝颗粒，纹样留下米白负形。完成品可选染色、保存为本地无界面 PNG。首轮宽容、不倒计时，重玩换花心、图案方位、起始朝向，熟练玩家可挑战少失手、少用提示。

- P1 手机单手。返回、音效在上，蓝布占完整宽度，放下方的操作与状态。宽屏左布右工具。拖到浅影、点目标、方向键和旋转按钮均能完成，不依赖多指或悬停。
- P1 清晰判定。步序与剩余图案可见，贴近会吸附。放错有方向反馈、可原位修正。不以颜色单独传达状态。
- P2 完成后保留整幅，按选色实时复染，保存图片或再来一幅。所有插画、织纹、飞粒与音效用本地代码生成。

## 六项契约

1. 权威状态。每次挂载独立一局，纯规则持有五个目标、已落印、活动块、方向、提示和失手。Canvas 与 DOM 读取同一状态。宿主在 game.mjs 的 travelStamps 内存表保留最高分。
2. 接口。按 corridor/main.mjs 的 visit 和 pool、cards、ridge、guardian 已有入口，`main.mjs` 同步导出 `openStop(root,{reduced,exit,finish})`。挂载单个 .xt-indigo，样式限定组件内。成功一幅只送一次非负整数 finish(score)，重开另计，退出调用 exit()。同步返回清理函数，停止绘制、监听、音频与待处理的下载。读取 reduced() 和页面可见性，不新增依赖或接口。
3. 范围。限 `public/apps/xilizhuang-koutou/stops/indigo/`、`tests/v9-indigo*.test.mjs`、本文。局部页面与脚本放 work/v9/indigo，图片、视频放 outputs/v9/indigo。主控负责 corridor、地图、分享、离线展台和总验收。
4. 旧逻辑。新增独立游戏，无旧状态迁移。原 fair/activities.mjs 的 16 格点印与旅行手账、010 风铃节拍、其他四作、旧路线、模块储存、账号与云端代码保持原样。插图为游戏创作。
5. 验收。AC1 中心和边界吸附、方向和同类多目标、错误与纠正、计分、通关与二刷用 Node 验证。AC2 在 Chrome 的 320×622、390×796、1440×850 实际完成，覆盖触摸拖放、点按、旋转、提示、键盘和退出。AC3 选色后保存的 PNG 只含花布，二刷改变版面且清零。AC4 音效开关、隐藏和低动态、无 WebGL、重复开关和卸载，检查画面及主操作可达。正文 16px 起、辅助 14px 起。
6. 失败分支。边缘限位，取消拖动与切后台恢复原位置。偏移过远不落印，方向不合能继续转，完成后忽略重复输入。无音频仍能玩，无画布支持给出返回，图片导出失败可重试。无第三方资源、服务端写入、倒计时或持久化。

## 任务清单

- [x] I01 阅读约定、四个已集成入口、地图宿主、历史玩法和测试，写方案。
- [x] I02 规则与专项 Node 测试。
- [x] I03 原创蓝染方巾与交互、音效、保存和回收。
- [x] I04 局部 Chrome 试玩、窄屏修整、全流程复验、记录证据。

## 试玩与选择器

- 主控导入 `public/apps/xilizhuang-koutou/stops/indigo/main.mjs` 即可按统一接口挂载。局部预览用 `python -B -X utf8 work/v9/indigo/localpage.py`。脚本在临时访客页复刻 #corridor 的 section 和本地样式，只加载游戏自身模块。
- 首幅点击法。以 `.xt-indigo [data-board]` 左上角为原点，宽高归一为 1。点 (0.5,0.5)，点 (0.5,0.225) 后左转，点 (0.5,0.775) 后右转，点 (0.225,0.5) 后右转，点 (0.775,0.5) 后右转两次。拖动金色花版、先转再放、在原处点花版转向也可。两条鱼、两只燕子各可交换先后。方向键移动，空格顺时针或换团花，Shift+空格逆时针，回车落印，Esc 取消拖动或返回。
- 可点 `.xt-indigo [data-action="left"]`，同理 right、flower、hint、sound、save、again、exit。三种染色用 `[data-dye="0"]` 至 `[data-dye="2"]`。画布 data-kind 为 flower、fish、bird 或 done，data-step 为 1 到 5。满分 1000，每次落空扣 20，每枚使用提示扣 30，保底 500。方向有误留在目标上继续转，无扣分。

## 专项记录

- 11:58 · `node --test tests/v9-indigo.test.mjs` 初测 4/4。12:04 启动测试页，Chrome 159.0.8154.113 禁用 WebGL，320×622、390×796、1440×850、790×365 均显示团花首屏。12:05 初版专项 ESLint 返回 0。后续复核以下方最终记录为准。

- 12:06–12:07 · 首轮 `play.py` 分别验证 390、320、1440 的触控或鼠标、提示、落空、纠正、键盘、两次完成、选色、PNG、音效开关、隐藏与退出。三端均收到 [950,1000]，无页面错误。观察到游鲤会挡住刚完成的团花，二刷转向顺序和首幅接近。
- 12:07 迭代目标。调整花版初始位置让出已印图样，鱼按 90° 粗转，燕子按 45° 细转，下一幅改变朝向题和团花。使用图形像素位置生成入纹粒子，近目标时预告方向与松手判定。保持首幅点击法与原接口，复验两轮得分和低动态。

### 迭代验证

- 12:12–12:13 · 最终游戏版本。运行 `python -B -X utf8 work/v9/indigo/play.py` 以及同命令加 `390 reduced`。三种目标尺寸均在真实 Chrome 中通关两次，390 另验低动态。手机为带触摸能力的浏览器模拟，桌面二刷全程键盘。验证点击、连续拖放、倒序旋转、提示重复点击、落空反馈、贴住后修正、二刷、换色、下载、退回、重新挂载与 Esc。两次 finish 分别只收到 950 与 1000，关闭后音频上下文关闭，下载 URL 与绘制帧均已释放。无页面错误。证据 `outputs/v9/indigo/{320,390,1440}-test.json`、`reduced-390-test.json` 与同名前缀 home、grains、fish、bird、complete、complete2 截图。每次保存的文件签名与 1600×1600 IHDR 正确，松青、黛紫两张字节不同。
- `python -B -X utf8 work/v9/indigo/edge.py` 在 18 种视口检查团花、鲤鱼、飞燕、结算四阶段的主要控件矩形与中心点，未发现重叠、越界或小于 44px 的按钮。最初连续调整视口后沿用旧矩形，触控未命中。脚本改为每次通过实际画布重读矩形，等待视口稳定后重新检查通过。触摸取消和模拟隐藏之后画布与拖动前一致。无 Web Audio 时反序完成双鲤、飞燕仍获 1000 分。模拟图片生成失败再试成功，重开后旧回调被忽略。无 Canvas 2D 时可退出。见 `edge.json` 与 `pattern.png`。
- 12:11–12:13 · `node --test tests/v9-indigo.test.mjs` 5/5。覆盖 12 种布局及两种顺序、提示成本、移出边界、吸附、方向、二刷、计分和重复结算。新增测试最初把第三局飞燕左转两次写成右转，依据起始角与终点的有向差纠正测试。首次 JS 类型检查提示元组类型和 ChildNode，分别标明元组与查询 canvas 后，`node node_modules/typescript/bin/tsc --noEmit --target es2022 --module esnext --moduleResolution bundler --allowJs --checkJs --skipLibCheck --types node public/apps/xilizhuang-koutou/stops/indigo/main.mjs` 及 `node node_modules/eslint/bin/eslint.js public/apps/xilizhuang-koutou/stops/indigo/*.mjs tests/v9-indigo.test.mjs` 均返回 0。

- 12:14 · `python -B -X utf8 work/v9/indigo/film.py` 在 390×796 Chrome 通过触摸拖动与旋转录完整首局，1000 分。声音来自本游戏 Web Audio 节点。最初单次采样落在启动静音段，改为连续采样后峰值约 0.180。第一次写实录元数据时路径类型错误，修正并整段重录。FFmpeg 对 `outputs/v9/indigo/indigo.mp4` 完整解码返回 0，390×796，17.04 秒，426 帧，音轨 AAC 48 kHz 双声道，峰值 −14.3 dB。证据 `film.json`、`album.png`。录屏与合成音轨按录制时间合并，未做逐帧同步标定。

## 补充契约 · 旅途连续集印

12:12 按主控增补要求允许修改 `scripts/verify-trip-indigo.py`，单项运行材料限 `outputs/v9/run-indigo`。先核对现有 verify-corridor、corridor 入口、shell、三维加载标记与印章菜单。当前游戏结算经 finish → 旅行 Map → 沿途游戏的“已盖印”。脚本不读内部 Map 或调用游戏函数。

- 输入为已在主站打开蓝印对花首局的 Playwright Python sync 触屏 Page。导出 `earn(page)`，在 `iframe[data-module=xilizhuang-koutou]` 通过画布实际边长点按花影与旋转按钮，主站与游戏保持原有状态。输出为含得分结果、印记、返回模式的字典。函数不导航、不刷新、不关页、不注入脚本、不改时间。单独命令行启动时才负责开一个新访客页和本次释放。
- 每步核对界面，遇到未进首局、旋转不合、无成绩、平面降级、缺印、弹窗未收起或无沙盘均失败。旧游戏、账户、分享协议、存档、地图和其他脚本保持原状。
- [x] I05 在 390×844 的 Chrome 触摸及减弱动态下，从主站正常获得满分、点返回沙盘、检查三维与本项印记，关闭列表并验证原页面仍可继续。

### 主站专项记录

- 12:14 · `python -B -X utf8 scripts/verify-trip-indigo.py --base http://127.0.0.1:49411 --out outputs/v9/run-indigo` 通过。Chrome 159.0.8154.113，390×844，is_mobile、has_touch、减弱动态，SwiftShader。新访客从 `/?app=xilizhuang-koutou&map=indigo` 自然进入，五个花影与五次转向完成 1000 分。点游戏内“返回沙盘”，核对主地址、三维画布可见、房屋计数非零，打开沿途游戏核对蓝印对花“已盖印”，关窗后再次打开并确认 1 / 8 枚印，未捕获页面异常。见 `outputs/v9/run-indigo/results.json`、`start.png`、`complete.png`、`stamp.png`、`sandbox.png`。
- 12:15 · `python -B -X utf8 work/v9/indigo/continuous.py` 从三维沙盘的“沿途游戏”正常进入，在同一主站访客页连续两次调用无附加参数的 `earn(page)`。两次均返回 `{'score': 1000, 'stamp': '已盖印', 'map': 'sandbox'}`，未发生新的文档导航请求和页面错误。列表仍为 1 / 8，重复获得同项不会叠加。证据 `outputs/v9/run-indigo/continuous.json`。函数只点当前页 UI，关闭游戏列表后保留原页面。可用 `runpy.run_path("scripts/verify-trip-indigo.py")["earn"](page)` 调用。
- 文件范围按补充任务增加该脚本。专项文档与代码按 UTF-8 回读，未暂存、提交或部署。未验证真机、实体音响、其他浏览器、登录账号、整站构建、离线展台、全八枚串联与生产站。等待主控集成、用户代码 review 和手动验收。
