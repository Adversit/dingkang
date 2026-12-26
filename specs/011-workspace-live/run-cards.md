# 011 · 口头纸牌主站自动对局

2026-12-26 12:12 北京时间。承接 [cards.md](cards.md) 与 [stops.md](stops.md)，复核 AGENTS.md、verify-corridor.py、关卡界面、corridor/main.mjs 和 shell.mjs。宿主完成五摊即记单局成绩，胜负均可盖印。

## 输入、输出与范围

仅交付 scripts/verify-trip-cards.py 和本记录。earn(page) 接收已在主站 iframe 内单人开局的同步 Playwright Page，完成一局并重开，返回沙盘，打开沿途游戏核对纸牌印，关闭弹窗，保持同页可继续操作。独立运行从 /?app=xilizhuang-koutou&map=cards 打开单人局，再从沙盘进入同屏双人。默认 Chrome 无头 390×844 触屏和减弱动态。--base 指定站点，--out 指定截图和明细位置。无旧逻辑待删。禁止脚本注入、修改游戏数据或读取未亮出的对方手牌。

## 验收计划

- [x] AC1 依公开摊位与当前玩家可见手牌选择，核算每张牌同花加 4 点、每摊分值、同点双得和五摊胜负。亮牌后才核对双方。
- [x] AC2 核对双人交替先手、交接遮牌、看牌对象与剩余张数。重开归零并重新发五张。
- [x] AC3 验证返回地址、三维沙盘、沿途游戏纸牌已盖印、弹窗关闭。不得依赖印章总数或清空其他印章。
- [x] AC4 运行真实入口和导入调用。加载超时、平面降级、分值或轮次错误、未盖印均报错，独立运行保留失败现场。记录命令、结果和未验证项。

## 结果 · 2026-12-26 北京时间 12:13

Chrome 无头模式，390×844 触控模拟，减弱动态，SwiftShader。通过主站公开入口操作页面，按当前手牌与剩余公开摊位枚举出牌顺序，优先把强牌分给高分摊。逐摊核算两家实际亮出的牌和分数。单人与双人均重开到五张牌、首摊和零分。双人交接时桌面无可见手牌，先手从东家开始逐摊交替。

1. `python -X utf8 scripts/verify-trip-cards.py` 单人 6∶6、双人 5∶5，均验证平局。截图和每摊明细在 outputs/v9/run-cards/。已查看 handoff.png、stamp.png、sandbox.png。
2. 加入三维建筑数大于零的断言后执行 `python -X utf8 scripts/verify-trip-cards.py --base http://127.0.0.1:49411 --out outputs/v9/run-cards/second`，单人 4∶5 电脑胜，双人 8∶3 东家胜。两次运行均返回主站 map=sandbox，纸牌显示「已盖印」。双人沿用单人所在页，核验已有印仍在。
3. 独立新页通过 `runpy.run_path('scripts/verify-trip-cards.py')['earn'](page)` 调用，单人 8∶6 胜。返回字典含 outcome、scores、rounds，原页保持沙盘可见。调用方随后再次点开沿途游戏成功。调用方负责传入支持 tap 的触控页面并管理浏览器生命周期。

本次未验证实机、生产站、其他游戏联跑和离线包。未修改产品代码、账户或存档。
