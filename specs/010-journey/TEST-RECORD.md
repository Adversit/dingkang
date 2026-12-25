# 010 · 测试与交付

时间使用北京时间。独立支线交付专项记录，合入后在此登记覆盖范围。代码、生产、用户确认、真机和外部机构的结果分别记录。

## 基线 2026-12-25 22:01–22:05

本轮开始时 git status -sb 干净，HEAD、main、origin/main、git ls-remote origin refs/heads/main 同为 62b0625。另两个工作树是基线的祖先。既有生产证据见 009 和 outputs/v7/RELEASE.md。未沿用历史回归作为新验收。

## 八音盒 · 22:09–22:11

先把新作品目录、曲谱切换、二维码场景写入回归。`node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs tests/hub-launchpad.test.mjs` 首轮 28/31，新三项未实现。接入 89623a3 的可分享地址、目录、搜索和 QR 规则后，31/31 通过，见 outputs/v8/studio-entry-{red,core}.log。纸谱二维码仅包含同源公开八拍配方。浏览器、扫码识别、打印尺寸另测。

2026-12-25 22:16 北京时间 · US1 地图投影。新增测试先因缺少 geo-reference.mjs 失败，接入后 `node --test tests/hometown-reference.test.mjs tests/hometown-earth.test.mjs` 9/9 通过。逐点核对 127 个 WGS84 位置的卫星图与地形图链接、19 个路网节点、异常输入、KML 文件完全一致。链接生成和实际外站可用性分开记录。

2026-12-25 22:20 北京时间 · `python -X utf8 scripts/verify-hometown-reference.py http://127.0.0.1:49301 --out outputs/v8/ref2`。初次使用关闭监视的临时 Vite 服务缓存了旧资源目录，新 geo-compare.mjs 请求 404。启用正常的文件监视后，Chrome 模拟 320×568、1360×816、390×844、812×375 四组通过。访客进入、路口 0/57/126、打开与隔离新标签、原地跳转、平面平移、模型中心。出站由 Playwright 截获，外站在线画面未验。复看小屏后改进按钮换行，新增两个地名点。

2026-12-25 22:22–22:23 北京时间 · 同一参考图脚本 `--out outputs/v8/ref3` 调整后四组 4/4，含地名点、模型平移后的实际中心。`pnpm exec eslint` 覆盖 geo-compare、geo-reference、geo-panel、geo、compare/view、build-hometown-earth、hometown-reference，退出 0。`node --experimental-strip-types --test` 运行全部 `tests/hometown*.test.mjs` 102/102，通过记录 outputs/v8/ref-{eslint,tests}.log。Google Maps 公开网页 22:07 提示异常流量，未通过人机核验。

2026-12-25 22:25 北京时间 · 工作台已合入八音盒组件 616f659、知证与风铃。接入页面、搜索和分享后 `pnpm typecheck` 退出 0，`node --experimental-strip-types --test tests/hub-*.test.mjs tests/games-api.test.mjs tests/lantern-share-qr.test.mjs tests/music-box.test.mjs` 69/69。证据 outputs/v8/{type-integration,box-host}.log。

2026-12-25 22:29–22:31 北京时间 · `tests/hometown-ride.test.mjs` 初次缺少 journey 模块，加入后 5/5。新增 map=ride、搜索和离线印票码后重跑 `node --experimental-strip-types --test tests/hometown-ride.test.mjs tests/hometown-postmarks.test.mjs tests/hub-theme.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs`，55/55。含 48 个种子全部三步选择可解、路线转向、停靠、暂停、踏步、重新出发和二维码矩阵核对。证据 outputs/v8/ride-engine.log。

2026-12-25 22:36 北京时间 · 首轮 `python -X utf8 work/v8/ride-study.py study1 1120x672 ...` 在 Chrome 实际 RTX 4070 Laptop (ANGLE D3D11)，同一场景 21 个指定位置、含 6 个大弯和反向观察，证据 outputs/v8/ride-study1。首屏有路网起点的接缝，角色过低，树冠与空地需要补细节。该样片未含输入与 HUD。
