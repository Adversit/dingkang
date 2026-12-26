# 灵感轨道工作站 · 回归记录

关联 [011 规格](kinetic.md)。独立工作树 `codex/v7-astra`，基线 `a971084`。以下时间均为 2026-12-26 北京时间。截图和原始浏览器记录位于该工作树忽略目录 `outputs/v9/kinetic/`。匿名 Chrome 159.0.8154.113，ANGLE、NVIDIA GeForce RTX 4070 Laptop GPU、D3D11，手机和平板为触屏仿真。测试拦截匿名会话，其他 API、写请求、外部连接和 WebSocket 均不放行。未使用真实账户。

## 开发验证

- 11:07 至 11:10 先复查原首页和关联入口，运行 Spec Kit 前置检查，写入分支规格。
- 11:16 单独 `tsc` 发现 WebGL 闭包的可空类型和 Worker 与浏览器 DOM 对 `prepend` 的类型歧义，改用 renderer 的现有上下文和 DOM 的 `insertBefore`。11:20 Vite 启动改写本地 `.next/types/routes.d.ts` 后，旧 Next 生成的 `validator.ts` 有四个 TS2305。11:27 按项目原顺序先运行 Next 的 `typegen` 再 `tsc --noEmit --pretty false`，退出 0。未编辑生成声明。
- 11:19 初次构图的上方标签与电脑过近，见 `smoke/`、`turned/`。11:22 调整轨道和光照后检查 `ribbon/` 桌面、竖屏和横屏。2D 原型见 `flat/`。
- 11:23 单元回归 46/46。11:25 320 和 1366 的六个停靠位均能命中模型与文字，但 390 的横向拖转从按钮起手后回到原位。跟踪到触屏隐式捕获转交给轨道时，原按钮的 `lostpointercapture` 冒泡误取消了拖拽。改为由轨道自己的捕获丢失才取消。11:26 `check-2/input-390.json` 横位移 226.60 CSS 像素，竖向滚屏 165 CSS 像素。鼠标拖转、键盘进入和返回、搜索焦点、页面隐藏、离屏与静态设置、上下文丢失和重试、无图形能力、禁用本地存储五组均通过，见 `check-2/`。
- 11:26 在 `.hub-frame-wrap` 刚挂载便后退，行唐页返回时原存档保护提示「存档组件尚未连接」，证据 `check-2/routes-2d-failed.png`。已告知主控。未修改公共保护。11:28 等待站内加载提示消失及游戏返回按钮可用后，390 的 2D、1440 的 3D 全部快捷工具、日程、三空间、数据和主题回切均成功，见 `check-3/routes-{2d,3d}.json`。此处验证进入与返回，不覆盖模块内部业务。

## 最终检查方法

本地启动 `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 49431 --strictPort`，仅服务此工作树。11:30 重新绘制与 3D 物件一致的平面图标，聚焦时显示器的日期行给出对应操作。11:33 修正 3D 切回 2D 时标签残留的瞬时底色，保留工具投影位置并让显示器在初次进入时转向访客。验证脚本覆盖两类已受保护模块的匿名读取。11:34 第一次延长知证页面停留后发现模块启动发出工作区 GET，已被拦截，见 `checked/routes-2d.json`。按原应用的访客协议，将知证工作区、晚灯状态的精确 GET 在测试内模拟为 401。所有其余 API 及写入、外部请求继续阻止。

```powershell
node --experimental-strip-types --test tests/kinetic-workstation.test.mjs tests/kinetic-motion.test.mjs tests/kinetic-orbit.test.mjs tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs
node node_modules/eslint/bin/eslint.js components/hub-scenes/KineticStage.tsx components/hub-scenes/KineticScene.ts lib/hub/kinetic-models.ts lib/hub/kinetic-surface.ts lib/hub/kinetic-workstation.ts components/hub-scenes/KineticIcons.tsx tests/kinetic-workstation.test.mjs
node node_modules/next/dist/bin/next typegen
node node_modules/typescript/bin/tsc --noEmit --pretty false
python -B -X utf8 scripts/verify-kinetic-workstation.py --out outputs/v9/kinetic/final
```

11:34 普通 Node 22.14 的 46 项均通过，涵盖视图和存储拒绝、轨道几何、惯性、动态开关、工作台主题与入口回归。专项 ESLint 退出 0，Next 生成类型后项目 TypeScript 退出 0。证据为 `node.txt` 和 `checks.txt`。之前新增测试将目录条目暂命名为 module 触发 Next 的保留名检查，已改为 entry。

## K1 至 K5 · 本地浏览器

11:35 至 11:37 运行上述浏览器脚本，14/14 组通过，退出 0。原始结果在 `outputs/v9/kinetic/final/`。

| 验收 | 执行与证据 |
| --- | --- |
| 两种视图 | `layout-*.json` 和各自两张 PNG，320×640、390×844、768×1024、812×375、1024×768、1366×768、1440×900。每个宽度完整转过六个停靠位置，检测六件物品及标签的中心命中、触区不小于 44 CSS 像素、标签互不遮挡与页面宽度。切到 2D 刷新后无 WebGL 上下文，再选 3D 可重新打开。 |
| 真实入口 | `routes-2d.json` 与 `routes-3d.json` 各 11 条路径。逐件打开六个工具与日程，三个空间和数据页分别进入并返回。知证已打开时，在模块菜单从轨道切为经典再切回，两种尺寸前后 iframe 内的 Document 是同一个对象。另测首页主题切换后 2D 和 3D 偏好保留。 |
| 拖转与焦点 | `input-390.json` 和 `input-1440.json`。从八音盒模型起手，触摸横移 226.60、鼠标横移 494.90 CSS 像素，均未误开。触控取消后能竖向滚屏 216 CSS 像素，方向键聚焦、回车进入八音盒和后退均正常。搜索、清空的输入焦点保留。 |
| 动效与失效 | `lifecycle.json`、`reduced.json`、`no-webgl.json`、`no-webgl.png`。离屏滚动、模拟 document.hidden、关闭动效后取样间隔 281 ms，绘制计数保持不变。系统减少动效下初次 1 帧、主动转动后 2 帧。通过 WEBGL_lose_context 丢失真实上下文后回到 2D 并能重试；模拟无 WebGL 进入 2D 后可继续打开八音盒；拒绝浏览器存储仍可切换。 |
| 渲染观测 | 七种尺寸的首页静置取样，800 ms 内拦截 WebGL2 的 clear 调用 25 至 27 次。该数值用于确认场景在更新，测试条件见页首，无法代表手机帧率。 |

均为本工作树的测试证据。实际手机和手势手感、公共主树集成、生产构建、部署及用户验收另计。

11:38 为最近使用补充一次真正的再次打开与游戏返回按钮操作。执行 `python -B -X utf8 scripts/verify-kinetic-workstation.py --areas routes --out outputs/v9/kinetic/continued`，390 的 2D、1440 的 3D 都能用「继续」重新打开星屿大营救，返回后视图保持。两份 `routes-*.json` 均记录 recent，退出 0。

## K6 · 手势与小物件的性能复查

- 11:39 保持同一 WebGL 上下文旋转手机视口 390 → 844 → 390，双指触控、鼠标拖动中模拟窗口失焦均未误开应用。见 `edge/orientation.json` 与 `edge/blur.json`。
- 11:42 低速事件追踪 `repeated/try-0.json` 表明首次移动距按下 182.5 ms，误入吸附。随后在固定等待 240 ms 后才缓慢起拖，`slow-before/input-390.json` 记录快拖位移 226.60、慢拖位移 0，测试退出 1。改为指针释放后才允许阻尼和吸附。单独复查慢拖位移恢复，390 为 247.00、1440 为 539.46 CSS 像素，见 `after-2/input-*.json`。
- 11:44 验证脚本原先在浏览器触控惯性滚屏中强行复位页面，`after/` 等待 scrollY 回零超时。调整为先验证转屏和多指，最后竖滑。另有 `after-2/layout-320-failed.png` 截图显示仍在转动，脚本读取了上一个停靠位，增加校验已切换到新物件。11:46 `after-3/` 原中心命中通过。继续在标签宽度 25%、50%、75% 与高度 15%、50%、85% 的交点取样，`edge/target-bounds.json` 的 misplaced 捕获 8 个错位点。按纵向位置修正按钮层级，最终脚本对每个标签增加九点断言。
- 11:42 与 11:44 在相同两个视口、相同 Chrome 和相同图形路径对比 `before/` 与 `after-2/`。使用 `--areas profile` 在减动效模式下采样硬件 ANGLE 和 SwiftShader 软件光栅。逐帧记录 WebGL2 的 drawElements 与 drawArrays 提交量。四组均保持 28 次绘制，三角形从 83,116 减为 51,504，降低 38.03%。旧数据为四个 32 位浮点通道，改用四个归一化 8 位通道。前后静态截图除时钟区域外，任一 RGB 通道差值大于 8/255 的像素占比为 0.2343% 至 0.2684%，见 `after-2/compare.json`。对比排除中心时钟的归一化矩形 x 0.309–0.656、y 0.271–0.593。对照截图可见后方轨道已离开台灯底座。未据此推算帧率收益。

11:48 复验 `python -B -X utf8 scripts/verify-kinetic-workstation.py --areas layout input graphics routes profile --out outputs/v9/kinetic/r2`，18/18 组通过，退出 0。七个尺寸各转六个位置，对六个物件标签各验九点，2,268 个标签采样点全部命中相应工具，另检查每个模型中心、首次布局、2D 列表和标签无重叠。触摸和鼠标慢拖、触控取消、多指、竖屏横屏往返、拖转失焦通过。两种视图中打开知证并切换主题，原 iframe 的 Document 保持，最近工具重开与返回保持原视图。图形回退、四组几何和外观采样见 `r2/`。本批 46 项 Node、专项 ESLint 和 Next 生成类型后的项目 TS 皆通过，见 `node-r2.txt` 和 `checks-r2.txt`。
