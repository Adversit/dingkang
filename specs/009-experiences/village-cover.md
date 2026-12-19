# T62C · 西李庄村至口头镇土地覆盖

2026-12-20 北京时间。承接 [009 AC05、AC06](spec.md)、[006 地名和路网](../006-xilizhuang-koutou/research.md) 与 [建筑数据](village-buildings.md)。本阶段提供一份可核查的分类栅格，场景绘制和资料入口由主控整合。结果见 [检查记录](village-cover-test.md)。

## 两轮核查与方案

1. `roads.json.origin` 为 [114.3404406, 38.5955602]。对照 `scripts/build-xilizhuang-map.py` 和 `specs/006-xilizhuang-koutou/audit-map.py`，以同一个西李庄村名点和米制局部投影对齐现有道路、建筑和水体。路网范围小于三维场景。前期的 ESA 小窗覆盖东经 114.33–114.40、北纬 38.58–38.62，无法覆盖新的 12 × 12 公里范围。按完整范围重取原始分块，禁用边缘延伸、随机补绘和颜色插值。
2. 复核原本的 `scene.mjs` 布景、静态数据署名、道路和建筑下载、测试及资源包清单。土地类别由 ESA 的 2021 年原始层确定，另存为同源独立数据，保持路网文件、建筑文件、游戏存档、服务和接口原样。无需用户位置、网络取图、账号或在线模型。独立构建只读取公开数据及现有路网原点，部署后浏览器只读站内 PNG。

## 数据和许可

- [ESA WorldCover 2021 v200](https://esa-worldcover.org/en/data-access) 的 Map 产品，采用 [AWS 上 N36E114 原始 COG](https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E114_Map.tif)、[论文数据集 DOI](https://doi.org/10.5281/zenodo.7254221) 和 [类别表](https://developers.google.com/earth-engine/datasets/catalog/ESA_WorldCover_v200)。2021 年的分类无法确定当前农作物、房屋轮廓、通行资格、地块权属或实时水位。建筑图层优先表达房屋几何，分类图用于地表材质和植被分布。
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 允许署名并注明改动后再分发。按 ESA 地图署名要求，在 `COVER.txt` 保留英文署名、地图来源、许可、裁剪和投影说明。场景资料入口应让用户能查看这份说明。

## 接口与范围

- 上游源固定为 EPSG:4326、PixelIsArea、左上角 [114, 39] 的 36000 × 36000 单波段 uint8，原始像元每边 1/12000 度。直接解出原始类别，忽略调色板和缩略图。读取全分辨率 GeoTIFF 元数据，核验文件长度、版本标识、字节范围和分块类型。失败时停止，保留已有结果。
- 目标边界为 x ∈ [−3900, 8100)，z ∈ [−8400, 3600)，x 向东、z 向南。输出左上像素中心 (−3895, −8395)，第 c 列第 r 行的坐标分别增加 10c 和 10r 米。经度为 lon₀ + x / (111320 × cos(lat₀))，纬度为 lat₀ − z / 111320，余弦使用弧度。对每个目标中心取包含该点的源像元，按原始像元边界向下取整，避免先把原始角度图当作米制图缩放。
- `cover.png` 为 1200 × 1200、8 位灰阶、无损、无调色板和颜色配置的 PNG。值就是 ESA 原始类别。场景取 `floor((x + 3900) / 10)` 列、`floor((z + 8400) / 10)` 行，原点在左上。越界应回报无数据。浏览器一比一读 R 通道，纹理直接采样时保留线性数字和最近邻，关闭色彩转换、平滑及 mipmap。禁止把分类值当高度或把 50 类绘成逐栋实测建筑。
- 限定文件为 `public/apps/xilizhuang-koutou/data/{cover.png,COVER.txt}`、`scripts/build-xilizhuang-cover.py`、`tests/hometown-cover.test.mjs`、本规格与测试记录。新增静态层，无旧接口或字段需要删除。既有审查小窗不参与构建。

## 验收清单

- [x] C1 核对官方署名、许可、来源、原点与左上、右下中心。源文件版本和字节范围异常时拒绝生成。
- [x] C2 从完整原始分块生成全部 1,440,000 个类别值。核对直方图、像元摘要、四角、村镇、水库和类别抽样。覆盖内不得出现缺测或未知类别。
- [x] C3 独立 Node 检查 PNG 标头与 CRC、解压数据、像素编码和投影。Chrome 一比一绘制 PNG，验证全量 RGB、Alpha、类别直方图和摘要。
- [x] C4 重建结果一致，异常源不可覆盖已有文件。核查 UTF-8、ESLint 与专项差异，记录三维整合和实地核验的边界。
