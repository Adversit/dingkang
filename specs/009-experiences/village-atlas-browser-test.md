# T62G · 真实路线浏览器记录

对应[浏览器验收清单](village-atlas-browser.md)。2026-12-20 北京时间。

## 当前结论

01:12–01:14 在本机端口 5173 复跑 28/28 通过。23 项走工作台同源 iframe，5 项走应用直达的本机模拟存档。按以下命令可复跑相同集合，输出位置为 Git 忽略目录。复查 `release` 的 28 份 JSON，场景名和脚本清单完全一致，页面异常和意外写入均为空。74 张 PNG 的文件结构及尺寸正常。

```powershell
python -B -X utf8 scripts/verify-hometown-atlas.py --out outputs/v7/hometown-atlas/release
```

重点证据在 `release/{sizes,desktop,pick,pick-phone,themes,progress}.json`。另有直达模式双尺寸点选 2/2 通过，记录在 `verified-direct/`。手机地图在两种视图均选中 2500 米，主站切换四个主题后保持 532 米浏览进度和同一相机。复核截图见 `release/sizes-compact.png`、`release/pick-phone-pick-three.png` 和 `release/desktop-finish.png`。

## 范围

本机 Chrome 独立上下文，手机尺寸和触摸为模拟。模拟账号采用本机测试数据。生产、实机、实地和用户手动验收单列，状态待核。

## 接入前基线

00:44，北京时间。Chrome 159.0.8154.112，Playwright 1.55.0，1366 × 850，`http://127.0.0.1:5173`。命令为 `python -B -X utf8 scripts/verify-hometown-atlas.py --out outputs/v7/hometown-atlas/before --cases baseline unknown old saved corrupt`。

5 项通过。普通首页与无效 `map` 链接均可打开手记、沿路走、暂停、翻纪念册并回村。未请求地图四份图层。模拟存档分别不带乡集字段、带部分乡集进度和无法解析。前两份保留 1/3 纪念册、纸鸢和途中位置，后者经提示可临时试玩。逐份原文和修订号 17 未变，拦截记录无写请求。复看 `before/saved-partial-harvest.png`，夜间枣园显示 1/5。该轮对照对应地图接入前的游戏，新地图另验。

## 水库预置镜头诊断

00:46，入口接入前。直接在空白测试上下文的乡集 iframe 内加载现有 `geo-{camera,data,scene,plan}.mjs`，以完整地形、覆盖及 4083 个轮廓实时调用 `openLandscape().draw(preset('lake', ...))`。在 390 × 796 与 320 × 520 的游戏区，原水库镜头露出地形北边界，顶部空白约 150 和 60 像素。按水库外环长轴试用竖屏三维 `{x:2140,z:-3480,tilt:.911,yaw:-1.87,mpp:3620/width}`，湖岸更清楚。两组对照在 `before/lake-{390,320}-{preset,suggested}.png`。候选值只用于浏览器内对照，实际 UI 验收另记。

## 交互接线前的组件检查

00:50–00:51。用 `geo-camera.follow` 和 `project` 读取满量程中 0 到 5322 的每个整数米，配合真实高程与路线，检查 320 × 520、390 × 796、764 × 375、1366 × 802 和 1024 × 720 共 5 种地图区域。行进位置落在画面内部，每米最大朝向差约 0.28°，在 4520 米附近。另在同源 iframe 加载 `geo-route` 的地名与里程叠加层，复看桌面、窄屏和横屏的地图。

00:51。在测试页独立挂载 `mapPanel` 和 `bindTravel`，调用脚本的 `move` 产生鼠标、滚轮、键盘和 CDP 触摸输入。桌面从 1.189 米每像素缩到 0.859，朝向从 0.29 变到 0.44 弧度。3 种手机视口均缩到 0.591，方向变到 0.634 弧度。该轮使用临时输入容器，正式工具栏与用户入口见下方工作台复测。

## 脚本使用

命令 `python -B -X utf8 scripts/verify-hometown-atlas.py` 在本机默认执行 28 项。使用 `--cases` 指定子集，`--direct` 跑不依赖工作台的 23 项。5 项模拟账号场景限本机，其他地址默认排除它们。需安装 Python Playwright、Pillow 和 Chrome。01:12，以下两条静态检查通过。

```powershell
python -B -X utf8 -m flake8 --max-line-length=120 scripts/verify-hometown-atlas.py
python -B -X utf8 -m pyflakes scripts/verify-hometown-atlas.py
```

| 分类 | 场景参数 | 本轮状态 |
| --- | --- | --- |
| B1 乡集基线 | `baseline unknown` | 通过 |
| B2 地点与分享 | `route village town lake` | 通过 |
| B2 同一页面切换四主题 | `themes` | 通过 |
| B3、B4 浏览与跟随 | `desktop phone narrow wide` | 通过 |
| B5 轻量、丢失上下文、慢载 | `flat lost hidden-loss slow` | 通过 |
| B5 错误地形、地表、建筑、补层 | `terrain cover origin extra` | 通过 |
| B6 模拟账号对照 | `old saved corrupt` | 通过 |
| B6 从地图回旧旅程 | `legacy progress` | 通过 |
| B6 游戏故事转场 | `handoff` | 通过 |
| G5 直接点选 | `pick pick-phone` | 工作台和应用直达通过 |
| B3 工具栏尺寸 | `sizes` | 29 种尺寸通过 |

## 应用直达

00:53。加入明信片回归后捕获 `flat is not defined`，记录在 `early/baseline.json`，已交主控修正。脚本选择器收窄至 `#geo button[data-stop]`，避开原乡集的同名 SVG 圆点。

00:54。脚本 `--direct --out outputs/v7/hometown-atlas/raw` 测试应用独立入口。390 × 844、320 × 568 和 812 × 375 三项通过。复看 `raw/{narrow,phone,wide}-{start,lake}.png`，初始路线均能识别，水库上缘空白已改善。横屏水库镜头的次要「口头镇」标签被底栏挡住，窄屏该标签下缘和指南针略有重叠。

00:55。独立入口 19/19 通过。1366 × 850 桌面确认播放、暂停、模拟 blur 与 hidden 暂停、拖动、终点 5322 米和重播。四种尺寸均可在三维和平面间保留行程和相机中心。明信片已能打开。WebGL 缺失转平面，三维和后台浏览丢失上下文均可重新进入三维。损坏地形头与地表 503 时平面可看，主层原点不符时保留 1120 个补层轮廓，补层 503 时保留 2963 个主层轮廓，点击重试均恢复 4083 个。旧版和部分进度的模拟账号经地图、复制链接、切模式、拖动到终点、沿路走、回村，存档原文和修订号 17 未变化。

## 工作台接入

00:56–00:57。首轮 23/23 通过，证据目录 `outputs/v7/hometown-atlas/first`。工作台四个主题分别打开全程、村、镇、水库，复制链接后重新打开同位置。新链接只有 `app` 和 `map`，无附带的测试照片、归属和里程字段。模拟拒绝复制时弹出可选的只读链接。返回工作台后没有残留地图参数。跨设备交互在同源 iframe 内完成，5 项模拟存档在独立游戏页完成。

00:58。新增 `--cases themes handoff --out outputs/v7/hometown-atlas/links` 两项通过。在 532 米切到水库、手动缩放，依次切换 classic、cozy、kinetic 和 night-harbor，点主站「分享游戏」后同一份 iframe 的中心、比例、方向和里程不变，未重新拉取图层。顶部复制结果为 `/?space=play&style=night-harbor&app=xilizhuang-koutou&map=lake`。从资料弹窗依次去赶集、放风筝和印花，三次均清掉地址中的地图参数，焦点回到「真实路线」，还可用 Escape 返回乡集。

01:00。把脚本 `MOBILE` 视口表在额外独立进程中分别设为 `flat 320×568`、`terrain 390×844`、`wide 667×375`、`town 390×844`。4 项交互通过，截图和结构化记录见 `outputs/v7/hometown-atlas/sizes`。复看窄屏无 WebGL 的 `sizes/flat-paper.png`，长期提示条遮住「口头镇」标注，交主控调整。

00:59–01:00，`--out outputs/v7/hometown-atlas/final` 25/25 通过。复看 `final/narrow-start.png` 时起终点均在工具栏以内，`final/{wide,narrow}-lake.png` 已无次级标签与工具栏重叠，桌面终点有「到口头镇了」及「重播」。

01:01–01:03。补充整段播放。工作台初次运行时页面重新载入，中断记录见 `journey/route.json`，该次未到达。以应用直达方式在 390 × 844、DPR 2、减少动态的 Chrome 模拟触屏，点「沿路飞」直至自动停止，全程未拖动。以每帧检测变动后的里程值统计，观测到 1–5322 米共 5322 个递增读数，首触前设定计时起至读到 5322 米为 56.774 秒。读数描述浏览器内的进度变化，不作实机帧率估计。重播及暂停成功，记录与中途截图位于 `journey-app/`。

## G5 · 直接选路

01:05，首次模拟手机连续拖动和复位时，Chrome 在 59 毫秒内收到「复位」的按下和抬起，未发出点击事件。脚本现先检查拖动或双指结束后里程和暂停状态保持稳定，再操作复位。独立按钮与实际输入逻辑未修改。

01:07。工作台 `--cases pick-phone pick --out outputs/v7/hometown-atlas/pick-hub` 两项通过。桌面和 390 × 844 触屏均在三维及平面点中 2500 米，模式切换保持行程与相机中心。点击「口头镇」和终点进入镇，平面点「西李庄村」进入村。650 毫秒长按、路外空白、拖动、双指与净景未误触。打开原有村镇路线图、点「真实路线」、再回路上，原进度和距离保持。复看 `pick-hub/pick-phone-pick-three.png`，底部 2 km 提示与拖杆面板有局部遮挡，已告知主控。

该组为核对真实投影点，额外读取同源道路和高程数据，用色带和字框实际可见像素交叉检查。独立网络次数和懒加载以 B1、B2、B3 记录为准。

01:07–01:08。独立应用 `--direct --cases pick-phone pick --out outputs/v7/hometown-atlas/pick-direct` 也点中 2500 米，2/2 通过。工作台 390 × 844 触屏重跑整段播放到 5322 米用时 56.651 秒，5322 次里程变动均递增，重播可暂停，记录见 `journey-hub/route.json`。按上面的补测方法复查 `sizes-repeat/{flat-paper,terrain-missing}.png`，320 窄屏和 390 手机提示条缩至左上方，口头镇标签可完整阅读，重试和切回乡集均可用。

## 工具栏与可读性回归

01:09–01:11，`verified` 共 25/27 通过。音乐和纪念图按钮接入时 `phone` 与 `narrow` 检出水库、复制和资料按钮横向越界。主控补齐样式断点后，以 `--cases narrow phone wide pick-phone --out outputs/v7/hometown-atlas/responsive` 重跑 4/4 通过。复看 390 手机选点图，底部 2 km 文案不再被进度栏截断。独立入口重跑 `verified-direct` 两个点选用例通过。

01:11–01:12，`check-widths` 在 29 种尺寸中查到 568 × 320 横屏隐藏文字后「沿路走」缺少可读名称。主控补充按钮可访问名称，脚本新增 `sizes`，复跑 29/29 尺寸均合格，含该按钮按角色和名称定位。证据为 `release/sizes.json` 与 `release/sizes-compact.png`。
