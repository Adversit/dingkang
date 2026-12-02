# 丁康工作空间 V4 最终前端设计与动效规范 (`002-kinetic-spatial-ux-v4`)

> **文档角色**：可立即实施的权威前端设计规范（SSOT）\
> **设计主责**：Antigravity（Gemini 前端设计主责 & 任务主控）\
> **实施主责**：在线 Codex 总协调会话（GPT-6.2 Astra Ultra，依据同目录 `research.md`、`spec.md`、`plan.md`、`tasks.md` 与 `contracts/calendar.md` 实施）\
> **设计基线**：延续 [aesthetic-brief.md](./aesthetic-brief.md) 与仓库根目录 `AGENTS.md` 硬约束，保留全部真实业务功能、原生存储/API 与交互画布，不以概念原型替代生产功能。

---

## 1. 全局设计原则、排版铁律与动效语法

### 1.1 四条不可违背的工程设计红线

1. **一处实现，四种空间气质**：`lib/hub/catalog.ts`、`lib/hub/theme.ts` 与 `app/page.tsx` 保持唯一状态与路由真相；四种外观（`classic`、`night-harbor`、`kinetic`、`cozy`）共享同一份应用注册表、收藏、搜索、命令面板、日历和模块离开保护，但在**背景 WebGL 空间场、材质光照、边框高光、动效编排与色阶体系**上必须呈现肉眼即辨的独立世界观。
2. **零装饰性废话（`AGENTS.md` 界面文案铁律）**：严禁出现口号式副标题（如“一站式 AI 空间”）、重复分类眉标、纯装饰性英文 Kicker（如 `STAGE 01`、`MODULE 01`、`CLUSTER-01`、`01 · IDEA`、`Signals & Discovery`）或例行卡片说明段落。只保留对象名称、清晰标题、可操作控件、真实业务内容、操作指引、实时状态、错误与数据上限提示。
3. **字号下限铁律**：中文正文 **>= 16px**（`line-height: 1.65`）；所有辅助信息、状态标签、按钮、徽章、画布节点元信息、日历月份标签 **>= 14px**。全仓库 CSS（含子工作台与静态画布样式）严禁再出现 `10px / 11px / 12px / 13px`。
4. **零认知负担（Progressive Disclosure）**：每个工作台与门户区块在首屏只突出 **1 个最核心主动作**；高级参数、完整月历历史、归档旧项目、次要设置全部通过平滑抽屉、折叠面板或命令面板按需展开。

---

### 1.2 全局 Design Tokens（四套主题精确色值与材质参数）

所有令牌挂载于 `.hub-shell[data-theme="..."]`（并同步通过 `document.documentElement.dataset.theme` 供 `<dialog>` / `cmdk` 等顶层弹层继承）。

| Token | `classic`（经典 · 澄明手札） | `night-harbor`（夜航 · 港湾水光） | `kinetic`（轨道 · 脉冲回旋） | `cozy`（暖居 · 海岛木屋） |
| --- | --- | --- | --- | --- |
| `--hub-bg` | `#F6F8FB` | `#071014` | `#080B14` | `#F5EFE4` |
| `--hub-bg-subtle` | `#EDF2F7` | `#0D191E` | `#0E1324` | `#ECE2D1` |
| `--hub-surface` | `rgba(255, 255, 255, 0.84)` | `rgba(12, 24, 30, 0.74)` | `rgba(17, 23, 41, 0.74)` | `rgba(255, 251, 244, 0.86)` |
| `--hub-surface-strong` | `rgba(255, 255, 255, 0.96)` | `rgba(16, 31, 39, 0.90)` | `rgba(23, 30, 54, 0.90)` | `rgba(255, 252, 247, 0.96)` |
| `--hub-surface-hover` | `rgba(255, 255, 255, 0.98)` | `rgba(22, 41, 51, 0.86)` | `rgba(30, 39, 68, 0.86)` | `rgba(255, 248, 238, 0.98)` |
| `--hub-text` | `#0F172A` | `#ECF6F8` | `#EEF2FF` | `#2B2118` |
| `--hub-muted` | `#475569` | `#9BB4BE` | `#A2AED1` | `#6B5846` |
| `--hub-accent` | `#1D4ED8` | `#D7F957` | `#818CF8` | `#B45309` |
| `--hub-accent-2` | `#0284C7` | `#38BDF8` | `#22D3EE` | `#0F766E` |
| `--hub-accent-ink` | `#FFFFFF` | `#081214` | `#090D1A` | `#FFFDF9` |
| `--hub-border` | `rgba(15, 23, 42, 0.09)` | `rgba(226, 245, 250, 0.12)` | `rgba(165, 180, 252, 0.16)` | `rgba(74, 52, 33, 0.12)` |
| `--hub-border-strong` | `rgba(29, 78, 216, 0.28)` | `rgba(215, 249, 87, 0.36)` | `rgba(129, 140, 248, 0.42)` | `rgba(180, 83, 9, 0.32)` |
| `--hub-specular` | `inset 0 1px 0 rgba(255,255,255,0.92)` | `inset 0 1px 0 rgba(255,255,255,0.11)` | `inset 0 1px 0 rgba(199,210,254,0.16)` | `inset 0 1px 0 rgba(255,255,255,0.85)` |
| `--hub-shadow-card` | `0 8px 24px -10px rgba(15,23,42,0.08)` | `0 16px 38px -14px rgba(0,0,0,0.58)` | `0 18px 42px -14px rgba(4,6,18,0.62)` | `0 12px 28px -12px rgba(74,52,33,0.16)` |
| `--hub-shadow-float` | `0 20px 48px -16px rgba(15,23,42,0.16)` | `0 24px 60px -16px rgba(0,0,0,0.72)` | `0 26px 64px -16px rgba(6,8,24,0.76)` | `0 22px 50px -16px rgba(61,40,22,0.24)` |

> **对比度验证约束**：所有主正文 `--hub-text` 与 `--hub-surface` 对比度 >= 7:1；`--hub-muted` 与 `--hub-surface` >= 4.5:1；`--hub-accent-ink` 在 `--hub-accent` 实心按钮上 >= 4.5:1（尤其 `night-harbor` 的 `#D7F957` 亮柠黄按钮必须搭配深墨文字 `#081214`，禁止配白字）。

### 1.3 空间尺度与排版层级

- **布局容器**：主内容区 `max-width: 1380px`，水平内边距 `clamp(16px, 2.8vw, 32px)`，上下区块间距 `24px`（移动端 `16px`）。
- **圆角阶梯**：
  - `--radius-stage: 20px`（Bento 大卡、日历主容器、命令面板壳层）
  - `--radius-panel: 14px`（内部面板、日历卡片、工作台子区）
  - `--radius-control: 10px`（输入框、次级按钮、列表行）
  - `--radius-pill: 999px`（主题胶囊、筛选药丸、状态徽章）
- **字阶规范**（全站禁止低于 `14px`）：
  - `--text-xs-floor: 14px`（标签、状态胶囊、按钮、表头、画布元标签、日历月份标记）
  - `--text-body: 16px`（默认正文、输入框、卡片主要说明、`line-height: 1.65`）
  - `--text-card-title: 18px`（`font-weight: 650`，`letter-spacing: -0.01em`）
  - `--text-section: clamp(20px, 2vw, 24px)`（区块与子工作台主标题）
  - `--text-display: clamp(26px, 2.8vw, 34px)`（首页轻量化空间标题，避免超大占屏 Hero）
- **字体栈**：`'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif`；代码/数字/时间统一启用 `font-variant-numeric: tabular-nums`。

### 1.4 物理动效语法（参考 Emil Kowalski / Rauno Freiberg 交互准则）

- **缓动曲线**：
  - `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`（入场、抽屉展开、聚焦）
  - `--ease-spring: cubic-bezier(0.22, 1, 0.36, 1)`（分段胶囊滑块、卡片微抬、标签切换）
  - `--ease-press: cubic-bezier(0.2, 0, 0, 1)`（按下反馈）
- **时长分级**：
  - 微交互（hover / press / 边框高亮）：`150ms`–`180ms`
  - 状态切换（主题滑块、分类胶囊、Tab 指示条）：`220ms`–`260ms`
  - 浮层与抽屉（命令面板、设置抽屉、日历详情折叠）：`240ms`–`300ms`
- **禁止从 `scale(0)` 弹出**：所有弹窗/命令面板入场均采用 `opacity: 0 → 1` + `transform: translateY(-6px) scale(0.97) → translateY(0) scale(1)`，确保干脆、不轻浮且可随时中断重定位。
- **触觉反馈**：可点击主卡片/按钮在 `:active` 时施加 `transform: scale(0.985)`（仅操作 `transform` 与 `opacity`，严禁对 `width/height/top/left` 做过渡动画）。
- **交错入场（Stagger）**：仅在首页首次挂载或主题切换时对可见 Bento 卡片施加轻度交错（每张间隔 `28ms`，上限 `180ms`，`translateY(10px) → 0`）；`prefers-reduced-motion: reduce` 或关闭动效时直接静态呈现。

---

## 2. 统一单行 60px 顶栏、34px 四段主题切换器与命令面板

### 2.1 结构大瘦身（强制删除旧冗余外壳）

- **必须删除**：
  1. 独立占行的 `.hub-style-bar`（原 `56px` 第二排主题栏，累计造成 `140px` 顶部臃肿）。
  2. `classic` 主题下的桌面固定左栏 `.hub-sidebar`（原 `252px`）及其关联 `.hub-sidebar-backdrop` / 侧栏开关逻辑（桌面与移动端均改用统一单行顶栏）。
  3. 首页重复渲染两遍应用列表的旧 `.hub-spatial-hero` 大卡片网格（见第 4 节）。

### 2.2 统一单行 `60px` 玻璃顶栏（`.hub-header`）

- **尺寸与定位**：桌面端固定 `height: 60px`，`position: sticky; top: 0; z-index: 40`，`backdrop-filter: blur(20px) saturate(160%)`，背景 `color-mix(in srgb, var(--hub-surface-strong) 82%, transparent)`，底边 `1px solid var(--hub-border)`。
- **三段式水平布局（`max-width: 1380px; margin: 0 auto; padding: 0 clamp(16px, 2.8vw, 32px)`）**：
  1. **左区（品牌与主导航，`gap: 8px`）**：
     - 品牌按钮：`丁康工作空间`（`16px` 粗体，点击回到 `section = 'all'` 并平滑滚至顶部）。
     - 桌面主导航分段胶囊（3 项）：`工作台`、`收藏`、`数据中心`（`height: 34px`，`14px`，当前项高亮胶囊背景，不再出现冗余副标题）。
  2. **中右区（命令搜索触发胶囊）**：
     - 按钮高度 `34px`，最小宽度 `200px`（桌面 `clamp(180px, 18vw, 260px)`），圆角 `999px`，左侧 `Search` 图标 + 占位文案 `搜索应用或操作`，右侧键帽徽标 `⌘K`（Windows/Linux 显示 `Ctrl K`，字体 `14px`）。点击立即打开 `HubCommandPalette`。
  3. **右区（核心控制簇，`gap: 8px`）**：
     - **34px 四段滑动主题切换器（`HubThemeSwitcher`）**（详见 2.3）。
     - **动效快速开关按钮**：仅在支持动效的主题或始终以 `34px × 34px` 圆形图标按钮呈现（`Sparkles` / 暂停图标，`aria-pressed={motionEnabled}`，`title="动效开关"`），点击通过现有 `persist` 保存偏好。
     - **账号 / 同步状态按钮**：`height: 34px` 胶囊，左侧 `8px` 状态圆点（已登录绿/高亮、访客中性、冲突警示色）+ 简洁文案（用户简称或 `同步`），点击打开账号/同步设置浮层。

### 2.3 34px 四段滑动主题切换器（`HubThemeSwitcher`）详细规格

- **外观**：整体为一个高精度的分段胶囊轨道（`role="radiogroup" aria-label="界面风格"`）：
  - 容器：`height: 34px; padding: 3px; border-radius: 999px; position: relative; display: inline-grid; grid-template-columns: repeat(4, 1fr);`
  - 轨道背景：`color-mix(in srgb, var(--hub-text) 6%, transparent)`（暗色主题 `rgba(255,255,255,0.06)`），描边 `1px solid var(--hub-border)`。
  - **GPU 滑动高亮指示块（`.hub-theme-thumb`）**：
    - `position: absolute; top: 3px; left: 3px; width: calc((100% - 6px) / 4); height: 28px; border-radius: 999px;`
    - 位置由选中索引 `--theme-index`（`0 | 1 | 2 | 3`）驱动：`transform: translateX(calc(var(--theme-index) * 100%)); transition: transform 240ms var(--ease-spring);`
    - 材质：`background: var(--hub-accent); box-shadow: 0 2px 10px color-mix(in srgb, var(--hub-accent) 40%, transparent);`
  - **4 个选项按钮**（`role="radio" aria-checked={theme === id}`）：
    - `classic` → 图标 `Sun` + `经典`
    - `night-harbor` → 图标 `MoonStar` + `夜航`
    - `kinetic` → 图标 `Orbit` + `轨道`
    - `cozy` → 图标 `Home` + `暖居`
    - 每个按钮 `height: 28px; padding: 0 10px; font-size: 14px; font-weight: 500; gap: 5px; z-index: 1; white-space: nowrap;`
    - 激活态文字色 `--hub-accent-ink`，未激活态 `--hub-muted`，hover 态 `--hub-text`。
  - **键盘无障碍**：支持左右方向键在 4 个选项间切换并调用 `changeTheme(next)`，同时保留 Tab 可达与清晰 `:focus-visible` 2px 描边环。
  - **暖居场景下的顶栏表现**：当 `theme === 'cozy'` 时，顶栏采用半透明暖纸浮胶囊风格（同样保持单行 `60px`），不与暖居全屏海岛 HUD 叠加成双层工具条（详见 3.4）。

### 2.4 全局命令面板（`components/HubCommandPalette.tsx`，基于 `cmdk`）

- **触发方式**：
  - 桌面端：`Ctrl+K`（Windows/Linux）、`Cmd+K`（macOS）、`/`（非输入态且无打开弹窗时，由 `components/hub-viewport.ts` 的 `canOpenHubCommands` 统一守卫，尊重中文输入法 `event.isComposing`、`input/textarea/select/contentEditable` 与已打开模态框）。
  - 点击顶栏搜索胶囊按钮，或在暖居快捷入口触发 `onQuickLaunch()`。
- **扩展操作清单（在 Codex 已有骨架上补齐）**：
  1. **最近使用**（空查询时展示最多 3 项活跃应用，一键直达）。
  2. **切换界面风格**（4 条命令：`经典 · 日光几何`、`夜航 · 海港水光`、`轨道 · 脉冲回旋`、`暖居 · 可探索海岛`，带当前已选中勾标，选中即调 `changeTheme`）。
  3. **快捷操作**：`工作台`、`我的收藏`、`游戏大厅`、`数据中心`、`记下今日计划`（直跳并聚焦日历快速新增框）、`切换动效`。
  4. **核心工作台**（6 个活跃工作台，支持按中文名、拼音首字母关键词或应用 ID 匹配）与 **原生游戏**（8 个游戏，输入关键词可直接搜出）以及 **已归档项目**（仅在输入关键字匹配或底部独立分组“历史归档”中列出，默认不喧宾夺主）。
- **视觉与交互规格**：
  - `<dialog className="hub-command-dialog">` 居中偏上（`margin-top: min(14vh, 110px)`），宽度 `min(620px, calc(100vw - 24px))`，圆角 `20px`，背景 `var(--hub-surface-strong)` + `backdrop-filter: blur(24px)` + `1px solid var(--hub-border-strong)` + `var(--hub-shadow-float)`，遮罩 `::backdrop { background: rgba(6, 10, 18, 0.52); backdrop-filter: blur(4px); }`。
  - 输入区高度 `54px`，字体 `16px`；分组标题 `14px` 柔和色；列表项高度 `44px`，圆角 `10px`，字体 `15px`–`16px`，`[data-selected="true"]` 使用 `color-mix(in srgb, var(--hub-accent) 16%, transparent)` 背景 + 左侧 `3px` 亮条。
  - 关闭后焦点精确归还给打开前的触发元素（已有 `previous.focus({ preventScroll: true })` 逻辑，须保留）。

---

## 3. 四种主题的独立空间美学与 Three.js WebGL 背景场

> **架构对齐**：`components/SpatialBackdrop.tsx` 统一承载 `classic`、`night-harbor`、`kinetic` 三种 WebGL / CSS 空间背景（接收 `theme: 'classic' | 'night-harbor' | 'kinetic'`、`motion: boolean`、`paused: boolean`）；`components/CozyBaseScene.tsx` 承载 `cozy` 交互式海岛与房间（保留全部 `HubSceneProps` + 新增可选 `onQuickLaunch?: () => void`）。\
> **配置更新**：在 `lib/hub/theme.ts` 中将 `classic` 的 `motion.supported` 升级为 `true`（`defaultOn: true`，允许用户自由开/关日光折射微动效）。

### 3.1 `classic`（经典 · 澄明手札 & 日光折射几何）

- **氛围语言**：建筑图纸般的澄澈日光纸面 + 极克制的微立体光学棱镜，绝不凌乱、绝不廉价灰白。
- **CSS 底图层**：极淡微点阵建筑网格（`radial-gradient(circle, rgba(15,23,42,0.06) 1px, transparent 1px)`，`background-size: 28px 28px`）+ 左上与右上两处柔和日光晕染（`rgba(59,130,246,0.07)` 与 `rgba(14,165,233,0.05)`）。
- **Three.js 轻量场景（`SpatialBackdrop` classic 分支）**：
  - 正交/窄视场透视相机，仅渲染 **3~5 个低多边形半透明磨砂玻璃几何体**（`IcosahedronGeometry` / `OctahedronGeometry` 叠加柔和 `MeshPhysicalMaterial` 或极简自定义 fresnel `ShaderMaterial`，无重环境贴图），分布于视口右侧与左上边缘（绝不遮挡中心文字）。
  - 极缓慢漂浮自转（角速度 `0.06 rad/s`），随指针做微弱视差（`±14px` 平滑 lerp `0.04`）。
- **静态降级图/态**：关闭动效或 WebGL 不可用时，展示纯 CSS 多层柔和几何光斑 + 点阵纸面，零闪烁。

### 3.2 `night-harbor`（夜航 · 海港水光与星辉着色器）

- **氛围语言**：深邃黑曜海湾 + 真实水光折射 + 漂浮港湾灯火粒子，与 `#D7F957` 荧光柠黄和 `#38BDF8` 海青形成极具辨识度的夜航工作室氛围。
- **多层合成架构**：
  1. **底层风景**：复用现存静态资源 `/assets/hub/night-harbor.webp`（`object-fit: cover; opacity: 0.34; filter: saturate(1.1) contrast(1.05)`），顶部叠加深海径向渐变暗角，保证卡片文字高可读性。
  2. **中层 Three.js 自定义着色器（1~2 次 Draw Call）**：
     - **水光波纹平面**：单张 `PlaneGeometry` + 自定义 GLSL `ShaderMaterial`（程序化正弦叠加波峰高光与柔和月光反射带，零外部法线贴图依赖，固定在视口下半部柔光混合）。
     - **港湾星辉/浮灯粒子**：单组 `THREE.BufferGeometry`（桌面 `160` 粒、移动端 `80` 粒）+ `THREE.ShaderMaterial`（`uTime` 驱动轻微正弦飘浮与呼吸闪烁，`AdditiveBlending`，`depthWrite: false`，暖柠黄与海青双色点缀，支持柔和指针视差）。
- **卡片材质**：暗色磨砂玻璃 `rgba(12, 24, 30, 0.74)` + `1px solid rgba(226, 245, 250, 0.12)` + 顶边 1px 高光线；hover 时右上角浮现微弱 `#D7F957` 边缘辉光。
- **静态降级态**：WebGL 失败或减少动效时，静态保留 `/assets/hub/night-harbor.webp` + CSS 径向海面微光渐变，清晰优雅。

### 3.3 `kinetic`（轨道 · 脉冲立体回旋与磁性微光）

- **氛围语言**：升级现有 `KineticBackdrop.tsx` 为可感知空间深度的深空靛紫物理回旋仪，呈现“精密工程仪器”般的克制未来感。
- **Three.js 场景升级（接入 `SpatialBackdrop` kinetic 分支）**：
  - 保留并精炼现有多环轨道回旋几何（`TorusGeometry` + 纤细经纬线轨道 + 中心低多面体核心），材质升级为靛紫-青蓝双色 rim-light（避免高饱和霓虹糊成一片），增加柔和轨道节点光粒沿着轨道曲线运动。
  - 将回旋主雕塑构图偏置在视口右上方/中后景，降低中心透明度，防止与 Bento 卡片文字抢焦点。
- **卡片微交互（Pointer Sheen）**：
  - 保留并升级 `lib/hub/kinetic-motion.ts`，在非减少动效且桌面指针环境下，通过 CSS 变量 `--px` / `--py` 在 Bento 卡片表层绘制半径 `260px` 的柔和径向边缘微光（仅更新 CSS 自定义属性，不触发 React 重渲染），hover 时轻微 `translateY(-3px)` 抬升。
- **静态降级态**：深空靛紫静态轨道 SVG/CSS 径向光环背景，零持续 RAF。

### 3.4 `cozy`（暖居 · 可探索海岛与精简浮层 HUD）

- **硬性保留**：100% 保留 `lib/hub/cozy-scene.ts` 与 `lib/hub/cozy-room-art.ts` 的全屏 WebGL 海岛与 4 个房间、17 个多边形热点、射线拾取与键盘可达路径（确保 `tests/cozy-art-scene.test.mjs` 全部通过）。
- **HUD 瘦身与对齐改造（`components/CozyBaseScene.tsx` & `CozyBaseScene.module.css`）**：
  - **解决旧版 `top: 138px` 悬空错位**：旧版因双排 `140px` 顶栏导致暖居内部 `.header` 写死 `top: 138px`。新版单行 `60px` 顶栏生效后，将暖居室内/海岛 HUD 顶距调整为 **`top: 72px`**（移动端 `top: 66px`），紧贴顶栏下方留出呼吸感。
  - **温润羊皮纸胶囊 HUD**：将房间切换、场景返回与说明收拢为紧凑暖纸色半透明胶囊（`background: rgba(255, 251, 244, 0.88); backdrop-filter: blur(14px); border: 1px solid rgba(74, 52, 33, 0.14)`），所有文字 `>= 14px`。
  - **底部悬浮快捷入口条（`onQuickLaunch`）**：在海岛底部中央增加一条轻盈的暖纸胶囊 Dock，内置 3 个一键按钮：`命令搜索 (⌘K)`、`今日日历`、`游戏大厅`（另加“全部应用列表”展开按钮），让只想快速干活的用户无需漫游即可 1 步打开目标，同时不遮挡海岛小屋热点。

### 3.5 WebGL 生命周期、DPR 与降级硬合同（全主题通用）

1. **按需动态加载**：通过 `await import('three')` 延迟加载 Three.js，避免阻塞首屏 SSR/TTI。
2. **DPR 上限**：桌面 `Math.min(window.devicePixelRatio || 1, 1.5)`，移动端（视口 `< 768px` 或 `pointer: coarse`）封顶 **`1.25`**。
3. **四大暂停/停止条件**（满足任一即立即 `cancelAnimationFrame`，零后台 GPU 空转）：
   - `document.hidden === true`（标签页不可见）；
   - `open !== null`（已打开任意子工作台或游戏 iframe）；
   - `prefers-reduced-motion: reduce` 或用户手动关闭动效开关（只渲染 1 帧静态构图或切换至静态降级态）；
   - 画布离开可视区域（`IntersectionObserver` 不可见时暂停）。
4. **异常与释放**：监听 `webglcontextlost`（`preventDefault()` 并切换至可读静态降级层）与 `webglcontextrestored`（安全重建）；组件卸载或主题切换时彻底遍历 scene `dispose()` 所有 `geometry`、`material`、`texture`，并调用 `renderer.dispose()` 及移除全部 `resize` / `pointermove` / `visibilitychange` 监听器。

---

## 4. 统一首页目录、日历与归档布局（消除双份列表）

### 4.1 首页信息架构（从上到下，严格唯一一份应用目录）

1. **统一单行 `60px` 顶栏**（品牌 + 主导航 + `⌘K` 搜索触发 + `34px` 四段主题胶囊 + 动效 + 账号同步）。
2. **紧凑空间控制带（替代旧巨型 `.hub-spatial-hero`，高度约 `64px`–`88px`）**：
   - 左侧：单行标题（随主题显示简短空间名，如 `工作台`）+ **“接着上次”快捷芯片**（最多 3 个最近使用过的活跃应用胶囊，1 键直达，无最近记录时隐藏）。
   - 右侧：内联目录筛选条（`id="hub-catalog"` 容器内保留 `input[type="search"]` 供直接实时过滤，支持单字、中文名或应用 ID；配合单行滑动分类胶囊：`全部`、`研究与学习`、`产品与开发`、`生活与陪伴`、`游戏大厅`、`收藏`）。
   - **当搜索有结果或处于分类筛选时**：直接实时过滤下方唯一 Bento 网格；无命中时展示居中空状态卡（`没有找到匹配的应用` + `清空筛选` 按钮）。
3. **唯一空间 Bento 目录网格（默认 `section === 'all'` 且无搜索词时）**：
   - 桌面端采用 **12 列自适应 Bento 网格**（`grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px;`）：
     - **6 个核心工作台卡片**（桌面每行 3 张各占 4 列，共 2 行，视觉均衡无参差）：
       1. `SpecKit 研发工作台`（`evopm-workbench`，专属靛蓝微光 `#4F46E5`）
       2. `AI 小说工坊`（`novel-studio`，专属琥珀纸韵 `#D97706`）
       3. `知流`（`zhiliu-radar`，专属海青脉冲 `#0284C7`）
       4. `知证`（`zhizheng-research`，专属翡翠学研 `#059669`）
       5. `Agent 架构实验室`（`agent-architecture-journey`，专属紫罗兰节点 `#7C3AED`）
       6. `晚灯`（`wandeng-evening`，专属暖灯橘金 `#EA580C`）
     - **每张核心卡片内部构成（极简零废话）**：
       - 顶行：专属微光图标盒（`40px × 40px`，圆角 `12px`）+ 右上角收藏星标按钮（`36px × 36px` 触控区，`aria-pressed`）。
       - 主体：应用名称（`18px` 粗体）+ **单行功能直述**（最多 18 字，如“五阶段规范驱动研发与架构画布”，`14px` 柔和色，绝不写两段营销套话）。
       - 底行：进入箭头提示（hover 时向右轻移 `4px`）；严禁堆砌多余分类眉标或英文 ID 标签。
     - **游戏大厅横幅门户卡（横跨 12 列，`min-height: 112px`）**：
       - 左侧：`游戏大厅` 标题 + `8 款原生休闲小游戏` 计数；
       - 中间：展示最近游玩或精选的 **3 个游戏直达胶囊**（如 `像素鸟`、`贪吃蛇`、`2048` 等），点击直接启动游戏；
       - 右侧：主按钮 `进入游戏大厅 →`（切换到 `section = 'games'` 的 `GameHall` 视图）。
4. **工作空间日历区（`WorkspaceCalendar`，紧邻目录下方）**：见第 5 节。
5. **底部轻量化“历史归档”折叠入口**：
   - 默认折叠为一行精致横条（`历史归档（3）` + 展开箭头，字体 `14px`–`16px`，不抢占核心工作台注意力）。
   - 展开后呈 3 列紧凑卡片展示 `同住`（`roommate-housekeeper`）、`AI PM Studio`（`aipm-studio-dk`）、`AI 研发协作`（`ai-dev-collaboration-workbench`），带 `已归档` 淡灰胶囊和 `查看` 按钮，保持原应用 ID 与深链完全可用。

---

## 5. 工作空间日历（`WorkspaceCalendar`）UX 简化与跨月改期交互设计

> **后端/数据契约对齐**：严格对接 `specs/002-kinetic-spatial-ux-v4/contracts/calendar.md` 的 `PATCH /api/hub/calendar`（稳定实体 ID、`expectedRevision` CAS、跨月桶移动、旧重复 ID 自我修复、断网/失联重试幂等）。

### 5.1 认知减负改造（首屏优先今日与一键记录）

旧版首屏同时铺开 42 格月历 + 4 个统计指标 + 多段表单 + 完整历史流，信息过载严重。新版重构为**渐进披露双栏（移动端单栏）布局**：

- **顶栏精简为 1 行**：左侧 `工作空间日历` + 当前日期/月份切换器（月标字体 **`14px`**，修复旧版 `11px` 违规）；右侧仅保留 `今天` 快捷按钮、`历史总览` 抽屉开关、以及登录/同步状态芯片（未登录时给出清晰 `登录后自动云同步` 提示，不阻止只读浏览）。
- **核心首屏区（今日重点 + 一键快速新增）**：
  - **1 步快速新增条（Inline Quick-Add）**：位于右侧日程面板最顶部。包含类型分段切换（`计划` / `记录`，`height: 32px`）、单行标题输入框（`16px`，占位“写下今天要推进的事，回车即存…”）与实心 `添加` 按钮。
    - 按 `Enter` 立即按当前选中日期生成稳定实体 ID 并发起 `PATCH /api/hub/calendar`，无需打开复杂弹窗！
    - 点击输入框右侧 `更多选项` 图标可平滑展开**日期选择器**（默认选中日，支持改期到同月或跨月任意上海自然日）与**备注多行框**。
  - **两栏结构（桌面 `>= 1024px`：`minmax(320px, 380px) 1fr`）**：
    - **左栏**：紧凑周一优先 42 格月历（每日用极简小圆点区分：实心点 = 有计划、空心/柔点 = 有工作记录，不再在格子里硬塞多个小字徽章）+ 下方 **“今日重点 / 当前聚焦”卡片**（仅高亮 1 条置顶进行中或临期计划，提供 1 键 `标为完成`）。
    - **右栏**：顶部 **一键快速新增条** + 下方选中日期的 **工作计划列表** 与 **工作记录列表**。
- **单条计划 / 工作记录的丝滑操作**：
  - 计划行：左侧圆形勾选框（1 键在 `todo` / `doing` / `done` 间流转并即时 `PATCH`）+ 标题（`16px`）+ 展开备注 + hover/焦点显露紧凑操作簇：`改期 / 编辑`、`删除`。
  - 工作记录行：标题（`16px`）+ 可选备注 + `改期 / 编辑`、`删除`。
  - **行内编辑与跨月改期**：点击 `改期 / 编辑` 后，该条目原位平滑展开编辑态（含日期 `<input type="date">`、标题、备注、状态），保留原始稳定 `id` 与 `createdAt`。用户修改日期至同月或跨月并点击 `保存` 后，后端原子迁移月份桶；若目标日期跨月，前端同步给出轻量提示（`已改期至 YYYY-MM-DD`，附带 `查看该日` 跳转按钮），且绝不产生重复幽灵记录。
- **错误、冲突（`409`）与离线草稿恢复 UI**：
  - 网络失败：顶部显示简洁警示条（`保存未送达，草稿已保留`）+ 1 键 `重试` 按钮（使用同一个稳定实体 `id` 重发，避免重复创建）。
  - 版本冲突（`409`）：显示可操作的冲突横幅（`云端已有更新版本`），提供两个明确按钮：`重新载入云端` 与 `在最新版上重新应用本次修改`。
  - 账号切换：立即清空上一个账号的编辑草稿并丢弃过期响应，重新拉取新账号快照。
- **历史时间轴（渐进披露）**：默认折叠，点击顶栏 `历史总览` 展开抽屉/折叠区，按日期倒序浏览全部记录与计划。

---

## 6. 六大核心工作台、游戏大厅、游戏与归档入口设计

> **共享工作台外壳规范**：
> - `public/apps/hub-workbench-unified.css` 及各子工作台样式必须统一遵守 `>= 14px` 辅助字号、`>= 16px` 中文正文、`1px` 精致边框、平滑 `220ms` 过渡与去除装饰性英文 Kicker。
> - **沉浸模式悬浮返回胶囊（`.hub-module-launcher`）**：当用户进入任一工作台或游戏 iframe 时，原浮层按钮升级为极简半透明毛玻璃胶囊（`height: 38px; border-radius: 999px; top: 12px; right: 12px`），收起时不挡内容；点击展开紧凑控制面板，内含 `返回工作台`、**`34px` 四段主题切换**（切换时严禁销毁当前 iframe，保留进度与 `?app=` 参数）、`刷新模块` 与 `同步状态`。

### 6.1 `SpecKit 研发工作台`（`evopm-workbench`）

- **定位与现状痛点**：已具备完整 5 阶段流水线与 Stage 04 的 5 泳道 SVG 架构画布，但存在 `13px` 画布字号违规与英文阶段副标题（`Signals & Discovery`、`CLUSTER-01`、`VERIFY-GATE` 等）及冷启动指引不够直观的问题。
- **V4 设计升级**：
  1. **顶栏 5 步导航条纯中文化 + 滑块指示**：`01 需求信号` → `02 规范草案` → `03 实施计划` → `04 架构画布` → `05 交付核验`（去掉所有英文副标题，字号 `14px`–`15px`，激活态使用底部平滑高亮条或柔和胶囊）。
  2. **零门槛冷启动**：当工作区为空时，在中央给出清晰的 1 键主动作卡：`一键载入示例需求并生成 Spec`（次按钮：`从空白需求开始`），让首次使用者 3 秒看懂全链路。
  3. **Stage 04 交互式 5 泳道 SVG 架构画布升级**：
     - 保留全部 5 泳道真实节点（信号/集群/决策/计划/任务与验收）、点击高亮上下游依赖、右侧详情抽屉与一键定位回阶段。
     - 视觉升级：SVG 依赖连线增加 **流动虚线脉冲动画**（`stroke-dashoffset` 缓速流动，选中节点时其关联上下游路径高亮提速；`prefers-reduced-motion` 下退化为静态实线/高亮描边）。
     - **字号合规**：`.sk-canvas-node-code` 与 `.sk-canvas-node-sub` 全部从 `13px` 提升至 **`14px`**，节点标签去除英文 `CLUSTER-01` 改为 `集群 01`、`核验门禁` 等清晰中文。
  4. **键盘与无障碍**：画布节点支持 `Tab` 聚焦与 `Enter/Space` 选中，附带静态列表视图切换按钮作为纯文本/窄屏兜底。

### 6.2 `AI 小说工坊`（`novel-studio`）

- **定位与现状痛点**：已拥有三栏创作壳层与可切换的 6 节点执行画布（`canvas.js`），但存在 `13px` 节点文字、英文阶段编号（`01 · IDEA`..`06 · EXPORT`）以及左侧目录栏常驻挤压正文阅读视野的问题。
- **V4 设计升级**：
  1. **禅意写作与可折叠目录栏**：增加顶栏 1 键 `专注写作` 切换按钮（平滑收起左栏章节树，让中间稿纸区居中至黄金阅读宽度 `720px`–`780px`，采用温润书纸配色、正文 `17px`、`line-height: 1.85`）。
  2. **6 节点执行画布升级（`canvas.js` / `canvas.css`）**：
     - 保留全部 6 节点真实执行、状态回显与编辑器双向无缝切换。
     - 阶段名称纯中文化：`01 构思` → `02 章纲` → `03 起草` → `04 设定` → `05 审阅` → `06 定稿`。
     - 连线与活跃节点动效：执行中节点外环施加柔和呼吸光晕，节点间 SVG 连线采用柔和流动脉冲（减少动效下静态高亮）。
     - **字号合规**：`.nv-graph-node-top`、`.nv-graph-excerpt` 等全部提升至 **`>= 14px`**。
  3. **AI 续写候选流优化**：候选卡片采用清晰的顶部操作条（`一键采纳插入` / `替换选区` / `重新生成`），减少弹窗打断；100% 保留 `[data-studio-action="hub"]`、`HubBeforeLeave`/`HubCancelLeave` 与 `postMessage({ type: 'hub:open-menu' | 'hub:return', moduleId: 'novel-studio' })`。

### 6.3 `知流`（`zhiliu-radar`）

- **定位与现状痛点**：信息雷达与情报筛选功能完整，但初次进入空态需要多步配置信源并手动触发采集，卡片密度偏高。
- **V4 设计升级**：
  1. **1 键冷启动主动作**：当尚无文章或信源时，首屏仅聚焦一个明确主按钮 `一键接入推荐信源并立即采集`（自动完成默认/AIHOT 信源初始化 + 首次采集，并展示平滑骨架屏进度），次级操作再展开手动添加 RSS/信源抽屉。
  2. **清爽滑动分段 Tab 与阅读抽屉**：顶部筛选采用平滑滑块分段条（`今日精选` / `全部情报` / `收藏夹` / `信源管理`）；列表卡片只保留 `标题 (17px)` + `来源与时间 (14px)` + `2 行摘要 (15px)` + 右侧 `AI 摘要` / `收藏` 两枚轻按钮；点击标题平滑滑出右侧精读抽屉，不离开当前滚动位置。
  3. **骨架屏与零跳动**：采集与 AI 总结期间采用柔和 shimmer 骨架占位，保留所有既有 `/api/m/zhiliu-radar/*` 真实接口。

### 6.4 `知证`（`zhizheng-research`）

- **定位与现状痛点**：学术检索、证据抽取与对照精读链路齐全，但表单输入与多列筛选同屏堆砌导致首屏略重。
- **V4 设计升级**：
  1. **清晰 3 步研究流**：顶部 3 步进度导航（`1 选题与检索` → `2 文献精读与摘录` → `3 证据矩阵与成稿`），每步只有一个明显主动作；空态提供 `载入示例研究课题` 与 `新建研究课题` 双卡直达。
  2. **干净分栏阅读与草稿自动守护**：阅读视图左右分栏比例优雅（`55% / 45%`，支持折叠侧栏），顶部实时显示 `草稿已自动保存` 低调状态胶囊；原来多列分散的标签文本框收敛为单行可视化 Tag 芯片输入，大幅降低表单视觉噪音。
  3. **字号与接口**：全模块辅助文字 `>= 14px`，100% 保留既有检索、精读、证据链与持久化 API。

### 6.5 `Agent 架构实验室`（`agent-architecture-journey`）

- **定位与现状痛点**：5 模块教学与轨迹推演内容扎实，但目前包含 `MODULE 01` / `STAGE 01` 英文眉标，且缺少真正能“一眼看懂 Agent 运行机制”的动态数据流图。
- **V4 设计升级**：
  1. **去除英文 Kicker**：全部替换为简洁中文步骤徽章（如 `模块 1 · 感知与规划`、`步骤 1`），所有辅助字号 `>= 14px`。
  2. **新增交互式动态 Agent 回路数据流图（核心亮点）**：
     - 在主工作区顶部嵌入一张精致的 **交互式 SVG 数据流架构图**（节点涵盖 `用户意图` → `规划器` → `记忆检索` → `工具调用` → `反思校验` → `最终输出`）。
     - **实时同步推演**：用户点击“运行一步 / 自动推演”或切换下方轨迹步骤时，对应节点优雅高亮，SVG 连线上产生平滑发光数据包（沿着 `<path>` 流动，减少动效模式下改用清晰的编号连线与静态高亮框），点击任意架构节点可直接筛选/定位该节点对应的提示词与状态详情，彻底解决“看不懂 Agent 架构”的痛点。

### 6.6 `晚灯`（`wandeng-evening`）

- **定位与现状痛点**：作为睡前复盘与情绪陪伴工具，界面需具备区别于高频工具的“安静温润感”，同时排查所有 `< 14px` 细字。
- **V4 设计升级**：
  1. **温润呼吸台灯氛围**：在背景与 `AvatarStage` 周围叠加柔和的暖琥珀径向呼吸光晕（周期 `6s`，极低幅度 `opacity: 0.55 ↔ 0.85`，`prefers-reduced-motion` 下静止为温暖常亮光晕）。
  2. **减压首屏**：降低首屏文字与按钮密度，只突出 `今晚感觉如何` 情绪胶囊与单个温柔主输入区，历史记录与模式微调收纳至底部/侧边柔和抽屉；全模块所有字号 `>= 14px`、对话正文 `>= 16px`。

### 6.7 游戏大厅（`GameHall`）、8 款原生游戏与 3 个归档入口

- **游戏大厅（`components/GameHall.tsx` & `GameHall.module.css`）**：
  - 继承当前 4 套主题的玻璃材质与强调色（不再是孤立风格）。
  - 顶部提供紧凑聚光条（展示最近游玩的 1 款游戏 `继续游玩` 主按钮 + 顶部返回 `工作台` 按钮）。
  - 8 款游戏采用清爽 4 列（中屏 2 列、手机 1~2 列）卡片网格：柔和封面微缩动效（hover 缩放 `1.03`）、清晰中文游戏名（`18px`）、操控方式胶囊（如 `键盘 / 触屏`，`14px`）与 1 键 `开始` 按钮。
- **8 款原生游戏运行态**：保留全部游戏原入口、存档与 `/api/games/*` 排行榜接口，顶部通过新版统一极简玻璃悬浮胶囊（`.hub-module-launcher`）实现切换主题（不重置游戏进程！）或安全存档返回大厅。
- **3 个已归档项目（`roommate-housekeeper`、`aipm-studio-dk`、`ai-dev-collaboration-workbench`）**：
  - 保持在 `lib/hub/catalog.ts` 的 `modules` 中（保证 17 项与暖居热点 1:1 映射不破坏）。
  - 默认首页网格与游戏大厅不混入归档项；可通过首页底部折叠 `历史归档（3）`、命令面板搜索或原有 `?app=<id>` 深链正常访问。

---

## 7. 桌面端与移动端响应式矩阵 & 降级策略

### 7.1 断点行为矩阵

| 视口宽度 | 顶栏 (`60px` / `56px`) | 四段主题切换器 | 首页目录与 Bento 网格 | 日历布局 | 暖居 (`cozy`) |
| --- | --- | --- | --- | --- | --- |
| **桌面 `>= 1200px`（基准 `1440px`）** | 单行 `60px`：左品牌+3主导航，中右 `⌘K` 搜索条，右 `34px` 主题胶囊+动效+账号 | 4 段带图标+中文（`经典/夜航/轨道/暖居`），滑块平滑过渡 | 12 列网格：6 核工具（3×2）+ 12 列游戏大厅横幅 + 底部折叠归档 | 双栏：`360px` 月历/聚焦 + 右侧一键新增与当天列表 | 顶栏 `60px`，HUD `top: 72px`，底部快捷胶囊条 |
| **平板 `768px–1199px`** | 单行 `60px`，搜索框适度收缩至 `160px` | 保持 4 段文字+图标，内边距略收至 `8px` | 2 列 Bento（6 核工具 2×3）+ 全宽游戏横幅 | 1024px 以下切为上下单栏（先今日新增与列表，月历可折叠/紧随） | 保持全屏海岛+热点+底栏 |
| **手机 `376px–767px`（基准 `390px`）** | 单行 `56px`：左简称 `丁康` + `⌘K` 图标钮 + 紧凑 4 图标主题胶囊 + 菜单/账号钮；主导航放底部精简导航条或抽屉，**严禁换行出现第二排主题栏** | 4 段**纯图标胶囊**（每格宽 `34px`、高 `30px`，总宽 `142px`，带完整 `aria-label` 与滑块） | 单列卡片，触控目标 `>= 44px`，无任何横向滚动 | 单栏优先：顶部直接展示今日快速新增 + 今日日程，月历支持 1 键展开/收起 | `top: 66px`，保留 17 热点与可访问列表路径 |
| **超窄屏 `320px–375px`** | 单行 `56px`，左右 padding 缩至 `10px`，隐藏非必要徽标文字确保 `scrollWidth <= clientWidth` | 4 段紧凑图标胶囊（每格 `30px`）或单枚当前主题图标钮点击弹出 4 项紧凑 popover，**绝不溢出或换第二排** | 单列全宽，字体保持 `>= 14px` / 正文 `>= 16px` | 单栏紧凑，按钮自动换行不截断 | 延续 `tests/cozy-art-scene.test.mjs` `320×720` 校验 |

### 7.2 动效与图形降级清单

- **`prefers-reduced-motion: reduce` 或用户关闭动效**：
  - 所有 CSS 过渡时长归零或不超过 `1ms`，禁用卡片 hover 抬升、交错入场、SVG 流动脉冲与呼吸台灯光晕动画；
  - `SpatialBackdrop` 立即停止 RAF 循环，仅呈现柔和静态构图或切换静态 CSS 渐变/背景图；
  - `CozyBaseScene` 停止持续漂浮动画，保留清晰静态海岛画面与全部点击/键盘交互。
- **页面隐藏（`document.hidden`）或模块 iframe 打开（`open !== null`）**：
  - 立即停止门户所有 WebGL RAF 循环与指针监听；关闭模块回到门户后按当前动效偏好平滑恢复。
- **WebGL 不可用 / `webglcontextlost`**：
  - 无报错白屏，平滑回退到各主题内置静态艺术背景（`classic` 日光点阵几何渐变、`night-harbor` 静态 `night-harbor.webp` + 水光渐变、`kinetic` 静态深空轨道光环、`cozy` 可访问房间卡片列表），全部功能 100% 可用。

---

## 8. 逐面验收标准（Antigravity 视觉复核 & Codex 自动化门禁共同基准）

| 编号 | 验收面 | 可直接验证的通过标准（Pass Criteria） |
| --- | --- | --- |
| **AC-01** | **单行顶栏与主题切换** | 桌面（`1440×900`）顶栏高度精确 `<= 64px`（目标 `60px`），仅占 1 行；不存在 `.hub-style-bar` 与 `classic` 固定左栏；`34px` 四段胶囊滑块流畅切换 4 种风格且更新 URL；手机（`390×844` / `320×720`）无第二排主题栏且 `scrollWidth <= clientWidth`。 |
| **AC-02** | **四种风格差异与 WebGL** | `classic`（日光几何）、`night-harbor`（海港水光+星辉粒子+`night-harbor.webp`）、`kinetic`（深空脉冲回旋+指针微光）、`cozy`（海岛与 4 房间 17 热点+`top:72px` HUD+快捷底栏）肉眼区别鲜明；在打开模块、切后台或开启减少动效时后台 RAF 为 0；WebGL 强制失败时展示可读静态背景。 |
| **AC-03** | **统一首页与命令搜索** | 首页默认恰好展示 **6 个活跃工作台 + 1 个游戏大厅入口**（绝无重复两份应用列表）；`Ctrl+K` / `Cmd+K` / `/` 与顶栏搜索钮及暖居快捷入口均可打开同一 `HubCommandPalette`；支持搜应用、搜游戏、切主题、跳日历；中文输入法合成与输入框内 `/` 不被劫持；Esc/关闭后焦点正确归还。 |
| **AC-04** | **日历 UX 与跨月改期** | 首屏清晰呈现今日快速新增（回车即存）与当天日程；支持同月及跨月编辑计划与工作记录，通过 `PATCH /api/hub/calendar` + 稳定 ID 原子更新且无重复幽灵条目；`409` 冲突、断网重试、账号切换与旧备份导入导出均通过真实测试；无 `< 14px` 文本（含月标）。 |
| **AC-05** | **沉浸模块与存档离开** | 在任一模块内通过悬浮胶囊切换 4 种主题，iframe DOM、进度与 `?app=` 均保持不重载；离开前触发 `flushHubModule`，取消/失败时留住 iframe 并展示恢复提示；小说工坊 `[data-studio-action="hub"]` 与 `postMessage` 完整可用。 |
| **AC-06** | **六大核心工作台** | `SpecKit`（纯中文5步 + 1键冷启动 + 动态流线5泳道画布 + `>=14px`）、`小说工坊`（专注折栏 + 书纸排版 + 纯中文6节点动态画布 + `>=14px`）、`知流`（1键冷启动采集 + 滑块Tab + 精读抽屉）、`知证`（3步流 + 芯片标签 + 分栏自动保存）、`Agent 架构实验室`（去英文Kicker + 交互式动态数据流图）、`晚灯`（温润台灯呼吸光晕 + 低压首屏）均无报错、无 `< 14px`、功能真实可用。 |
| **AC-07** | **游戏大厅、游戏与归档** | `GameHall` 随 4 主题换肤，8 款原生游戏全部可进入可返回；3 个归档项目默认收纳于首页底部折叠 `历史归档（3）`，展开及深链均可正常访问。 |
| **AC-08** | **工程静态门禁与合规** | `tsc --noEmit` 0 错误；全部 Node 契约与单元测试（含 `hub-theme` AST 8 函数校验、`cozy-art-scene` 17 热点校验、`workspace-calendar` 跨月改期与 API 测试）100% 通过；`pnpm build:vercel` 成功；全站中文正文 `>= 16px`、辅助字号 `>= 14px`、无装饰性小文案。 |
