# 011 · 大厅与创作台验证

时间按 2026-12-26 UTC 记录，Windows 本机 Chrome 159.0.8154.113。隔离访客共用同一 49441 Vite 实例，使用独立缓存。只允许本机资源，登录接口注入无登录访客。专项产物在 `outputs/v9/play/`。测试工具停用 Vite 热刷新，防止共享源码更新中断手势。既有万花琴脚本使用同一隔离浏览器里的剪贴板替身，未读取系统剪贴板。

## 首轮 03:28

- 对照 1440×922、390×844 四套主题，原页截图 `before/`，初版万花琴与大厅截图 `astra-1/`。另在 320×640、812×375 记录四主题大厅 `hall-2/`。上层主题导航正在并行微调，正式结果单列。
- `python -X utf8 -u work/v9/play/regress.py scripts/verify-astra.py http://127.0.0.1:49441 --software-canvas --out outputs/v9/play/astra-check --case touch` 通过。390×844、320×640、812×375、640×360 均完成拖镜面、播放、编排、口令、展开、案例与触屏回退。脚本验证操作目标可见性和减少动态，截图在 `astra-check/touch-*.png`。之后调整了轨道大屏空隙与大厅内封面标签，手机测试覆盖的万花琴样式保持原样。
- 独立 TypeScript 检查通过。首次 ESLint 记录 0 错误、1 条原生图片建议，后续改用当前项目已有的本地图片组件，待最终回归。

## 桌面和身份边界 03:30

- 复用同一脚本运行 `--case desktop`、`--case themes`、`--case fallback` 均通过。桌面鼠标与键盘演奏、镜片切换、PNG 实际下载、旋律 URL 恢复、口令取消、后台静音及回程已覆盖。单轮 Web Audio 检测输出峰值 0.2265。以项目样图导入，切换经典、轨道、暖居、夜航后保持同一镜面节点、音高和节奏。模拟镜片加载失败、无 Web Audio、无剪贴板时的重试和手动复制均可操作。
- `--case exhibit` 首次受夹具影响，在重开链接后测试页内的剪贴板替身被清空。调整为整个隔离浏览器上下文持有临时值，同一个上下文可跨页面读取。原脚本与产品保持原样。

## 03:32–03:35 交互与导出

- 重跑同一原脚本 `--case exhibit` 和 `--case clip` 通过。蓝印链接重入、项目授权样图导入、换图、无效文件、删除与内存释放可检查，分享旋律链接不含图片。实时录制有声八拍，取消、切后台、下载、播放视频和释放地址均通过。本轮下载 1,474,218 字节 MP4，1080 × 1080，视频、音频两轨均可解码。并发开发期间软件画布所测七个音符起音间隔为 691、440、400、541、229、491、240 ms。记录用于验证八拍真实发声和视频可播，设备上稳拍精度仍需现场评估。
- `node --experimental-strip-types --test tests/v9-play-workshop.test.mjs tests/astra-studio.test.mjs tests/astra-kiosk.test.mjs` 18/18 通过。新用例用实际公开目录和 SSR，检查水合前禁用状态、说明关联、路线短语、旧标识过滤和最近项唯一性。
- `python -X utf8 -u scripts/verify-play-workshop.py --case layout` 四主题、每套 320×640、375×812、390×844、812×375、1440×900 五个视口均通过。所有大厅按钮命中区至少 44px，首屏见主村图，创作六项顺序不变，封面已解码，无横向溢出。桌面键盘与 390 触摸共八次走完空收藏、加星、筛选、分享、取消、恢复、跳转、演奏与返回焦点。第三拍点一次后各主题实际音阶序号是 `1 3 5 6 5 3 2 4`，键盘、灯位与谱线上对应同一点。记录与图片见 `qa/layout.json`、`qa/*-hall.jpg`、`qa/*-instrument.jpg`。
- 最初路线测试把占位文档的 `title` 当可见文字，随后改为可见的 `main`。三维建筑数量在无 WebGL 模式下不可用，已将实景有 WebGL、无 WebGL 两类验证分开。

## 03:36 家乡三条真入口

- 390×844 手机夜航和 1440×900 桌面经典分别运行 `scripts/verify-play-workshop.py --case routes --scenes` 和 `--case routes --flat`。普通开场、全程沙盘、沿路飞览在 12 次实景访问中到达对应同源 iframe。站点和 iframe URL 的 `map` 依次为空、`sandbox`、`flight`。真实村庄有互动按钮，三维实景为对应 `data-mode` 和 2,846 处建筑，禁用 WebGL 时核实同位置的平面地图。每次浏览器后退都回到大厅，保留最近玩过。证据在 `qa/scenes.json`、`qa/flat.json` 与 `qa/*-scene-*.jpg`、`qa/*-flat-*.jpg`。
- 另测仅返回占位文档的 iframe，浏览器后退未能走完站内离开流程。正式脚本改用真实应用作为默认验证，逐项保留页面地址、iframe 地址、回程和最近项断言，并检查场景实际就绪。手机沙盘底部缩放控件贴近村名，已告知负责场景的主控。

## 03:37–03:39 既有回归

- `scripts/verify-public-studios.py http://127.0.0.1:49441 --out outputs/v9/play/public` 准备本机匿名及模拟身份会话，原 5 组慢会话和无 JS 检查通过。登录响应暂挂时 5 个公开作品可以轮流打开返回，灯港及 15 个游戏内操作保持锁定；模拟切换身份后清理草稿，服务不可用时公开创作仍可试用。证据在 `public/report.json`。
- `tests/arcade-browser.py http://127.0.0.1:49441 hall` 在临时目录和匿名隔离包装下运行，四主题 390、1440 共 8 次通过。旧验收检查五个游戏、按钮文字对比度、标题与收藏不重合、启动灯塔邮航、船模加载、回程最近项。暖居翻页四轮观测各 167–168 帧，最大水平溢出 0px。
- `pnpm exec eslint components/GameHall.tsx components/AstraStudio.tsx components/AstraLens.tsx tests/v9-play-workshop.test.mjs` 与 `pnpm exec tsc -p work/v9/play/tsconfig.json --pretty false` 通过，当前图片使用站内原图与 eager 加载，六张封面未增加图像服务。临时 TypeScript 项目引用根 tsconfig，禁用增量，仅列入根类型声明与本组 TSX 入口。

## 03:40–03:44 灯港回退与模式名称

- 万花琴首屏模式收敛为图标和中文名后，复跑 `verify-astra.py --case touch` 四个尺寸和 `--case desktop` 均通过。Persistent、Skydive 的原理入口及帮助内容仍可用。
- 夜航 390×844 对同一页面 3 次重复触摸灯港与浏览器后退。原返回过程先将焦点按钮滚到 357px，接着恢复历史滚动，最终 3 次按钮顶部均位于 906px。改为保留同步焦点、首个绘制帧读取遮挡状况，3 次返回全部稳定在 357px，`history.scrollRestoration` 保持 `auto`。见 `focus-before-*.json` 和 `focus-after-*.json`。旧页面截屏 `studio-entry/night-harbor-390-failed.png` 保留为故障证据。
- 修后原 `scripts/verify-studio-entry.py http://127.0.0.1:49441 --out outputs/v9/play/studio-entry` 全部通过。覆盖 4 主题 × 390、1366、320、812，夜航手机与桌面分别点开 6 件、应用内或浏览器返回，检查焦点可见，兼测搜索、命令、八音盒深链、换肤。另 14 个组合各进入一次，共 26 次开合。

## 03:45–03:49 动态工坊联调

- 已挂载真实 `MotionStudio`，SSR 检查直接加载其组件、project、media 和下载模块，样式映射按测试惯例替换。18 项 Node 通过。局部 tsc 纳入 `HubLaunchpad.tsx` 和实际动态工坊依赖后通过。加上 `HubLaunchpad.tsx` 的 ESLint 返回 0，保留 1 条共享目录既有的第 230 行原生图片提醒。此次仅动其第 99–110 行的焦点恢复。
- 已在实际工作室上复跑 `scripts/verify-play-workshop.py --flat` 以及 `scripts/verify-public-studios.py`。五个公开创作在故意延迟会话时可分别打开和返回，路由与旧存档开关通过。390、1440 访问 `/?space=play#motion-studio` 后直接聚焦，Tab 进入工作室。填入测试片名，分享链接仍是同一无内容入口，切收藏与显示全部保留片名，同页面修改 hash 能返回同一实例。
- 增补 320px 直达和从原锚点进入灯港再后退。03:48:06 联调文件更新时一轮 1440 控制台提示水合属性不一致，未取得完整属性差异；同一 49441 站点禁用热刷新，保留原断言并扩大错误记录后，1440、390、320 三次均通过。可见区域截图为 `qa/*-motion-viewport.jpg`。普通入口回原封面，带明确工作室片段地址的后退回动态工坊。

## 03:49–03:52 最终联调

- 接入实际动态工坊后完整运行 `python -X utf8 -u scripts/verify-play-workshop.py --flat`，随后复跑原 `scripts/verify-studio-entry.py` 的 16 个组合和 `scripts/verify-play-workshop.py --case routes --scenes` 的桌面及手机六次实景开合。各项通过，三维实景仍有 2,846 处建筑。
- 1440px 工坊直达时，顶栏与工坊之间原来会露出上一排封面的下沿。按 800px 断点把页内定位边距由统一 118px 改为桌面 72px、手机 110px。脚本加强为核对目标上沿在可见顶栏下 0–24px，允许 1px 取整误差。03:51–03:52 单独重跑 `--case motion` 和 `--case layout` 均通过。查看 390 与 1440 可见区域原图，上沿已清爽，分享、预览和导出入口均可见。结果在 `qa/motion.json`、`qa/layout.json` 和 `qa/*-motion-viewport.jpg`。
- 复查本组 10 个文件的 UTF-8 与 `git diff --check`，Git 提示 Windows 工作区的两个 GameHall 文件后续将转换为 CRLF。已核对共享的 `HubLaunchpad.tsx` 差异限于原返回焦点 effect。

## 待验范围

以上为本地 Chrome 与模拟触摸。真实手机、生产发布、用户代码 review 和手动验收尚未验证。动态工坊剪辑导出由该组件负责人单独验收。
