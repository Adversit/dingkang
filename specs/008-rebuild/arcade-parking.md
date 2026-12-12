# T312 · 泊车解围

2026-12-12 · codex/v6-arcade。specify --version 返回 0.10.2。已执行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，定位 008-rebuild/tasks.md。按 spec、plan、tasks、checklist 组织。

## 用户场景与两遍走查

US1 P1 首次玩家单指选车，点路面箭头或拖动车辆，让 1 号红车驶出。US2 P1 后三关需先把指定车辆停在带号码的金色车位，再让红车到出口。
第一遍查 app.mjs 的卡片、648 宽取景与键盘入口，parking.mjs 的 slide、parkingHint、load、动作和绘制。原来松手超距后整次无效，后三关靠随机移动。
第二遍查 puzzle.mjs 的 undo、assist、关卡册、星级与去重，collection.mjs、legacy-import.ts、hub-storage.js 的记录边界、relay.mjs 及 arcade-v5 的单格解法和接力。保留公开类名、函数和六关结构。

## 1 权威状态
Parking.cars 保存车辆坐标和当前关的目标停车位。闸门由目标车位置实时推导。Puzzle 继续管理历史、星级和 pocket-puzzle-Parking，接力只读本局。

## 2 输入输出
点车后显示沿轴可达的落点，点击箭头多格直达，拖动吸附至最后合法格。关卡 4–6 的指定车对齐金色编号车位后才可出闸，第六关需两辆。键盘、求解、辅助、手动共用 slide 阻挡与开闸条件。提示音、状态、移动记录和单次结算经宿主。

## 3 联动文件
仅 games/parking.mjs、tests/arcade-parking.test.mjs 和本文。联动宿主与 Puzzle 由协调人负责。

## 4 删除项
去除重复随机改位的后半程和只在松手时尝试完整距离的操作，保留前半程、接力入口与旧导出。

## 5 任务和独立验收
- [x] P1 入口、接口、共享测试与持久化走查。
- [x] P2 US1 合法点选、长拖、越界、取消和撤销可复现，首次有效操作反馈。
- [x] P3 US2 六关可解，指定车移走时闸门关闭，辅助与手动规则相同，接力过关。
- [x] P4 UTF-8 读回、专项 Node 与回归记录，桌面及手机交主控联验。

## 6 失败分支
越界、碰撞、短按和取消不额外扣步。离开车位后重新锁闸。关卡册重开清理拖动状态。接力保留首关与原判定。旧档和失败写入提示沿用共享组件。

## 验收记录 · 北京时间 2026-12-12 11:35

首个专项用例在实现前因缺少 gateOpen 导出按预期失败。最终运行 node --experimental-strip-types --test tests/arcade-parking.test.mjs tests/arcade-v5.test.mjs，11/11 通过，含本款 4 项及合集 7 项。覆盖六关完整点按路径、辅助通关、双金位开关、拖动取消与越界吸附、碰撞、撤销、原键读写、提示后两星、保留其他关成绩和 12 站接力。改动文件均已 UTF-8 读回。

首关点击 (445,217) 后点 (445,147)，2 号车上移一格。浏览器桌面与模拟触屏、暂停、退出及宿主音频交集成验证。手机实机和用户验收待确认。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
