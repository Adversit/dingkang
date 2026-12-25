# T09D · 行唐路书验收

2026-12-26，北京时间。工作树 codex/v7-tools 从 686cee6 快进后独立验证。原始证据放在 G:/AI_projects/1124/outputs/v8/tools/route-book/ 下。

## 生成链与回归前置

- 01:10 执行 pnpm assets:restore 核对 15 项，通过原命令 node scripts/build-hometown-kiosk.mjs 得到 17 个展台文件。ZIP 大小 6,184,162 字节，SHA-256 为 9f3d43824ed0ab242bbbd79a3496727ac8692079feed5bee40b7a04e94bb8f49。KMZ 的 SHA-256 为 cbd0a55f43d8f8b2895d66daf8fa4e1116a06428dc4d32f30fde3decced2917a。
- 01:11 先写路书验收，旧实现 3 项未过，分别为双原件、两地实图和附件损坏提示。原研究与日历复盘保留。见 red.txt。
- 01:13 完成几何和附件逻辑后，Node 的 portfolio-take.test.mjs 6 项通过，见 geometry.txt。01:14 在本机 Vite 49318、Chrome 159.0.8154.113 以 classic 390×844 试取夜游路书，首次得到 894,153 字节，断网可切换昼夜、从路书下载两份地图，和本地公开文件逐字节一致。见 first-offline.txt。后续视觉调整后需再验。

## 初版审阅

01:16 运行 scripts/verify-route-book.py，四主题各 1440×900 和 390×844，暖居另测 320×680。见 qa1.txt。9 轮完整文件、额外 1 份基础版，Chrome 模拟触控和桌面通过。检验断网重新打开、原件提取、图上圈注、单个 KMZ 404、KML 篡改后重试。明暗各一张 A4 PDF，均一页。视觉复审发现桌面答案按钮受 details 的匿名内容影响而偏向中部，打印没有回到站内的快捷方式，手机要滚动多屏才能找到附件。在此基础上调整后再验。

## 带码纸样

01:19 首轮带码样片见 qa2.txt。Chrome 四主题桌面和手机、暖居 320×680 导出，默认的联网入口和离线取件均已验证。PDF 的两次生成分别采用开启和关闭打印背景，均为单页。OpenCV 从两页整幅灰度图各解出 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=route`，无其他参数。下一轮对照路网原始点与每个建筑轮廓，复核改后图例与方向。

## 定稿验证与交付

01:21–01:23，独立 Vite 49318，Chrome 159.0.8154.113 无头模式，中文，系统动画减少，桌面 1440×900，模拟触屏 390×844 与 320×680。执行 python -X utf8 -u scripts/verify-route-book.py，成品与图像在 screens/，日志 qa3.txt。

- 四主题各走桌面和手机，共 8 个正式入口，暖居再走 320 及 404 降级、原件篡改重试。共取得 9 份完整版和 1 份基础版。下载前无额外 KML / KMZ 请求，下载不带测试 cookie 或参数，未请求 API。断网下从本地 HTML 切换日夜、跳转提取、键盘展开和触摸收起圈注、另存地图文件，无自动 HTTP 或缺图。两张图比例尺均为对应画幅宽度的六分之一。两份地图与同目录公开件及展台 ZIP 成员逐字节一致。KMZ 含唯一 doc.kml 与 12 个导览镜头。
- 原件 route.kml 为 57,410 字节，SHA-256 为 d05da5bd33f8f4e57df8f34521a6b8801a9511e0e8fd781f5e7f67083d203598。atlas.kmz 为 225,289 字节，摘要见上。展台 ZIP 以当前工作树为核对版本，公开入口指向 /downloads/xingtang.zip，不固化 ZIP 内容。以后地图更新需和导出摘要同步复核。
- 明暗版分别打印并读回一页 A4，日间带背景、夜间关闭浏览器背景选项，两版均保留夜昼图选择和两图上的圈注、数据声明及现场记录位。OpenCV 从每份 PDF 整页提取到相同的唯一目标 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=route`。PDF 无作者或外部超链接。现场资料在 G:/AI_projects/1124/outputs/v8/tools/route-book/交付/，输出样片校验值按本次 Chrome 记录。

|文件名|字节|SHA-256|
|---|---:|---|
|行唐路书-日游.html|901806|4c85e421d76f20d56891a98d188bc35619d2d180a7fa5af64bb6c14f836acc11|
|行唐路书-夜游.html|901814|bbb2f7a42623ead28bba33333f8b35dda1e4378980b518bf947850baf46c87aa|
|行唐路书-日游.pdf|1306089|b866f66b7e85a3bb5c9336e52419dd30e4726855e1f20c07289ca9fa96afaa58|
|行唐路书-夜游.pdf|2369148|767650644c1b94f95101a3e117f98b4d5bf7fc0ae5fc5fe255d2902563ac4336|

- Node 22.14.0 执行 node --experimental-strip-types --test，见 node.txt。范围为 tests/ 下 portfolio、portfolio-route、portfolio-take、portfolio-touch、hometown-atlas、hometown-earth、hometown-kiosk 和 hometown-reference 的 .test.mjs，共 42 项通过。两块图对照原始 JSON，独立核对 127 点路线、图内道路的原始端点、1,091 个完整建筑轮廓所有顶点和圈注坐标，投影回算容差 0.1 米。村为 302 个轮廓和 5 处路口，镇为 789 个轮廓和 9 处路口。镇名点和双沙盘取整中心相距约 19 米，窗口不同。取消下载、空文件、错误页、篡改、KML 不符都有负例。
- pnpm exec next typegen、pnpm exec tsc --noEmit --pretty false --incremental false 通过。ESLint 对 takeaways.ts、Takeaway.tsx、route-book.mjs 及 portfolio-take.test.mjs 使用 --max-warnings 0，通过。verify-portfolio-route.py --area offline 四主题各 1440、390 一共 8 组通过，校验两份地图及三条固定联网目标。八份夜间文件均与样片字节相同，见 offline.txt。

01:24 另跑 python -X utf8 -u scripts/verify-portfolio-take.py --area gallery。在 1440、390、320、812、920 五个宽度各切换四套主题，原作品进度、日夜、键盘和分享路径检查通过，见 gallery.txt。1440 与 390 在经典、暖居下载四款不同作品，断网复查路书及其他作品原有功能。

## 复核路径与范围

1. 从任一主题的作品集选西李庄村到口头镇，切到夜景，点「下载路书」。断网后打开 HTML，点「回到白天」，再点「圈出路口」，比对街巷和轮廓。
2. 从页首「地图与展台」直达附件，分别保存 KML 和 KMZ。联网体验区可进骑行、双沙盘或下载整个 ZIP。取完整展台需要联网，在出行前下载并解压。
3. 浏览器选择打印 A4，看一页内的圈注、现场记录、图源和二维码。用已交付 PDF 也可直接打印。纸本二维码固定指向公开候选路线。
4. 本次为本机开发环境，浏览器模拟触屏。印刷机、真机扫码、Google Earth Pro 导览实际播放、公开托管、当地路况和用户手动验收未在本轮执行。
