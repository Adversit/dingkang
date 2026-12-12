# 游戏大厅、七款单人游戏与吉大校园漫游

本文于 2026-12-02 根据提交 `b169cf4` 的运行入口事后补录。目录共有八款游戏，其中七款使用统一账号存档，吉大校园漫游单独管理校园会话、房间和玩家状态。早期七款游戏的合并记录、校园建设记录、V1 门户改造和 V4 视觉改造各有对应时间与证据。[目录](../../../lib/hub/catalog.ts) · [七款游戏迁入记录](../../../docs/game-migration.md) · [V1 规格](../../001-frontend-workspace-v1/spec.md) · [V4 规格](../../002-kinetic-spatial-ux-v4/spec.md)

## 从大厅到存档

1. 首页、命令面板和游戏大厅共用模块 ID。大厅先从本地注册表构造可用列表，再读取 `GET /api/games`；加载失败仍可用本地目录启动游戏。服务端从同一注册表筛取 `category === 'games'`，返回入口、封面及 `capabilities`。大厅可按全部、多人、云存档和收藏筛选，启动回调交给门户，收藏属于工作空间偏好。[游戏大厅](../../../components/GameHall.tsx) · [目录 API](../../../app/api/games/route.ts) · [客户端契约](../../../lib/hub/games-client.ts) · [门户导航](../../../app/page.tsx)
2. 七款单人游戏继续用原有逻辑键读写。静态入口先装载带 `data-module` 的 `/hub-storage.js`，等待 `HubStorage.ready` 后启动游戏。桥接层加载当前账号与模块的状态，隔离本地缓存，合并待同步操作，处理离线、重连和版本冲突。云阙使用同一桥的 React 加载门，月下使用同源内层游戏文档。门户实际离开模块时等待存档刷新，取消离开或刷新失败时保留当前游戏。[桥接实现](../../../public/hub-storage.js) · [React 加载门](../../../components/ModuleStorageGate.tsx) · [同源 frame 查找和退出保护](../../../lib/hub/storage-panel.ts) · [存档面板](../../../components/HubStoragePanel.tsx)
3. 原接口 `/api/hub/state/{moduleId}` 和游戏接口 `/api/games/{gameId}/state` 对这七个 ID 读写同一份账号状态。GET 返回 `{values, revision, updatedAt}`，也支持 `?history=1` 与 `?revision=N`。PUT 接受 `{values, expectedRevision}`，`values` 为字符串键值。服务端确定账号，核对写入来源与可选账号防串写标头，版本冲突返回 409 和当前快照。单模块最多 200 个键，单值至多 512 KiB，总计至多 2 MiB。校园的能力描述为 `storage: "campus-multiplayer"`、`stateEndpoint: null`，走下文的专用 API。[游戏存档路由](../../../app/api/games/[gameId]/state/route.ts) · [原存档路由](../../../app/api/hub/state/[moduleId]/route.ts) · [存储与版本写入](../../../lib/hub/server.ts) · [可导入的模块清单](../../../lib/hub/state-modules.ts)

## 八个实际入口

下表的键是各游戏看到的原始存档键。原页面支持文件导出的范围单列，便于判断一份旧备份究竟包含哪些进度。

| 游戏及运行入口 | 玩法与运行链 | 进度、导入边界与历史规格 |
| --- | --- | --- |
| 吉大校园漫游 `jlu-campus` · [静态入口](../../../public/apps/jlu-campus/index.html) | 南、北校区地图、地点查询、校园导航、室内外漫游、同组玩家与聊天；另有独立[建设计划入口](../../../public/apps/jlu-campus/plan.html)。[场景控制](../../../public/apps/jlu-campus/app.js) | 浏览器保存本机偏好和本标签的校园会话。房间、位置、消息与举报由独立校园表管理。大厅提供校园 API 前缀，统一游戏旧档转换覆盖下列七款。[校园客户端](../../../public/apps/jlu-campus/network.js) · [历史规格](../../../docs/spec-plan-task/modules/jlu-campus.md) |
| 逐风奇旅 `cloudrush-runner` · [静态入口](../../../public/apps/cloudrush-runner/index.html) | 选择跑者、坐骑和宠物，在跑酷关卡收集金币并记录最佳距离，旅途及任务页读取同一玩家进度。[运行控制](../../../public/apps/cloudrush-runner/app.js) · [关卡](../../../public/apps/cloudrush-runner/course.js) · [引擎](../../../public/apps/cloudrush-runner/engine.js) | 主键 `cloudrush.save.v1`。原版迁移来源是原浏览器中的该键或其可识别原始 JSON。[历史规格](../../../docs/spec-plan-task/modules/cloudrush-runner.md) |
| 星屿同行 `starfall-creature-isles` · [静态入口](../../../public/apps/starfall-creature-isles/index.html) | 群岛探索、精灵捕捉、队伍编成、旅途导入导出。[游戏逻辑](../../../public/apps/starfall-creature-isles/game.mjs) · [世界视图](../../../public/apps/starfall-creature-isles/world-view.mjs) | 主键 `starfall-creature-isles-v1`，同前缀另存偏好、备份及损坏原文。原生 `starfall-journey.json` v1/v2 可迁入旅途；声音等独立偏好需另取原键。[存档与导出实现](../../../public/apps/starfall-creature-isles/app.mjs) · [历史规格](../../../docs/spec-plan-task/modules/starfall-creature-isles.md) |
| 口袋游乐场 `pocket-arcade-ten` · [静态入口](../../../public/apps/pocket-arcade-ten/index.html) | 当前选择器列出 13 项，涵盖塔防、生存、街机与解谜。其中“土豆武装部”从同一游戏文档跳到灰烬远征子入口。[选择器及跳转](../../../public/apps/pocket-arcade-ten/app.mjs) · [解谜](../../../public/apps/pocket-arcade-ten/puzzles.mjs) · [灰烬远征](../../../public/apps/pocket-arcade-ten/rogue/index.html) | 合集纪录 `pocket-arcade-v1`，远征 `pocket-ash-expedition-v1`、声音 `ash-audio`，三个解谜键为 `pocket-puzzle-WaterSort`、`pocket-puzzle-Parking`、`pocket-puzzle-Arrows`。远征文件仅包含该子游戏进度，其他项目用原键迁入。[历史规格](../../../docs/spec-plan-task/modules/pocket-arcade-ten.md) |
| YourWar · 你的战争 `yourwar-battle-forge` · [静态入口](../../../public/apps/yourwar-battle-forge/index.html) | 挑战和自由沙盘中选择阵营、兵种及阵型，部署后启动战斗模拟。[部署与操作](../../../public/apps/yourwar-battle-forge/game.mjs) · [战斗](../../../public/apps/yourwar-battle-forge/battle.mjs) | 三个阵型槽 `yourwar-plan-1/2/3`、声音 `yourwar-audio` 和可编辑现场 `yourwar-session-v1`。迁入阵型需保留原槽位键，匿名数组不能确定要覆盖的槽。[现场保存与校验](../../../public/apps/yourwar-battle-forge/session-save.mjs) · [历史规格](../../../docs/spec-plan-task/modules/yourwar-battle-forge.md) |
| 雾海来信 `mistbound-letters` · [静态入口](../../../public/apps/mistbound-letters/index.html) | 驾邮船航行、送信、收集资源和推进旅途结局。[游戏逻辑](../../../public/apps/mistbound-letters/game.js) | 主键 `mistbound-letters-v1` 与备份键 `mistbound-letters-backups-v1`。可读原生“导出旅途”及旧云 `{save, …}` 包装；同步、冲突和损坏主存档由适配器处理。[存档格式](../../../public/apps/mistbound-letters/save-format.js) · [存储适配器](../../../public/apps/mistbound-letters/cloud-save.js) · [历史规格](../../../docs/spec-plan-task/modules/mistbound-letters.md) |
| 月下问仙录 `moonlit-immortal-chronicle` · [门户路由](../../../app/m/moonlit-immortal-chronicle/page.tsx) | `/m/moonlit-immortal-chronicle` 经 [GameFrame](../../../modules/moonlit-immortal-chronicle/GameFrame.tsx) 装载[内层游戏文档](../../../public/apps/moonlit-immortal-chronicle/index.html)。境界修炼、宗门、奇遇和历程记录由[游戏脚本](../../../public/assets/moonlit-immortal-chronicle/game.js)管理。 | 主键 `moonlit-immortal-chronicle-v1`。兼容原浏览器状态及旧云 `{save, …}` 包装，门户退出时须能在内层同源 frame 找到存储桥。[历史规格](../../../docs/spec-plan-task/modules/moonlit-immortal-chronicle.md) |
| 云阙三国 `yunque-sanguo` · [门户路由](../../../app/m/yunque-sanguo/page.tsx) | `/m/yunque-sanguo` 挂载 React 游戏；招募武将、编成最多六人阵容、养成与关卡挑战。[游戏入口](../../../modules/yunque-sanguo/game/Game.tsx) · [战斗计算](../../../modules/yunque-sanguo/game/battle.ts) | `ModuleStorageGate` 就绪后读取 `yunque-sanguo-v2`。旧版迁移使用原键 JSON，按游戏数据形状校验。[状态模型](../../../modules/yunque-sanguo/game/state.ts) · [历史规格](../../../docs/spec-plan-task/modules/yunque-sanguo.md) |

## 校园地图、室内与多人服务

| 子功能 | 当前行为与边界 | 对应实现或资料 |
| --- | --- | --- |
| 地图与来源 | 前卫南、北区分别加载 OSM 地图快照，建筑及内院、道路、水域、边界、兴趣点支持绘制与碰撞。官方名称叠加只绑定到可确认的轮廓，缺坐标名称保留待核。 | [已发布地图和资料说明](../../../public/apps/jlu-campus/data/README.md) · [原始快照与转换](../../../docs/campus/map-source/README.md) · [官方校名核查](../../../docs/campus/official-data-review.md) · [服务端碰撞数据生成](../../../lib/campus/build-collision.mjs) |
| 漫游、地点与导航 | Canvas 引擎负责移动、场景绘制、昼夜与环境；场景控制接键盘、触屏、小地图、大地图、地点搜索与方向提示。导航 Worker 在游戏地图上寻路。天气可自动获取或手动模拟，游戏地图的线路并无校方实地通行认定。 | [引擎](../../../public/apps/jlu-campus/engine.js) · [页面与天气控制](../../../public/apps/jlu-campus/app.js) · [地点](../../../public/apps/jlu-campus/places.js) · [寻路](../../../public/apps/jlu-campus/navigation-worker.js) |
| 室内与交互 | 建筑入口、室内位置及返回室外锚点分别处理。日新楼有独立门位和布局，进入室内后地图和相机切换；NPC 有独立交互逻辑。多人快照携带室内 ID、布局修订与室内坐标。 | [布局](../../../public/apps/jlu-campus/interior-layout.js) · [室内美术](../../../public/apps/jlu-campus/interior-art.js) · [NPC](../../../public/apps/jlu-campus/npc.js) · [门位历史复核](../../../docs/campus/rixin-doors-2026-10-26.md) · [协议类型](../../../lib/campus/protocol.ts) |
| 身份、房间与实时同步 | `GET health`、`POST session` 提供健康信息和会话创建。后续接口校验校园 token。客户端将会话放在标签页的 `sessionStorage`，本机偏好放在 `localStorage`。可读改资料、列出或创建房间、加入及离开。协议上限为每房间 8 人；先尝试 WebSocket，可回落 HTTP 同步、传送和快照；服务端检查玩家归属、移动合法性及活跃状态。 | [真实客户端，默认前缀 /api/campus](../../../public/apps/jlu-campus/network.js) · [服务端处理器](../../../lib/campus/server.ts) · [原路由](../../../app/api/campus/[...path]/route.ts) · [大厅别名重写](../../../app/api/games/jlu-campus/[...path]/route.ts) |
| 消息及治理 | 区分同校区广场和当前房间频道。客户端可分页读取、发送、举报，发送者可删除自己的消息。服务端按会话和频道检查访问及消息操作，维护举报去重与请求限额。 | [服务端及路由分派](../../../lib/campus/server.ts) · [校园表定义](../../../lib/campus/schema.ts) · [建表](../../../drizzle/0001_keen_blazing_skull.sql) · [消息扩展](../../../drizzle/0002_stale_morph.sql) · [室内状态扩展](../../../drizzle/0003_white_silver_sable.sql) |

校园两个前缀共用同一处理器，资源与方法对应如下。GET 用于 `health`、`me`、`rooms`、`snapshot`、`messages` 及 `ws` 升级；POST 用于 `session`、`rooms`、`join`、`leave`、`sync`、`teleport`、`messages`、`messages/{id}/report`；PATCH `me` 修改资料；DELETE `messages/{id}` 删除本人消息。数据分别进入 `campus_sessions`、`campus_rooms`、`campus_players`、`campus_messages`、`campus_reports` 和 `campus_limits`。[协议分派与校验](../../../lib/campus/server.ts) · [表结构](../../../lib/campus/schema.ts)

## 历史迁移与可重复验收

- 七款单人游戏的转换器能处理已知原生格式、带键名的浏览器备份和部分旧云包装。导入只取游戏内容，旧账号、版本、待写操作各自留在原系统。多个账号缓存有歧义时需选明来源。门户先校验模块和容量，预览合并数据、固定目标版本，再顺序按版本导入；已完成的模块与冲突的模块单独反馈。[转换与各游戏识别条件](../../../lib/hub/legacy-import.ts) · [备份预览](../../../lib/hub/backup-preview.ts) · [导入路由](../../../app/api/hub/import/route.ts)
- 2026-10-23 迁移记录记载过星屿旧档经过实际导入、游戏回读和云同步。该记录的覆盖对象是该条路径；其他游戏、其他设备的旧进度需分别回读。校园的自有云迁移方案另述未来迁出方式。校园建设计划将北区精确资料补全标为暂停；已记录的两会话、门位和室内测试有独立版本范围，长期八人稳定性须另验。[迁移流程](../../../docs/migration-2026-10-23.md) · [校园迁移方案](../../../docs/campus/迁移方案.md) · [校园计划快照](../../../public/apps/jlu-campus/plan.json) · [校园验收矩阵](../../../docs/campus/验收矩阵.md)

### 本次核对记录

2026-12-02 北京时间，在 Windows 仓库根目录以 `node --experimental-strip-types --test` 分四组运行下列文件。所有计数均为本次命令输出。

| 执行文件 | 结果与证明范围 |
| --- | --- |
| [游戏 API](../../../tests/games-api.test.mjs)、[旧档转换](../../../tests/legacy-game-import.test.mjs)、[备份预览](../../../tests/backup-preview.test.mjs)、[存储桥](../../../tests/storage-bridge.test.mjs)、[存档面板](../../../tests/storage-panel.test.mjs) | 71 通过、0 失败。包括目录能力、同账号从两条路由读取同一份云阙存档、账号隔离，以及校园目录和健康路由。 |
| [校园引擎](../../../tests/campus-engine.test.mjs)、[几何](../../../tests/campus-geometry.test.mjs)、[室内](../../../tests/campus-interior.test.mjs)、[地图缓存](../../../tests/campus-map-cache.test.mjs)、[网络](../../../tests/campus-network.test.mjs)、[地点](../../../tests/campus-places.test.mjs)、[校园服务端](../../../tests/campus-server.test.mjs) | 85 通过、0 失败。涵盖本地引擎、地图与室内边界、协议及服务端行为。线上延迟和长期容量有各自的实测条件。 |
| [雾海适配器](../../../modules/mistbound-letters/tests/hub-storage-adapter.test.mjs)、[YourWar 现场保存](../../../modules/yourwar-battle-forge/tests/session-save.test.mjs) | 21 通过、0 失败。覆盖两个适配面。 |
| [月下适配器](../../../modules/moonlit-immortal-chronicle/tests/storage-adapter.test.mjs) | 测试文件加载失败 1 项。脚本将 file URL 的 `pathname` 直接交给 Windows 文件读取，导致盘符重复，报 `ENOENT`；本轮未执行游戏行为断言。 |

八款游戏的逐项游玩、真实玩家迁档与线上多人回归本轮未执行。需要在线核验时，可分别运行[校园现场检查](../../../tests/campus-live.mjs)、[传输检查](../../../tests/campus-transport-live.mjs)及[室内检查](../../../tests/campus-interior-live.mjs)，并另记测试环境、账号范围及证据时间。既有 [API 记录](../../../docs/campus/live-api-verification.json)、[传输记录](../../../docs/campus/live-transport-verification.json)和[室内记录](../../../docs/campus/live-interior-verification.json)用于追溯历史。
