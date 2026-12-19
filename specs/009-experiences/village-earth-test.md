# T72 · 乡路 KML 检查记录

对应[专项规格](village-earth.md)。2026-12-20，北京时间。

## 快照核对

02:13，重新读取本机已留存的 Geofabrik 2026-12-18 河北 PBF。文件位于 work/v7/geo/dec18-partial.pbf，经完整 MD5 d3410599623ccd66b441bfa41903d491 与同批公开校验值一致。使用既有 pyosmium 4.3.2，按 OSM 原生 node、way、relation、area 检查，不重新下载。该独立快照用于核对，KML 几何仍取自 2026-12-01 的 roads.json。

- 命中西李庄村 6319038470（114.3404406，38.5955602）、口头镇 6312235444（114.3851530，38.6067559），均匹配相应原标签。道路起点为 6317591786，末点为 6317591834，相距地名点约 30、59 米，互不连线。
- 127 个道路节点与全部 126 对相邻边均在同一编号的原道路中连续。道路共 9 条，674034615、674034616、674034617 带 S241 编号。另有 674534540、674594920、674594921、674594922、674594923、674737677。
- 口头水库 3009608 带 reservoir 标签，15 个关系成员，1 个外环和 3 个内环。以原仓库外环呈现岸线，保留第 1 点和第 1,351 点的重复坐标。

02:15，首次运行发现 KML 模板插值额外大括号，修正后 `node scripts/build-hometown-earth.mjs` 生成 UTF-8 文件 57,410 字节，`node scripts/build-hometown-earth.mjs --check` 返回 0。导出物未包含脚本或外部图标。

02:16–02:17，另用 Python lxml 控制 resolve_entities=False、no_network=True，直接从静态文件解析 6 个 Placemark，和 pyosmium 读取的独立 PBF 数据逐点核对。地名为真实 OSM 标签，路线按 127 个 node ID 匹配，逐段检查原始 way 序列中相邻的一对节点，整环按原顺序逐点检查。用原点纬度对应经度比例和 111320 m/° 折算坐标差。原始点投回仓库的 0.1 米网格后全部吻合。

| 地物 | 对照点数 | 最大坐标差（米） | 平均坐标差（米） |
| --- | ---: | ---: | ---: |
| 候选路线 | 127 | 0.062251 | 0.037905 |
| 口头水库外岸线 | 1351 | 0.068614 | 0.038142 |
| 西李庄村地名点 | 1 | 0 | 0 |
| 口头镇地名点 | 1 | 0.034802 | 0.034802 |
| 道路起点 | 1 | 0.037657 | 0.037657 |
| 道路终点 | 1 | 0.048233 | 0.048233 |

差值反映原始 OSM 坐标、分米网格取整和 7 位小数导出的差异。OSM 与现场真实位置、第三方底图的偏差仍待核实。

02:17，`node --test tests/hometown-earth.test.mjs tests/hometown-geography.test.mjs` 12/12 通过，包含 fast-xml-parser 独立读取、坐标还原到原网格、样本和逆序校验、命令行一致性、断边和错误外环拒绝。 `pnpm exec eslint --max-warnings 0 scripts/build-hometown-earth.mjs tests/hometown-earth.test.mjs` 返回 0。

02:18，另在 006 的本机离线审核目录找到首发快照 `.sites-runtime/006-geo-audit/hebei.range.pbf`。总长 109,279,204 字节，MD5 9631928ef6b22693dbb5baaa88f0ff57，与来源清单相同。用同一独立检查对首发 12 月 1 日快照再次比对，2 个地名、127 个路网点、126 条连续边、1,351 个原始岸线点均对应。点数、way 列表、环数量和上述误差统计与 12 月 18 日的核对一致。本地 GeoNames 目录 CN.txt 对应 8562082 的 Xilizhuangcun 和 1804712 的 Koutou，仅作地名交叉核对，坐标来自 OSM。

使用禁用外部资源解析的 System.Xml.XmlDocument 复核中文地标与 XPath，按 id 顺序 route、village、town、start、end、lake，分别为 127、1、1、1、1、1,351 个坐标。UTF-8、LF 静态文件的 SHA-256 为 d05da5bd33f8f4e57df8f34521a6b8801a9511e0e8fd781f5e7f67083d203598。

## 复核入口与尚待检查

打开 `public/apps/xilizhuang-koutou/data/route.kml`，在 Google Earth 本地项目中导入 KML，或在 QGIS 添加矢量图层，选取行唐乡路、村镇地名、路网端点、水库岸线。使用 WGS84 或能正确重投影的底图。地图软件自身的底图加载与图层样式支持由对应客户端控制。选择路线和地名应能区分实际路网起终点与村镇地名点。个人地图只作位置核对，通行情况应以实际现场和主管部门信息为准。

本机现有 Windows 环境未找到可直接运行的 Google Earth、QGIS 或 GDAL。验证覆盖实际 OSM 数据、静态文件、XML 解析、完整 OGC KML 2.2 XSD 和数值对照。Google Earth / QGIS 图形界面、设备和实地验收尚待进行。未运行外网地图请求、账号操作、打包或部署。资料面板下载和站点集成由主控验证。等待用户代码 review 和手动验收。

## 02:20 完整 OGC KML 2.2 XSD

仅获取三份公开标准文件。引用地址与字节内容保持原样，xAL 通过相同地址的 HTTPS 入口下载。下载后使用 lxml 6.0.2、libxml2 2.11.9 编译整个模式，无警告或错误。

| 官方模式 | 字节 | SHA-256 |
| --- | ---: | --- |
| [OGC ogckml22.xsd](https://schemas.opengis.net/kml/2.2.0/ogckml22.xsd) | 66,132 | `67bb8fd82e7098245360f2aeb2afb561a8eb868ec3660dc06542475f67a4b665` |
| [OGC atom-author-link.xsd](https://schemas.opengis.net/kml/2.2.0/atom-author-link.xsd) | 1,973 | `62bb577edde174cfcc68c7edfdab04f49c455d194d83e2dfa9649605126fa884` |
| [OASIS xAL.xsd](https://docs.oasis-open.org/election/external/xAL.xsd) | 74,544 | `cc8353e803f2ccb594cea247b00935477d672f2c5b5affc95a04cb3721a50f0e` |

`python -X utf8 outputs/v7/earth/check-kml.py` 返回 0，输出留在 `outputs/v7/earth/schema-test.log`。解析关闭网络、DTD 和外部实体，自定义解析器只读取已下载的 Atom、xAL 两项依赖，拒绝未登记引用。两项导入均有断言。完整 `XMLSchema.assertValid` 验证上述同一 SHA-256 的 57,410 字节 route.kml 通过。负对照只把内存中的路线 LineString 改为 InvalidLine，验证器返回 SCHEMAV_ELEMENT_CONTENT。未修改数据、公开脚本或 KML 文件。
