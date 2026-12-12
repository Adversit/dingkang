# AC06 · T303 最后一道线

2026-12-12，codex/v6-arcade，Spec Kit 0.10.2。已运行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，定位 008-rebuild。沿用 spec、plan、tasks 与 checklist 模板。

## 场景与走查

US1 P1 玩家在霓虹城的三条光轨间移动机器人，识别指定符号并在底线接住对应的灯。US2 P1 老玩家继续接力中的星雨接灯。
第一遍查 app.mjs 的注册、开局、输入和结算，defense.mjs 的重导出及 games/frontline.mjs、core.mjs、terrain.mjs。原局的攻击和升级由时间驱动，首次交互前已推进。
第二遍查 relay.mjs 中 LanternCatch 的继承、宿主失焦与暂停、collection.mjs、hub-storage.js、legacy-import.ts、arcade-v5 和 legacy-game-import 测试。接力以 p.x / p.y 连续坐标接五盏灯，普通关卡分数写入 pocket-arcade-v1 的 records.frontline，保持原导入导出、账号校验、存储和历史接口。

## 1 · 权威状态

Frontline 持有本局轨道、目标、连对数、耐久和得分。BaseGame 统一触发结算，app 管理暂停、音乐、重试和存储，接力由原派生类独立计时和计分。

## 2 · 输入输出

画布 960×620，单指按下或拖动选轨，键盘方向或 A/D 换轨，按钮也可直达。首次选轨才启动。每轮两个不同形状的灯落下，依顶部目标接同形灯。守满 18 轮获胜，三次连对修一格，接错或漏接损失一格，耗尽失败。HUD、形状、高亮、提示音和结果由现有接口输出。配乐由宿主按 ID 选择。

## 3 · 文件与技术

本项编辑 public/apps/pocket-arcade-ten/games/frontline.mjs、tests/arcade-frontline.test.mjs 和本文。Canvas 2D 复用城市背景与项目角色，绘制独立导轨、灯牌和感应线。app.mjs 注册与提示由合集负责人同步。

## 4 · 移除

移除旧普通局自动射击、敌群、装备选择及补给字段，保留 Frontline 具名导出和接力连续横移。无新存储键、服务、日志、依赖或迁移。

## 5 · 任务与验收

- [x] F01 走查两遍、核对主规格与并行边界。
- [x] F02 US1 首帧等待、点按与拖动、逐轮判定、连对修复、错误耗尽、全程胜利、终局锁定和重开。
- [x] F03 US2 复核接力实际按键与坐标，保留原 30 秒预算。
- [x] F04 由主控联验桌面、触屏、静音、暂停、退出和旧档。

## 6 · 异常

无效按键、松开后的移动、取消不触发换轨。暂停及失焦由宿主停止推进、清除手势。降低动态时关闭装饰粒子，目标通过颜色与轮廓区分。末轮耐久耗尽先判失败。已结算实例不再次计分，重试新建实例。Windows 明确使用 UTF-8 写入和回读。

## 测试记录

2026-12-12 北京时间 11:31，node --experimental-strip-types --test tests/arcade-frontline.test.mjs 在旧实现上 4 项失败。11:32 运行 node --experimental-strip-types --test tests/arcade-frontline.test.mjs tests/arcade-v5.test.mjs，11/11 通过，其中本款 4 项、合集回归 7 项。首触选轨、取消、交叉线路、连对补耐久、胜负重试和接力连续移动均有断言。已逐文件 UTF-8 读回。

浏览器复查路径为点左轨并保持不动，约 14 秒内损失三格耐久，点再玩一次后回到 0/18、耐久 3、得分 0。第 7 轮起按虚线追踪交叉，末 6 轮连续交叉。该路径由主控联验，本记录未执行浏览器、实机、用户签收、构建或发布。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
