# 008 · 验收记录

2026-12-12 北京时间。V6 起始代码为 422b2dc。上版通过项按 007 保存，新版待验证。以下分别记录 Spec Kit 前置检查、代码测试、生产回执和用户验收。

## 规格阶段

- 11:19 首次核对 008 总规格、任务、方案、主题、短局和身份分项。此时无源码变更。运行 `specify --version` 为 0.10.2，`specify workflow info speckit` 显示已安装，`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回本目录与 tasks.md。

- 11:21–11:23 主站短局离开测试先复现失败（20 过、1 失败）。在主站接入显式短局状态并保留原版离开守卫后，`node --experimental-strip-types --test tests/hub-theme.test.mjs tests/storage-panel.test.mjs` 40/40，本机日志 outputs/v6/short-integrate.tap。原版冷启动的浏览器用例改从短局点击「进入原版」后截住加载；浏览器回归待集成。

- 11:26–11:27 本地 Vinext 运行 `python -X utf8 scripts/verify-short-rounds.py http://127.0.0.1:5173 starfall-creature-isles` 退出 0。390×844、812×375、1440×960 下第一次触摸、暂停、静音、换肤不丢分和返回可用，390 另切换原版确认 iframe 和返回。
- 11:31 首轮分项。本地实测与限制分别见 [经典](themes.md)、[夜航](night.md)、[轨道](kinetic.md)、[暖居](cozy.md)、[星屿](short-games.md) 与 [授权](identity.md)。前两轮 tsc 曾在路由声明和轨道组件中报错，轨道修正后使用 pnpm typecheck 重生路由声明并通过。主控集成时再验。

## 集成

- 11:37–11:39 七款短局分支 3dd1e77、9e96cb7 及灯港和剧场分支 e85d946 已合并本地，八项入口已注册。目录、存档、日程的独立记录分别见 [目录](catalog.md)、[接口](backend.md)、[日程](assistant.md)。
- 11:38–11:39 `python -X utf8 scripts/render-tide.py` 由本机 Chrome 重录 Three.js《星鲸越塔》，核看第 63 帧鲸跃、星环和灯塔。新镜头已替换下载和回退素材，`python -X utf8 scripts/render-tide.py --check` 对 public 中含配乐的 MP4、GIF 与 WebP 全解码为 432、180、1 帧。仅渲染与解码结果，听感单列。
- 11:39 `node scripts/build-lantern.mjs` 构建并读回抖音和快手开发包。两者广告关闭，ZIP 分别 881724 和 881456 字节。非平台提审，见 [平台](studio-platform.md)。

- 11:40–11:41 整合分支首轮（首套四主题实现、原合集）。`pnpm exec tsc --noEmit --pretty false --incremental false` 成功。以 http://127.0.0.1:5173 运行 `scripts/verify-short-rounds.py`，八款各 390、812、1440 宽，全 24 项通过，390 另验原版。运行 `scripts/verify-spaces.py` 通过三宽四主题导航、剧场灯港、四宽合集、原版冷启动及无 WebGL 视频。见本地 outputs/v6/dev-short.log、dev-spaces.log。第二轮界面、剧场、合集与新增光蝶单独重验。
- [授权复核](qa-identity.md) 对受控登录响应、真实代理、SQLite 与导出链路联调，真实外部授权未实测。

- 11:42–11:44 合入 [经典](ui-classic.md) a8b83df、[夜航](ui-night-harbor.md) 6c48ecd、[轨道](ui-kinetic.md) fcb7ecd、[暖居](ui-cozy.md) 5844bfe。运行 `python -X utf8 scripts/verify-theme-layouts.py http://127.0.0.1:5173`，四套 × 1440、390、375、320、812 五宽，20/20 组合通过。各拍首页和三个空间。查看四张 390 宽首页，确认工作台索引、夜景海报、亮色圆环、全屏海岛均为不同布局。同期八款短局和四组主题专项 Node 合计 58/58 通过。后续加光蝶后重验。
- 11:44 合入 f303a35。合集 13 款见[逐款规格](arcade-integration.md)和[逐款实测](arcade-test-record.md)，含旧档星级、接力及重试。主控整站回归另列。
- 11:45 短局二次实玩复现推旗终步穿透到重玩按钮，详见[宿主](short-games.md)。已针对画布的合成点击调整，复验见分组记录。

## 第二轮集成及回归

- 11:45–11:48 [四款 A](qa-rounds-a.md)、[四款 B](qa-rounds-b.md)。`scripts/verify-rounds-a.py` 和 `scripts/verify-rounds-b.py` 默认触控及 `--desktop` 鼠标均通过，覆盖 8 款 × 2 类浏览器操作、结算和重玩。推旗同棋盘终步已不再自动重开，拖船追加六次复测。声音按分组验证振荡器调度和音频采样，未做真人听感判断。
- 11:49–11:51 [光蝶](bloom-art.md) 7632767 与[鲸跃](studio-art.md) 7d0111e 已合入。主机重新运行 `scripts/render-tide.py`，覆盖旧录制。新版第 63 帧已查看，鲸体和鳍有明暗层次，尾部水光与月光可见。public 中的三件资源重新通过 `--check`，432 帧含配乐、180 帧、单帧。用 `scripts/verify-bloom.py --cover` 从实时场景导出海报。`scripts/verify-bloom.py` 浏览器验证 1440、390、320、812 四宽触摸散开、重聚、分享、全屏、播放和返回，另以 375 宽模拟 WebGL 不可用，均成功。核看 390 画面与旋涡截图。未测实机性能。
- 11:49–11:51 `pnpm typecheck` 通过。`scripts/verify-theme-layouts.py` 二次运行 20/20 通过。动效操作见[桌面动效](qa-motion.md)。`scripts/verify-spaces.py` 通过 3 宽 × 4 主题导航、鲸跃、配乐、灯港、分享、合集 4 档 iframe、原版冷启动与 WebGL 降级。此后将手机封面的鲸跃提示缩短，避免单字换行。
- 11:49 日历账号变动时重置展示、异步返回核对请求号与所有者。临时 Chrome 用例 `outputs/v6/calendar-ui.py` 退出 0，登录 375 和 1440、匿名 375。日历、主题和光蝶组件定向 ESLint 成功。此前独立记录保留作对照。
- 11:51 Windows 运行 `node --experimental-strip-types --test --test-concurrency=3`，扫描 lib、modules、tests 下全部 test.mjs。902 项中通过 900。asset-pack.test.mjs:250 为创建分片符号链接时系统 EPERM，连带父测试共两项，见 outputs/v6/windows.tap。

- 11:51–11:52 WSL Ubuntu 22.04、Node 22.14.0，沿用测试环境 `bash work/arcade-v5/linux.sh --run`，收集 127 份文件，902 通过、0 失败、0 跳过。临时个人存储与软链接测试使用隔离目录。详见本机 outputs/v6/linux.log。与 Windows 复核相同两项在 Linux 可执行。
- 11:52 对 422b2dc 后变更及新增的 JS、TS 和 TSX 文件运行 `pnpm exec eslint`，124 文件，退出 0，0 错误、12 条警告。涉及图片元素、Hooks 依赖及合集两处未使用表达式或变量。全仓历史 ESLint 本轮未重跑。变更检查日志为 outputs/v6/changed.json。V6 最后一处首页文案缩短后的发布构建和网页测试另记。

- 11:52–11:55 顺序执行 `pnpm build:vercel`、`pnpm build`，均退出 0。启动本地生产 Next 服务 3287，以 `scripts/verify-spaces.py` 和 `scripts/verify-short-rounds.py` 复测最终文案版，均退出 0。光蝶首次运行在 320 宽遇到加载中存在两处候选 DOM，原断言提前取值失败。调整为等到预期状态有且只有一处，并复核画布容器总数为一。复跑 `scripts/verify-bloom.py` 通过 4 宽和 375 回退。见本地 outputs/v6/next2-bloom.log。预发布代码检查、线上回执和用户实际验收分别记载。
