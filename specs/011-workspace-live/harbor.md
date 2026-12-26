# 011 · T05 夜航实验室与海面航标

2026-12-26 北京时间，`codex/v7-games`，起点 `a971084`。对应 [US2](spec.md) AC05、AC06、AC07。11:14 运行 `specify --version` 得到 0.10.2，首次前置检查指向 010。11:17 主控更新功能目录后在同一工作区复跑 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 011 的 research.md、tasks.md。沿用项目 spec、plan、tasks 模板。

## 用户路径与两轮走查

1. 首访者从夜航选工具、找日历或看剧场。回访者一次打开最近模块。手机输入产生结果时应让出首屏。改前匿名 Chrome 390×844 第五个工具顶边在 y=1177，首页两张工具卡占满余下高度，作品集搜索顶边在 y=831。1440×960 主页能看到五张卡，游戏入口上方的横幅占 302px。证据见 `outputs/v9/harbor/before-{390,1440}-{all,personal,portfolio,play}.jpg`。
2. `app/page.tsx` → `HubLaunchpad` 分给首页、游戏、收藏的 NightHarborStage，个人管理的 PersonalStage，以及作品集的 Portfolio。作品集中的 HarborPresentation 也挂载 HarborLights。复核 `lib/hub/{theme,catalog,space-navigation,launchpad}`、命令面板、历史和离场刷新、最近与收藏、分享与存档导出、GameHall、原画与 `verify-theme-layouts.py`。作品展示和游戏厅内部由 [作品集](portfolio.md)、[游戏厅](play.md) 分项维护。
3. 参照本项目 [008 原画坐标与灯船](../008-rebuild/ui-night-harbor.md)、[009 作品集放映台](../009-experiences/harbor-portfolio.md)、[010 工具直达与回程](../010-journey/studio-entry.md)。沿用 `public/assets/hub/night-harbor.webp`，在前景礁石上原创绘制航标、灯室、扫光和倒影。无新增第三方素材、浏览器依赖和远端请求。

## 方案与六项契约

1. **状态归属**。主站继续持有身份、导航、偏好、最近、收藏、搜索和离开保护。应用与展品从公共 catalog 取，画布持有本次指针和绘制状态。动效服从主站 motion、页面和舞台可见性。
2. **输入输出**。沿用 HubStageProps，传入一份 searchBox。首页常用动作直达手账、收藏和最近模块，初访默认潮汐剧场。复用 onLaunch 与 onSection，搜索、收藏、分享、原理、日历、换肤、历史、导出、旧链接与锁定语义沿用原流程。不增加 URL 字段、请求、数据库、存档键、日志或迁移。灯塔和波纹只作场景响应，保留触摸滚动。
3. **文件与选择**。改 `components/hub-scenes/{NightHarborStage.tsx,HarborLights.tsx,HarborBeacon.tsx,harbor-water.ts}`、`app/themes/night-harbor.css`、`tests/v9-harbor*.test.mjs` 及本页。桌面维持全景与五幅图，手机直接缩短现有工具行，所有工具在一个目录内按原顺序操作。首页与游戏分开取景，保留作品集底片、个人工具和日历。使用现有 Canvas 时钟绘制光束，静态塔楼可在关闭动效时保留。
4. **旧逻辑清理**。去掉首页右下单张浮窗与多余留白，移动端工具操作栏并入原行，搜索有内容时去掉占屏大幅背景高度。收紧子空间横幅。移除将不相关的最近项目放在游戏和收藏页头的路径。避免再复制一份工具按钮或重复声明应用数据。
5. **验收**。H1 390×844 首页五个工具主入口可见，1440×960 保留五幅插画。H2 实点手账、收藏、默认剧场与回访入口，键盘可用，搜索「我想查论文」后能打开知证，清空可恢复，空结果可退出。H3 检查桌面、手机三空间和后退，搜索、个人日历与游戏入口可达，中文正文 16px 起、辅助 14px 起，窄屏无横向溢出。H4 光束与水面随时间及指针变化，减少动态或关动效保留静态灯塔，无多重绘制。H5 独立 Node、ESLint、类型、浏览器交互与 UTF-8 读回证据写回本页。
6. **失败与恢复**。无最近记录有明确动作，禁用时遵守导航锁。无 Canvas 上下文时静态画面可操作。离屏、后台暂停，恢复时使用同一时钟，卸载后清理。输入法组合与短词交由唯一搜索框。无账户使用隔离访客路径。不会借用真实数据、切换 Git 分支或触发平台操作。

## 清单

- [x] H0 检查仓库、前置、旧流程和改前截图。
- [x] H1 首页工具和响应式构图。
- [x] H2 常用动作、搜索与返回。
- [x] H3 三空间导航与触屏效率。
- [x] H4 原创航标、投光和动效生命周期。
- [x] H5 交互、专项静态和自动检查，列明未验证项。

## 验收记录

- 11:29 专项命令 `node --experimental-strip-types --test tests/night-harbor.test.mjs tests/v9-harbor.test.mjs tests/hub-theme.test.mjs tests/hub-launchpad.test.mjs` 通过 37/37，见 `outputs/v9/harbor/node.log`。新增两项覆盖一整圈的投影连续性、最亮处水域、点按锁定与自动归位，开发前先因缺少导出而失败。TypeScript 5.9.3 按仓库 tsconfig.json 以四个本主题 TS/TSX 为入口、不增量不输出的 createProgram + getPreEmitDiagnostics 为 0 诊断。对同四文件及新增测试运行 `pnpm exec eslint`，退出码 0。
- 11:30 共享预览，独立匿名 Chrome 159。390×844 触屏首页五张工具行 y=455–809，末行从 y=1177 提前至 743。逐行检查打开、收藏、原理、分享 20 个按钮或摘要，宽高至少 44px，中心命中各自操作。工具名 16px，动作提示 14px。输入「我想查论文」后知证主入口在 y=238。查询期间经典和夜航往返两次，查询内容保留。
- 11:31–11:32 一次桌面「去赶集」清除后未回到大厅，另一次个人入口超时。在隔离探测中，预览页的 `__vinext_dev_error_overlay_root` 拦截操作并显示 BUILD ERROR，见 `outputs/v9/harbor/preview-error-390.jpg` 与 `extra-failure.log`。前两个现象同时段出现，未单独确定其成因。未重启服务或绕过遮罩。
- 11:33 预览恢复后，`python -X utf8 work/v9/harbor/extra.py` 让夜航画布的 getContext 返回空，在 320、375、390、576、640、768、812、1440 八种宽度确认静态灯塔仍可见、位置没有按钮或搜索框覆盖、页面无横向溢出。1440 连续实点「去赶集」查询与清除 12 次均回到大厅，见 `extra.log` 和 `fallback-{宽度}.jpg`。375×812 第五个工具底边约 y=796，768×1024 于第二行 y=962。320×640 使用正常纵向滚动，窄横屏搜索提示过长时以省略号收尾。
- 11:33 对 `http://127.0.0.1:49411/?style=night-harbor` 完整重跑 `python -X utf8 work/v9/harbor/check.py`，390×844 触摸仿真和 1440×960 鼠标键盘均通过，未观察到未捕获页面错误或 HTTP 400 以上响应。初版探针先后修正了展开工作台菜单再返回、按描边区分悬停单圈与点按三圈两处测量方法。证据见 `outputs/v9/harbor/check.log`，截图同目录。
  - 首页桌面五张图同排 y=576–866，手机五行测量与上次相同。实点剧场进入 tide 后浏览器后退，晚灯手账进入应用并从菜单返回，回访按钮切换为晚灯，用 Enter 再次进入。卡片展开原理、折叠，分享按钮产生知证链接，剪贴板接口在测试上下文内拦截。收藏、进入收藏、取消到空列表、回首页、查论文、换肤、打开知证、返回保留搜索、空结果清除、从最近入口再进知证通过。
  - 个人管理的日历输入顶边在手机 y=529、桌面 y=571，搜索「日历」再打开可回日历。作品集保留放映台、切片和技术分解的顺序。目录搜索在技术分解之后，改用顶栏放大镜可直接搜「查论文」打开知证，返回后仍为选中的家乡漫游。手机顶栏搜索目标 44×44。游戏页村庄入口顶边手机 y=284、桌面 y=374，六个创作与解谜入口、搜「去赶集」及清除回到大厅均核验。
  - 画布测量在手机 (190,344)、桌面 (729,442) 点按水面，两端均转向约 0.812 弧度、每帧一束灯和三圈按压波纹，随后恢复巡航。关闭动效、模拟系统减少动态时移除画布并保留灯塔。模拟 document.hidden 事件和真实滚动到舞台离屏后计数均暂停，恢复可见后继续增长。未使用额外动画时钟。
  - 截图索引为 `{390,1440}-{all,tap,reduced,resume,details,favorites,search,personal,portfolio,palette,play,trip}.jpg`。临时脚本和浏览器产物不纳入源码提交。
- 11:34–11:35 `python -X utf8 work/v9/harbor/regress.py` 以夜航为唯一参数执行现有 `scripts/verify-theme-layouts.py`，在内存将截图目录指向本专项。浏览器后退和菜单取消加载中的手账均通过。减少动态下，1440×960、390×844、375×812、320×640、812×375 全部通过原有三空间、后退、搜索、原理展开与收起、手账返回、横向溢出检查。见 `regression.log` 与 `regression/`。375 首次游戏截图截到背景局部，额外等 WebP 解码后复核 `375-play-loaded.jpg`，夜景完整。
- 自审本项 7 个文件，`git diff --check` 对已有文件无空白错误。显式 UTF-8 解码检查全部文件，无乱码替换字符或成串问号。

## 交接与未验证

活动路径为 `/?style=night-harbor`。验收时可先轻点灯塔右下方水面，再点手账并从菜单返回，接着在作品集顶栏搜「查论文」，返回后切换游戏页。此次未操作真实账户、云同步、真实剪贴板、外部分享或付费服务。触摸与减少动态使用桌面 Chrome 仿真，物理手机、软键盘、Safari、真实系统后台耗电及用户手动验收待核。仓库全量构建、提交和发布由主控处理。等待用户代码 review。
