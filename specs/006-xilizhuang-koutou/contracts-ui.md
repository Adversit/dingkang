# 006 · 画布与交互接口

HTML 的 `#village-world` 和 `#route-map` 使用 CSS 像素坐标。背景与道路由游戏代码维护。美术模块 `art.mjs` 导出 `drawLandmark(ctx, options)` 与 `drawWalker(ctx, options)`。

- 地物 `kind` 为 tree、house、field、stall、sign、basket 或 well，`x/y` 指底部中心；`scale=1` 的参考尺寸为房屋 96×75、树 52×72。地物与角色获得 `reducedMotion`。时间 `time` 单位为秒。
- 人物 `facing` 使用 N、NE、E、SE、S、SW、W、NW。`phase` 由位移计算，范围为 0–2π，`action` 为 idle、walk、pickup、handover、receive 或 stamp；人物参考尺寸 32×42，锚点为双脚。
- 剧情使用 `data-panel="story"`，含 `data-game="story-title|story-text|choices|story-art"` 的独立节点。`story-art` 图片通过 `data-village`、`data-road`、`data-market` 指定各章插图。相册面板通过 `data-game="album"` 显示卡片及回看操作。
- 地图、相册、暂停与剧情面板按需互斥。游戏、输入与存档由同一局状态驱动。所有插图为原创叙事情境，路网与地标来自独立数据层。

## 往返立体手记与旧档

暂停页在同一标签打开立体手记。账号正常时先持久化当前位置并等待 `HubStorage.flush()`。写入失败时，暂停页显示服务端错误，保留旅程和重试入口。

访客及主动选择临时试玩的账号把本次旅程暂存在本标签的 `sessionStorage`。账号与访客各有自己的键。只有玩家从同源手记页直接返回、身份也相同时，才能消费这次快照。账号仍需选择“临时试玩”才会接回临时旅程。普通打开、换号或退出后重新进入都会清理该标签内过期的游戏中转快照。

当前地图版本的坐标须位于所记道路的可走范围，缺失道路或越界会进入旧档处理面板，原云档保留。地图版本确已变化时才根据存档锚点或邻近节点迁回可走位置。
