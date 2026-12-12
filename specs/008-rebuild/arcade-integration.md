# 008 · 口袋游乐场 13 款 · AC06 / T301–313

2026-12-12，基线 422b2dc，独立工作树 codex/v6-arcade。Spec Kit 0.10.2，已执行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，命中 008-rebuild/tasks.md。按 spec / plan / tasks / checklist 模板组织。沿用 008 主规格，合集单独接入。

## 用户场景与两遍走查

- US1 P1 玩家从卡片、推荐、图鉴或原有链接进入一款游戏，能立即看清首步和目标。单手触摸、暂停、静音、重试、退出各有可到达的操作。
- US2 P1 老玩家继续益智关卡、远征或接力，旧分数、星级和原有设置保持有效。重复结算不会多记分。
- 第一遍查 lib/hub/catalog.ts、index.html → HubStorage.ready → app.mjs 的注册、卡片、推荐、WebMCP、hash、按键和帧循环。十二款共享 BaseGame 与 Canvas，土豆武装部的普通局从 rogue/ 进入，接力才用 survival.Potato。现有卡片要先在说明弹窗重复确认，配乐只在两种速度间变化。
- 第二遍查 relay.mjs 的十二个任务、collection.mjs、rogue/data.mjs、puzzles.mjs、sound.mjs、public/hub-storage.js、lib/hub/{state-route,legacy-import,storage-panel}.ts、游戏状态路由、tests/{arcade-v5,game-refresh,storage-bridge,legacy-game-import}.test.mjs 及 scripts/verify-spaces.py。接力复用类和派生类，部分覆盖 info / draw / update；三款关卡以类名拼接存储键。游戏内无新增日志、后端、导出和迁移。battle.mp3 属资源分包，保持原件与分包不动。

## 1 · 状态归属

每款实例独占玩法、进度和胜负。app.mjs 拥有当前实例、入口、暂停、指针捕获、声音和接力时钟。relay.mjs 管理接力结算。collection.mjs 读取 pocket-arcade-v1、三款 pocket-puzzle-*、pocket-ash-expedition-v1，远征另用 ash-audio。访客沿用会话，账号由原桥接走版本校验和服务端身份。保持原存档结构和所有入口。

## 2 · 接口与流程

- 保留具名类与 constructor(ui)、onPointer(type,x,y)、action(id)、update(dt 秒)、draw(ctx)、hud / controls / choose / sound / finish。画布采用 960×620 逻辑坐标，窄屏居中裁掉益智两侧空白。有效单指在画面内开始，允许拖出后松开，取消、失焦和弹窗清除手势，暂停不补时。
- 卡片、图鉴与推荐直接进入可玩的游戏，提示随画面显示，链接和工具仍只预览。益智优先续关，关卡册可重选，重试回到当前关。开局和结束各记一次。接力使用 ui.relay，不写普通成绩和星级。远征独立存盘，导航先 flush。
- 按游戏 id 选择独立原创乐句、音色和速度，保留原经典音源和设置，暂停与离开停止活跃音源。每款的细项见同目录 arcade-<id>.md。

## 3 · 联动文件与分工

仅 public/apps/pocket-arcade-ten/ 内 app.mjs、index.html、style.css、sound.mjs、core.mjs、arcade.mjs、defense.mjs、survival.mjs、puzzles.mjs、games/、rogue/ 及必要接力适配。各游戏负责独立实现、规格与 tests/arcade-<id>.test.mjs。协调人负责共享宿主、重导出和 tests/arcade-integration.test.mjs，证据写入 arcade-*.md。技术栈继续使用静态 ES 模块、Canvas、Web Audio 和 Node，沿用现有依赖。

## 4 · 替换和删除

移除已迁出的旧类体和重复进口，保留旧导出路径供接力及历史测试使用。取消卡片强制先读弹窗、按键与按钮重复触发、切后台遗留手势、暂停重试强制回首关和所有游戏循环同一乐句的行为。保留接力变体、旧资源、素材署名、自动存档与真实远征。

## 5 · 验收与任务

- [x] A01 两遍走查，Spec Kit 入口与边界确认。
- [x] A02 [P] US1 T301–313 分批每款一位，独立规格先行。按玩法目标测一次有效输入、边界、反馈、结束和重试。
- [x] A03 US1 卡片直接到场景，首步和目标同步，按暂停、失焦、取消不误触或跳时，设置可静音。桌面、375 / 390 和横屏检查可操作区及溢出。
- [x] A04 US2 原接力 12 站实际控制过关，三款各 6 关可解可撤销，旧数字分数、星级及远征恢复，保留原 API 和存档键。
- [x] A05 专项 Node、UTF-8 回读、浏览器逐款记录。区分规则模拟、桌面、触屏模拟、实机及用户验收，仓库构建与集成发布交主控。

## 6 · 失败分支

无效 id 留在大厅。初始化失败显示重试。存档冲突或远征跳转前同步失败仍留在原页。无音频权限可继续游戏，经典资源沿用还原流程。短按、空白、多指、捕获取消、暂停、浏览器失焦、屏幕旋转、资源迟到、重复点击与连续重试不得额外扣步或开多条计时器。Windows 以 UTF-8 写入和复核。

### 复核补充 · 11:32

- 固定种子下动效偏好改变跑酷门序。core.mjs 的粒子与宿主震屏改用确定性几何采样，消除绘制和粒子对玩法随机流的影响。验收同种子、同输入、不同动效开关的门序、分数与结果一致。
- 新巡山首局使用已有 pocket-arcade-v1.records.potato 记录 plays、wins，图鉴与推荐合并两种玩法的探索状态，波次和最深远征只读 pocket-ash-expedition-v1。巡山不改变远征、接力及其设置，损坏的记录拒绝覆盖。验证短局尝试与通关数、图鉴和旧远征续玩。

## 交付索引 · 2026-12-12 11:42

[逐款浏览器证据及测试记录](arcade-test-record.md)。四个并发位含协调人一位，另三位按游戏分批补位，13 款由 13 位独立执行者交付。原有入口标识和存档键保持不变。接力独立计分，运行时仍有十二个任务。下表每行对应同名测试 tests/arcade-<id>.test.mjs。除巡山的 rogue/patrol.mjs 外，单款规则与绘制均在 games/<id>.mjs。

| 任务 | 规格 | 本局决策 |
| --- | --- | --- |
| T301 | [向阳花园](arcade-garden.md) | 按威胁换行，分配金蜂的产光、攻击和修复 |
| T302 | [冰原萝卜堡](arcade-carrot.md) | 两个冰阵共用一次机会，等敌人聚拢再冰封 |
| T303 | [最后一道线](arcade-frontline.md) | 对照符号，预判交叉轨道上的落点 |
| T304 | [土豆武装部](arcade-potato.md) | 12 步巡山，避虫收齐三颗星薯，保留营地和远征续玩 |
| T305 | [月蚀幸存者](arcade-night.md) | 每幅星图选一次冻结时机，45 秒内连成三幅星座 |
| T306 | [增幅冲冲队](arcade-runner.md) | 比较门的运算结果，连续选对可得护圈，首次选道或跳跃启表 |
| T307 | [合成哨塔](arcade-merge.md) | 留多塔联动加速，或合成清空目标列 |
| T308 | [弹珠遗迹](arcade-bricks.md) | 借反弹打雷纹，让整排晶石受损 |
| T309 | [数字群岛](arcade-conquest.md) | 三岛凑数，可撤回，后两片海域加入负数 |
| T310 | [林间神射手](arcade-archery.md) | 按光圈敲铃，换铃和合拍时机决定连击得分 |
| T311 | [流光调色局](arcade-watersort.md) | 每关一次共鸣，合并多瓶相同顶色 |
| T312 | [泊车解围](arcade-parking.md) | 点车再点可达格，后三关先对齐金色编号位 |
| T313 | [箭头出逃](arcade-arrows.md) | 先清障，再整队送走同向箭头 |

### 接入和验收

合并范围为 public/apps/pocket-arcade-ten 下的改动、tests/arcade-*.test.mjs 的新增文件和 specs/008-rebuild/arcade-*.md。工作树中预先复制的主规格与 .specify/feature.json 由主控保留自己的版本。现有 V5 测试未改。未提交、推送或发布。

建议代码 review 先查 app.mjs 的卡片直达、手势与暂停，再看 collection.mjs、games/puzzle.mjs、rogue/index.html 和 relay.mjs 的状态边界，随后按上表看单款。手验时从主站打开任意卡片，在手机上完成第一步，切到后台后继续，调至静音，结算后重玩；再检查旧星级、营地、远征续玩和接力记录。完整构建、线上回归、实机和用户签收留给主控记录。
