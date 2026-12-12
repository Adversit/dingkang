# 008 · T302 冰原萝卜堡

2026-12-12，北京时间。codex/v6-arcade。Spec Kit 0.10.2，check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 指向 008-rebuild。沿用 spec、plan、tasks、checklist 模板。

## 用户场景与两遍走查

US1 P1 玩家用一根手指点亮地基或快速布防，开波后选择前段截流或末端救场。US2 P1 失败后重开，接力仍是雪灯一笔连。
第一遍走查 app.mjs 注册、defense.mjs 重导出、games/carrot.mjs 的建塔、移动、碰撞与结算，检查 core.mjs、terrain.mjs 及声音调用。旧版开波之后几乎只需等候。
第二遍核对 relay.mjs 里 SnowTrail 的方法覆盖、tests/arcade-v5.test.mjs 的快速布防和接力契约、collection.mjs 数字成绩、hub-storage.js 和 legacy-import.ts 旧键。记录与导出继续由宿主处理，不增加日志、服务或迁移。

## 1 状态归属
Carrot 拥有金币、塔、来客、波次、单次冰阵和分数。宿主拥有暂停、声音、重新开局和 pocket-arcade-v1；接力拥有独立判定。

## 2 输入输出
单指按下地基建塔或选塔，按钮开始波次、布防、升级和出售。每波两处冰阵共享一次机会，路过敌人时点雪花会定住并伤害范围内的敌人，同时命中三只可得金币。空点不消耗。HUD、阵纹、音效和提示反映结果。八波成功或萝卜生命耗尽时发一次 finish。

## 3 联动文件
public/apps/pocket-arcade-ten/games/carrot.mjs、tests/arcade-carrot.test.mjs 和本文。入口提示由合集协调人更新。使用已有图集与自绘雪晶、冰面和路线。

## 4 替换清单
替换缓慢单速行进、纯被动守路和旧地基提示。保留原具名导出、快速布防两塔、八波与接力继承。

## 5 任务与验收
- [x] C01 两遍走查与接口确认。
- [x] C02 US1 接入冰阵、引导、雪晶和波次节奏。检查空点、三连、同波重复和换波重置。
- [x] C03 US2 核验快速布防、塔升级/出售、八波胜负、重开和接力。
- [x] C04 桌面和手机浏览器由协调人另记，实机与用户验收单列。

## 6 失败分支
未开波、空阵、用尽或冻结状态不扣资源。无效动作、资金不足和满级不改变塔。结束后输入不再记分，重开清空本局。减少动态时保留静态阵纹和计数。

## 测试记录

2026-12-12 11:28 北京时间，先执行 node --test tests/arcade-carrot.test.mjs，旧版冰阵和换波两项失败，另外两项通过。11:29 完成后执行下列命令，Node 22.14.0 共 6/6 通过。4 项本款规则、2 项旧快速布防和十二站接力。UTF-8 读回已核对。桌面、触屏、音乐听感、远端存档与用户验收未在本子任务核验。

~~~sh
node --experimental-strip-types --test --test-name-pattern='frost rings|undefended|auto builds|eight waves|relay variant|quick setup' tests/arcade-carrot.test.mjs tests/arcade-v5.test.mjs
~~~

本地另用 0.02 秒固定帧间隔经 action('wave') 连开两波，每波结束后才开下一波，未建塔时模拟局内时间 32.64 秒失守。采用自动布防且不升级时第七波失守。专项胜局通过快速布防、点击地基与升级完成八波。这些时间按模型步进计算，不包含用户操作等待。

## 集合联验补记

2026-12-12 11:42，桌面和模拟触摸的结算、重试、暂停、失焦、静音、退出与旧档验证见[逐款联验记录](arcade-test-record.md)。实机、听感、用户 review 和验收待确认。
