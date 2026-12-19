# T62D · 西李庄村至口头镇高程格网

2026-12-20 北京时间。承接 [三维乡土地图 G1](village-atlas.md)，与 [土地覆盖](village-cover.md)、[建筑轮廓](village-buildings.md)共用米制坐标。检查结果记在 [测试记录](village-terrain-test.md)。

## 方案与来源

1. 复核 `roads.json.origin`、`scripts/build-xilizhuang-map.py`、原始地名点、覆盖图和城市地图接口。地图从同一路网导览，建筑和道路使用共同的高程网格。地形格点包含边界，地表分类取像素中心。场景按三角网进行贴地，避免道路在曲面上下漂浮。前端、错误恢复和图层入口由主控实现。
2. 复查原始文件第一幅 GeoTIFF 元数据、块表、浮点压缩方式、地理参考和公开许可。裁剪时读取 `work/v7/geo/height-first` 与 `height-5` 这两段既有只读字节，独立核验长度与 SHA-256。提供通过相同公开链接按范围获取的构建方式。标准 Python 解码，不安装依赖。地形数据在构建阶段一次生成，运行期使用站内静态文件，沿用既有存档和账号边界。没有隐式下载的用户数据、坐标或身份字段。
3. 采用 [Copernicus DEM GLO-30 产品说明](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)、[DOI](https://doi.org/10.5270/ESA-c5d3d65)、[AWS 登记](https://registry.opendata.aws/copernicus-dem/)与 [N38 E114 的公开 COG](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N38_00_E114_00_DEM/Copernicus_DSM_COG_10_N38_00_E114_00_DEM.tif)。使用地表模型，含树木、建筑和人工处理的部分水面。垂直参考为 EGM2008，分米编码表示存储步长。现场裸地、精确建筑高度、河流水位和通行需另核。
4. 按 [WorldDEM-30 使用许可](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=23)，在数据说明中记录来源、改动、英文加工署名和责任声明。地形许可独立于 OSM 及 ESA WorldCover，三维资料入口应可到达该说明。

## 输入、转换及输出

- 原文件头 [0, 8192) 字节。首幅 3600 × 3600，EPSG:4326，PixelIsPoint，第一点东经 114°、北纬 39°。经纬间隔 1/3600°。首幅 4 × 4 分块，索引 5 的起始行、列均为 1024，长度 2,695,084，字节范围 [24,255,724, 26,950,808)。解 DEFLATE、逐行还原浮点预测器 3 的水平差分，再将四个字节平面还原为 Float32。
- 对格点 x = −3900 + 30c，z = −8400 + 30r，列 c 和行 r 均为 0 至 400。X 向东，Z 向南。使用原点 [114.3404406, 38.5955602]。原始列坐标 (lon₀ + x/(111320 × cos(lat₀)) − 114) × 3600，原始行坐标 (39 − lat₀ + z/111320) × 3600，cos 使用弧度。四邻点按双线性权重取值，最后四舍五入到分米。禁止加入半像元、平滑、抬高或归零。
- 输出 `terrain.bin` 共 321,626 字节。头部 24 字节为小端 `<4shhHHHHII`，依次是 XKT1、−3900、−8400、401、401、30、10、路网经度与纬度各乘 10⁷ 取整。正文按北到南、每行从西到东依次存储 160,801 个 uint16 小端分米值。读取位置为 24 + 2 × (401r + c)，取值除以 10 得米数。超过格网的点由调用方明确处理。
- 只新增 `public/apps/xilizhuang-koutou/data/{terrain.bin,TERRAIN.txt}`、`scripts/build-xilizhuang-terrain.py`、`tests/hometown-terrain.test.mjs`、本页与测试记录。无旧档迁移或删除。遇到文件截断、错误 SHA、错误空间约定、缺少邻点、非有限或超范围高程应停止生成，保留原数据。

## 验收清单

- [x] D1 检查来源、官方署名与责任声明、块表、分辨率、原点和地形格点范围。
- [x] D2 两种计算路径验证物理高程、四角、村镇、水库与完整 401 × 401 数据。网络和本地输入可复算。
- [x] D3 Node 独立解析二进制文件，检查头、顺序、单位、极值、代表格点和字节摘要。
- [x] D4 核实截短与损坏等错误不会覆盖现有文件。复核专项 ESLint、UTF-8 和差异，单列场景和实地待核项。
