# T307 合成哨塔 · 雾海灯阵

2026-12-12 · 008-rebuild / AC06 · codex/v6-arcade · Spec Kit 0.10.2。已运行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，定位 008-rebuild 和 tasks.md。依照 spec、plan、tasks、checklist 模板与宪章编排。

## 用户场景与两遍走查

- US1 P1 初次玩家在高亮格间点两次，立刻看到升阶和本列雾团消散。之后可选择保留同列双塔加速，或把升阶留给最危险的列，守住八波。
- US2 P1 接力玩家仍能买两座塔、合成三级塔，回大厅保留原记录。
- 首遍核对 app.mjs 的 newGame、pointer、frame、finish 和 arcade.mjs 的合成。旧作自动开计时，点击空位只能移动，各塔攻击范围重叠，调换位置作用小。
- 次遍核对 core.mjs、collection.mjs、sound.mjs、relay.mjs、tests/arcade-v5.test.mjs。宿主统一保存 records.merge、声音偏好和接力成绩，管理重试、焦点和暂停。接力检查 turrets 中 lv 达到 3。局内无独立桥接、日志、导出或迁移。

## 1 状态来源

Merge 实例独占棋盘、金钱、核心、雾团、选中、波次、分数和计时。宿主沿用原存档和音乐，局内不建立音源和事件监听。

## 2 输入输出

BaseGame 子类接收 960 × 620 坐标和秒。点空格花 30 金币，选中后再点空格移动，再点同级合成并驱散目标列所有雾团。同列多塔提升点灯频率，优先照亮本列雾团，本列清空后照向邻列。独立绘制极光、冰湾和晶灯。首个有效操作开局，8 波结束并清空雾团即胜，核心耗尽即负。沿用 buy、sell、cell(index)、hud、controls、sound、finish({win, score, text})。

## 3 实施文件

新增 public/apps/pocket-arcade-ten/games/merge.mjs、tests/arcade-merge.test.mjs 与本文。主控负责 arcade.mjs 重导出及 app.mjs 说明与音乐。

## 4 旧逻辑移除

替换旧 Merge 类的半径判定、开场倒计时与小图标，维持原合成等级上限 6 和开局资源。接力沿用原判定。

## 5 任务与验收

- [x] M01 两遍走查与前置检查。
- [x] M02 US1 棋盘、引导、列选择、清雾、连灯加速与八波结算。
- [x] M03 US2 通过 buy、cell 和单指操作合成三级，复核不同等级、满级与不足金钱的处理。
- [x] M04 固定局面核对移动、清雾范围、胜负只报一次、新局复位与绘制无副作用。
- [x] M05 由集成方复核桌面、触屏整局，覆盖失焦、暂停、静音、重开、退出和旧档，另记构建、用户验收。

## 6 失败路径

越界、取消和无效购买不消耗资源，不同等级改选，满级塔不可再合成。结算后忽略操作。暂停和后台由宿主停止推进，减少动态时停用装饰运动。失败提示给出下一局的布阵建议。

## 专项测试记录 · 2026-12-12

在 codex/v6-arcade 运行 `node --experimental-strip-types --test tests/arcade-merge.test.mjs`，最终版 5/5 通过。覆盖首动计时、合成奖励仅作用于目标列、移动连灯、接力原操作序列、金币与满级、八波胜负互斥、重试初值及模拟画布重复绘制。用种子 923 每次推进 0.04 秒，共 2000 帧，首对合成后持续补塔可胜，放任单塔则败。三份文件均已 UTF-8 回读。未执行真实宿主交互、设备画面、声音、旧档读写和整仓构建。M05 交集成方记录。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
