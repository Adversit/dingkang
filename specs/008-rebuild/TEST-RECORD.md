# 008 · 验收记录

2026-12-12 北京时间。V6 起始代码为 422b2dc。上版通过项按 007 保存，新版待验证。以下分别记录 Spec Kit 前置检查、代码测试、生产回执和用户验收。

## 规格阶段

- 11:19 首次核对 008 总规格、任务、方案、主题、短局和身份分项。此时无源码变更。运行 `specify --version` 为 0.10.2，`specify workflow info speckit` 显示已安装，`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回本目录与 tasks.md。

- 11:21–11:23 主站短局离开测试先复现失败（20 过、1 失败）。在主站接入显式短局状态并保留原版离开守卫后，`node --experimental-strip-types --test tests/hub-theme.test.mjs tests/storage-panel.test.mjs` 40/40，本机日志 outputs/v6/short-integrate.tap。原版冷启动的浏览器用例改从短局点击「进入原版」后截住加载；浏览器回归待集成。

- 11:26–11:27 本地 Vinext 运行 `python -X utf8 scripts/verify-short-rounds.py http://127.0.0.1:5173 starfall-creature-isles` 退出 0。390×844、812×375、1440×960 下第一次触摸、暂停、静音、换肤不丢分和返回可用，390 另切换原版确认 iframe 和返回。
- 11:31 首轮分项。本地实测与限制分别见 [经典](themes.md)、[夜航](night.md)、[轨道](kinetic.md)、[暖居](cozy.md)、[星屿](short-games.md) 与 [授权](identity.md)。前两轮 tsc 曾在路由声明和轨道组件中报错，轨道修正后使用 pnpm typecheck 重生路由声明并通过。主控集成时再验。
