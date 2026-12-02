# 工作空间 V4 源码审计、技术调研与 Codex 任务分派单 (`002-kinetic-spatial-ux-v4`)

> **文档角色**：工程依据、现状缺陷台账与面向在线 Codex 总协调会话的可追踪任务分派单\
> **主责方**：Antigravity（Gemini 前端设计主责 & 任务主控）\
> **接收与执行方**：在线 Codex 总协调会话（GPT-6.2 Astra Ultra，已于同工作区启动并建立 `spec.md` / `plan.md` / `tasks.md` / `contracts/calendar.md`）\
> **配套权威规范**：[design.md](./design.md)、[aesthetic-brief.md](./aesthetic-brief.md)、[spec.md](./spec.md)、[plan.md](./plan.md)、[tasks.md](./tasks.md)、[contracts/calendar.md](./contracts/calendar.md)

---

## 第一部分：前端设计工程与 WebGL 技术调研结论

### 1.1 高级交互动效法则（Emil Kowalski / Rauno Freiberg 范式落地）

1. **快出快收的物理曲线**：高频 UI 切换（主题滑块、分类胶囊、命令面板、日历编辑展开）采用 `cubic-bezier(0.16, 1, 0.3, 1)` 与 `cubic-bezier(0.22, 1, 0.36, 1)`，时长严格控制在 `160ms–260ms`，避免慢吞吞的线性动画或拖泥带水的弹跳。
2. **绝不从 `scale(0)` 放大**：浮层、菜单与 `<dialog>` 命令面板统一采用 `translateY(-6px) scale(0.97) → translateY(0) scale(1)` + `opacity`，且只动画化 GPU 合成属性（`transform` / `opacity`），杜绝布局抖动。
3. **可中断滑块指示器**：34px 四段主题切换器采用单层绝对定位 `.hub-theme-thumb` + `transform: translateX(calc(var(--theme-index) * 100%))`，快速连续点击 4 种主题时自动平滑重定位，零跳变闪烁。
4. **降低认知负担的渐进披露**：首屏仅保留最高频决策（首页 6 核工作台 + 1 游戏入口；日历今日快速新增 + 今日日程；子工作台 1 个主动作），其余历史、高级配置、归档条目收纳于平滑折叠区或抽屉。

### 1.2 Next.js + Three.js 轻量高性能空间渲染准则

1. **零重资源、低 Draw Call**：
   - `classic`（日光折射）：3~5 个低多边形半透明玻璃几何体 + 极淡建筑点阵背景，无 HDR/法线大图，首帧开销极低。
   - `night-harbor`（港湾水光）：底层叠加现有 `/assets/hub/night-harbor.webp`（`opacity: 0.34`），中层仅用 **1 个程序化水光 GLSL `ShaderMaterial` 平面 + 1 个单 `BufferGeometry` 粒子集（桌面 160 粒 / 移动 80 粒，`AdditiveBlending`，`depthWrite: false`）**，总计 `<= 2` 次 Draw Call。
   - `kinetic`（脉冲轨道）：精炼现有 `KineticBackdrop.tsx` 多环回旋结构，增加轨道节点光粒并把视觉重心偏置到视口右上方，避免干扰卡片文字阅读。
2. **严格的浏览器资源与功耗边界**：
   - 仅动态 `import('three')`，不污染 SSR 与首屏主包。
   - DPR 上限：桌面 `<= 1.5`，移动端（`< 768px` 或粗指针）`<= 1.25`。
   - 四重自动休眠：`document.hidden`、进入任意子模块 iframe（`open !== null`）、`prefers-reduced-motion: reduce` 或用户关闭动效、画布不在视口内（`IntersectionObserver`），满足任一即 `cancelAnimationFrame`。
   - 必须监听 `webglcontextlost` / `webglcontextrestored`，并在卸载/切换主题时逐项 `dispose()` 几何体、材质、纹理与渲染器。

### 1.3 全局命令面板（`cmdk`）工程取舍

- `package.json` 已预装 `cmdk@^1.1.1`，无需新增第三方依赖。
- 复用 Codex 已起草的 `components/hub-viewport.ts`（`canOpenHubCommands`）与原生 `<dialog>` 封装，既天然拥有 Top Layer 置顶、遮罩点击关闭与 Esc 拦截，又完美规避中文输入法合成（`event.isComposing`）和子输入框 `/` 快捷键冲突。

---

## 第二部分：源码逐面审计与现存状态对齐台账

> 截至 `2026-12-02 19:37` 的工作区实时快照检查：Codex 总协调会话已完成 `T001`–`T002`（生成初版 `spec.md`、`plan.md`、`tasks.md`、`contracts/calendar.md`），并已开始修改 `lib/hub/workspace-calendar.ts`、`components/hub-viewport.ts`、`components/HubCommandPalette.tsx` 与 `tests/workspace-calendar.test.mjs`。下表同时记录 **V3.1 遗留缺陷** 与 **Codex 已有初稿的对齐补强点**，供 Codex 按单逐项收口。

### 2.1 门户壳层与主题切换缺陷台账

| 问题编号 | 文件与位置 | 现状根因 | V4 明确整改要求（见 `design.md`） |
| --- | --- | --- | --- |
| **AUD-01** | `app/page.tsx:311-360`、`app/globals.css:31,428-476` | `.hub-header` (`84px`) + `.hub-style-bar` (`56px`) 形成 `140px` 双排巨型头部；`classic` 额外挂载 `252px` 固定左侧 `.hub-sidebar` 挤压卡片区 | 删除 `.hub-style-bar` 与桌面 `.hub-sidebar`；合并为 **单行 `60px`（手机 `56px`）玻璃顶栏**，右侧嵌入 **`34px` 四段滑动主题胶囊** |
| **AUD-02** | `app/page.tsx:374-467` | 默认首页先在 `.hub-spatial-hero` 渲染 6 个核心工作台 + 游戏大厅，经 `WorkspaceCalendar` 后又在 `#hub-catalog` **重复渲染完全相同的应用列表** | 彻底消除重复目录：全页仅保留**唯一 `#hub-catalog` 空间 Bento 网格**（6 核工具 3×2 + 12 列游戏大厅横幅），归档折叠至页面底部 |
| **AUD-03** | `lib/hub/theme.ts:30-37`、`components/KineticScene.tsx` | `classic` 的 `motion.supported` 为 `false`；`night-harbor` 的 `/assets/hub/night-harbor.webp` 在移除旧 Hero 后实际未展示且无 WebGL 水光；`KineticScene.tsx` 为未挂载死代码 | `classic` 开启 `motion.supported: true`；新建 `components/SpatialBackdrop.tsx` 统一渲染 `classic` / `night-harbor` / `kinetic` 三套独立 WebGL 场景与静态降级；清理未使用的冗余代码 |
| **AUD-04** | `components/CozyBaseScene.module.css:11` | `.header` 写死 `top: 138px` 以躲避旧双排顶栏，删除 `.hub-style-bar` 后会产生大片悬空缝隙 | 将暖居 HUD 顶距调整为 `top: 72px`（移动 `66px`），升级为暖纸毛玻璃胶囊，并在底部增加 `onQuickLaunch` 快捷栏（命令面板/日历/游戏大厅） |
| **AUD-05** | `components/HubCommandPalette.tsx`（Codex 已建初稿） | 已具备 `<dialog>` + `cmdk` + 最近使用 + 应用/分区跳转与焦点归还，但**尚未包含 4 种界面风格切换、动效开关、直达今日日历快速新增及历史归档分组，且尚缺主题化 CSS 样式** | 保留现有良好骨架，补充 `onThemeChange`、`onToggleMotion`、`onQuickCalendar` 回调与 `archived` 底部归档分组；配套实现 `design.md §2.4` 主题自适应玻璃样式 |

### 2.2 日历后端跨月改期缺陷审计与 Codex 初稿核验

| 问题编号 | 文件与位置 | 现状与核验结果 | 后续整改要求 |
| --- | --- | --- | --- |
| **AUD-06** | `lib/hub/workspace-calendar.ts` | **原 V3.1 缺陷**：`upsertWorkRecord` 缺少跨月查找且编辑已有记录时忽略 `input.date`，导致同月改期无效、跨月改期在目标月新增副本并在源月留下孤儿记录。<br>**Codex 初稿核验（已读 lines 200–290）**：Codex 已重构 `originalEntry` + `storeCalendarEntry`，按稳定 `id` 跨所有月桶查找、原子迁移并自动修复旧重复 ID——方向**完全正确且优雅**！ | 在此优秀领域层基础上，完成 `contracts/calendar.md` 定义的 `PATCH /api/hub/calendar` 路由、校验与 `lib/hub/use-workspace-calendar.ts` 改造（移除客户端整包覆盖写入，支持同 ID 断网重试与 `409` 冲突二选一恢复） |
| **AUD-07** | `components/WorkspaceCalendar.module.css:101` & `WorkspaceCalendar.tsx` | `.dateMonthTag` 为 **`11px`**（违反 `>= 14px` 硬约束）；首屏堆砌过多统计项与展开表单 | 修复所有 `< 14px` 规则至 `>= 14px`；按 `design.md §5` 改造为“首屏今日重点 + 1 行回车快速新增 + 行内同月/跨月改期 + 折叠历史总览” |

### 2.3 六大核心工作台 & 字号/文案合规缺陷台账

| 问题编号 | 目标工作台与文件 | 已定位的具体违规与 UX 痛点 | V4 整改要求 |
| --- | --- | --- | --- |
| **AUD-08** | `SpecKit 研发工作台`<br>`modules/evopm-workbench/app/page.tsx:501-551`<br>`modules/evopm-workbench/app/styles.css:379,393` | 1. `.sk-canvas-node-code` & `.sk-canvas-node-sub` 为 **`13px`**；<br>2. 阶段导航含英文副标题（`Signals & Discovery`、`Architecture Canvas`）与英文节点前缀（`CLUSTER-01`、`VERIFY-GATE`）；<br>3. 空工作区冷启动入口不够显眼 | 全部提升至 `>= 14px`；移除英文副标题/前缀改用清晰中文；空态增加“一键载入示例需求并生成 Spec”；Stage 04 5 泳道 SVG 连线增加流动虚线脉冲与静态列表切换 |
| **AUD-09** | `AI 小说工坊`<br>`public/apps/novel-studio/canvas.css:395,412`<br>`public/apps/novel-studio/canvas.js:686-740`<br>`public/apps/novel-studio/studio.css` | 1. `.nv-graph-node-top` & `.nv-graph-excerpt` 为 **`13px`**；<br>2. 6 节点使用英文编号 `01 · IDEA`..`06 · EXPORT`；<br>3. 左栏常驻挤压稿纸专注度 | 提升至 `>= 14px`；改用纯中文 `01 构思`..`06 定稿`；增加 6 节点 SVG 流动连线与执行中节点呼吸环；新增 `专注写作` 折栏按钮与温润书纸排版；严保 `HubBeforeLeave`/`postMessage` 导航契约 |
| **AUD-10** | `知流` (`modules/zhiliu-radar/app/home.tsx`, `globals.css`) | 冷启动需分步配置信源+采集；卡片信息偏密 | 增加 1 键冷启动（初始化推荐/AIHOT 信源并立即采集）+ shimmer 骨架屏；顶栏滑块分段 Tab；精简卡片为标题+2行摘要+右滑精读抽屉 |
| **AUD-11** | `知证` (`modules/zhizheng-research/app/workbench.tsx`, `globals.css`) | 首屏多列输入字段偏重，步骤引导不够直白 | 清晰 3 步研究进度条 + 空白态双卡（示例课题/新建课题）+ 芯片式标签输入 + 干净分栏阅读与自动保存提示 |
| **AUD-12** | `Agent 架构实验室` (`public/apps/agent-architecture-journey/index.html:464,698,708`) | 含 `MODULE 01` / `STAGE 01` 英文 Kicker；缺少直观动态数据流架构图 | 替换为中文模块/步骤徽章（`>= 14px`）；顶部新增与 5 模块/推演步骤联动的 **交互式 SVG 动态数据流图**（发光数据包沿节点连线流动，支持点击节点筛选与减少动效静态高亮） |
| **AUD-13** | `晚灯` (`modules/wandeng-evening/app/evening-app.tsx`, `globals.css`) & `游戏大厅` (`components/GameHall.tsx`, `GameHall.module.css`) | 晚灯首屏需更静谧温润并清查 `< 14px` 细字；游戏大厅样式与 4 主题融合度不足；模块悬浮返回钮略显笨重 | 晚灯叠加柔和 6s 暖灯呼吸光晕（减少动效静态）+ 减压首屏；`GameHall` 全面继承 `--hub-*` 四主题令牌 + 最近游玩聚光条；统一 `.hub-module-launcher` 极简玻璃悬浮胶囊 |

### 2.4 绝不可破坏的测试与架构不变量（Codex 实施红线）

1. **`tests/hub-theme.test.mjs` AST 提取铁律**：`app/page.tsx` 的 `export default function Hub()` 内必须继续以具名 `function` 声明保留以下 8 个函数：`navigateTo`、`changeTheme`、`persist`、`loadPreferences`、`rememberCozyRoom`、`exploreCatalog`、`toggleModuleTools`、`closeModuleTools`——严禁重命名、严禁改为箭头函数、严禁在其函数体内引入未在单测沙箱 mock 的浏览器全局对象。
2. **`tests/cozy-art-scene.test.mjs` 17 热点铁律**：`lib/hub/catalog.ts` 的 `modules` 数组必须保留全部 17 项，与 `lib/hub/cozy-room-art.ts` 多边形热点保持 1:1 映射，并通过 `1440×660`、`375×590`、`320×720` 射线拾取校验。
3. **存储与离开保护契约**：完整保留 `/api/hub/*`、`/api/games/*`、`/api/campus/*`、`/api/m/*`、CAS `expectedRevision`、`X-Hub-User-Id` 账号防串写校验、`flushHubModule()`、`HubBeforeLeave` / `HubCancelLeave` 与小说工坊 `postMessage`（`hub:open-menu` / `hub:return`）及源校验。
4. **打包资源规范**：若不改动 `asset-pack/manifest.json` 所列大图资源，直接复用现有 `/assets/hub/night-harbor.webp` 等；切勿误改或提交运行时 `.sqlite` / `.wrangler` / 凭据文件。

---

## 第三部分：面向在线 Codex 总协调会话的可追踪任务分派单（Work Orders）

> **协同纪律**：
> - 由在线 Codex 总协调会话统一调度 GPT-6.2 Astra Ultra 执行以下 `WO-01` ~ `WO-07`，严格遵守下方**文件所有权边界**，避免并发子任务写入同一文件。
> - Antigravity 在本阶段不启动第二个 Codex CLI、不直接改业务源码、不提前 `git push`。
> - 所有 `WO` 完成并通过 Codex 本地与浏览器自检后，回报本会话，由 **Antigravity 执行最终视觉与设计一致性复核（Gate）**，双方签字通过后再由 Codex 推送至 GitHub `main`。

### 任务总览与 `tasks.md` 映射表

| 工作单 | 对应 `tasks.md` | 目标摘要 | 独占文件边界（防冲突） | 依赖 |
| --- | --- | --- | --- | --- |
| **WO-01** | `T001`–`T002`（补齐定稿） | 将 `spec.md`、`plan.md`、`tasks.md` 与最终 `design.md` / `research.md` 完全对齐（含 6 大工作台细项与 4 主题 WebGL 规格） | `specs/002-kinetic-spatial-ux-v4/{spec.md,plan.md,tasks.md,contracts/calendar.md}` | 无 |
| **WO-02** | `T007` | **日历后端 + 前端 UX 端到端交付**：完成 `PATCH /api/hub/calendar` 路由与 CAS 校验、重构 `use-workspace-calendar.ts`、按 `design.md §5` 改造 `WorkspaceCalendar` 首屏一键新增/行内跨月改期/冲突恢复，补齐单测 | `app/api/hub/calendar/**`, `lib/hub/workspace-calendar.ts`, `lib/hub/use-workspace-calendar.ts`, `lib/hub/server.ts`（日历接口部分）, `components/WorkspaceCalendar.tsx`, `components/WorkspaceCalendar.module.css`, `tests/workspace-calendar.test.mjs` | `WO-01` |
| **WO-03** | `T003`–`T005` | **门户外壳、34px 滑块主题切换、命令面板与唯一目录**：实现单行 `60px` 顶栏、`HubThemeSwitcher`、完善 `HubCommandPalette`（补齐切主题/动效/日历/归档）、移除重复目录与旧侧栏/双排栏、保留 8 个 AST 函数与沉浸换主题不丢 iframe | `app/page.tsx`, `app/globals.css`, `lib/hub/theme.ts`, `components/HubThemeSwitcher.tsx`（新建）, `components/HubCommandPalette.tsx`, `components/hub-viewport.ts`, `tests/hub-theme.test.mjs` | `WO-01` |
| **WO-04** | `T006` | **四主题 Three.js WebGL 空间背景与暖居 HUD**：实现 `SpatialBackdrop.tsx`（`classic` 折射几何 / `night-harbor` 水光与星辉着色器 / `kinetic` 升级轨道）+ 静态降级 + DPR/可见性/销毁；升级 `CozyBaseScene` (`top: 72px` + `onQuickLaunch`) 与 `kinetic-motion.ts`；清理死代码 `KineticScene.tsx` | `components/SpatialBackdrop.tsx`（新建）, `components/SpatialBackdrop.module.css`（新建）, `components/KineticBackdrop.tsx`, `components/KineticBackdrop.module.css`, `components/KineticScene.tsx`, `lib/hub/kinetic-motion.ts`, `components/CozyBaseScene.tsx`, `components/CozyBaseScene.module.css`, `tests/cozy-art-scene.test.mjs` | `WO-01`（与 `WO-03` 约定 Props 后并行） |
| **WO-05** | `T008`（前半：创作类） | **SpecKit 研发工作台 & AI 小说工坊重构与画布动效升级**：纯中文导航、1 键冷启动、5 泳道 SVG 流动连线 + 小说专注折栏 + 6 节点纯中文动态画布，消除全部 `13px` 与英文 Kicker | `modules/evopm-workbench/**`, `public/apps/novel-studio/**`, `public/apps/hub-workbench-unified.css`, `tests/module-navigation.test.mjs` | `WO-01` |
| **WO-06** | `T008`（后半：研究/生活/游戏） | **知流、知证、Agent 架构实验室、晚灯与游戏大厅全面优化**：知流 1 键冷启动与精读抽屉、知证 3 步流与标签芯片、Agent 动态数据流 SVG 图、晚灯温润呼吸光晕、`GameHall` 4 主题融合 | `modules/zhiliu-radar/**`, `modules/zhizheng-research/**`, `public/apps/agent-architecture-journey/**`, `modules/wandeng-evening/**`, `components/GameHall.tsx`, `components/GameHall.module.css` | `WO-01` |
| **WO-07** | `T009`–`T011` | **差异自检、全量自动化验证、真浏览器桌面/手机验收与独立审查**：按 `design.md §8` (`AC-01`~`AC-08`) 逐面核对并留存 `TEST-RECORD.md` 实测证据，完成后交回 Antigravity 视觉复核，双方确认后推送 GitHub `main` | `specs/002-kinetic-spatial-ux-v4/TEST-RECORD.md` + 差异修正文件 | `WO-02`~`WO-06` 全部完成 |

---

### 各工作单具体交付验收与联调契约

#### 1. `WO-03` ↔ `WO-04` 组件接口契约（并行零阻塞）
- `components/SpatialBackdrop.tsx` 导出签名：
  ```ts
  export type SpatialBackdropProps = {
    theme: 'classic' | 'night-harbor' | 'kinetic';
    motion: boolean;
    paused: boolean; // open !== null || documentHidden 时置为 true
  };
  ```
- `components/CozyBaseScene.tsx` 在现有 `HubSceneProps` 上新增可选回调：
  ```ts
  onQuickLaunch?: (target?: 'palette' | 'calendar' | 'games') => void;
  ```
- `components/HubThemeSwitcher.tsx` 导出签名：
  ```ts
  export type HubThemeSwitcherProps = {
    theme: HubTheme;
    compact?: boolean;
    disabled?: boolean;
    onSelect(theme: HubTheme): void;
  };
  ```

#### 2. `WO-02`（日历后端 + UI）必测场景清单
- 同月修改工作记录日期（验证原记录 `id` 与 `createdAt` 保留、`date` 更新、`updatedAt` 刷新）。
- 跨月修改工作记录与工作计划日期（验证源月删除、目标月新增、一次 CAS 原子落盘、无双份孤儿）。
- 历史遗留双月重复 ID 修复测试（同 ID 同时存于两月桶时，编辑或删除一次清理干净）。
- 断网/响应丢失后以同一稳定 `id` 重试幂等不重复生成记录。
- 并发修改返回 `409` 及最新快照，用户可一键“重新载入”或“在最新版重应用”。
- 账号切换（`X-Hub-User-Id`）丢弃过期草稿与响应；旧整份 `PUT` 与导入导出保持向后兼容。

#### 3. `WO-07` 必跑命令与浏览器验收门禁（PowerShell 语法）
1. **静态类型检查（先清理 `.next/types` 防冲突）**：
   ```powershell
   Remove-Item -Recurse -Force .next/types -ErrorAction SilentlyContinue; pnpm exec tsc --noEmit --pretty false
   ```
2. **全量 Node 契约与单元测试**：
   ```powershell
   node --experimental-strip-types --test tests/hub-theme.test.mjs tests/module-navigation.test.mjs tests/storage-bridge.test.mjs tests/cozy-art-scene.test.mjs lib/hub/server.test.mjs tests/workspace-calendar.test.mjs tests/games-api.test.mjs
   ```
   （若 `WO-02` 新增 `tests/calendar-api.test.mjs` 等测试文件，一并纳入运行列表。）
3. **字号与禁用文案自检**（确认修改涉及的 CSS 中无 `< 14px` 规则，且无装饰性英文 Kicker 残留）。
4. **生产构建验证**：
   ```powershell
   pnpm build:vercel
   ```
5. **真实浏览器双端验证**：
   - 桌面 `1440×900`：分别截图/实操验证 `classic`、`night-harbor`、`kinetic`、`cozy` 首页、`⌘K`/`/` 命令面板、日历一键新增与跨月改期、沉浸模块内切换主题保活 iframe、6 大核心工作台（含 3 处动态画布）与游戏大厅/归档折叠区。
   - 手机 `390×844` 与临界窄屏 `320×720`：验证单行顶栏无第二排主题栏、`scrollWidth <= clientWidth`、日历快速新增与暖居热点/列表可用。
   - 降级验证：`prefers-reduced-motion: reduce` 与模拟 WebGL 失败/上下文丢失下页面静态美观、RAF 停止且交互全通。

---

## 第四部分：签收与发布门禁（Two-Stage Sign-Off）

1. **阶段一（当前已完成）**：Antigravity 已交付 `design.md` 与 `research.md`，在线 Codex 总协调会话直接读取两份文档按 `WO-01` → `WO-07` 推进实施，**本阶段不提前推送**。
2. **阶段二（视觉复核 Gate）**：Codex 完成 `WO-01`–`WO-07` 并在 `specs/002-kinetic-spatial-ux-v4/TEST-RECORD.md` 记录实测结果后，通知本会话；Antigravity 将通过源码抽检与真实浏览器对 4 种主题、6 大工作台、日历、游戏大厅及移动端进行视觉与审美终审。
3. **阶段三（正式发布）**：Antigravity 视觉复核与 Codex 独立代码审查均通过后，由 Codex 执行非强制更新推送至 `origin/main` 并确认托管部署回执为 `success`。
