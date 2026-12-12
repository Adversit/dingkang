# 四种工作空间与动画 · 需求 01、02

2026-12-12，基线 422b2dc。实施与核对记录。T201–206 分别记录各执行项状态，F01–05 记录四套整体验收。

**所属规格** `008-rebuild`，工作分支 `codex/frontend-workspace-v1`。本机 `specify --version` 读取 0.10.2。本文按仓库 `.specify/templates` 中 spec、plan、tasks 模板整理用户场景、功能要求、交付边界及独立验证步骤。

## 用户场景与独立检查

- **US1 · P1 找到工作与娱乐入口**。首次访问任一风格时，用户可以直接定位三个空间，选中目标后，在对应布局内找到日历、指定作品或试玩入口。用独立的访客窗口分别打开四套主页，输入「我想查论文」后回车应落到知证，返回可继续换肤。
- **US2 · P1 展示个性与动态**。用户给访客展示四种不同的工作空间，经典以导航和列表工作，夜航以大幅夜景和最近面板继续任务，轨道以运动装置和空间入口探索，暖居通过建筑和房间进入应用。分别核验首页、目录和同一技术作品在四种风格下的位置及操作。关闭动效后入口仍可用。
- **US3 · P1 不中断任务**。同一用户正在编辑日历或暂停游戏，切换外观时原任务保持原状态。独立验证日期、草稿、局内状态和界面返回路径。

## 走查与取舍

首轮核对 Git 历史。[4c6ca52 的首页源代码](https://github.com/Adversit/dingkang/blob/4c6ca52698058edce3f786fd59f88e8fdb8770a5/app/page.tsx#L354-L373)按主题选择四种呈现。该版本保存的[四张原图](https://github.com/Adversit/dingkang/tree/4c6ca52698058edce3f786fd59f88e8fdb8770a5/docs/screenshots)分别来自初版和 4e63b1a 的轨道修订。9f2df9c 将前三种首页收进同一块主视觉，b169cf4 合并启动目录、删除经典侧栏，b1ddb00 把三空间导航、插画卡片和标题统一，首页的差异继续缩小。

第二轮核对 V5 路由、移动导航、资料偏好、iframe 存档、日历、命令面板、分享、场景生命周期及其测试。现有四主题标识、三空间 URL、进度与旧链接可以继续使用。整版退回旧代码会损失三空间和新版功能。沿用单个 232 像素高的搜索横幅会继续削弱首屏差异。方案保留现有数据和行为，分别编排入口、操作顺序、主视觉和同一空间下的列表。

## 1. 状态归属

- `lib/hub/catalog.ts` 持有应用、三个空间与作品元数据，`lib/hub/theme.ts` 持有四个主题及外观。路由归 `lib/hub/space-navigation.ts`，`app/page.tsx` 负责导航、搜索、账户、收藏、最近、分享、存档、日历和 iframe。场景组件只使用回调。
- `section=all` 是首页。个人管理、技术作品集、游戏与 Demo 可从任一主题显式直达。个人管理保留日历、晚灯、收藏、文件与存档。技术作品保留操作、原理、收藏、分享和历史归档。游戏保留试玩、分享、继续、筛选和各个 Demo。

## 2. 展示与交互契约

输入由当前主题、空间、搜索词、模块、最近与收藏及动效偏好构成。输出为访问已有模块、选择空间、修改外观、打开命令面板和分享。使用 `style=classic|night-harbor|kinetic|cozy`、`space=personal|portfolio|play` 及已有 `app`、`demo`、`view`。有效直链优先，访问链接不会覆盖已存偏好。用户主动切换时才写回偏好，不增加 API、存档键或用户资料采集。

| 主题 | 桌面与手机首屏 | 同一空间的工作方式 | 动画与直接操作 |
| --- | --- | --- | --- |
| 经典工作台 | 左侧常驻三个空间和常用入口，右侧标题、最近和索引。手机将侧栏收为紧凑导航 | 以可扫描的行组织项目，个人工具和游戏区突出列表操作 | 仅焦点和选中反馈，搜索直达，保持日光纸面和清晰排版 |
| 夜航实验室 | 还原湖岸夜景全幅构图，横向导航和悬浮的最近入口。手机压缩景深并让操作独占一行 | 海报式展示与续上次活动，优先突出访问目标 | 水面倒影和灯光随时间与指针变化。无记录时展示可执行入口 |
| 灵感轨道 | 参照 4e63b1a 的浅色大环和专用入口带，手机分层放置搜索、轨道和切换入口 | 动态焦点与可点击的空间入口，技术作品以空间卡片呈现 | Three.js 大环、卫星与投影，手势或指针改变姿态，关闭动效保持可辨静态构图 |
| 暖居海岛 | 保留整屏可点选海岛、建筑、房间和底栏，手机保留全功能快捷入口 | 房间式入口与可回到基地的独立目录，打开具体空间也能辨认当前环境 | 保留建筑命中、进屋和物件交互，清单和键盘提供等价操作 |

## 3. 联动范围

### FR-01 · 公共门户与独立舞台

`components/HubLaunchpad.tsx` 选择当前舞台，统一提供搜索、收藏、推荐、分享和应用动作。舞台只接收 `components/hub-scenes/types.ts` 导出的以下属性。每个组件默认导出，渲染一个 `.hub-launchpad-head`、一个标题和传入的唯一搜索框。个人管理、作品、游戏、收藏均由相同的空间标识驱动。暖居海岛首页保持 `CozyBaseScene`，选择目录后进入 `CozyStage`。不在舞台内重新创建模块、日历或游戏。

```ts
export type HubStageProps = {
  title: string
  section: string
  search: string
  motion: boolean
  disabled: boolean
  recentModules: readonly HubModule[]
  searchBox: ReactNode
  onLaunch(module: HubModule): void
  onSection(section: string): void
  onExplore(): void
}
```

### FR-02 · 并行职责与入口

`app/page.tsx` 维护共享导航回调、`.hub-topbar` 内的 `.hub-wordmark`、`.hub-topnav` 和 `.hub-top-actions`。主题组件引入各自的样式文件，作用域限定为当前主题。各执行者自行编排该主题的导航位置、作品列表、快捷动作与局部场景。公共门户维护主入口映射，独立执行者避免交叉改写。

- [x] T201 [US1] 公共门户负责 `components/hub-scenes/types.ts`、`app/page.tsx` 的门户部分、`components/HubLaunchpad.tsx` 与 `app/hub-launchpad.css`。保留当前模块、用户进度和路由契约。
- [x] T202 [P] [US1] 经典工作台负责 `components/hub-scenes/ClassicStage.tsx` 与 `app/themes/classic.css`。
- [ ] T203 [P] [US2] 夜航实验室负责 `components/hub-scenes/NightHarborStage.tsx` 与 `app/themes/night-harbor.css`。
- [ ] T204 [P] [US2] 灵感轨道负责 `components/hub-scenes/KineticStage.tsx` 与 `app/themes/kinetic.css`，可独立修改 `lib/hub/theme.ts` 的 kinetic 色板。
- [ ] T205 [P] [US2] 暖居小镇负责 `components/hub-scenes/CozyStage.tsx`、`app/themes/cozy.css`、`components/CozyBaseScene.tsx` 和海岛专用文件。
- [ ] T206 [US3] 接入各主题后核对三空间、换肤和返回，分别记录浏览器实操与用户验收的证据。

### FR-03 · 相关模块和测试

涉及 `app/page.tsx`、`app/hub-launchpad.css`、`components/HubLaunchpad.tsx`、`lib/hub/theme.ts`、`components/SpatialBackdrop.tsx`、`components/SpatialBackdrop.module.css`、`lib/hub/spatial-art.ts`、`lib/hub/spatial-renderer.ts` 和必要的门户主题组件与样式。检查 `CozyBaseScene`、`KineticMotion`、`HubThemeSwitcher`、`HubCommandPalette`、`GameHall`、`WorkspaceCalendar` 和 `hub-viewport` 的连接。对应 `tests/hub-theme.test.mjs`、`tests/hub-launchpad.test.mjs`、`tests/spatial-renderer.test.mjs`、`tests/cozy-art-scene.test.mjs`、`scripts/verify-spaces.py` 和新增对照检查。具体测试结果另记。

## 4. 旧逻辑处理

移除前三种首页共用的单一场景横幅和通用卡片编排约束，替换深色小型轨道、移动端过小的轨道画面和失效的主题覆盖。避免复制应用注册表、搜索框、存档、授权或业务组件。保留旧导航深链、反馈、菜单、存档冲突与离开保护。打开独立模块时不让工作台侧栏或动画占用游戏操作区。

## 5. 待验收

- [ ] F01 固定同一版本、账号状态和内容，在 1440、390、375 宽分别保存四主题首页对照，并对三个空间分别留图。隐藏主题名称后也可按构图、入口位置和操作方式辨认四种主题。
- [ ] F02 逐套检查收藏、分享、搜索、键盘、历史、直接打开任一空间和返回。首次访问看到明确的主要操作，空搜索和无结果均能退出。窄屏和横屏无横向溢出、遮挡和重复可聚焦入口。中文正文至少 16px、辅助信息至少 14px。
- [ ] F03 同一用户打开模块、暂停游戏、换肤、恢复操作，iframe 和进度不重置。日历已选日期、编辑草稿不丢失。返回前仍等待原有存档确认。
- [ ] F04 以正常动效记录水面、灯光、轨道和海岛交互的实际变化，另查动效开关、系统减少动态、切后台、恢复、触摸与禁用 WebGL。动画不能成为使用入口的前提。
- [ ] F05 自动检查、浏览器实操、真实手机和用户视觉验收分开记录。用户验收包含简约与动态风格在同一任务中的差异、理解成本和主观观感。

## 6. 异常与恢复

启动未就绪时遵守原导航锁。无最近、匿名、无收藏和失联状态沿用实际会话与本地入口。无 WebGL 或上下文丢失显示静态构图，操作控件仍可用。渲染器离屏、页面隐藏或关闭动效后停止连续绘制，卸载释放事件与图形资源。低宽高比下切换排列并保留滚动可达性。跨模块导航冲突保留原页，已有进度不得被空状态覆盖。


## 公共入口和经典工作台 · 本地检查

2026-12-12 北京时间 11:19–11:24。先执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 `specs/008-rebuild` 和 `tasks.md`。本轮接入四个独立舞台组件，在经典恢复侧栏、面包屑、最近使用、逐行项目与游戏列表，手机导航按空间显示图标和文字。导航、搜索、分享、项目原理和业务数据仍由同一工作台控制。其余三个组件已接线，交由各自负责人完善并另行验证。

- 11:22 `pnpm exec tsc --noEmit --incremental false --pretty false` 退出 0。`pnpm exec eslint app/page.tsx components/HubLaunchpad.tsx components/hub-scenes/*` 无错误，保留 7 条 hooks 依赖和图片标签警告。这两项检查早于最终的外观名称和游戏列表样式调整。
- 11:24 `node --experimental-strip-types --test tests/hub-theme.test.mjs tests/hub-launchpad.test.mjs tests/spatial-renderer.test.mjs tests/cozy-art-scene.test.mjs` 共 43 项均通过。新增 `scripts/verify-theme-layouts.py`，本轮用 `python -X utf8 scripts/verify-theme-layouts.py http://127.0.0.1:5173 classic`。Chrome 匿名窗口在 1440×960、390×844、375×812、320×640、812×375 五种尺寸核对三个空间、查论文、原理展开和收起、日历、试玩入口以及浏览器后退，页面无横向溢出，未捕获脚本错误。五组截图位于本机 `outputs/v6/themes/classic-宽度-页面.jpg`，例如 `classic-390-home.jpg`。
- 另用正常动效打开经典门户，项目行动画样式为 classic-in。1440、1390、1130、1024、970、820、801、360、320 宽度的游戏列表逐项核对开始文字与分享按钮，没有重叠。这里只记录浏览器布局，未做实体手机、真实账户、生产构建和用户视觉验收。
