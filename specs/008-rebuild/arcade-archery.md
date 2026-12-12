# 008 · T310 林间神射手 · 暮林风铃

2026-12-12，北京时间，codex/v6-arcade。使用 Spec Kit 0.10.2，已执行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，定位 008-rebuild/tasks.md。依照 spec、plan、tasks、checklist 模板组织。

## 用户场景和两遍走查

US1 P1 玩家单指点击高亮风铃，完成三段逐渐加快的四拍小曲。观察收拢的节奏圈，可选择保险地早敲，或等到合拍再得额外分。US2 P1 接力玩家依旧点完三只金铃即可过站。
第一遍检查 app.mjs、arcade.mjs、games/archery.mjs、core.mjs、terrain.mjs。保留 960×620、原注册名与首触即玩。第二遍检查 relay.mjs 的 Targets、tests/arcade-v5.test.mjs、sound.mjs、collection.mjs、hub-storage.js、legacy-import.ts。原接力派生类依赖已替换的运动计算，改由协调人将任务直接指向 Archery，原三铃条件延用。

## 1 状态归属

Archery 实例维护三只铃、目标、节拍时间、连击、命中、生命和结果。宿主持有暂停、音频、重玩与 pocket-arcade-v1.records.archery，接力仍用原计分，无新增存储、后台服务、日志、导出或迁移。

## 2 输入输出契约

点画布或按钮 0、1、2 敲对应铃。首拍固定中铃，首次有效敲击开始计时。正确得分并随机换到另一铃，越接近合拍奖励越高，错铃或超时失去一颗心并重试本拍。成功敲完 12 拍或三心耗尽调用 finish。接力输入点铃或 bell，保持 targets、ready、hits，完成时不冻结或回写普通局。Canvas 显示林间三色铜铃、符号、光圈与节拍进度，配乐走宿主 archery 旋律。

## 3 联动文件

本人负责 games/archery.mjs、tests/arcade-archery.test.mjs 与本文。协调人负责 app.mjs、relay.mjs 和 sound.mjs。保持静态 ES 模块、Canvas 及既有资产。

## 4 移除项

移除原五关抛物线计算、风向、技能与发射按钮。协调人同步移除旧 Targets 派生和旧提示。保留游戏 ID、类名和普通记录格式。

## 5 任务与验收

- [x] A1 两遍走查与分工确认。
- [x] A2 US1 首次等待、快敲和合拍差异、空白、超时、失败重试、末拍胜利和结算锁定。
- [x] A3 US2 接力三铃去重、辅助按钮、既有接力通过。
- [x] A4 桌面及触屏的暂停、失焦、静音、结算、重试、退出由宿主联验。真机与用户验收另计。

## 6 失败分支

空白和非按下事件不扣心。暂停冻结计时与输入，终局不再结算。关闭动效时高亮和合拍文字持续可读，静音仍可依视觉节拍完成。原存档由宿主保留。

## 专项记录 · 2026-12-12 北京时间

- 11:34 开发前执行 node --experimental-strip-types --test tests/arcade-archery.test.mjs，旧实现四项均失败。实现后专项 4/4，接力初验 6/7，旧 Targets.ring 仍依赖已移除的 origin。
- 11:35 协调人将接力入口切为 Archery 后，本分项执行 node --experimental-strip-types --test tests/arcade-archery.test.mjs tests/arcade-v5.test.mjs，合计 11/11 通过，包括 12 站实际操作、暂停冻结、三错重玩、合拍加分、三段 12 拍胜利、接力去重与单独计分。三份文件 UTF-8 写后读回。
- 首次敲中间星铃开始，连续点左铃 (200,310) 三次可直接触发失败。浏览器、音频、实机及用户验收单列。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
