# 011 · 行唐乡路纪念卡

2026-12-26 北京时间。接续 [可分享的成果](next.md) 第 2 项。把乡路、村庄和纸鸢画成一幅旅行版画，下方蓝印花布承载八枚图章。海报以暖色日光、层叠山脊、绕田村路、枣花果枝与燕形风筝组织视线。画面为原创艺术创作，不指示方向或实际地貌。旅程、游戏、印章和导出界面沿用主控分工。

## 两轮核对与契约

1. 入口为 corridor/main.mjs 与 shell.mjs 的沙盘和游戏，沿用 finish(score)、纸鸢结算及主控的 travelStamps。主控拥有临时 Map，覆盖更新不重复计数。绘图模块导出同步 `drawSouvenir(canvas,stamps)`，重置传入画布至 1080×1440，绘制后原样返回该对象。无订阅、保存、网络、时间、账户或全局状态。无 2D 上下文时抛出可读错误供调用方处理。
2. 核对 route.mjs 中已有四项和纸鸢。按本次八键契约固定展示 kite、pool、ridge、guardian、cards、indigo、echo、ferry；后面三项的游戏接入归主控。按 Map.has 点亮，0 分有效，不展示成绩，不读取未知项。主控负责弹窗、文件与下载。二维码目标固定为 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox 。核对 lib/hub/share-qr.ts、scripts/build-xilizhuang-postmarks.mjs 与 fair/geo-qr.mjs，旧矩阵没有 sandbox。用项目已有 Project Nayuki MIT 编码器离线生成独立矩阵，与旧资源互不影响。无历史、导出参数、公共 API、依赖或迁移变更。
3. 文件限定 public/apps/xilizhuang-koutou/corridor/souvenir.mjs、souvenir-qr.mjs、tests/v9-souvenir*.test.mjs 和本说明。没有旧路径要删除。空卡和满卡使用一致画面，获得项用朱印实底搭配纸色图案，未获项保留线描。下方标清枚数和扫码用途，二维码留白独立于纹理层。

## 验收清单

- [x] 浏览器在本地绘制空、半满、满三张卡，检查构图、手机缩图、题字与图案，复用画布后校对一致性。
- [x] 验证所有键、零分、重复结算、未知键、数据不变和异常，核对原矩阵。独立工具从成品整图、缩小和压缩版识读唯一公开目标。
- [x] 专项 Node、静态检查、UTF-8 读回。临时脚本放 work/v9/souvenir，成品与日志放 outputs/v9/souvenir。主控负责 UI、发布与实机。

## 专项记录

2026-12-26 北京时间 12:02–12:08。交付前复核 corridor/route.mjs 已包含七项沿途游戏，与纸鸢合计八项。主控可直接使用 `drawSouvenir(canvas,travelStamps)`，并将返回的画布转为 PNG。模板使用本机中文字体，题字优先行楷，其他环境按可用楷体或衬线字体绘制。

| 验收 | 命令和产物 | 观察结果 |
| --- | --- | --- |
| 成品 | `python -X utf8 work/v9/souvenir/render.py`，empty.png、half.png、full.png | Windows Chrome 159.0.8154.113 断网加载本地两个模块，复用一张 1080×1440 画布。三种状态均能导出，半满为纸鸢、山径、纸牌、合奏。检查成图和 360、390 缩图，已得项为朱红实底、金色勾记。逆序重画满卡，原图和各档 JPEG 与首次文件逐字节一致。单次绘制观测 64–118.4 ms，含画布重置，不含 PNG 或 JPEG 转码。 |
| 读码 | chrome.txt 与 report.json，按 OpenCV 普通、ArUco、jsQR 顺序 | 原卡与 Chrome 高质量缩放的 720、540、390、360、324 宽 JPEG（质量 0.8），三种状态 × 六档 × 三种解码器共 54/54 返回固定 URL。整图输入，无裁切、阈值处理或补边。OpenCV 4.13.0，jsQR 使用站内既有测试副本并核对 verify-qr-reading.py 的 SHA-256。 |
| 逻辑 | `node --test tests/v9-souvenir.test.mjs`，node.txt | 4/4。核对目录、QR 矩阵逐格比对、空卡到八枚逐次取得、零分、已有键更新、未知键、输入不变、无 2D 上下文时的错误。 |
| 静态与旧资源 | `node scripts/build-xilizhuang-postmarks.mjs --check` 和 ESLint 对两个新模块及测试文件，static.txt | 均退出 0，旧邮戳未变。 |

初版 6 像素方格在部分压缩缩图上识别不稳，7 像素候选配置在独立卡面上也出现漏读。最终使用仓库 QrCode.encodeSegments、Ecc.MEDIUM、掩码 1，33×33 格，每格 8 像素，四边各留 4 格净空，底材颗粒在二维码之前绘制。矩阵从 `node work/v9/souvenir/qr.mjs 1` 生成，MIT 声明随文件保留。使用 willReadFrequently 的 2D 画布完成纸纹合成，同一环境复绘一致。未代验实体手机相机、朋友圈二次压缩、主控弹窗下载和生产域名落地页。无对外分享、提交或发布。
