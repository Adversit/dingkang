# 009 · 潮汐灯港验证

对应 [灯港产品规格](lantern-product.md)。2026-12-19 北京时间，工作树 `codex/v7-astra`，本地预览端口 5175。23:08–23:09 在该树复核当前实现。测试产物放在忽略目录 `outputs/v7/lantern/`，另有双平台默认包在 `outputs/lantern/`。本记录覆盖本地专项验证，集成和发布由主控负责。

## 本地结果

| 项 | 执行结果 | 证据 |
| --- | --- | --- |
| L1 引导和关卡 | 首关一指通关。点错入口、出口后能回到正确步骤。30 关按屏幕提示均可达三星，闰年 366 日每日题确定且可解。固定岛、试转与贝壳配对保留 | `log.txt`、`first-phone.png`、`shell-preview.png` |
| L2 音画 | 实际 Chrome 媒体播放 Promise 成功，首关回看音效速率依次 1、1.125、1.25，点中间灯岛后为 1.125。模拟隐藏无新增画帧，切回后撤销有效，降动效下 920 ms 内标题重绘 1 次。抖音缓冲音频、无变速时的原速节拍、快手音效变速和播音错误由 SDK 模拟覆盖 | `browser.json`、`water-instrument.png`、`log.txt` |
| L3 进度隔离 | 独立浏览器上下文打开同题并用方向键与 Enter 过关。回原局的本地存档逐字一致。今日题 28 步三星，横向窗口另开同题不写原局。往期题、输入题号、非法或重复参数、损坏和不可写存档均有覆盖 | `challenge-desktop.png`、`archive-phone.png`、`daily-guest-landscape.png`、`browser.log` |
| L4 交付 | 真实剪贴板和 1080×1440 PNG 下载。剪贴板拒绝时链接已选中，编码失败可重试，阻断二维码模块后能下载题号版。2 张完整战绩图和 8 张 360×360 的活动与作品码，各用独立解码器逐字核对链接，10/10 一致。两个小游戏包不带网页 QR 或公网入口 | `lantern-c01.png`、`lantern-d20261219.png`、`offline-lantern-c01.png`、`copy-fallback.png`、`browser.json` |
| L5 屏幕与输入 | Chrome 159.0.8154.112，320×568、390×844、568×320、844×390、1280×720、1440×900。四种 style 直达，首关、选关、暂停、回看、重载、Escape、横竖屏切换与触控。390×844 用移动模式 DPR 3，实际画布 975×1998。检查到的控件均在画布内、无页面横向溢出。常用首屏控件最低高度 44 CSS 像素，320×568 为 41.84，568×320 为 37.13 | `browser.json`、`shell-landscape.png`、`568x320-map.png`、`320x568-result.png` |
| L6 工程 | Node 22.14.0 共 49 项通过，0 失败、跳过或取消。TypeScript 5.9.3 专项 12 个入口 0 诊断，ESLint 退出 0。两平台本地构建、读回和预检通过，默认广告关闭 | `log.txt`、`ts.txt`、`lint.txt`、`package.log` |

| 本机文件 | 包内文件数 | ZIP 字节 | SHA-256 |
| --- | ---: | ---: | --- |
| `outputs/lantern/douyin.zip` | 7 | 887868 | `30ca22c2dbc1ae3bd2f5932a65863651764f1f533a0e48395d88c71dc3005bde` |
| `outputs/lantern/kuaishou.zip` | 6 | 887609 | `cca43bb3befbd47517189fde55717d8288eac39dfced101386ca62fed61ee0d7` |

## 复核命令

在工作树根目录执行。没有安装新的项目依赖。浏览器检查使用 Python Playwright 与本机 Chrome，带 `--qr-reader` 的扩展模式需要 OpenCV、NumPy 与本地 jsQR。日题由进入游戏时的本地日期决定，脚本记录当天实际步数。

```powershell
node --experimental-strip-types --test --test-reporter=spec tests/lantern-rules.test.mjs tests/lantern-game.test.mjs tests/lantern-platform.test.mjs tests/lantern-share-qr.test.mjs
pnpm exec eslint lib/hub/share-qr.ts lib/hub/vendor/qrcodegen.ts components/LanternGame.tsx lib/lantern/*.ts tests/lantern-*.test.mjs
node scripts/build-lantern.mjs
node scripts/build-lantern.mjs --check
node scripts/run-framework.mjs dev --port 5175 --host 127.0.0.1
```

另一个终端执行浏览器和专项类型检查。

```powershell
python -X utf8 scripts/verify-lantern-product.py
python -X utf8 scripts/verify-lantern-product.py --qr-reader outputs/v7/lantern/jsqr-1.4.0-jsQR.js
@'
const ts = require('typescript');
const base = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const include = ['next-env.d.ts','lib/hub/share-qr.ts','components/LanternGame.tsx','lib/lantern/*.ts','scripts/lantern/*.ts'];
const data = ts.parseJsonConfigFileContent({...base.config,include},ts.sys,process.cwd(),{incremental:false,noEmit:true});
const errors = [...data.errors,...ts.getPreEmitDiagnostics(ts.createProgram(data.fileNames,data.options))];
console.log(data.fileNames.length, errors.length);
if(errors.length){console.error(ts.formatDiagnostics(errors,{getCurrentDirectory:ts.sys.getCurrentDirectory,getCanonicalFileName:x=>x,getNewLine:()=> '\n'}));process.exitCode=1;}
'@ | node -
```

用 [OpenCV 4.13](https://docs.opencv.org/4.x/de/dc3/classcv_1_1QRCodeDetector.html) 和 Chrome 离线空白页中的 [jsQR 1.4.0](https://github.com/cozmo/jsQR) 分别解码整张图片。桌面 Chrome 本次未提供原生 BarcodeDetector。jsQR 是测试器，取自 npm 的 `jsqr@1.4.0` 包内 `dist/jsQR.js`，归档校验 npm SHA-512 后读取。脚本 SHA-256 为 `bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859`。其 Apache-2.0 许可与临时测试器同放输出目录，不参与网页与平台包构建。

## 开发中发现的问题

- 22:27 原版 844×390 保持竖向比例，棋盘约 148 像素宽。22:35 发现即使画布内重排，旧网页外框仍会压窄横屏。改为全屏外框和左右布局，实际宽度约 309 像素。桌面两岸改成渔村、松林与水下鱼群。
- 22:35 对比监听水道的旧完整对象断言时发现新增 distance 字段。保留全部旧字段断言，增加环路距离和断入口的预期。
- 22:39–22:57 从 33 项首轮测试扩展到 43 项，实际保存战绩并检查解码。此后再补首关误触、平台音频和许可检查。23:05 专项 ESLint 报 QR 测试使用保留的 module 变量名，改成 adapter 后复核。
- 23:07 Vite 独立内存压缩会删除包括 `/*!` 在内的注释。将原始 MIT 许可移入 `QrCode.license` 后复核，单独压缩的 14,798 字节脚本保留授权及版权。最终站点构建以主控记录为准。

## 待验收

等待用户代码 review 和实际体验。实体手机、Safari、抖音与快手开发者工具、平台转发面板、广告位、商业资质、审核和生产部署待单独核实。本机二维码指向回环地址，用于同机联测。手机相机扫码必须使用正式站域名生成的卡片。音频检查覆盖播放事件、速度和静音行为，实际听感由用户确认。
