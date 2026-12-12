# 八款游戏的短局与星屿同行 · 需求 06

**所属规格** `008-rebuild`，工作分支 `codex/frontend-workspace-v1`，基线 `422b2dc`。2026-12-12，共享宿主与星屿本地专项完成，其他七款独立记录。执行 `specify --version` 得到 0.10.2，按仓库 `.specify/templates` 的 spec、plan、tasks、checklist 模板组织。开发、测试、部署和用户体验分别记录。

## 用户场景与独立检查

### US1 · P1 首次打开星屿就能玩

访客在手机打开星屿，看到岛屿、精灵和当局目标。点一群相连的同种精灵即可营救伙伴，懂规则后可自己划线围圈。首屏无需输入姓名、选角色、登录或读教程。一局有明确的剩余步数和目标，胜负都能直接重试。独立检查从一次触摸到第一次营救、补位和最终结算。

### US2 · P1 每款有自己的玩法

玩家从八个既有入口分别试玩，首帧就是可操作的场景。每款有独立目标、输入规则、图形、配乐及判定。独立检查逐款用一根手指完成一次有效操作、暂停、继续、结算和重试。原口袋游乐场与潮汐灯港保持现有入口。

### US3 · P1 继续原有冒险

已有进度的玩家点“进入原版”进入对应原游戏，沿用账号或访客进度。短局不改变原游戏的背包、角色、设置、成绩或存档版本。独立检查玩过短局、开关主站菜单、换主题后这局仍在，再进入原版，检查原进度和离开时的同步。

## 两轮走查与取舍

1. 主链从 `lib/hub/catalog.ts` 的八个模块 ID 到 `app/page.tsx` 的直链解析、游戏操作栏和 `.hub-frame-wrap`。原星屿在 `public/apps/starfall-creature-isles/app.mjs` 的选伙伴与取名之后进入六图探索。原作适合长线成长，首次来访的用户需要先完成设置。八个入口当前直接挂载旧游戏。若在各自的旧页上叠加短局，仍会先加载旧音频、地图、联机或账号状态。选择在主站先挂短局，点“进入原版”后才加载旧页面。
2. 复核 `lib/hub/storage-panel.ts`、`components/HubStoragePanel.tsx`、`public/hub-storage.js`、`lib/hub/legacy-import.ts`、`tests/storage-panel.test.mjs` 和 `scripts/verify-spaces.py`。七个旧游戏走统一存档桥，校园保留原生网络会话，月下外层还有嵌套 iframe，西李庄另有只读手记。缺失 iframe 时直接按旧模块 ID 请求桥接会阻断返回。旧星屿的主档、备份、偏好和导入仍归旧适配器所有。已查 `world-view.mjs` 的角色裁切范围、`credits.html` 的来源和现有透明图集。短局可复用项目已有原创精灵，独立绘制棋盘和海岛，不加载原引擎。

## 1. 状态归属与边界

- `app/page.tsx` 持有当前模块、原版模式、主站菜单、主题、页面可见性和完整导航。模块身份只取自 `lib/hub/catalog.ts`。短局表只负责把当前 ID 映射到规则实现，不复制名称、路由或分类。
- `components/ShortGame.tsx` 持有当前实例、首次输入、暂停状态、声音开关、画布与时钟。各自的 `ShortRound` 拥有本局棋盘、计分、提示、目标与胜负。每局在内存中运行，离开、刷新或切至原版即结束。切换外观、暂停、打开工作台和旋转屏幕不重建本局。
- 不产生短局存档、账号接口、导出、埋点或迁移。既有主站最近使用、收藏、分享和偏好沿用原逻辑。既有静态地址和 `/m/` 地址仍直接运行原版。

## 2. 输入、输出与游戏契约

### FR-01 · 主站调用

主控在 `.hub-frame-wrap` 中使用 `components/ShortGame.tsx` 的默认导出。参数为 `moduleId: string`、`onClassic: () => void`、`paused: boolean`、`reducedMotion: boolean`。组件的 React key 取原模块 ID。主站菜单打开或页面不可见传暂停，系统减少动态或主站动效关闭传减弱动态。主站原有返回、分享和菜单保留。

仅下表八款从短局开始。短局时主站不挂原版 iframe、加载罩或存档面板，不等待原版 `frameLoaded`。导航与 `leaveFor` 使用显式短局身份，通过 `flushHubModule` 的 `native` 参数走无待写数据的离开路径。进入原版后恢复既有 `open.path`、载入状态、离开保护、冲突处理和面板。不可用“当前找不到 iframe”推断能跳过旧存档检查。不同模块之间重置原版标志，同一模块换主题保留现有实例。主站的旧游戏冷启检查应在点击“进入原版”之后拦截存档脚本。

### FR-02 · 并行游戏接口

每款文件为 `lib/short-games/<模块 ID>.ts`，唯一运行时导出是实现 `ShortDefinition` 的默认对象。类型从 `./types` 用 `import type` 读取。以下是供并行作者使用的接口规格。

~~~ts
export type ShortHost = {
  random: () => number
  chime: (...notes: number[]) => void
  readonly reducedMotion: boolean
}
export type ShortRound = {
  score: number
  status: string
  result?: { won: boolean, text: string }
  draw(ctx: CanvasRenderingContext2D): void
  tick(dt: number): void
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number): void
  key?(key: string): void
}
export type ShortDefinition = {
  title: string
  instruction: string
  accent: string
  background: string
  melody: number[]
  bpm: number
  create(host: ShortHost): ShortRound
}
~~~

- **显示**。画布统一为 360×420 逻辑像素，原点左上，横纵向等比缩放，设备分辨率由宿主处理。每款绘制完整场景，标题、简短玩法、得分、状态、暂停、声音、重玩、原版入口和结果由宿主展示。标题写本局名称，`instruction` 用一句动词开头的规则，`status` 显示剩余步数、时间或任务进度，跟随状态更新。正文至少 16px，辅助文字至少 14px，关键目标采用形状和颜色双重区分。主按钮底色 `accent` 配白字，`background` 为浅底。纵屏优先棋盘，矮横屏把控制区放在旁边。
- **时序**。`create` 同步返回新局。首帧尚未输入就调用 `draw`，场景直接可玩。首次有效主指针按下或游戏按键启动 `tick`，`dt` 使用秒。绘制不计分、不推进随机数、不改变胜负。单指捕获，越界松开或取消应清理手势。坐标已经换算为逻辑像素。键盘以浏览器 `event.key` 输入，Tab 和系统快捷键留给页面。暂停、窗口失焦、切后台、菜单和卸载由宿主停止推进并释放按压，不补算离开时长。
- **声音与结果**。`random()` 返回 [0, 1) 的值，可在测试中注入固定序列。`chime(...notes)` 播放短句，参数为 MIDI 音高；配乐用 8 或 16 个音，0 表示休止，`bpm` 表示每分钟拍数。宿主管理用户手势解锁、配乐、音效和静音。游戏不自建音源、循环或全局事件。设置 `result` 后不接受新的局内操作，不重复计分。结算时展示原因与“再玩一次”，重开调用新的 `create`。

### FR-03 · 独立玩法分工

每款独立编写游戏规则和视觉。下表列出分工方向，七个分项作者在各自规格中确认机制、验收样例和美术声效细节。

| 模块 ID | 玩法方向 | 核心判定 |
| --- | --- | --- |
| starfall-creature-isles | 星屿精灵营救 | 同种相连、闭环、重力补位、有限步数 |
| jlu-campus | 校园骑行送书 | 选择岔路与正确送达 |
| xilizhuang-koutou | 赶集接果 | 横移竹篮接取成熟果实 |
| cloudrush-runner | 穿越云环 | 按住升空，松手滑翔，穿环连击 |
| yourwar-battle-forge | 小队夺旗 | 站位、轮次与占领 |
| mistbound-letters | 海图投递 | 引导航线避礁送达 |
| moonlit-immortal-chronicle | 炼丹 | 按住控温，在目标区维持火候 |
| yunque-sanguo | 军令击鼓 | 观察节奏并复奏顺序 |

### FR-04 · 星屿同行

- 浅海晨光下的浮岛、波纹和一只等待救援的伙伴占棋盘上方，6×6 方阵使用四种原作精灵。手绘透明图集 `public/apps/starfall-creature-isles/assets/creature-atlas.webp` 保持原文件。颜色之外用不同轮廓和物种区分。引导高亮直接落在可点区域，首屏提示相邻和目标。主站短局无需旧游戏取名或选择伙伴。
- 目标为 9 步内营救 40 只精灵。点一簇至少三只上下左右相连的同种精灵，会自动收集这一簇。也可按住划过相邻的同种精灵，退回上一格撤销一步。至少四格围回起点可清除当前棋盘全部同种精灵。路径过短、异色、斜向跳格、取消或空白不扣步。有效操作按实际移除数量推进，长链和围圈给予额外分数。每次落子结算一次，最后一步达标优先胜利。
- 有效收集后上方精灵落下并补位。首次开局确保一组易发现的合法消除并有围圈机会。无合法组合时自动恢复可行动布局，不额外扣步或赠分。提示区显示进度，划线逐级发音，闭环给特别和弦和星光反馈。减少动态保留轮廓、计数和结果。重试重新生成布局。

## 3. 实施计划与文件

技术环境为仓库当前 TypeScript、React、Canvas 2D 和 Web Audio。复用现有依赖与静态资源，不引入外部 SDK、远端素材或模型调用。

| 责任方 | 文件 | 交付 |
| --- | --- | --- |
| 共享宿主与星屿 | `components/ShortGame.tsx`、`components/ShortGame.module.css`、`lib/short-games/types.ts`、`registry.ts`、`audio.ts`、`starfall-creature-isles.ts` | 首帧、触摸、时钟、音频、星屿独立规则、场景与素材加载 |
| 七位分项作者 | `lib/short-games/<模块 ID>.ts`、`tests/short-<模块 ID>.test.mjs`、`specs/008-rebuild/short-<模块 ID>.md` | 各自规则、绘制与专项验证 |
| 共享测试与星屿 | `tests/short-host.test.mjs`、`tests/short-starfall-creature-isles.test.mjs`、本文 | 状态契约、异常、规则和浏览器记录 |
| 主控 | `app/page.tsx`、`scripts/verify-spaces.py` 及总规格 | 入口切换、旧存档保护、集成和总体验证 |

## 4. 旧逻辑替换清单

八个入口取消默认立即启动原版、预读旧档和等待其载入才允许返回。原版按钮恢复真实原游戏，沿用现有 URL 和存档桥。去掉会让短局等待旧页连接的前置判断，不给短局伪造存档对象。保留所有原游戏、授权署名、访客与账号隔离、冲突保护、旧档导出和独立入口。不得修改游戏合集、主站目录、既有存档字段或资源分包。

## 5. 验收标准与任务清单

- [x] SG01 [US1–3] 走读两轮、核对 Spec Kit 版本、模板、宪章和当前接入文件。
- [x] SG02 [US1–3] 总规格和任务就位后独立执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，确认目标为 `008-rebuild`，收到主控开工信号后实施。
- [x] SG03 [US1] 类型、宿主与星屿交付。固定随机序列覆盖点击、划线回退、闭环、不误扣步、补位、可行动布局、最终步达标、失败、重复输入和重试。
- [ ] SG04 [P] [US2] 七款独立实现和测试按各自规格联调。八款均从首屏触发有效动作，各自按本款条件出现胜负和重试。每位作者单独记录桌面、触屏各完成一局及暂停、失焦、静音、重玩、退出、旧档兼容的实际结果。
- [ ] SG05 [US1–2] 1440、375、390 像素及手机横屏检查首屏看到场景、主操作和进度，导航不压画面，切后台计时和声音停止，继续后无跳帧补时，减弱动态和静音可玩。
- [ ] SG06 [US3] 一次切至原版，月下嵌套 iframe、校园网络和旧游戏存档契约保持。主站短局可立即返回，旧游戏加载或冲突时保持原保护。换主题不清局，短局不发原游戏存档请求。
- [ ] SG07 [US1–3] 记录专项检查、实际浏览器路径、遇到的错误及未覆盖项。全仓构建、提交、部署和用户验收由主控独立记录。

## 6. 失败分支

- 输入为空、越界、多指、指针丢失、切后台时中断手势，避免松手误判或重复触发。暂停画面不接收局内控制。重试丢弃旧实例，晚到的图像和声音回调不得复活旧局。
- 原图慢加载或解码失败时，星屿先用可区分的程序图形维持原棋盘；图像就绪只换显示。无 Canvas 时提示并保留原版与返回。音频缺失或被拒时明确提示，允许静音继续和再次主动开启。
- 无网络、会话读取失败、访客禁止存储时，短局本身不依赖这些服务。原版云档离线、冲突、跨账号和失败重试仍经原适配器处理。
- 逻辑坐标保持不变，屏幕尺寸或方向改变只重算显示尺度。Windows 使用 UTF-8 和仓库锁定依赖。Node 测试采用现有 TypeScript 类型擦除机制；开发服务及正式环境验证各自记录。

## 共享宿主与星屿验证 · 2026-12-12

- 已按上述顺序独立执行前置检查，`SPECIFY_FEATURE=008-rebuild` 返回目标目录及 `tasks.md`。执行 `node --experimental-strip-types --test tests/short-host.test.mjs tests/short-starfall-creature-isles.test.mjs`，6/6 通过。覆盖声音解锁、暂停、静音和卸载，100 个随机种子下的可连续操作、闭环、取消、点击、最后一步与胜负。定向 TypeScript 编译器检查 0 项诊断，宿主、星屿与相关测试 ESLint 退出 0。
- Python Playwright 使用本机无头 Chrome，从 5173 的 `/?app=starfall-creature-isles` 进入。1440×900 鼠标、390×844 触摸、375×812 减少动态触摸、844×390 横屏触摸都从首屏点到结算。观察到挑战成功和步数耗尽两种结果。每次均实际切换静音与开启声音、暂停与继续、模拟窗口失焦再继续、结算后重开并再次营救、进入原版和返回。首屏无横向或纵向溢出，短局阶段无原版桥脚本或统一状态请求。检测到浏览器振荡器启动；未做真机或主观听感验收。
- 快速点击原版曾早于页面就绪。按钮现在随首个游戏状态开放，原图加载慢时仍有图形可操作。复查 390×844 胜利营救 42 只，1440×900 营救 37 只后耗尽步数。390 下另用隔离访客进入原版选伙伴，返回短局营救、开关菜单后剩余步数保持 8，再次返回原版，旅途主档 JSON 一致。未测试真实账号同步。截图在忽略目录 `work/v5games/short-390-start.png`、`short-390-end.png` 与 `short-1440-end.png`。其他七款、全仓构建、生产发布与用户验收独立记载。
