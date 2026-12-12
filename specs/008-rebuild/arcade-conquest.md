# T309 数字群岛 · 008 / AC06

2026-12-12，codex/v6-arcade。已运行 specify --version（0.10.2）和 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 命中 008-rebuild/tasks.md。依照宪章和 spec、plan、tasks、checklist 模板。

## 两遍走查与故事
- US1 P1 首次打开看清目标，单指点三座岛凑数，沿海图看见每一步和可撤销位置。第一遍查 app.mjs → arcade.mjs → games/conquest.mjs → BaseGame，旧版实时增长、派兵与升级要求连续操作，改为逐步心算。
- US2 P1 旧玩家从接力或普通局回来，成绩各自保留。第二遍查 relay.mjs、terrain.mjs、sound.mjs、collection.mjs、hub-storage.js、legacy-import.ts 与 arcade-v5。接力原任务点两座小数字岛使三岛归蓝，测试读 nodes[].owner。保留主机真实存档和图鉴。

## 1 状态归属
Conquest 持有海域、节点与访问顺序。总数由访问顺序计算。宿主负责时钟、暂停、声音、重开和 pocket-arcade-v1.records.conquest，接力分开记分。无新增存储、接口、日志和迁移。

## 2 输入与输出
960×620 画布，单指点不重复的岛，三座之和等于目标即进入下一海域。第一关选正数，后续引入负数和更高目标。未满三座可撤回。宿主 controls / hud / choices / finish、程序绘制海岛和船、原有音效和配乐。接力仅点两座低值岛。

## 3 文件与计划
- [x] C01 走查接口、检查 Spec Kit、先写分项规格。
- [x] C02 US1 在 public/apps/pocket-arcade-ten/games/conquest.mjs 内完成航线、引导、胜负、音画。
- [x] C03 US1–2 在 tests/arcade-conquest.test.mjs 验证并回填本记录。入口说明与浏览器联验由主控负责。

## 4 删除项
删除旧实时对手、自动增兵、升级、比例开关和按下松开双重派兵。保留具名导出、原 ID、接力状态及宿主读取路径。

## 5 验收
首关 2+3+4 未达 12 时一次结算，2+3+7 可通过。逐关实点三次完成，选择过渡后分数保留。撤回、重试、空白、重复、冻结、取消不多记分。旧测试原坐标达标。

## 6 失败分支
空白与重复岛不消耗步数，越界松开和取消不触发选岛。结算后忽略输入，失败展示当前算式与目标，再试从头。减弱动效时保留已选岛标识。无自动倒计时，失焦由宿主暂停。Windows 写后 UTF-8 复核。

## 专项记录

2026-12-12 11:33 北京时间，Node 22.14.0 执行 `node --experimental-strip-types --test tests/arcade-conquest.test.mjs tests/arcade-v5.test.mjs`，11/11 通过。分项 4 项覆盖误触与撤回、失败后重开、三关选岛通关、接力隔离。既有回归 7 项含原坐标接力和旧档读取。三份文件均用 UTF-8 回读。桌面浏览器、触屏、实际声音和旧档联验交主控，手机实机与用户体验待验。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
