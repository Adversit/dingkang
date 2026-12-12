# T103 · 口头集接柿子

2026-12-12，AC06，参见 [短局接口](short-games.md)。Spec Kit 的 spec、plan、tasks、checklist 模板合并记录。

## 用户场景与两轮走查

US1（P1）赶集前在柿树下点按或拖动竹篮，12 趟内收满 8 个红柿子。US2（P1）左右键也可接果，输赢均可重玩或去原版看手记。

1. 核对 catalog 中的 xilizhuang-koutou、主站 iframe 及离开守卫、短局类型和星屿示例。主控将短局置于原版前。
2. 核对原游戏 index.html、game.mjs、hub-storage.js、storage-panel、legacy-import 和 games-api、storage-panel 测试。原有 xilizhuang-koutou.v1 存档经桥同步，立体时光手记走独立路径。新局不接入原版数据、导出、日志或迁移。

## 六项契约

1. 状态由 ShortRound 单实例持有，含竹篮、落果序列、时间、连击次数、计分、收成和结果。宿主管暂停、声音、重试和导航。
2. 输入为 360×420 逻辑坐标、左右键、秒和宿主随机数。输出为画面、进度、得分、结果、原创五声音阶旋律与和弦。12 趟逐渐加快，柿子和刺球分道。接柿子加 1，连击有分数奖励。接刺球少 1 个，最低 0。漏接或接刺球中断连击。
3. 新增 lib/short-games/xilizhuang-koutou.ts、tests/short-xilizhuang-koutou.test.mjs 与本文。注册和浏览器验证由主控承担。
4. 本分项无旧处理器需要删除。主控替换默认直接进入原版的路径，原版及手记、资源包和主站守卫保持。
5. AC1 首帧已有红柿和竹篮，点按、拖动、左右键能分别接果。AC2 固定种子可接满 8 个，最后一趟达标优先胜利，漏接和碰刺球可失败。AC3 结算冻结，新局清零。AC4 减少动态保留落果和即时反馈，绘制不推进规则。
6. 松开、取消、越界结束拖动，空操作不移动篮。跨帧按落地时间顺序逐趟判定。宿主失焦停表，离线和静音不依赖外部资源。

## 清单及验证

- [x] M01 已独立执行 `specify --version` 得到 0.10.2，`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 008-rebuild 和 tasks.md，走查并定义契约。
- [x] M02 [US1–2] 实现规则、音画、键盘与手势。
- [x] M03 [US1–2] 跑专项 Node 测试并核对 UTF-8。
- [ ] M04 主控集成后核对桌面、触屏、暂停、失焦、静音、重试、退出和原版旧档。实机及用户验收待办。

2026-12-12 11:32 北京时间，按离屏审查意见分离山体与房屋绘制，调整连击用语。复跑 `node --experimental-strip-types --test tests/short-xilizhuang-koutou.test.mjs`，4/4 通过。覆盖拖动连收 8 个、键盘末趟达标、减弱动态、手势释放与越界、刺球扣果、连续漏接、跨帧、结算冻结和新局。图层调整后浏览器表现待查。

### 本组复核 · 2026-12-12 北京时间 11:35

补绘瓦屋、摊位和缓移的云，减少动态时云保持静止。新增反向落果路线，点击两侧边缘也能接取，反复绘制不改变游戏。专项 5/5，复核首帧、接取反馈及刺球，白字与主色对比度为 6.72∶1。[联合验证记录](short-jlu-campus.md)含本款的定向类型检查、ESLint 和离屏 Canvas 检查。
