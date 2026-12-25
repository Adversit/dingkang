# 010 / US1 · 对照 Google Maps

## 场景与取舍

站在村头的人想看相同位置的屋顶和街巷。现有飞览已支持地名、拖动、任意里程、KML、高德搜索和双模型。选择在地图说明第一屏给出「当前画面 → 卫星图 / 地形图」，再给出能对准路口的选择器。免去另找位置的步骤。直接嵌入第二张底图会占去手机上的操作面、依赖第三方在线服务，并引入额外接口配置。对照页使用模型自身记录的中心。

## 契约

- 地理真值是 `public/apps/xilizhuang-koutou/data/roads.json`。以现有局部原点还原 WGS84，X 向东、Z 向南，坐标转换由 KML 生成器和网页共享。GLB 读取自带的 origin、center 及当前平移。当前位置指镜头中心，用户选路口后指精确的路网节点。手动平移后重开刷新。平面、三维均可用。
- 对照工具列出路线两端和所有连接至少三条路段的路网节点，按 `journey` 里程排序。选中后可原地跳至该点或跳出对照，保留原有进度条及路网全程入口。路口位置与地名点差异沿用原有说明。
- [Google Maps URLs 文档](https://developers.google.com/maps/documentation/urls/get-started) 的 map_action=map，center 为纬度、经度，basemap 为 satellite / terrain。打开新标签，仅传地图公开参数。链接无导航指令、用户信息或密钥。站内不请求 Google 图块、不转存或描绘 Google 影像。参见 [地理内容指引](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)。
- 触达文件：上述目录下 fair/geo-reference.mjs、geo-compare.mjs、geo-panel.mjs、geo.mjs、geo.css、compare.html、compare/view.mjs 和 view.css，scripts/build-hometown-earth.mjs，tests/hometown-reference.test.mjs，scripts/verify-hometown-reference.py。移除 KML 私有的逆投影实现。场景、账号、路线数据、存档、分享参数与原模型导出格式保持兼容。
- 无网络、地图在当地不可用或无道路信息时，站内浏览、原始资料、KML、高德外链保持可用。外部地图影像与道路层可能错位，游戏保留候选、非导航标记。模型读取失败不显示错误的链接。投影越界、非有限坐标由转换层明确拒绝。

## 后续对照

[点选街巷](pick-place.md) 可直接跳转所点位置。2026-12-26 北京时间 01:38 Google Maps 两地卫星图和 Google Earth 村边细节实际访问已记录，详见 [验收记录 T07F](TEST-RECORD.md)。

## 验收

- [x] 127 点逐个与已发布 KML 比对；村镇两端、17 个中途岔路、街巷移动后与所选模式准确。
- [x] 真实浏览器桌面与手机，进入、选点、回到全图、平移、关闭、三维与平面、双模型缩放和新标签请求参数。测试主动拦截第三方出站，单独说明在线实景核验状态。
- [x] 检查 KML 文件不变，地图、资料、退出、路途和小屏回归。
