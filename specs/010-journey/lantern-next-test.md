# 010 跳潮双鲸 · 验证记录

测试于 2026-12-25 北京时间进行。入口为本机 49331 的匿名浏览器，无真实账号、转发及广告请求。

## 需求基线和第一次模型核对

- 22:38 Chrome 390×844 触摸环境打开 /?space=play&demo=lantern，主线一按提示可赢，原结果页能再玩相同题。证据在 outputs/v8/arcade/lantern-before.jpg、lantern-win-before.jpg。
- 22:43 首版 rules.ts 在 node --experimental-strip-types 下逐号生成 10000 张海图，对 sourceRow、targetRow 和 cells 组合去重，每步实际执行 hint、rotate、trace。得到 10000 种初态，目标 2 至 11 步，共 52858 步，每图在目标内接通。此项初查后由固定用例回归。

## 规则、首轮触摸和扫码白名单

22:48 在 Chrome 390×844 匿名环境从 w0000 冷启动，用画布触控区的中心位置依次点亮两岸，再按「下一张海图」。截图 outputs/v8/arcade/w0.jpg、w0-a.jpg、w0-b.jpg、w1.jpg 记录两步、接力、三星和四步下一题。1366×768 另看 w1734 上下两侧跨度。此后补了深水鲸影，最终画面见后续记录。

22:49 node --experimental-strip-types --test --test-reporter=spec tests/lantern-rules.test.mjs tests/lantern-share-qr.test.mjs，16 项通过。全题号的独立相邻连通检查、8 个题号的最短搜索对照、旧主线与全年日题、扫码分享白名单与非法参数均通过。初版专项 tsc 和 ESLint 无诊断。

22:50 node --experimental-strip-types --test --test-reporter=spec tests/lantern-game.test.mjs tests/lantern-platform.test.mjs，42 项通过。双端离线宿主调用真实 game.js，模拟触摸、暂停、分享回调、冷启动与再次唤醒。双鲸新测试检查未创建激励广告及未触发展示，单独的老用例使用内存替身核对奖励回调。

22:52 Chrome 首次下载时，OpenCV 4.13.0 整图没有识别 w0000 的 cozy 题号。使用页面真实 Canvas 在相同地址下对比多个尺寸和四种主题。海报用 104 逻辑像素，37 格矩阵的单格由 5 增到 6 像素，原始 PNG 全图由 OpenCV 和 jsQR 各还原一次。22:53 桌面按「提示」时发现首个引导已选中，重复请求相同标记没有触发聚焦。改为收到提示指令时同时刷新键盘焦点。

22:54 重建无广告包并以 node scripts/build-lantern.mjs --check 只读预检。两份压缩包以 Python zipfile 检查 CRC 和逐项字节，分别为 7、6 个文件。记录在 outputs/v8/lantern/build.txt 和 check.txt。

同一时段重跑 010 浏览器手机、桌面、键盘、战绩 PNG 双识别、分享跳转、窄屏、横屏与降级项均执行成功。009 旧脚本扫码环节在地址 http://127.0.0.1:49331/?space=portfolio&view=show&work=research&style=night-harbor 的 360 像素图发生 OpenCV 识别失败，检查不同域名和两种引擎以确定范围。保留 009 原断言。

## 交付检查 · 22:57

1. 规则与宿主 58/58，无跳过。执行 node --experimental-strip-types --test --test-reporter=spec tests/lantern-*.test.mjs，详见 outputs/v8/lantern/node.txt。pnpm exec tsc -p work/v8/arcade/tsconfig-lantern.json 沿用仓库 tsconfig，关闭写出和增量，纳入灯港组件、lib/lantern、共享二维码与 scripts/lantern。相同范围加 tests/lantern-*.test.mjs 的 ESLint 无诊断，git diff --check 无空白错误。另以 Python 严格 UTF-8 读取变动中文文件。
2. python scripts/verify-lantern-next.py --base http://localhost:49331 --qr-reader <本地 jsqr@1.4.0/dist/jsQR.js 路径> --include-previous，Chrome 159.0.8154.113。实测 390×844，DPR 3，先完成主线再点双鲸，试听开关、试转、撤销、后台停帧、两步三星、战绩扫码、换图分享与旧档一致。海报为 1080×1440。两个声部在自动回看与手动点鲸时都按 0.75 和 1.5 倍速触发，记录 HTMLAudioElement.play 成功和倍速，不评价用户设备外放。1440×900 键盘打开扫码结果，立即确认下一题并连续四次提示至三星，重玩回家后原档逐字一致。减弱动态 1050 毫秒重绘 1 帧。320×568 与 568×320 下检查输入、拒绝剪贴板、旋转屏幕及扫码不可用的题号版导出。各测点画布外控件和水平溢出均为 0。390 宽控件最小高 44 CSS 像素，320 宽 41.84，568×320 横屏 37.13。
3. 同一命令复用 009 脚本，无删改原断言，localhost 域下原回归全通过，所有检查拦截对外写入。证据在 outputs/v8/lantern/browser.json、relay.png、result.png、lantern-w0000.png、desktop.png、narrow.png、landscape.png 及 previous/。同机用本地代码模拟三种源，每种核对 17 个整图样本和 8 个独立方码，全部战绩整图均经 OpenCV 与 jsQR 双读。研究和家乡作品集的部分独立方码存在 OpenCV 差异，见 outputs/v8/lantern/domain-check.json，交给共用二维码专项。测试二维码链接指向本地浏览器验收站，样本请勿直接转发。
4. outputs/lantern/douyin.zip 890217 字节，解压 943882 字节，SHA-256 为 3563bc574fc7b337f058af805c2cffb107a13a1b8db13bc9ca7444c23448f247。kuaishou.zip 889960 字节，解压 943588 字节，SHA-256 为 8d63c486e8ded7faf1082436754df5b8ef6f6893131f39a79d907c84aebf934b。原始入口命令 node scripts/build-lantern.mjs，不带任何广告参数。
5. 本次无平台账号、上传、广告调用、付款和发版。双端开发工具导入、平台真实分享、实体手机、用户体验与上架审核待验。
