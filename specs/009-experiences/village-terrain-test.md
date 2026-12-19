# T62D · 地形格网验证

2026-12-20 北京时间。专项 [规格](village-terrain.md)。分支 `codex/v7-games`。

## 00:21 首次本地重建

执行 `python -B -X utf8 scripts/build-xilizhuang-terrain.py`。原始头部 8192 字节的 SHA-256 为 `6d0837d0fef58ee8a2c31b07469825ea21dc2f01dd0a65fedfa0d482c441598c`。第一个 IFD 指向第 5 块，字节 24255724–26950807 共 2695084 字节，SHA-256 为 `4068285ee71f68912a28b1bd68c3201d70c8feeb04f354431fbeaacdb1f11093`。两段均匹配。

输出 `terrain.bin` 共 321626 字节。小端解包头为 `XKT1, -3900, -8400, 401, 401, 30, 10, 1143404406, 385955602`。文件 SHA-256 为 `b48195d39d247784bee658dd49e8bd0290e289db3031bb1845ae46e9cc4b39ad`。头部之后的 160801 个高程值字节 SHA-256 为 `ee20800b650ab16f92293f598e30d262736ecf20a2873bac0bc09c90d69d3f0e`。

| 特征 | x, z（米） | 高程（米，EGM2008） |
| --- | --- | ---: |
| 西北点 | −3900, −8400 | 331.0 |
| 东北点 | 8100, −8400 | 239.3 |
| 西南点 | −3900, 3600 | 291.6 |
| 东南点 | 8100, 3600 | 199.3 |
| 村名点 | 0, 0 | 202.3 |
| 镇名点附近格点 | 3900, −1260 | 182.3 |
| 水库抽样点 | 2370, −3600 | 198.0 |
| 低点 | 4440, 3540 | 153.8 |
| 高点 | −2550, 810 | 429.2 |

## 00:22 联网与独立复核

执行 `python -B -u -X utf8 scripts/build-xilizhuang-terrain.py --fetch --check`，从公开原始 COG 重取两个字节范围。两段哈希、解压后格网及整份输出文件完全匹配。

独立解码按行用 itertools.accumulate 累加取模，直接以间隔 1024 的四个字节读取浮点数。将源经纬网格拆为原点和偏移量，以四项权重和复算高程。160,801 个分米值逐项一致。原始列范围 1064.21471–1560.74224，行范围 1184.33398–1572.40441，四邻点均在第 5 块内。原始格网内插到村名点的高度为 202.334 米，镇名点为 181.146 米。上述表格中的镇附近格点有 30 米采样间距，位置不同。

将候选路线上 127 个节点直接取到原始源格网，内插值范围约 171.95 至 199.94 米。道路首尾节点分别为 (20.4, 21.9) 和 (3873.8, −1190.1)，与村镇名点分别处理。这一结果用于地表检查，前端按三角网贴地的高度由场景单独验证。

## 00:24–00:25 交付检查

- D1。核对 [Copernicus 产品页](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)、[使用许可](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=23)、[AWS 发布说明](https://copernicus-dem-30m.s3.amazonaws.com/readme.html)。`TERRAIN.txt` 采用规定的英文改编署名和中文责任声明，提供来源与加工步骤。官方 AWS 说明 COG 采用 2021 发布版。实际点位以本图块头中的 EPSG:4326 和 PixelIsPoint 为准。
- D2。运行 `python -B -X utf8 scripts/build-xilizhuang-terrain.py --check`，从本机两个已核验片段复算，和本地静态目录的文件逐字节匹配。新环境可用 `--fetch --check` 复现，不需要下载整个图块。需重建时去掉 `--check`。构建脚本使用 Python 标准库。
- D3。Node 22.14.0 运行 `node --test tests/hometown-terrain.test.mjs tests/hometown-cover.test.mjs`，高程 3 项、地表 3 项通过，0 跳过。Chrome 159.0.8154.112 在本地临时 HTTP 服务中读取 `TERRAIN.txt` 和 `terrain.bin`，均返回 200。真实二进制响应的类型为 `application/octet-stream`，浏览器核对整份文件摘要、版本标记、格点数与村名点高度通过。
- D4。模拟头部和第 5 块各自截短及等长损坏，4 次均在写入之前失败。另确认错误的 PixelIsArea、越界原点、NaN、负高程和超出 16 位分米范围的值均被拒绝。原文件摘要不变。`pnpm exec eslint tests/hometown-terrain.test.mjs` 返回 0。5 个文本文件均以 UTF-8 复读。

本记录验证源数据、采样与静态文件交付。场景建模、路线上实际视线、正式部署、实机及当地地貌核对由主控另行跟进。
