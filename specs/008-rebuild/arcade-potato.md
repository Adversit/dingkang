# 008 T304 土豆武装部 · 星薯巡山

2026-12-12，codex/v6-arcade。按 spec、plan、tasks 和 checklist 模板整理，specify --version 为 0.10.2，已执行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，目标 008-rebuild。

## 用户情景与两遍走查

US1 P1 首访直接点相邻地块，规划 12 步内带三颗星薯回营的路线。US2 P1 老玩家可继续远征，短局和接力各自独立。
第一遍从大厅 app.mjs → rogue/index.html 等 HubStorage.ready → app.mjs 营地及 play=1 的 startRun，追到 engine.mjs 的远征状态。短局独立加载，避开旧时钟和事件。
第二遍核对 data.mjs 的 loadProfile、validateProfile、原地保存，collection.mjs 的 wave / stats，relay.mjs 的 Forager，legacy-import.ts 的六个键、storage-bridge、legacy-game-import、arcade-v5 与 backup-preview。远征仍由原生备份导出，短局无新增导出、日志、后端或迁移。

## 1 权威状态

五行五列的 Patrol 独占位置、剩余步数、星薯、虫与结果。远征存档 pocket-ash-expedition-v1 仍由原实现持有；ash-audio 只读。短局不更改原远征成绩、装备、进度与接力。

## 2 输入输出

play=1 无 run 时进入短局，有 run 时恢复原远征。直接访问营地沿用原入口，play=patrol 指向短局。点击或方向键走相邻一格，显示下一步巡逻的红虫和可行地块。红虫换位后撞到玩家或步数用尽即失败，收齐星薯到达营地优先胜利。重开给出可解变体。独立 SVG 绘制星薯、土豆旅人、甲虫、营地和石堆。共享 ArcadeSound 按首次手势解锁，失焦暂停，重试重新开始。

## 3 联动文件

rogue/index.html、app.mjs、patrol.mjs、patrol.css、tests/arcade-potato.test.mjs 与本文。原路由、引擎、存档协议和资源不变。

## 4 删除项

替换 play=1 无存档时自动创建远征的分支。短局不启动远征的自动存盘、画面时钟或事件。保留进行中的远征、营地、图鉴与接力所有原逻辑。

## 5 任务与验收

- [x] P1 两轮走查、Spec Kit 检查和方案。
- [x] P2 [US1] 针对全部变体验证存在可解路径、无效步无代价、甲虫碰撞、终局锁定、重试与步数耗尽。
- [x] P3 [US2] 入口分流与旧档恢复，原有接力检查。桌面和触屏、静音、失焦和实际退出交集成验证。
- [x] P4 UTF-8 回读，独立记录。

## 6 失败分支

越界、斜走、石堆与重复操作不扣步。暂停、失焦和隐藏期间禁止走棋，结算后不可再次前进。营地跳转先同步，失败留在原页面重试。关闭声音可继续，减少动态时停用过渡。不会用短局覆盖旧档。

## 专项证据 · 北京时间 2026-12-12 11:30

- node --experimental-strip-types --test tests/arcade-potato.test.mjs tests/arcade-v5.test.mjs 合计 11/11 通过，巡山 4 项、既有接力和旧档等 7 项。第一遍巡山 3/4，用于验证提前到营的测试路线误入虫格，搜索得到有一颗遗漏的有效路线，修正测试输入后重跑。三关可行路线分别用 8、12、10 步，第二关末步优先胜利。覆盖撞虫、无效移动、采集不重复、重开和脚力耗尽。
- node --check public/apps/pocket-arcade-ten/rogue/app.mjs 和 git diff --check -- public/apps/pocket-arcade-ten/rogue 通过，Git 提示 LF 工作副本后续会转 CRLF。所有变更 UTF-8 写入并回读。
- 浏览器走查建议：play=1 无 run 时点 data-cell 15 触发失败，再玩一次后依次点 21、22、17、12、7、2、3、4 完成首关。play=1 有 run 时检查旧波次。入口分流、旧远征实际恢复、声音、触屏、失焦与退出由主控记录，实机和用户验收待确认。巡山不改远征数据。联调补充：沿用合集 records.potato 记录首步和通关，图鉴合计探索次数，远征波数仍按原档读取。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
