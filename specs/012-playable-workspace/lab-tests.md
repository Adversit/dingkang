# 012 · US4 流金请柬实测

**范围**　本地 Windows，工作树 codex/v10-lab，基线 3e39fa7。对应 [专项规格](lab.md)。下列均为北京时间。临时脚本及日志在本树 work/v10/temp，实物和截图在 outputs/v10/foil。未手动验收、未用真实手机、未导入第三方日历账号。生产检查由主控记录。

## 12 月 29 日 23:42 至 12 月 30 日 00:01 · 首轮

- 执行 pnpm assets:restore，15 份资源校验还原。node --experimental-strip-types --test tests/v10-foil.test.mjs 先记录缺失 contract.ts。实现契约后 4 项通过、2 项缺少模板。补齐播放器后 6/6 通过，见 foil-red.log、foil-stage1.log、foil-unit.log。
- node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false 首轮退出 0。专项 ESLint 报告工作台站内返回需使用 next/link，已按规则改用 Link。最终版本另测。
- 隔离启动使用 Vite 的 createServer，端口 49441。直接使用 runner 读取异步插件时出现 module runner has been closed。临时文件 site.mts 对原配置调整相对导入，先设置相同 Wrangler 环境，再静态载入 Cloudflare 插件。第一次缓存放在 work/v10/temp/vite-cache 遇到 commonjs 二次转换，换到 work/v10/temp/node_modules/.vite 后成功启动。仓库配置、共享依赖和锁文件均未改动。
- 临时 Playwright 脚本 foil_page.py 检查 1440×900 与 390×844。初稿截图 page-1440-900-x.png、page-390-844-m.png。390 长页高度 1153，下载键要滚动才能看到，320 窄屏切背面更容易让卡片离开视野。后续优化手机布局。
- 初稿运行减弱动态时，普通视口截图有卡，Chrome 长截图偶见空信封。foil_probe.py 比较同页视口与整页，发现 WebGL2 关闭画布保留且无动画重绘时的差异。开启 preserveDrawingBuffer 后再检查，390×844 减弱动态和整页截图都有卡，见 probe-first.png 和 probe-full.png。首轮观察未替代最终下载和回归。

## 12 月 30 日 00:08 至 00:10 · 真实下载链路首轮

- 在 Chrome 159.0.8154.113 运行 python -B -X utf8 scripts/verify-foil.py http://127.0.0.1:49441，分别使用 --out outputs/v10/foil/v1 --widths 1440 和 --out outputs/v10/foil/v2 --widths 390 320。启用测试浏览器的 SwiftShader 选项，手机是触摸模拟。复制操作写入隔离浏览器里的替代剪贴板。
- 1440、390 的鼠标或触摸拖动、键盘或点击翻面、三种图案、空值与超限修复、六字段定稿、双面 PNG、断网 HTML、ICS 和工作台返回通过。PNG 解码为 1440 × 2016。两份互动文件各 49,814 字节，无 HTTP 请求，闰日 19:30 对应 11:30 UTC，日历无称呼和寄语。390 下载按钮底边 y=808，首屏高 844。详见 v1/checks.json 与 v2/checks.json。
- 320 首轮在确认下载后从页面底部直接轻触页眉，未出现复制提示按钮。临时脚本 foil-tap.py 观察滚动前页眉按钮 y=-247.5，自动滚动后 y=2.5，页面未收到 click 事件。保留 tap/before.png、tap/after.png。后续按窄屏实际使用顺序先滚回页眉再触摸，不绕过控件。

00:10:18–00:10:32，320 × 568 按先滚回页眉再触摸的操作复跑，完整路径通过。证据见 v3/checks.json。下载键底边 y=784，需要一次页面滚动。手机实机与用户确认仍待验。

## 12 月 30 日 00:11–00:20 · 批量交付与故障复核

- 00:11，网页版画生成三图并排的预览图 public/assets/portfolio/foil.webp。用 Pillow 独立读取 WebP，1200 × 675、RGB、152,918 字节，未含 EXIF。预览图为虚构活动，原始对照见 cover-proof.png。
- 00:14，Node 先复现未提供 addressedCards 的错误，再扩充到 9 项通过。00:17:26–00:18:14，运行 scripts/verify-foil.py 的批量分支，见 batch/checks.json。1440 桌面一次下载 50 份 ZIP，压缩包 2,506,407 字节。390 与 320 触摸分别下载 7 份。逐份解包检查称呼、序号、路径字符、重名、保留字、日历和旧稿隔离。抽查每组第 3 份与原单张，全部可以断网翻面、取日历，未发起 HTTP 请求。清空名单、非法两列、51 份阻止交付、站内返回一并检查。
- 00:19，独立浏览器标签首次从空白页用脚本跳转 file 地址，页面未到达首帧；改由 CDP 创建标签时直接指定下载文件。验证前台、后台、恢复各阶段的 document.hidden、受信任事件、动画取消及姿态变化。随后遇到寄语换行丢失。Node 同步得到 2 项失败，见 foil-red-letter.log。
- 00:20，增加四行排版和换行保留，Node 专项 10/10 通过。抽取当前脚本的 background 和 recovery 重跑，见 recovery-green/checks.json。浏览器发送的 visibilitychange 顺序为 [trusted=true, hidden=true]、[trusted=true, hidden=false]，隐藏时已取消帧并保持姿态，恢复后继续变化。模拟模板 503、首次图片编码为空和拒绝剪贴板，重试、手动选择与原稿保留通过。模拟无 WebGL 的平面光影、减弱动态和离线分段文字通过。主动触发 WebGL2 上下文丢失后切换到 Canvas 并导出图片。上述为本地浏览器实测，故障输入系测试注入。

## 12 月 30 日 00:22:59–00:24 · 首版交付检查

终版的实物与截图在本工作树 outputs/v10/foil/final/。浏览器记录见该目录 checks.json。以下命令均在本工作树运行。

- `python -B -X utf8 scripts/verify-foil.py http://127.0.0.1:49441 --out outputs/v10/foil/final --widths 1440 390 320` 退出 0。Chrome 159.0.8154.113，桌面 1440×900、移动触摸模拟 390×844 和 320×568，鼠标、键盘、触摸、手势、图案、两面、排版、改错、提示词、单张、批量、返回及恢复检查通过。390 下载键底边 808，320 为 784。桌面首次下载 50 份，共 2,521,307 字节，两种移动宽度各 7 份，共核查 64 个文件。三份单张及三份抽样在独立断网环境分别打开并取到正确日历，样例 HTML 50,319 字节。双面 PNG 逐份解码，全部 1440 × 2016，正反面签名和高亮分布不同。上述 503、拒绝复制、图片编码失败、无 WebGL、上下文丢失、减弱动态及受信任标签切换用例随新版重跑通过。
- `node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false` 退出 0，`node node_modules/eslint/bin/eslint.js app/studio/foil components/foil public/assets/foil/*.js tests/v10-foil.test.mjs` 退出 0。对应 work/v10/temp/foil-final-tsc.log 与 foil-final-lint.log 无错误输出。
- `node --experimental-strip-types --test tests/v10-foil.test.mjs tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/calendar-overnight.test.mjs tests/calendar-review.test.mjs tests/workspace-calendar.test.mjs tests/personal-files.test.mjs tests/v9-gift.test.mjs tests/v9-gift-sample.test.mjs tests/v9-play-workshop.test.mjs tests/public-studios.test.mjs tests/astra-studio.test.mjs` 共 72/72，跳过 0。日志 work/v10/temp/foil-final-node.log。
- 本次交付范围 13 个新增文件，文字全部显式 UTF-8 回读，git diff --cached --check 无空白错误。未修改共享导航、模板构建脚本或服务器鉴权。开发服务器收到热更新时出现过 React 多渲染器提示，最终专项页面未抛出 pageerror。子树未部署，生产构建、正式入口、非 Chromium 浏览器与用户真机体验分别核验。

## 12 月 30 日 00:33–00:42 · 案例精选草样

- tests/v10-astra-launch.test.mjs 首轮缺少 lib/astra/launch.ts，接入后四项通过。九处试读与 Markdown 原文和章节核对、三部书的九条请柬组合、非法参数、首轮预告片单 book 契约已覆盖。此后主控补充 chapter 参数，最终契约另验。TypeScript 与 ESLint 在本轮草样退出 0。
- Vite 首次访问公开插画模块给路径附加 ?import，返回 500。查开发服务器转换结果后改用当前站点的完整 URL。复跑 work/v10/temp/sample-astra.py，1440、390、320、667 横屏截图在 outputs/v10/astra/drafts。插图和真实沙箱请柬可见。390 × 844 请柬的编辑入口初次位于 y=919，书名《十七秒的雪》首发排成两行。下一轮缩短样张标题，调整手机操作顺序。

## 12 月 30 日 00:47–00:52 · 首发方案第一轮

- 加入 chapter 契约后 tests/v10-astra-launch.test.mjs 五项通过，TypeScript、定向 ESLint 均退出 0。Vite 案例页的 390 × 844 请柬主操作键移至 y=742，320 × 568 默认试读键位于 y=518，手机屏内可直达。证据在 outputs/v10/astra/v2。
- python -B -X utf8 scripts/verify-astra-launch.py http://127.0.0.1:49441 --out outputs/v10/astra/initial --skip-trailer 首轮导出勘验后，自建剪贴板替身在新窗首次加载中触发属性无法重复定义。修改测试夹具为可重新定义，再用 --out outputs/v10/astra/second 运行。Chrome 159.0.8154.113，关闭 WebGL，宽度 1440、390、320、667 均完成。每组核对主动加载、暂停、系统减弱动态或正常动效、模拟隐藏页恢复、选章、提示复制、打开对应试读原文、预告片 URL、实际请柬翻面与传入后再编辑、三步选项返回、两期旧刊入口。
- 第二轮脚本还覆盖插图与请柬加载故障重试、快速切换、非法 URL 和复制受限选中文字。四份图文方案与一份备用文字稿在断网文件页无 HTTP 请求，四张图像逐份解码，每份打印两页 A4，PDF 与截图和 launch.json 在 second。原帖自述的技术细节尚无独立复现。此树不含预告片文件，按约只检查公开链接，实际打开与导出由主控联调。

## 12 月 30 日 00:57–01:00 · 取景、直达、消息与动态

- 第三轮在 Vite 开发服务器长时间热更新后，服务端日志出现跨请求异步回调、Suspense 边界切换及错误浮层，阻止点击原入口。保留 foil-vite.log、astra-third.log。定向 ESLint 另报在 effect 内同步切换弹窗。已把固定片段的消费安排到首个可见帧，等待工作台标题焦点恢复。干净重启本树 Vite 的 49441 端口。发布构建与线上验收仍待主控，不将此开发服务器现象归因到生产。
- python -B -X utf8 scripts/verify-astra-launch.py http://127.0.0.1:49441 --out outputs/v10/astra/fourth --skip-trailer 退出 0，证据为 fourth/launch.json、astra-fourth.log 及印刷页。四种尺寸均覆盖跨工具、交互、暂停、错误与导出。新增 320 像素画板和请柬完全滚出视口后停止，滚回继续。另测 /?space=play&demo=astra#issue=launch 打开和关闭，URL 其余字段保留，刷新、切换主题均未重入。陌生片段保留，站内场景开关关闭后初始插图与纸面暂停。沙箱中相同域但其他窗口、相同父窗口但其他域的模拟事件均未获消息端口，随后合法父窗口收到 ready。
- 复核输出图文 HTML 为 511,320 至 527,810 字节，文字备用版 9,404 字节。每份打印为两张 595 × 842 pt，浏览器刷新清除勾选。已检查 whale-1440-p1.png 的勾选、鲸眼特写和落书名画面，390-scene.png 与 390-end.png 展示月球列车特写和片尾。网络工具地址来自运行时域名，分支样品为本机地址。
- node --experimental-strip-types --test tests/v10-astra-launch.test.mjs tests/v10-foil.test.mjs tests/v10-shelf.test.mjs tests/astra-studio.test.mjs tests/astra-kiosk.test.mjs tests/music-box*.test.mjs，59/59 通过。node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false 与定向 ESLint（AstraStudio、AstraWorks、AstraLaunch、AstraSample、FoilStudio、Player、lib/astra/launch*.ts、tests/v10-astra-launch.test.mjs）均退出 0。日志为 astra-combined.log、astra-tsc.log、astra-lint.log。

## 12 月 30 日 01:00–01:04 · 原交付物回归

- python -B -X utf8 scripts/verify-foil.py http://127.0.0.1:49441 --out outputs/v10/astra/cards 退出 0。1440、390、320 分别解包逐一核对 50、7、7 份，独立 HTML 长 50,654 字节，无 HTTP 请求。键盘、触摸、双面 PNG、日历、返回、断网、载入失败、PNG 编码失败、剪贴板拒绝、上下文丢失和真实的浏览器可见性切换通过。日志 v10-player-regression.log。
- 使用 work/v10/temp/test-existing-astra.py 运行原 scripts/verify-astra.py http://127.0.0.1:49441 --case all --software-canvas。临时夹具将剪贴板写入测试上下文内存，首次夹具以页面为单位，导致同一上下文再次导航后丢失剪贴板，停在旧图册分享前的断言。改成上下文共享后 --out outputs/v10/astra/archive 退出 0。桌面、390、320、812、640、两期旧刊、八音盒、模拟原理、故障、蓝染与本地换图、取消、录制及下载通过，录制为 2,203,907 字节 MP4。日志 v10-astra-regression.log 和 v10-astra-retest.log。
- 额外执行 work/v10/temp/issue-themes.py。四主题和 1280、390 直达未报页面错误，两个宽度下焦点在内嵌请柬时按 Escape 都未关闭弹窗，焦点在主文档时正常。图像复核发现四种风格的新刊样式趋同。保留 outputs/v10/astra/entry 与 v10-entry-themes.log 作为改前证据。

## 12 月 30 日 01:05–01:12 · 窄屏按键

- work/v10/temp/issue-themes.py 复核四主题直达。1280、390、320 共十二组切章、复制、Esc 关闭均通过（v10-theme-mobile.log）。其中三个主题把焦点放在 iframe，夜航在弹窗本身。人工检查截图又发现灵感轨道 390 屏的暂停按钮过于贴边。
- 在临时脚本加入 iframe 内部实际按钮边界断言。第一次错误计入了隐藏的收件工具，改为检查始终存在的翻面、非隐藏的灯光按钮。再次检查发现 390 屏灵感轨道里的沙箱宽 272 像素，平面光影模式暂停按钮右边缘 287.66 像素，超出 15.66 像素。外层裁切导致 scrollWidth 断言遗漏。日志 v10-theme-metrics.log、v10-theme-metrics2.log。

## 12 月 30 日 01:12–01:15 · 四种工作台

- 取消窄屏冗余图标后重测 work/v10/temp/issue-themes.py，1280 × 800、390 × 844、320 × 568、380 × 820、541 × 375、960 × 640 与四主题共 24 组直达均可切章、复制和退出。21 组进入请柬，暂停与翻面按钮均完整可见且最小 44 × 44。390 宽灵感轨道中 iframe 宽 272，暂停按钮右边缘约 254，最窄 541 横屏的 iframe 为 214，按钮右边缘 159.5。经典、暖居、灵感、夜航桌面悬浮选中项前景色各自跟随主题。证据见 outputs/v10/astra/themes 和 v10-theme-overview.log。
- 四宽制品复核 outputs/v10/astra/final 的图文版本、文字版本和失败分支通过。末尾新加的直达暂停验证预设从暂停到播放，换主题后新页面的初始值为播放，实际操作得到暂停。改为读取初始状态、切换一次并反向切回，再复跑整个脚本。保留 astra-final.log。
- 本轮代码下 59 项同组 Node 测试、TypeScript 与定向 ESLint 退出 0。日志 astra-combined-final.log、astra-tsc.log、astra-lint.log。

## 12 月 30 日 01:15–01:17 · 第二批交接前复核

- python -B -X utf8 scripts/verify-astra-launch.py http://127.0.0.1:49441 --out outputs/v10/astra/release --skip-trailer 退出 0，Chrome 159.0.8154.113，关闭 WebGL。1440、390、320、667 各完成选书选章、三步参数、提示与验收、跨窗校验、编辑器保留输入、切回旧刊。异常、受限复制、隐藏、恢复、减弱动态、主动载入与失败恢复均通过。桌面和横竖触屏共四份图文版及一份纯文字版断网零请求，四份图文版均有四张内嵌图，五份均打印两页 A4。输出包括 whale-1440.html、snow-390.html、scale-320.html、snow-667.html 和对应 PDF。图文文件 511,340 到 527,818 字节。样品内工具以本地网址打开，站上下载时采用当前站点域名。预告片本树核 URL，整合后移除 --skip-trailer 再验。日志 astra-release.log。
- 使用同一剪贴板隔离工具运行原脚本 --case themes --software-canvas 退出 0，换肤保留本次照片、旋律、速度和原画布，播放、动效开关与离开清理均验证。证据见 legacy-themes.log 与 outputs/v10/astra/legacy-final。另用临时脚本在 390 × 844 和 541 × 375 四主题触控，八组均可实际点中光影按钮并切到暂停，在已聚焦的请柬内按 Esc 退出。日志 v10-theme-tap.log。
- python -B -X utf8 scripts/verify-foil.py http://127.0.0.1:49441 --out outputs/v10/astra/cards-final 退出 0。桌面 50 份、两个手机尺寸各 7 份，共核对 64 份。每组单张和抽样离线文件 51,120 字节，零 HTTP 请求，双面图片、日历、失败恢复、真实标签页隐藏恢复等一并复测。日志 v10-player-final.log。同样按真实份数校正 01:00 的解包记录。
- 本分支未改应用入口、书稿、预告片、服务端、账号和公共清单。等待整合构建、部署、真实手机及用户评审。
