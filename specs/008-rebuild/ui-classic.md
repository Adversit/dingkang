# 经典工作台第二轮 · 工作索引与直达操作

2026-12-12 北京时间，分支 `codex/v6-ui-classic`，基线 `dfd6392`。承接 [T202 和 F01–05](themes.md)，按仓库 spec、plan、tasks 模板划分场景、契约、任务和证据。实施前运行 `specify --version`，版本 0.10.2。运行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回本目录及 tasks.md。

## 场景与现状

- US1 · P1 首访。工作台同时列出技术作品和其他空间的常用操作，一次点按就能进入目标。独立作品集继续专注浏览、原理、收藏与分享。
- US2 · P1 回访。直接打开最近的任务，输入查询后专注结果，清空后恢复入口。保留原日历选中日期、游戏进度和模块返回路径。
- US3 · P1 移动与键盘。单手浏览作品、筛选游戏、查看日历，所有主操作可见可达。关闭动效后操作相同。

第一遍对照 `4c6ca52:docs/screenshots/classic.webp` 和当时的 app/page.tsx。原版用固定浅色侧栏、分组和最近入口组织目录。首轮 1440 首页和作品集的内容几乎重复，行中部留白，390 首页两个链接都能从上方导航进入，390 游戏页两个封面占去大半首屏。以上来自首轮留图。

第二遍追踪 page、HubLaunchpad、GameHall、WorkspaceCalendar、catalog、launchpad、space-navigation、theme、全局样式、历史与相关测试。首页默认列出作品，个人与游戏另有独立页面。切到 personal 保留已选日期，回到今天由命令面板或日历控制。主题变量由 shell 行内注入。

## 六项契约

1. **权威状态**。公共目录定义模块及两个 Demo。page 持有身份、历史、最近、收藏、命令、路由、离开保护及偏好。HubLaunchpad 提供唯一搜索框、过滤后的最近三项和作品列表。经典不持有第二份数据。
2. **输入输出**。复用 HubStageProps。首页以「工作台」为标题，搜索框下左侧为技术作品索引，右侧为最近与快捷操作，小屏改成上下排列。工作日历调用 onSection('personal')，晚灯通过目录取对象交给 onLaunch，灯港与剧场通过目录 ID 调用 onSection。最近逐项传回原模块。保留分享、收藏、筛选、存档、历史和返回。无新增接口、持久化、日志、导出和迁移。
3. **联动文件**。改 `components/hub-scenes/ClassicStage.tsx`、`app/themes/classic.css`，新增 `tests/ui-classic.test.mjs` 和本文。公共代码、其他主题、渲染器、资源包均只读。
4. **删除项**。去掉两个重复导航链接及误指当日的文案，删除相应样式、被行内配色覆盖的变量和过度留白。保留已有侧栏与窄屏三空间导航，不添加导航副本。
5. **成功标准**。AC1 首页无历史显示日历、晚灯、灯港、剧场，点击各一次发出唯一正确回调。AC2 最近按上游顺序展示，已有晚灯时去重。搜索非空收起首页快捷和最近，空白词视为空，禁用期间不可启动。AC3 桌面 1440 首页双栏，作品集全宽，侧栏高亮清晰。390、375、320 及 812 横屏无页面横溢或操作重叠，移动游戏筛选和首个游戏比旧图靠前。AC4 键盘、减弱动态、三空间、分享、收藏、原理开关、日历、后退、换肤进度由集成复核。
6. **失败分支**。无最近不占空位，晚灯缺失或归档时省去入口，长名称可折行或在最近列表内滚动。启动、导航、导入期间尊重 disabled。搜索无结果、会话错误和存档冲突沿用原恢复流程。经典不依赖 WebGL、定时器或新网络请求。

## 任务与验证

- [x] C01 [US1] 前置检查、两轮走查、明确接口与边界。
- [x] C02 [US1/2] 编写回调与状态回归用例，实施工作台分栏和快捷入口，对应 AC1、AC2。
- [x] C03 [US3] 调整侧栏、项目行、日历入口、游戏封面与窄屏，对应 AC3、AC4。
- [x] C04 运行专项类型、Node、CSS 与 diff 检查，登记证据。
- [ ] C05 主控集成后执行浏览器检查，实机与用户验收另记。

## 本轮专项测试记录

2026-12-12 北京时间，独立工作树，无安装和链接。通过主项目 node_modules 只读解析依赖。未使用开发服务器或浏览器。

| 时间 | 命令或程序及范围 | 结果 |
| --- | --- | --- |
| 11:36 | `node --experimental-strip-types --test tests/ui-classic.test.mjs tests/hub-launchpad.test.mjs`，首轮组件 | 5 过 3 失败。首访目标、回访目标和忙碌禁用三组断言失败 |
| 11:39–11:40 | ESLint Node API 使用仓库 next/core-web-vitals 与 next/typescript 配置检查 ClassicStage.tsx、ui-classic.test.mjs | 两文件 0 错误、0 规则警告。插件提示独立工作树无法探测 React 版本，采用默认最新版本 |
| 11:40 | TypeScript 5.9.3 createProgram 读取项目 tsconfig，入口 ClassicStage.tsx，react、lucide 和类型根指向主项目，getPreEmitDiagnostics | 0 条诊断。覆盖该组件与导入类型 |
| 11:40 | PostCSS 8.5.23 parse 及 Lightning CSS 1.32.0 transform/minify，输入 app/themes/classic.css | 151 条规则解析成功，压缩无警告 |
| 11:40 | `node --experimental-strip-types --test tests/ui-classic.test.mjs tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs`，本机用 NODE_PATH 和内存 ESM loader 解析主项目依赖 | 29 过，0 失败、跳过或取消。新增 4 项以 React 元素检查回调目标、顺序、搜索和禁用 |
| 11:40 | UTF-8 写后读回与 `git diff --check` | 通过。Git 提示 Windows 换行转换 |

**待主控验证**。运行 `scripts/verify-theme-layouts.py <本地地址> classic`，补查 1219/1220 宽度切换、实际使用晚灯后首页去重、最近项横向滚动与键盘焦点、快捷进入两款 Demo 后返回、展开原理及分享与收藏相邻操作。在 320、375、390、812、1440 上比对首轮留图，确认游戏筛选位置、日历选中日期、横向溢出和换肤保留。全仓类型、构建、部署、浏览器、实机和用户验收均未在本分支执行。
