# 008 / AC06 · 弹珠遗迹

2026-12-12，在 codex/v6-arcade 验证 specify 0.10.2，check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 识别 008-rebuild 与 tasks.md。

## 场景与两轮走查

US1（P1）单指瞄准遗迹中的金色雷纹晶石，借墙反射，击碎它令整行共振。US2（P1）选择强化、守住底线，失败后直接重试。US3（P1）保留接力打碎四块晶石的挑战。

第一遍从 app.mjs 的 bricks 入口、坐标换算、按钮和帧循环查到 arcade.mjs 原类、core.mjs 的 BaseGame。旧瞄准线短、方向限幅和发射不同，随机生成与清扫都能留下空盘。
第二遍检查 relay.mjs 中 SparkBricks 覆写的 info、endRound、update 和固定九块布置，核对 arcade-v5.test.mjs、sound.mjs、terrain.mjs、collection.mjs、结算与重试。无新后端、历史、导出、迁移或日志字段。

## 1 状态来源

Bricks 持有本局砖块、弹珠、回合和得分。宿主持有暂停、音量、触摸捕获、结算与 pocket-arcade-v1 成绩。接力子类独立控制目标及换回合。

## 2 输入与输出

960×620 画布按下、移动、松开瞄准，shoot 发射，recall 提前结束。瞄准和实弹共享反射规则。绿色加号赠球，雷纹晶石破碎后整行普通砖受伤。第 5、9、13 回合选强化，完成 16 回合获胜。输出 HUD、音效和单次 finish({win,score,text})。

## 3 文件和计划

新增 public/apps/pocket-arcade-ten/games/bricks.mjs、tests/arcade-bricks.test.mjs 与本文。合集负责人将 arcade.mjs 改为重导出，负责共享音乐和浏览器联调。

## 4 替换项

移除旧随机空行、短直线、无用途强化字段和空盘死锁。保留接口、接力固定阵型、旧成绩和新局入口。

## 5 任务与验收

- [x] B01 [US1–3] 工具检查与两轮走查。
- [x] B02 [US1] 雷纹、加球、反射预览和首发引导，测试取消和重复输入。
- [x] B03 [US2] 召回、清扫、触底及十六回合结束，测试结果单次提交和新局重置。
- [x] B04 运行 Node 专项并记录。
- [x] B04a [US3] 合集接入后验证接力。
- [x] B05 合集联调逐端完成一局，检查暂停、静音、失焦、重开、退出及原档。

## 6 边界

取消手势、孤立抬手、冻结和结束时禁止发射。清扫后要有下一次可打目标。滞留弹珠到时收回。减少动态时保留预览、数字与图形提示，音乐随宿主开关。Windows 编辑后以 UTF-8 读回。

## 专项测试记录

2026-12-12 独立工作树运行 `node --test tests/arcade-bricks.test.mjs`，5 项通过，0 失败。固定随机种子 27，步长 0.02 秒，瞄准最低行并优先选雷纹，三次选伤害，完整 16 回合获胜。连续发射后立即召回，第 9 回合触底失败。另覆盖首发共振、取消和重复输入、单次加球、首颗回落定点、折线反射、清扫后继续、胜负锁定与重试重置。独立测试直接导入 games/bricks.mjs。

确认 arcade.mjs 已重导出后运行 `node --test --test-name-pattern="relay|station" tests/arcade-v5.test.mjs`，2 项通过，含 30 秒内接力控制通关。桌面和手机实操待合集负责人核验，用户验收未执行。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
