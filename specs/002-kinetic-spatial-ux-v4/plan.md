# 工作空间 V4 实施计划

## 技术依据与调用链

门户使用 Next.js App Router、React、Three.js、cmdk、CSS 和现有原生模块 iframe。初次走读从 app/page.tsx 出发，确认目录、筛选、launch → navigateTo → iframe 及 changeTheme → persist → hub-preferences。二次走读追踪浏览器历史、晚到的账号偏好、存档取消、小说消息、暖居房间、日历导入和状态版本。项目已有的主题 AST 测试直接执行函数体，应保留原八个声明及相关语义。

| 工作面 | 配套文件或接口 | 实施与移除 |
| --- | --- | --- |
| 门户 | app/page.tsx、app/globals.css、lib/hub/theme.ts、components/hub-viewport.ts、门户命令面板与样式、tests/hub-theme.test.mjs | 将页面收敛为顶栏、场景标题、筛选和唯一目录。删除经典持久侧栏、侧栏遮罩/监听、第二主题栏、旧 hero 双重应用 map、重复游戏卡与对应 CSS。保留归档、收藏、数据中心及沉浸模块菜单。 |
| 场景与暖居 | components/SpatialBackdrop.tsx、components/Kinetic*、components/CozyBaseScene*、lib/hub/kinetic-motion.ts、lib/hub/cozy-* | 在场景槽中渲染各自材质与构图，暖居保留热点和可访问列表，快捷入口调用统一面板。视口、可见性、动效偏好与 GPU 生命周期由场景处理。 |
| 日历 | components/WorkspaceCalendar*、lib/hub/use-workspace-calendar.ts、lib/hub/workspace-calendar.ts、lib/hub/server.ts、app/api/hub/calendar、现有备份与测试 | 首页保留一次挂载及真实云端状态。今日重点与新增优先。稳定 ID 支持跨月移动和重试，详情见 contracts/calendar.md。 |
| 子工作台 | app/m/*、modules/*、public/apps/* 中对应真实入口、共享工作台样式和前端交互脚本 | 从每个入口确认主要动作、展开路径、空数据和原生 API。三处交互画布分别核验可用操作、焦点及静态替代。 |
| 现有安全与持久化 | lib/hub/storage-panel.ts、components/HubStoragePanel.tsx、public/hub-storage.js、lib/hub/module-navigation.ts、app/api/hub/*、lib/hub/backup-preview.ts | 模块切换等待 flush，冲突阻止退出；同模块换主题保留 DOM。已有负责人、CAS、备份与原生应用保存接口纳入回归。 |

## 实施顺序

1. 按 Gemini 设计及本规格确定组件边界，复核工程现有数据、模板和路径。
2. 门户、视觉场景、日历和原生工作台按文件边界并行。共享目录、导航及存档由原有系统负责。
3. 合并场景挂载位、暖居命令入口和日历单项 PATCH。比对最终设计的四种布局、颜色、间距和动效。
4. 运行主题/导航/桥接/日历/API/暖居/游戏测试和 TypeScript，检查桌面 1440px、手机约 390px 及临界窄屏。核实保存失败、回退、焦点、真实几何、静态降级。
5. 按项目构建流程验证生产产物，在项目测试记录区分实测、阻塞和待验收。由主责汇总。

## 发布边界

历史 ID、URL、账户存档、导出文件及公开 API 延续原契约。新增日历接口复用同一数据和版本机制。不得将构建成功作为托管发布或人工验收依据。

## 定稿联调

Gemini 的 research.md 将工作分为 WO-01 至 WO-07。门户 WO-03 以 app/page.tsx 作为唯一编排器，服务端首屏从请求 searchParams 初始化；HubThemeSwitcher、HubCommandPalette、HubLaunchpad、launchpad.ts 分别呈现四段控件、操作列表和目录。移除仅服务于经典侧栏的 navigation-focus.ts。目录复用 catalog.ts 中六个应用的功能短句和色值。app/hub-launchpad.css 管理门户布局和动效，app/kinetic.css 保留深色轨道业务面板样式。日历快速新增使用 data-calendar-quick-add 定位，并在统一备份日历项成功写入后按当次身份重新载入。

四个主题令牌对应 design.md 第 1.2 节。GPU 背景专管几何、材质和性能；门户负责允许动效、真实模块导航、媒体偏好及文档可见性。规格验收同时覆盖 1440×900、390×844、320×720 及 SSR 内容，证据统一登记在 TEST-RECORD.md。
