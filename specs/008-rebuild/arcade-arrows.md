# 008 · T313 箭头出逃

2026-12-12，codex/v6-arcade。specify --version 0.10.2。check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 已定位 008-rebuild 和 tasks.md。按 spec、plan、tasks、checklist 模板与宪章组织。

## 场景与两遍走查

US1 P1 单手点亮外沿，把同向箭头排成长队，一步送出。US2 P1 从旧关卡继续、撤销、提示或玩接力。
第一遍查 app.mjs 的卡片、514 宽裁切、指针与键盘、puzzles.mjs 和 games/arrows.mjs。现有点击一次只能送走一枚，阻挡反馈缺少位置。
第二遍查 games/puzzle.mjs 的关卡册、评分与回退，core.mjs、sound.mjs 的动效和声音，relay.mjs 的 30 秒任务，collection.mjs、legacy-import.ts 与 arcade-v5。存档仍经现有桥接，后端、导出、日志和迁移均不变。

## 1 状态归属

Arrows 持有 board、history、moves 和反馈。Puzzle 继续按类名读写 pocket-puzzle-Arrows 的六关 moves 与 stars。接力不写关卡。

## 2 接口与规则

沿用 arrowClear、arrowLevel、Arrows、layout、navigate。触摸或按键选中畅通箭头后，逆向寻找同一行列中最近的存活箭头，同向则跟随，跨空格，遇异向停止。每队记一步。普通关卡用逐次选最长队伍的可行步数作为三星目标，提示推荐最长队。用金色轮廓引导首步，纸飞机箭形和轨迹区分方向，错误标出首个阻挡。

## 3 文件计划

仅修改 public/apps/pocket-arcade-ten/games/arrows.mjs、新增 tests/arcade-arrows.test.mjs 和本文。共享宿主与乐曲由协调人维护。

## 4 替换项

替换单枚移除、均匀小格、无位置的阻挡反馈与固定按格数评分。保留可解布局、接力、撤销和辅助入口。

## 5 任务与验收

- [x] A1 完成两遍检查与规格。
- [x] A2 US1 首关点左上角送走四枚，空格可跨，异向阻断，撤销恢复整队。误触与阻挡分别验证。
- [x] A3 US2 六关手动和辅助都能完成。验证键盘、重开、接力和旧档。
- [x] A4 Node 专项、旧回归及 UTF-8 复核。桌面和触屏另由主控联验。

## 6 异常分支

空白、已清、取消、冻结与结束后输入无操作。点受阻箭头记一次尝试并指明挡路位置。撤销清掉飞行残影，减少动态保留图形反馈，重开清空本局历史。

## 测试记录 · 2026-12-12 11:37 北京时间

- 实现前运行 node --experimental-strip-types --test tests/arcade-arrows.test.mjs，因尚未导出 convoy 失败。截断输出管道也产生 EPIPE。
- 实现后运行 node --experimental-strip-types --test tests/arcade-arrows.test.mjs tests/arcade-v5.test.mjs，首次 11/11，补充旧档后 12/12。专项 5 项与合集 7 项，覆盖单击整列、跨空格、异向阻挡、键盘、撤销、重开、接力、全部 6 关点按和辅助通关，目标分别为 10、19、20、21、21、18 步。旧档夹具中首关从 16 步改善到 10 步，保留三星，第二关未改。UTF-8 回读一致。
- 浏览器建议点首关左上角 (333,173)，确认四枚同时出逃。撤销一次后点 (529,173)，第二列首枚标红。浏览器由主控另记，真实手机和用户验收待确认。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
