# T07D · 带到地球上看村镇

## 方案和交付对象

让熟悉家乡的人把村巷、屋顶、水库与公开影像放在一起看。原来的 Google Maps 对照链接适合看单个路口，KML 适合看一条线。把所有屋顶塞进原 KML 会改变旧文件的图层和下载用途。保留两者，在真实路线「对照村镇布局」和骑行「玩法与资料」的下载区单独提供一个可开关图层的 KMZ。另存文件供 Google Earth Pro 打开，支持 gx 的客户端另可播放沿线导览。Web 和移动客户端以实测为准。没有导入能力时仍可直接玩站内飞览。

文字草图：选位置 → 地图对照 → 卫星图 / 地形图 / Earth。对照村镇布局 → 村镇图层 KMZ / 路线 KML。解压展台后同目录也有两份原件。KMZ 首屏可看橙线、地名与路网，图层栏分开建筑估高、缺高度、待核对、村镇道路、水库和路线。导览经过村口、沿途路段、镇区，全程使用相对地面的视角。

## 两轮核对和契约

- 入口：fair/geo-panel.mjs、ride/panel.mjs → files.mjs 的 asset → 网站同源静态下载或本地展台的 Blob → KML/KMZ 客户端。保持地图、骑行、原 KML、分享码、沙盘、切换与存档行为。不会因为打开站内游戏就请求 Google，不收集位置或 GPS 文件。
- 数据：data/roads.json + footprints.json + footprints-extra.json 是唯一来源。复用 createWorld、journey、coordinates、checkBuildings、沙盘估高外形约束和现有 buildEarth 的路线图层。源坐标 X 向东、Z 向南，输出 WGS84 经度在前，纬度在后，外环转逆时针闭合。主层有估高且满足沙盘条件者按原估高相对地面拉伸，补层缺高只显示轮廓，压路、压水与窄小尖高另示。地名点与道路端点分列。年份、署名、许可、变换和不用于导航随 KMZ 交付。
- 路径：scripts/build-hometown-earth.mjs 提取公用图层，scripts/build-hometown-atlas.mjs 构造 doc.kml，Three.js 自带的 fflate 生成确定性压缩。scripts/build-hometown-kiosk.mjs 一次生成 data/atlas.kmz、嵌入展台、另存副本及校验。复用三条打包入口，.gitignore 忽略生成文件，vercel.json 声明附件名称。辅助说明 scripts/hometown-kiosk/START.txt。主站加载不到 KMZ 时仍可打开其他产品。无后台处理、隐私字段、迁移、用户记录和模型调用。
- 清理：原有 KML 转换中地名/路线和公用样式只留一份。删除“只有路线文件”的单一指引。无估高的展台示意厚度不传成真实高度。保持原 route.kml 的 4 个图层及其静态字节。
- 失败：数据版本不匹配、断边、未知坐标、缺清单来源、图层数量丢失、环或高度不合法时停止出包。压缩包不引用外部图块、模型、图标和脚本。Windows 和 Linux 的文本字节均与 Git LF 对齐。Google Earth 服务和硬件受限时，站内仍可用二维版与下载资料。原始手账、影片和用户身份完全不参与地图生成。

## 核对

- [x] G1 新 Node 测试对照道路 891 段、4,083 外环、分类、高度、角度与时间、坐标、非本人输入、来源、图层原件，原 KML 校验继续通过。
- [ ] G2 双构建、托管附件、在线与离线下载，地图资料区 320 / 390 / 桌面入口不横溢。对照网站下载、展台和包内原件。
- [x] G3 独立 XML/GIS 核对。客户端状态分列，见 [TEST-RECORD.md](TEST-RECORD.md)。网页本地打开未获取文件选择器，Pro 播放与实地仍待验。

## 参考

[Google KML 参考](https://developers.google.com/kml/documentation/kmlreference)、[相对高度](https://developers.google.com/kml/documentation/altitudemode)、[导览序列](https://developers.google.com/kml/documentation/touring)、[KMZ](https://developers.google.com/kml/documentation/kmzarchives)。Google 的影像只在其应用内用来目视对照，发出的文件使用本站公开数据。

### G3 · 复合面互操作

2026-12-26 00:55 初稿。GEOS 检查 4,083 个单面分别有效，估高组拼为单一 MultiPolygon 后有 6 对相交（outputs/v8/earth-proof/CHECK.md）。保留所有原点与估高。按输出坐标包围盒分组，在同一可切换文件夹下以互不相交的多面呈现，兼容按要素检查有效性的 GIS。新增自动断言每一组的包围盒不相交，独立 GDAL / GEOS 重读。
