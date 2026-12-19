# T72 · 行唐乡路地图文件

2026-12-20 北京时间。承接[乡土地图](village-atlas.md)及[测地接口](village-geography.md)，验收见[检查记录](village-earth-test.md)。为需要在其他底图核对家乡道路的读者提供离线 KML 2.2。

## 两轮审查

1. `scripts/build-xilizhuang-map.py` 读取 Geofabrik 河北 OSM 快照，按 `specs/006-xilizhuang-koutou/audit-map.py` 的候选道路规则，以各自最近路网点为起终，沿相连道路取最短路。唯一几何来源是 `public/apps/xilizhuang-koutou/data/roads.json`。地名点和路网点分别标记，保留地名点到道路间的实际空隙。水库使用关系 3009608 的已有外环。
2. `createWorld` 与 `fair/geo-data.mjs` 使用同一份局部米制路网。现有 `fair/geo-panel.mjs` 资料弹窗已有静态下载。采用构建脚本生成静态 KML，主控接入 `href="./data/route.kml"`。平面和三维共享同一文件，点击无需初始化场景或访问项目数据。无网络、账号、存档、瓦片、建筑、故事布景、定位、用户地标、导航指令和外链图标。不新增前端模块或依赖，无旧处理器或数据迁移。

## 接口与约束

- 新增 `scripts/build-hometown-earth.mjs`，导出纯函数 `buildEarth(roads)`，主程序缺省写入 `public/apps/xilizhuang-koutou/data/route.kml`。传 `--check` 仅检测产物与重建文本，换行兼容 Git Windows CRLF。新增 `tests/hometown-earth.test.mjs` 和本专项两份文档。资料弹窗不在本任务写入范围内。
- WGS84 经度 = 原点经度 + x / (111320 × cos(原点纬度弧度))，纬度 = 原点纬度 − y / 111320。经度在前、纬度在后，十进制度，原始局部值已舍入到 0.1 米。KML 均贴地，无虚拟海拔或绘制跨区域虚线。保留 127 个路网顶点，检查每对相邻节点、两端地名点和原始闭合水域。坐标、身份、快照、连通或外环异常阻止生成。
- 文件说明中给出河北行唐、快照时间、[OSM 署名与许可](https://www.openstreetmap.org/copyright)、[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)、GeoNames 地名交叉核对、候选推算和不适于导航的限制。注记保留 OSM 节点或关系标识，不拼接用户输入。地名和端点分层，提供路线视点，路网端点优先用小标记，避免与地名重叠。
- 参考 [KML 2.2 元素与样式](https://developers.google.com/kml/documentation/kmlreference)、[OGC 模式](https://schemas.opengis.net/kml/2.2.0/ogckml22.xsd) 和 [GDAL KML 驱动](https://gdal.org/en/stable/drivers/vector/kml.html)。按几何类型分文件夹以便地图软件单独管理。使用本地样式引用、aabbggrr 色序、逆时针水库外环。许可网址仅作文本说明。

## 检查清单

- [x] K1 原路网与本机独立河北快照核对 2 个地名、127 点、126 条边、水体关系和外环，并写明误差口径。
- [x] K2 XML 格式、坐标次序、逆变换、距离、贴地、样式、图层及离线约束。异常输入与产物漂移应失败。
- [x] K3 Node、脚本 `--check`、ESLint、另一种独立解析器和本机现有 GIS 工具（如具备）。设备、地面和外部软件人工检查另记。

勾选范围为本地自动化核对，图形界面、设备和实地仍待验收。

### 02:13 来源核对后的细节

本机 Geofabrik 12 月 18 日快照的 OSM 关系 3009608 含 1 个外环和 3 个内环，既有 roads.json 只发布 1 个外环。因此保留原有 1,351 点闭合顺序，采用独立 LineString“口头水库 · 外岸线”，避免地图软件用填色覆盖岛屿。主地标 id 为 route，两个地名和两个路网点分别为 village、town、start、end，岸线为 lake。地图坐标一律经度、纬度两字段，7 位小数。路网端点名称留在地图软件图层树和说明中，缩小点图标并关闭端点文字，避免与地名堆叠。
