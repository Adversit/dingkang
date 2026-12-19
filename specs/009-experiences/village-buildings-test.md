# T62 · 建筑数据验证记录

按北京时间记录，方法见 [建筑规格](village-buildings.md)。建筑数据与独立图层 B1–B10 验证完成。最终结果见末节，整站集成、真机、当地复核和部署另验。

- 2026-12-19 23:49–23:58。原游戏 22 个建筑轮廓，按轮廓顶点均值计算，两个地名点的 600 米圆内均为 0。按旧脚本核对投影。DLR 与 ESA 数据分别用 HTTP Range 取 262,144 字节，含云优化 GeoTIFF 元数据和所需瓦片。首次直接下载 WSF 瓦片时连接中断，改以窗口读取。系统 imagecodecs 与 NumPy 二进制不匹配，LZW 用 libtiff、Deflate 用 zlib，未改动环境。
- 2026-12-19 23:57–23:59。[Figshare 2282](https://ndownloader.figshare.com/files/54101498) 文件 141,946,507 字节。MD5 `459eeec148210d15396355e73cd2283e` 与 [发布清单](https://api.figshare.com/v2/articles/28904453/versions/4) 一致，全档 CRC 核对通过。原有 1,653,172 条，包围盒命中 3,018 条，其中四条记录含多个环。正式筛选与交付数量待脚本验证。
- 2026-12-19 23:59–2026-12-20 00:01。图幅数据的 Figshare 列表接口 license 结构为空。复核具体发布页与版本 DOI 注册记录，两处均为 CC BY 4.0。再对照 Che 等方法第 2 节、Shi 等论文和对应 Zenodo 数据，东亚轮廓的开放版本同为 CC BY 4.0。资料仅作发布来源核查，尚无当地逐宅核验。

## 首次生成 00:02

- `python -X utf8 scripts/build-xilizhuang-footprints.py work/v7/geo-t62/3dglo-2282.zip` 退出 0。图幅 1,653,172 条，包围盒命中 3,018 条，包含 3,014 条单环、3 条双环、1 条三环，共 3,023 个独立外环。31 个外环穿越窗口边沿，29 个完整外环面积小于 1 平方米，剩余 2,963 个独立外环，15,000 个点。没有按临水、邻路、高度或与其他图层的差异过滤。成品 481,075 字节，Python gzip 117,859 字节。SHA-256 `b4ad2be3e74b644b9c325a333d25b67594d675dd01494ad2807a7caa5a925d84`。
- 全图和两个 600 米圆按面积质心计数。西李庄原始候选 117，有效 117。口头镇候选 523，有效 519。全图实测高度有值 0，模型估高 2,963，预测范围 3.1–49.6 米，中位 6.3 米。估高极值单独复核，不以精度承诺使用。

## 首轮空间交叉检查 00:05

- 用 `--check` 重新解包全档，逐字节一致。`python -X utf8 scripts/verify-xilizhuang-footprints.py --cover-dir work/v7/geo-t62` 在 `hebei-20261201-v1` 上统计 600 米内，西李庄 117 个中心中 DLR/ESA 命中 77/90 个，口头镇 519 个中命中 454/498 个。原始聚落栅格分别覆盖圆内有效采样的 7.15%/11.69% 和 32.27%/41.09%。两种公开地表分类均支持镇区更集中的空间差异，不能推算常住人口或逐栋准确率。
- 22 个 OSM 对照轮廓筛出 16 个双方最近、15 米内、面积差不超过一倍的样本。以 GLO 质心减 OSM 质心，中位 X −1.18 米，Y +1.31 米，距离中位 2.62 米。样本集中在镇侧。所有路网中心线与 11 个候选轮廓有内部交叠，两地名点 600 米圆内分别为 0、0。将建筑向东、西、南、北试移 5 米后分别为 49、83、48、50，10 米后为 112、144、86、102，20 米后为 158、184、162、143。这些样本没有支持统一平移的证据。
- 另有 25 个候选质心位于旧版口头水库外环内，ESA 2021 的对应样本中，4 个标作水体。两处大轮廓编号 1618095.1、1618162.1 各约 10,319、22,378 平方米，列为重点疑点。原始轮廓保留，待主控决定公开展示与模型处理。

## 附加校核字段 00:09–00:11

采用可省略的 true 标记。新版 481,929 字节，gzip 118,266 字节。对照首版几何，忽略两个新标记后所有 2,963 项完全相同。25 个水库标志与 11 个道路标志无交集。两地均保留原含义。几何初测包含穿过两边、端点在内部、沿边、顶点相切。无效压缩档明确报错且发布文件字节保持。空高度、零值、负值及非有限值返回 null。专项数据测试 3/3，另已复算覆盖与标记。

## T62B 首次几何检查 00:14

在 Node 22.14.0、Three r186 下用全部正式轮廓及函数 `150 + 2 sin(x/22) + 0.009z` 的合成地形做 CPU 几何检查，1,465 个双坡、1,462 个平顶、36 个浅色地面，19 个分区网格，80,193 面，顶点属性 8,379,633 字节。首次发现六个近共线小三角形在 GPU 精度下翻面或法向消失。改用 Float32 量化路径三角化后，合成样本中零个异常法向、屋顶 Y 法向分量最低 0.928。尚待浏览器图层和最终地形联调。

## 备用来源初筛 00:17–00:20

[Overture 建筑](https://docs.overturemaps.org/guides/buildings/) 2026-12-16.0：[STAC](https://stac.overturemaps.org/2026-12-16.0/buildings/catalog.json) 的公开 PMTiles 最高层级 z14。HTTP Range 读取 16 个瓦片并去重 ID，检查首外环完整在窗内且面积 ≥ 1 平方米，得 3,697 个地图瓦片候选，其中 3,675 个来自 Shi 数据，22 个标作 OSM。两地名各 600 米内 238、636 个，两处均来自 Shi 公开源。各有 133、175 个距现图层所有质心超过 8 米，其中 127、157 个面积超过 15 平方米。瓦片量化和跨片拼接会影响计数，作为空缺线索，现有权威 JSON 尚未混入。正在核对原始 GeoParquet 或 Shi 原始 SHP。

## T62B 近景复核 00:16–00:26

实际站点 importmap 指向 r186。首版 5 个桌面、移动和夜色样本 WebGL 退出 0，检查近景发现单调窗面、较空镜头以及极细数据面上的不合理高柱。保留主层原值，改用 229 个薄面和 36 个道路、水库提示面，补绘层间窗台、彩色木门、灰瓦和瓦脊，切换到公开聚落更密集的镜头。复测 `python -X utf8 scripts/verify-xilizhuang-buildings.py` 5 个浏览器样本均无 GL 错误，Chrome 159.0.8154.112。1,459 个双坡、1,239 个平顶，265 个浅面。19 个合并网格、3 个材质、2 张内存纹理、84,441 个三角形。`node --experimental-strip-types --test tests/hometown-footprints-render.test.mjs` 6/6，检查旋转角、L 形凹口、贴地、保持估高、全层投影面积、翻面与批次。预览地形为模拟三角网，日夜模拟使用真实浏览器 WebGL，用户设备和最后的地图接入另验。

## T62C 来源核查 00:20–00:32

- [Overture 原始 GeoParquet](https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/theme=buildings/type=building/part-00478-fe9ae384-a429-51c8-9e33-cb19b3c707b2-c000.zstd.parquet) 来自 2026-12-16.0 版公开 STAC。按分块、行组包围盒仅命中 00478/65，分块 4,885,797 行，行组 36,461 行。分块总大小 497,213,727 字节，通过公开 HTTP Range 取元数据和五列，未全量下载。读出窗内 3,695 条，22 条来自 OSM，剩余 3,673 条均为 Shi 等 DOI 标注，单环 3,667 条。每条 height 为空。投影后按有向边穿越、内含测试初筛得到 1,124 个候选，其中西李庄 132 个、口头镇 178 个。实现另加厘米网格上边界相接复核。
- [Shi 原始分片](https://zenodo.org/records/8174931/files/East_Asian_buildings.zip?download=1) 采用公共 ZIP 中 China/Hebei/Shijiazhuang 的 SHP、SHX、PRJ，按范围读取并核对 ZIP CRC。共 2,894,610 行。SHP 444,529,768 字节，SHA-256 为 `a89a2f32c23cd21a0d9abc6e484bb8de08b07d0148a0dea3143c8a64dfd5619a`。解 EPSG:3857 后按同窗完整外接框独立计数 4,742 条，多环 6 条，单环不足 1 平方米 250 条。保留 4,486 条比对。原始数量较大来自较小碎片和不同的数据清理策略，优先取有明确 ID 的 Overture 集合。
- 两种来源的单环按面积质心邻近匹配。Overture 来源 Shi 的 3,667 个单环与 SHP 逐一匹配到 3,667 个不重复原始记录。质心距离中位 0.0032 米，最大 0.0245 米以内，双向最近顶点最大相距 0.0142 米以内，面积差均小于 2%。这里测量的是同源数据的转换一致性。两者共享东亚公开数据，遥感识别的准确率和实际房屋位置误差无法由此推算。内部原始比对位于忽略目录 work/v7/geo-t62 的 source_compare.py 与 cross-ov-shi.json。

## T62C 从原始行组生成独立补层 00:33–00:34

`python -X utf8 scripts/build-xilizhuang-footprints.py work/v7/geo-t62/3dglo-2282.zip --check` 退出 0。提取脚本复用公共投影、校核和写出，生成的主层与此前 481,929 字节发布文件逐字节一致。

`python -X utf8 scripts/build-xilizhuang-footprints-extra.py work/v7/geo-t62/ov-c478-rg65.parquet` 退出 0。原始分块可以直接输入，验证时的本地文件由 PyArrow `ParquetFile(source).read_row_group(65, columns=['id','sources','height','geometry','bbox'])` 无筛选写出。窗口内以分块从 1 开始的记录号（4 字节小端）、UTF-8 GERS ID、来源名和原始 WKB 顺序求 SHA-256，应为 `be9e25452f044d7621fad42730d5c6693d368111d9cb3859276c2523cb41f205`。

3,695 条减去 22 条 OSM、6 个多环、与主层交叠或接触的 2,546 个、与已保留补层交叠或接触的 1 个，保留 1,120 个面和 4,884 个顶点。最终较初筛另排除 4 个接触面。独立文件 247,689 字节，gzip 70,061，SHA-256 为 `30799390b88cc58d3178063e5385f8fc9d6cca8605437830171af6549333cd9a`。无穿路、落水复核命中，补层高度和估高全为空。按相同质心判据，两处 600 米范围新增 132、178，合计 249、697。全窗合计 4,083 条，合计文件 729,618 字节。不得由轮廓数量直接推算住宅户数、人口、现况或完整率。

## 组合初检与真实高程问题 00:35–00:39

- 专项 Node 12/12，`node --experimental-strip-types --test` 运行 tests/hometown-*.test.mjs、tests/short-xilizhuang-koutou.test.mjs 和 tests/xilizhuang-koutou.test.mjs 共 73/73。专属四份模块和测试 ESLint 退出 0。根目录 `pnpm typecheck` 退出 0。Chrome 159 的合成地形双层与单层各 6 个视口样本均退出 0，WebGL 错误 0。双层 19 个网格、3 个材质、2 张纹理、112,041 个三角形。
- `scripts/verify-xilizhuang-footprints.py --cover-dir work/v7/geo-t62 --layer base|extra|all` 分三次退出 0。补层在 WSF2019 上命中质心 638/1,120，西李庄 62/132、口头镇 128/178，在 ESA2021 上分别为 746/1,120、87/132、147/178。两层合并在 WSF2019 上分别为 2,699/4,083、139/249、582/697，在 ESA2021 上分别为 3,019/4,083、177/249、645/697。零偏移时补层与道路相交 0 个，试移东、西、南、北各 5 米分别增至 23、25、18、14 个。两层合并后原判据的 16 个 OSM 对照中位距离仍为 2.62 米。没有理由整体平移。
- 补层 `--check` 分别读本地 65 行组和公开源缓存的原始分块句柄，均逐字节一致。逆序行组被输入指纹拒绝，原文件未受影响。构造逆序临时样本时 PyArrow 的可选 Pandas 桥提示本机 NumPy ABI 不匹配。正式脚本只用 ParquetFile 读列，两次生成与检查均无该提示。
- 主控 `terrain.bin` 可用后将脚部和屋面边界分解到真实 XKT1 三角网交界处。首轮发现 6 段墙裙透空，最大 0.064 米。补层 2519254 长边越过山坡，屋面边缘最多被覆盖 0.947 米。先前的合成地形样本未覆盖这一情况。

## B9 真实地形复测 00:42–00:43

地面采样改为按 XKT1 的 30 米横、纵、东北至西南斜边分段，墙裙沿每个三角形线性插值，维持 0.32 米埋深。低至 0.08 米的复核面与浅灰坡地屋面按相同三角网切分。原始估高和轮廓未更改。无须重写高程、源层或保存字段。

- `node --experimental-strip-types --test tests/hometown-footprints-render.test.mjs` 8/8。对 `terrain.bin` 与站点 `decodeTerrain` 实际结果，逐段检查每条地面交线、每个顶点、完整落在面内的 DEM 采样点。墙脚埋深保持 0.32 米，浅色面离地 0.08 米，容差 1 毫米，所有屋顶在地面以上。包括前述 6 个墙脚和 2519254 号长屋面。
- `python -X utf8 scripts/verify-xilizhuang-buildings.py --supplement` 和不带参数版各退出 0。Chrome 159.0.8154.112 与站点 r186 vendor、`geo-data.mjs`、原始地图高程和真实两层轮廓。隔离场景地面采用单色材质，不含正式 UI、人物、路网和植被。桌面村、镇、瓦顶、两层并排、坡峰，以及 390×844 日景与夜景，共 14 张原图。无 GL 错误。两层 2,150 个坡顶、1,668 个平顶、265 个复核面，19 个网格、3 材质、2 纹理，106,547 三角形，单层 78,195。浏览器控制台 draw calls（含地面和阴影）6 至 14。输出在 `work/v7/geo-t62/screens/`。复看 extra-slope、extra-stone、extra-mobile、extra-dark，长屋面沿坡连续，浅色补层和原层材质、阴影可区分。手机视口为桌面浏览器模拟，正式设备、现场与线上待验。

## 审计栅格复现

选择地理坐标落在 006 窗口内的像元中心，从两个官方文件的首 IFD 读取首波段。以左上角为零，直接写盘 uint8 原始行序，不重采样、不带文件头，脚本内 SAMPLES 校验长度和 SHA-256。以下资料用于第三方对照，建筑 JSON 未嵌入栅格。

| 资料 | 起列、起行 | 宽、高 | 聚落分类 | 本地样本 |
| --- | --- | --- | --- | --- |
| [WSF 2019 v1 114E38N](https://download.geoservice.dlr.de/WSF2019/files/WSF2019_v1_114_38.tif) | 3786、15474 | 779、445 | 255 | wsf2019.raw |
| [WorldCover 2021 v200 N36E114](https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E114_Map.tif) | 3960、4560 | 840、480 | 50 | esa2021.raw |

© DLR (2021), [WSF 2019](https://download.geoservice.dlr.de/WSF2019/), CC BY 4.0。© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium，见 [数据说明](https://esa-worldcover.org/en/data-access)。

## 最终交接 2026-12-20 北京时间 00:44–00:47

- 两个 `build-xilizhuang-footprints*.py --check` 从原始压缩块与 Overture 五列重算，与发布文件一致。主层 481,929 字节，SHA-256 `acf361fbd2db7679dc663cbfb681d4d0b1fe05640252691ad88e3d89d5dd0ef6`。补层 247,689 字节，散列值与 00:34 版本一致。两层共 4,083 个轮廓，19,884 个顶点。两地地名点 600 米内分别为 249 个和 697 个。未知实测高度全为 null。两层独立和组合三种空间审计均退出 0。
- B10 先为 1617315 立复核面断言，未修订时预期 1、实际 0。将面积不超过 40 平方米且估高超过最窄边 5 倍的狭长面追加到复核集，原例转绿。同高 60 平方米样本仍按 28.8 米建模。共新增 27 个复核面。两层数据未变。最终复核面共 292 个，其中入水 25 个、穿路 11 个、过细或极端比例 256 个。主层依估高建模 2,671 个，补层浅灰示意 1,120 个。
- 两次 `scripts/verify-xilizhuang-buildings.py`（无选项及 `--supplement`）最终重跑 14 个样本，GL 错误 0。浏览器与真地形同 B9。复看 extra-town、extra-mobile。组合后的 2,150 个坡顶、1,641 个平顶、292 个薄面，总计 105,945 个建筑三角形。移除补层后为 1,459 个坡顶、1,212 个平顶、292 个薄面、77,593 个建筑三角形。两种情形均为 19 个网格、3 个材质、2 张程序纹理。独立场景统计包含额外的地面与阴影批次，不可用于推算整站帧率。
- `pnpm exec eslint public/apps/xilizhuang-koutou/fair/geo-buildings.mjs public/apps/xilizhuang-koutou/fair/geo-buildings-paint.mjs tests/hometown-footprints.test.mjs tests/hometown-footprints-render.test.mjs` 退出 0。Node 22.14.0 的 `node --experimental-strip-types --test` 执行当时所有 9 份 tests/hometown-*.test.mjs、tests/short-xilizhuang-koutou.test.mjs、tests/xilizhuang-koutou.test.mjs 共 11 份，75/75，0 跳过。根目录 TypeScript 检查在 00:38 退出 0，随后建筑改动是独立 mjs、Python、文档，未改 TypeScript。14 份专属文件逐个 UTF-8 复读和行尾检查，Python 语法检查，未改路网、UI、源表或存档。未提交和部署。
