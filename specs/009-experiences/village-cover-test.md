# T62C · 土地覆盖检查

2026-12-20 北京时间，`codex/v7-games`。参阅 [规格](village-cover.md)。

## 首版 · 00:14

运行 `python -u -X utf8 scripts/build-xilizhuang-cover.py --chrome`，退出码 0。读取 764,470 字节，覆盖原始第 3548 至 5201 列、第 3948 至 5240 行。原始 3 × 3 分块解压后按整幅行序的 SHA-256 为 `a90a6b40a5bdb6820440dcdfa73ed8a88a55a8921027f2dbac2e5927f54592f8`。

Chrome 159.0.8154.112 通过原生 Image 与 2D canvas 解出完整的 1,440,000 个像素。逐点确认 RGB 三通道相同、Alpha 为 255，R 通道与源数据重采样逐字节一致。灰阶栅格 SHA-256 为 `38326c4da0b12227cacdd723b220d7032ff267d78e931a1e0145dbea039341f1`。PNG 为 123,497 字节，SHA-256 为 `854d45de2dd721d7570143289d422df0ba2aa24e0e644fa9e10516cbcfaecf35`。

| 类别 | 像素 |
| --- | ---: |
| 10 林木 | 141,606 |
| 30 草地 | 523,417 |
| 40 农田 | 628,071 |
| 50 建成区 | 90,962 |
| 60 裸地或稀疏植被 | 11,503 |
| 80 常年水体 | 44,441 |

## 独立交叉检查 · 00:15

再按 Range 单独读取 9 个 TIFF 瓦块。这次用 Python 标准库 struct 解析第一个 IFD 的 324 和 325 标签，单独解压每块。以最近原始像元中心四舍五入的公式，逐点抽取 1,440,000 个类别，和 PNG 的 IDAT 解压字节完全一致。按原始窗口东经 114.33–114.40、北纬 38.58–38.62 重取 840 × 480 个源像元，摘要 `3e0678f76d4d381954145acb3dc884e24f99fe6f6395756c7327d56ae7c5a1d9` 与前期审查记录相同。

| 点位 | 原始列、行 | 目标列、行 | 类别 |
| --- | --- | --- | --- |
| 西北中心 | 3548, 3948 | 0, 0 | 30 草地 |
| 东北中心 | 5201, 3948 | 1199, 0 | 40 农田 |
| 西南中心 | 3548, 5240 | 0, 1199 | 10 林木 |
| 东南中心 | 5201, 5240 | 1199, 1199 | 40 农田 |
| 西李庄村名点所在格 | 4085, 4853 | 390, 840 | 50 建成区 |
| 口头镇名点所在格 | 4622, 4719 | 779, 715 | 50 建成区 |
| 口头水库抽样点 | 4412, 4463 | 627, 478 | 80 常年水体 |
| 稀疏植被或裸地抽样点 | 4520, 4653 | 705, 654 | 60 裸地或稀疏植被 |

将网格中心到地名点的局部平面距离严格小于 600 米作为独立抽样圈。西李庄村的建成区为 1,332 / 11,304 格，约 11.8%。口头镇为 4,651 / 11,315 格，约 41.1%。可用作两地场景密度差异的参考，统计范围随抽样圈变化，未按行政界线统计。

## 最终复核 · 00:17–00:18

- C1。对照 [ESA 数据与署名要求](https://esa-worldcover.org/en/data-access)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 和 [分类表](https://developers.google.com/earth-engine/datasets/catalog/ESA_WorldCover_v200)，保留官方英文署名、DOI、许可链接、来源与加工说明。原始 COG 的 EPSG:4326、PixelIsArea、1/12000 度、左上 [114, 39] 与本地变换一致。
- C2、C3。运行 `python -u -X utf8 scripts/build-xilizhuang-cover.py --check --chrome`，重新联网构建后按文件字节比对通过，再次完整验证 Chrome RGB/A。另启本地临时 HTTP 服务，用 Chrome 390 × 844 触屏视口加载实际路径 `/apps/xilizhuang-koutou/data/cover.png`，HTTP 200，`image/png`。浏览器读取的宽高、六类计数和灰阶摘要全同。静态目录的浏览器自动网站图标请求为 404，与 PNG 请求分开。
- C3。Node 22.14.0 运行 `node --test tests/hometown-cover.test.mjs` 通过 3 项，0 跳过。验证 CRC、单通道、完整摘要、六类计数、四角和地名点、署名及来源。运行 `pnpm exec eslint tests/hometown-cover.test.mjs` 返回 0。
- C4。使用 Python unittest.mock 阻止写入并分别模拟 200 全文件、ETag 不匹配、错误范围和截短一字节，4 次都在写入前报错。另向 `indices` 传入越界原点及 PixelIsPoint，均被拒绝。异常后文件摘要保持 `854d45de2dd721d7570143289d422df0ba2aa24e0e644fa9e10516cbcfaecf35`。
- C4。专项 6 个文件位于规定路径。5 个文本文件均以 UTF-8 重读，未发现替换字符、连续问号或行尾空白。限定范围的 `git diff --check` 无输出，新文件另由 Python 逐行检查。

## 环境与边界

构建环境使用 NumPy 2.5.3、tifffile 2023.4.12、requests 2.32.5。普通重建执行 `python -X utf8 scripts/build-xilizhuang-cover.py`。加 `--check` 只验现有文件。加 `--chrome` 需 Python Playwright 和本地 Chrome。构建时需要访问公开 AWS 数据，运行小游戏时从同源加载静态文件。

本记录验证分类图和读取行为。真实地表可能有季节变化、类别混淆和混合像元。三维材质使用、建筑叠加、完整场景性能、发布与实地核验由主控另行跟进。
