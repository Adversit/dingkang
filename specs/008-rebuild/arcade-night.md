# T305 · 月蚀幸存者

2026-12-12，北京时间。codex/v6-arcade，Spec Kit 0.10.2。check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 指向 008-rebuild/tasks.md，依照 spec、plan、tasks、checklist 组织。

## US1 P1 · 一指拾星与生存

首帧显示四颗金星与夜影。点一颗星即可前往，也可拖动改道。玩家自行决定收集顺序，用新星冻住迫近的夜影。45 秒内点亮三幅星座共十二颗星即可获胜。

## 两遍走查

1. 卡片、推荐与预览走 app.mjs → survival.mjs → games/night.mjs。原作开场即计时，长地图游走、局内升级、击败首领需至少 150 秒，手机首步不明确。保留夜色、法师、拾星和新星。
2. relay.mjs 的 Courier 继承 Night，覆写 info、update 和 draw，依赖 p、pointer 与父类绘制。复查 core.mjs、terrain.mjs、sound.mjs、collection.mjs、hub-storage.js、legacy-import.ts 和 arcade-v5.test.mjs，进度仍由宿主通过 pocket-arcade-v1 的 records.night 汇总。保留原存档键，沿用原导入、导出、桥接与版本控制，无新增服务、日志或迁移。

## 1 · 状态归属
Night 独占坐标、星座、倒计时、生命和冰冻。宿主独占暂停、结算存储、重试及声音，接力覆盖普通局逻辑。

## 2 · 输入与输出
沿用 960×620 画布、onPointer、方向键、空格和 pulse。首次有效触摸或移动启动，按秒更新。切换星座时补满一次新星，每次冻结 3 秒。通过 hud、controls、sound、finish 回传，不自建时钟或音频。

## 3 · 联动文件
仅 games/night.mjs、tests/arcade-night.test.mjs 与本规格。注册和入口由主控同步。

## 4 · 替换
移除原野外相机、自动攻击、升级弹窗和首领计时，改为同屏三幅星图、追踪夜影、单指引导和限次冰冻。保留接力五枚月印与角色图集。

## 5 · 验收与任务
- [x] N1 两遍走查及 Spec Kit 入口核验。
- [x] N2 首帧静止，触摸到达星位，冻结限制有效，三幅星图可解，超时或耗尽生命只结算一次，重开复位。
- [x] N3 Node 专项与接力回归，记录实际结果。浏览器由主控联验。

## 6 · 异常
忽略越界首按、空操作及结束后输入，取消后停止追踪。暂停与后台停表由宿主负责。减少动态时保留轮廓和提示。接力不显示普通局星座与计时。

## 证据

- 11:31 先执行 node --experimental-strip-types --test tests/arcade-night.test.mjs，原类 0/4，四项新规则尚未实现。
- 11:32 执行 node --experimental-strip-types --test tests/arcade-night.test.mjs tests/arcade-v5.test.mjs，专项 4/4 与合集回归 7/7。覆盖首点前停表、点按寻路、拖动取消、冻结与充能、三幅星图正常过关、生命耗尽、时间耗尽、重开及原接力十二站。
- Node 直接创建 Night，点击 (225,160) 后每帧 update(.04) 至结束。第 505 帧收集 1 颗、生命归零，逻辑时长 20.20 秒。三文件显式 UTF-8 回读一致。
- 桌面、触屏、音频播放、真实旧档、用户验收均由主控另记。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
