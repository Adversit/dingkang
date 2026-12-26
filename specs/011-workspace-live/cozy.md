# 011 · 暖居小镇的灯火与工具寻路

本轮按北京时间记录。工作树 G:/AI_projects/1124，分支 codex/v7-games，起点 a971084。使用仓库 Spec Kit 0.10.2，按 spec、plan、tasks 模板执行。11:14 运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 010-journey 及其任务表。读过 [010 总规格](../010-journey/spec.md)、[方案](../010-journey/plan.md)、[任务](../010-journey/tasks.md) 和作品、交付及工具记录。011 共享指针由主控维护。

11:16 再运行同一前置检查，已定位到 011-workspace-live 和 tasks.md。本项对应 [总规格](spec.md) US2 AC05–07 及 T05、T07、T08。三维工作站为灵感轨道的独立职责，暖居使用已有 2.5D 插画与正交相机。

## 用户场景与走查

- US1 · P1 在手机上看海岛，认出每座屋的用途。可以亲手点灯，沿着亮起的灯火进屋或直接找工具。
- US2 · P1 从图中的物件或普通按钮打开应用。原先进入研习书屋，手机只见中间一段书桌，桌上手稿的用途和另外两个地点都需猜测。冒险收藏室的木箱与手册很小，生活小屋的落地灯在初始裁切外。
- US3 · P1 从技术作品集或游戏空间找工具。在作品和游戏的既有入口之间来回，不打断共享状态。原游戏地图缺校园和家乡，展开时还会推走搜索。
- 第一轮核对 app/page.tsx → CozyBaseScene / HubLaunchpad → CozyStage、PersonalStage、CozyPresentation、GameHall。11:15 用现有 Python Playwright 操作匿名 Chrome，采集 390×844 及 1440×960 初始页面与地图，见 outputs/v9/cozy/before。以仓库 [小镇美术规范](../../docs/design/cozy-art-direction.md)、[原手账交互](../009-experiences/cozy-portfolio.md) 和原插画为视觉依据。独立编写局部明暗、标记与操作，沿用 Three.js 正交相机和已测热点。
- 第二轮复查 catalog、主题、space-navigation、launchpad、room-art、world、scene、atmosphere、audio、切换和离开保护、公开展示、历史与测试。页面按身份重挂，最近使用从现有目录中过滤。既有房间的三件归档物保留在原有清单与画面，四款退役游戏没有热点。对照 tests/cozy-*.test.mjs、tests/hub-theme.test.mjs、scripts/verify-theme-layouts.py 和大厅脚本。

## 契约与设计

1. **状态归属**。应用名称、归档、路由、身份和进度继续归共享目录与页面。建筑、物件和灯位以原有画面坐标为准。仅在当前岛屿实例保存灯光状态，换房沿用、离开卸载。无新增存储、身份字段、API、迁移、日志、导出或外部资源。
2. **输入输出**。维持 HubSceneProps、HubStageProps 和原作品回调。建筑点选预览、屋名直达、物件打开仍走 onLaunch。点灯改变场景内部的明暗权重，现有帧循环渐变，静态模式一次绘制。室内以相机实际可视范围定位物件，图中标记与下方同号操作来自同一组在用应用。触摸拖动、键盘、列表各自可用。作品集保留预览、分享和工具搜索，游戏地图分短局与漫游。
3. **联动文件**。components/CozyBaseScene.tsx、同名 module.css、components/hub-scenes/CozyStage.tsx、app/themes/cozy.css、作品集在前述 CozyStage 引用的独立入口、lib/hub/cozy-* 的灯光、相机和美术元数据、tests/v9-cozy*.test.mjs。本地浏览器脚本与结果分别在 work/v9/cozy、outputs/v9/cozy。
4. **取舍和清理**。宽屏利用海面空位，窄屏把常用操作放在画面下缘。只靠放大热点无法解决镜头外的工具，重复卡片会遮挡桌面。用看得见的同号按钮替换进屋后重复的“查看物件清单”，保留清单和方向键。移除两屋重复的“技术作品集”说明、游戏地图固定三项和展开时移动搜索的排版。普通任务沿用原流程。
5. **可验收结果**。AC1 用户在岛上点灯后可见窗灯与水面变化，进屋、回岛保留选择，可恢复日间。AC2 390 和 1440 均能进四屋，11 个在用应用不必依赖悬停或拖到画外。手势拖动不启动，方向键和 Enter 可用，Esc 可收清单、返回。AC3 从作品集查到 5 个在用工具，从游戏地图找到 3 个短局与 2 个漫游，搜索、分享和公开视图边界保留。AC4 无横向滚动或无法触及的主操作，正文 16px，辅助文字至少 14px。检查 320、短横屏、低动态、无 WebGL 和原回归。
6. **失败路径**。禁用期间不启动应用，进屋中不响应旧物件。纹理失败或上下文丢失用静态图和清单，保留独立返回。没有最近记录时不制造入口。空查询恢复地图，搜索时不挂载房间。关闭动态与页面隐藏沿用主站状态，保持单帧循环，声音须手动开启。无共享文件、打包或生产变更。

## 任务与证据

- [x] C01 [US1] 小镇点灯、建筑用途与预览直达
- [x] C02 [US2] 物件与操作对应、触屏和键盘
- [x] C03 [US3] 双房间工具与两类游戏地图
- [x] C04 专项 Node、类型与 lint、UTF-8 读回和差异检查
- [x] C05 匿名 Chrome 桌面及触屏模拟、异常和截图
- [x] C06 主站集成、实站桌面与移动布局见 [测试记录](TEST-RECORD.md)。
- [ ] 实体手机和用户手动验收。

## 实现与复查

岛上点门灯可先看屋内工具，点屋名直接进屋，最近打开的应用可从海面下方继续。点灯在原有渲染循环中改变窗光、月亮、星点、水面与室内局部照明。只有先打开环境音才会听到换灯提示，夜里取消鸟鸣计时。房间和地图共用 cozyRoomTools 返回的原目录对象、动作、编号与画面锚点。投影跟随正交相机，图上编号和门灯的触控半径为 22 CSS px。窄屏始终可以通过底边同号操作打开画面外的工具。

游戏地图用两枚书签区分短局与漫游，研习书屋和造物工坊沿用作品集现有技术工具区。桌面图文并排，手机图在上、操作在下。保留原作品、个人管理与游戏大厅，未改并行负责的 components/portfolio、共享页面或数据层。所有改动可按上述主题文件整体撤回，没有迁移。

第一轮截图发现窄屏按钮换行、工坊故事手稿裁切、校园手册贴近操作栏、夜景倒影过密。调整页头、取景、工具栏留白与水波。第二轮对着实际位置逐屋连点，发现日常小屋门灯超出建筑多边形、关闭预览后下一座屋在画面外。校正四屋落点和取消选择时的相机复位。平板侧边编号在触控区能完全显示时才显现。

## 专项测试记录

使用 codex/v7-games 本地文件。时间来自本机验收日志，按北京时间列出。

- 11:24 新增用例先捕获日常小屋门灯越界。指针取消回归曾失败，修正为取消整个拖动，独立按下和释放仍按同一指针识别。
- 11:32 执行 `node --experimental-strip-types --test --test-reporter=spec tests/cozy-art-scene.test.mjs tests/cozy-audio.test.mjs tests/cozy-stage.test.mjs tests/v9-cozy-tools.test.mjs`，31 项通过。覆盖建筑与物件多边形、11 个在用工具与归档边界、编号、取消拖动、切房竞态、隐藏暂停、释放与无声启动。场景单测使用真实 Three.js 几何及替代渲染器。
- 11:32 执行 `pnpm exec eslint components/CozyBaseScene.tsx components/hub-scenes/CozyStage.tsx lib/hub/cozy-atmosphere.ts lib/hub/cozy-audio.ts lib/hub/cozy-room-art.ts lib/hub/cozy-scene.ts lib/hub/cozy-world.ts tests/v9-cozy-tools.test.mjs`，退出 0。通过 TypeScript createProgram 读取 tsconfig.json，以两个组件和 Next global.d.ts 为入口，types 取 node，noEmit 开启，incremental 关闭，0 条诊断。
- 11:34 对本次 9 个实现文件、新测试和本记录进行 UTF-8 严格解码回读，检查非法替换字符、连续问号、尾随空白及 `git diff --check`，通过。
- 使用 `python -X utf8 work/v9/cozy/check.py` 和主控预览 127.0.0.1:49411。首次在 1440 等待作品画布时超过 Playwright 默认 5 秒，改用 35 秒就绪上限后完成。共享开发预览在一轮并发检查中出现“暂时无法核实账号”，该状态下也能访问海岛。保留账号提示和原会话处理。独立验收沿用 scripts/verify-portfolio-route.py 的本地访客模拟，隔离热更新和外部请求。

### 浏览器走查

Chrome 启动参数含 `--enable-unsafe-swiftshader`。除 motion 外启用减少动态。手机设置触控、移动视口和中文区域。截图存放于 `outputs/v9/cozy/final/`，脚本与截图为本地验收材料。下表列出本次页面实际操作。

| 范围 | 操作和结果 | 证据文件 |
| --- | --- | --- |
| AC1、AC2，390×844 与 1440×960 | 依次点四屋门灯、核对预览与关闭复位，按屋名进入、开清单、Esc 关闭。夜景保持到回岛，可切回日间。方向键选屋和物件，手机触控拖动后点手稿、桌面 Enter 打开知证，返回书屋，Esc 回岛。预览直达及最近使用再打开并返回。均通过 | 两种宽度的 home、lit、preview、research、product、life、games、return |
| AC4，320×640、768×1024、812×375 及上述两种宽度 | 四屋共 11 个在用按钮与编号匹配，检查每个操作及页头、底栏按钮中心命中、至少 44×44 CSS px、横向无溢出，画内可见编号中心命中 canvas。通过 | 各宽度的四屋截图 |
| AC1、AC4，390×844 | 开启动效后点灯、进入冒险收藏室及返回。禁用 WebGL 后从房间清单启动知证，退出回到清单，再返回小岛。通过 | 390-motion、390-motion-games、390-fallback |

11:34–11:36 执行 `python -X utf8 work/v9/cozy/check.py rooms-390 spaces-390 rooms-1440 spaces-1440 rooms-768 rooms-320 rooms-812 motion-390 fallback-390`。以上七组通过。两组 spaces 用例在末尾的网络检查中失败。校园模块启动时尝试请求本地 /api/campus/session 与天气 /v1/forecast，脚本已拦截。检查 public/apps/jlu-campus/app.js 和 network.js 后，把这两种请求定义为预期的离线情形，仍然在发送前中止，并记录地址。其他意外请求、页面异常、着色器错误和交互断言继续触发失败。

11:36 执行 `python -X utf8 work/v9/cozy/check.py spaces-390 spaces-1440`，两组通过，退出 0。两次均记录校园会话和天气离线。AC3 的验收结果如下。

- 游戏与 Demo 展开地图前后搜索框边界一致。短局编号 1–3、漫游编号 4–5，检查全部地图按钮与 44px 编号命中。从图上点 4 进入吉大校园漫游并返回，搜索“逛行唐”命中西李庄到口头集。
- 作品预览就绪，分享入口存在。房间切换显示研习书屋 3 项、造物工坊 2 项。搜索“我想查论文”命中知证，清空恢复地图。打开 `?space=portfolio&view=show&work=astra&style=cozy`，公开作品页不含房间查找与工具区。
- 个人页显示日历、快速输入、3 个个人工具，打开晚灯手账后返回。未输入私人内容。

最终共 51 张 JPG。首页按宽度和上表文件名组合，例如 [390 点灯](../../outputs/v9/cozy/final/390-lit.jpg)、[1440 点灯](../../outputs/v9/cozy/final/1440-lit.jpg)、[390 游戏室](../../outputs/v9/cozy/final/390-games.jpg)。两种主宽度的三空间文件名后缀为 short、journey、portfolio、study-map、workshop-map、personal、public，例如 [390 漫游](../../outputs/v9/cozy/final/390-journey.jpg) 与 [1440 工坊](../../outputs/v9/cozy/final/1440-workshop-map.jpg)。before、first、second、third、issues 为前序排查材料。

### 独立开发结束时的未验范围和交接

等待用户代码 review 与手动验收。未测实体手机、各平台真实 GPU、实际听感、真实账号及跨账号、在线校园会话与天气、分享发送或所有应用内部业务。亮灯选择随小镇实例卸载清除。未运行全仓构建和全量测试，没有暂存、提交、推送或发布。主控统一集成、构建和发布。
