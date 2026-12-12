# T306 增幅冲冲队 · 潮桥救援

2026-12-12 · 008-rebuild / AC06 · codex/v6-arcade。Spec Kit 0.10.2，check-prerequisites -Json -RequireTasks -IncludeTasks 定位到 008-rebuild，已读宪章与模板。

## 用户场景与两遍走查

- US1 P1 在海桥点选左右门，比较运算结果，单指上划跳过路障。连选三次更高人数的门可得一次护圈，带 60 人走完十门获胜。
- US2 P1 接力只要求 30 人，普通局允许失败后整局重开。
- 第一遍从 app.mjs 的 runner 到 arcade.mjs 的 Runner、core.mjs 的 BaseGame，核对 960×620 坐标、指针捕获、暂停、跳跃按钮、重试构造与结算。
- 第二遍检查 relay.mjs 的 tasks.runner、tests/arcade-v5.test.mjs 的 events/ops/army、collection.mjs 的旧分数读取、app.mjs 的 save 与 stop、terrain.mjs 的海面和 sound.mjs 的声音名。沿用现有身份、桥接和记录，无新增服务、日志、导出、迁移。

## 1. 状态归属

Runner 实例持有人数、门序、连对次数、护圈、跳跃冷却、当前车道、事件和分数。宿主负责时钟、音乐、暂停、重试、存档。接力独立计时结算。

## 2. 输入输出

点按或拖动选边，向上划或空格或按钮起跳，方向键或 A/D 可选道。update(dt) 以秒推进，draw(ctx) 只绘制。门使用整数加减与向下取整的乘法。人数封顶 220，任务中途归零或终点不足 60 触发一次失败。沿用 hud、controls、sound、finish({win,score,text})，接力读取 army。

## 3. 文件与计划

本规格、public/apps/pocket-arcade-ten/games/runner.mjs、tests/arcade-runner.test.mjs。主控负责 arcade.mjs 转出、入口和配乐。复用海面与现有角色图集，绘制双色桥面、选道标记、运算牌、浮环与路障。

## 4. 旧逻辑移除

主控移除原内联类。模块用点选即锁定车道替代按住才移动，取消以角色过渡位置决定碰撞的歧义。移除十门结束后的空跑，用最后障碍即时结算。

## 5. 任务与验收

- [x] R01 走查、规格与契约。
- [x] R02 US1 点选切换、上划起跳和冷却、连对三次得护圈并抵消一次碰撞。Node 验证。
- [x] R03 US2 旧接力在 30 秒内可过，普通局胜负各一次、重复输入无二次得分、重试清空。Node 验证。
- [x] R04 实机或浏览器检查画面、暂停、失焦、静音、重开、退出、存档。由合集联调跟踪。

## 6. 失败和边界

短划不跳，取消释放手势，冷却期不续跳。路障、门各判一次，跳跃中仍结算门。暂停由宿主停帧，减弱动态保留车道与护圈指示。无声音时靠画面显示判定。Windows 用 UTF-8 写入并读回。

## 项目专项测试记录

2026-12-12 11:26 北京时间。独立工作树运行 `node --experimental-strip-types --test tests/arcade-runner.test.mjs`，3/3 通过。测试直接导入新类，固定 20 ms 步进，接力模式按旧测试的加法策略在前 9 秒内达到 30 人。普通模式走完十门、失败、重试及 R02 的触控和碰撞断言通过。公共转出与接力宿主集成、浏览器与真机、原存档回读、音乐、构建和用户验收由主控另记，本次未验证。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
