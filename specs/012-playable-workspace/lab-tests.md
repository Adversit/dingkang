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

## 12 月 30 日 01:23–01:24 · 镜头展台公开配方

- node --experimental-strip-types --test tests/v10-aperture*.test.mjs tests/lantern-share-qr.test.mjs 初次退出 1，二维码拒绝新路径、配方模块尚未创建；原 10 项通过。加入正式白名单限定路径、统一配方与演示数据后 17/17 通过。日志为 work/v10/temp/aperture-red.log 和 aperture-c1.log。
- 覆盖 384 种设置的公开序列化、无刻字、版本和越界拒绝、错误域名与夹带参数、旧分享、亮孔与景深变化、拆装先后、自动讲解顺序。实际像素解码和进入展台尚未验证。

## 12 月 30 日 01:30 · 机械样机

- 在受控的 Playwright 页面直接装载开发站点 /lib/aperture/bench.ts，Chrome 启用软件 WebGL，执行 work/v10/temp/probe-optic.py first，退出 0。八个机位的前后镜、五组拆解、轴向和配色图见 outputs/v10/aperture/first，中心点分别可识别镜筒与拆解中的光圈。首轮发现斜看镜面时反射过弱、筒内银色边缘偏宽。继续调整机位、镀膜和黑色遮光圈。

## 12 月 30 日 01:31–01:47 · 光影、后备结构图与页面第一版

- 本机程序画面 Third 版在斜视时增加随视角位移的入瞳示意。镜组分离时撤去该效果，显示实际九叶网格。work/v10/temp/harbor.py third 捕获同亮度 f/1.4 与 f/16 在两处焦点下的画面，能看到远灯光斑、纸船折面与收小光圈后的清晰范围。证据在 outputs/v10/aperture/third 和 poses。
- 关 WebGL 的结构平面图首轮侧边纹理落在背面，正面刻字倒置。按镜轴修正贴图方向，同脚本 flat2 保留复测。两种展台复用同一套部件投影。
- 第一版 TypeScript 和专项 ESLint 退出 0，日志 aperture-tsc1.log 与 aperture-lint1.log。work/v10/temp/capture-optic.py ui1 1440 390 320 667 826 启用 Chrome 软件 WebGL，五种尺寸均可打开页面、拆开镜头、进入分享、开始演示，页面没有横向溢出。图像保留 outputs/v10/aperture/ui1。此轮只核视图，未验码或下载。观察到 390 宽样片底部超出第一屏、320 的分件键过窄，手机演示与分享入口只有图标，桌面演示额外出现站点反馈页脚。

## 12 月 30 日 01:49–01:51 · 窄屏与备用视图

- 手机单行配色、按钮文字和展示模式页脚调整后，首次加载因 JSX 条件末尾漏花括号返回 500，记录 op-uiflat.log。复查原模板补齐括号，独立请求恢复 200。work/v10/temp/capture-optic.py flat-ui3 390 320 568 430 1440 在无 WebGL Chrome 下退出 0，全部走可交互矢量图。核对 390 的完整样片、320 的 44 像素分件按钮和 568 横向切换。1440 演示页高度恢复 900。操作按钮及演示界面见 outputs/v10/aperture/flat-ui3。

- 12 月 30 日 01:56（北京）。`python -B -X utf8 scripts/verify-aperture.py http://127.0.0.1:49441 --out outputs/v10/aperture/paper3 --case paper` 退出 0。Chrome 159.0.8154.113 的 1440 三维松绿整镜、390 无 WebGL 酒红卡口分别刻字、查看或切换参数、下载、重新打开。两个 PNG 展签为 1800×2400，透明图 1920×1600 的 alpha 非空占比为 52.3% / 25.8%。两张展签均在原尺寸和整图缩到 390 / 320 宽时由 OpenCV QRCodeDetector、QRCodeDetectorAruco 各自解出完全匹配的 https://dingkang.vercel.app/studio/aperture 地址，共 12 次。重开时保留展品配色、焦点、光圈与部件，去掉源查询串和刻字。剪贴板替身及拒绝时手选均覆盖。通过拦截上下文将正式域名映射到回环 Vite，未访问线上。前两次夹具丢失 CSS 请求 Accept 或保留跨域 Origin 导致全局样式缺失或开发服务器拒绝脚本。转发 Accept 并保持本地源后布局及启动检查通过，应用未为此放宽跨源限制。见 `paper3/review.json`、`placard-*`、`cutout-*` 与 `export-*`。

- 02:01。「拆开」在窄屏下可能仍在屏内，镜头本体已随页面滚到屏外。首测 320×568 试拍后点击，屏外画面保持旧图，紧接着点前镜组失败。改成点拆装或切换角度时让整个展台就近回到视野。正面配色区太窄的问题，增加一道与镜身同色的漆边。首次用 SHA-256 要求复位整帧完全一样时，焦点环和抗锯齿使 915×532 内有 110 个像素差异，改验平均像素绝对差 <0.25、不同角度 >3、换色后正面差异超过 16 的像素至少 0.7%。`--case control` 的 `control4/review.json` 记录 1440 和 390 的软件三维通过，然后触发上述 320 问题。修改后用 `work/v10/temp/isolated-control5.py` 单独调用相同 controls，320 竖屏与 667 横屏禁用 WebGL 均通过，含触屏转动、两指缩放、四配色、双焦点、五个可选部件、模型点选、拆装和手选提示。待重跑全部。
- 02:01。`scripts/verify-aperture.py … --case fallback` 的 `fails2/review.json`，Chrome 159.0.8154.113 的 390 强制丢失 WebGL 上下文然后恢复、320 禁 WebGL 重试保留二维示意，均保留配色、部件与光圈。拒绝越界链接，页内换片段恢复，模拟一次 toBlob 空文件，收到提示且没有下载事件，重试后得到 1920×1600 PNG。最初的测试直接使用 Python 内建 append 监听 Playwright 事件时出错，改用 lambda 后复验。

- 02:05。首轮自动演示暂停同时阻断手势。按下暂停后改为冻结播放进度，弹窗才阻断手势。Playwright 强制前后台测试见 `tour2/review.json`。1280 三维与 320 二维均在演示中手动跳段、手动换焦点、暂停后直接拖动接管、Escape 与按钮恢复原配方。原始 CDP 第二页签让 Chrome 产生可信 visibilitychange，切走 3.8 秒后 DrawElements 计数与演示首段标题保持不变，切回继续推进。320 缩到 410 高后接着触发滚动时，上一轮脚本还未核对「演示」是否已生效，出现等待下一段超时。独立 `isolated-tour-scroll2.py` 在确认演示进入首段后滚离展台，离开视口 3.4 秒内保持 5 次绘制，返回后 7 次，标题前进到下一段。正在把这个检查合入整套重跑。

- 02:07。离屏整套复测定位到输入夹具。CDP 极高速发完 6 个手势点并立即点击「演示」时收到 pointerup 和 touchend，Chrome 没派发 click，移除改视口仍如此。测试将整段手势分布在 360 ms 后，`isolated-gesture5.py` 收到完整 click 并确实进入演示。应用保留浏览器原生点击规则。
- 02:07。加做 384 种配方二维码穷举。隔离正式域加载浏览器现场代码，以二维镜头逐张生成完整展签，Chrome 高质量整幅缩成 320 和 390 宽，另将分享码缩成 115 与 150。OpenCV ArUco 四档均 384/384，普通检测器为 371、380、383、383，均无错读。见 `work/v10/temp/isolated-matrix1.py` 和 `outputs/v10/aperture/matrix1/readings.json`。继续比较全图取整位置与二维码尺寸。

- 02:10。主动演示和真实后台重跑 `tour4` 完整通过，包含 1280 三维、320 二维、真实第二标签遮挡 3.8 秒、缩到 320×410 时滚离后返回，未提前换段。两轮二维码结果 `matrix2` 与 `matrix3`：设手机弹窗 123 / 桌面 164 像素宽，展签码每格 17 像素，320 与弹窗双检测器全通过。390 宽的普通检测器 377/384、380/384，ArUco 仍全通过。保留实际漏读记录。
- 02:11。新增禁用全部画布后的恢复检查，复现启用后试拍图空白。改成可用时再挂载试拍区，不能画图时保留可复制链接和重试入口。`fails3` 重新执行 `--case fallback` 通过，含恢复后采样点 alpha、原镜头状态、复制按钮、禁用下载、禁 WebGL 和上下文丢失。
- 02:12。Node 增加独立三维旋转核对，4 种画幅、6 种部件选择、7 个水平角、4 个俯仰角，共 672 种取景，另看 201 个中间位置。Node 22.14.0 的 `node --experimental-strip-types --test tests/v10-aperture*.test.mjs tests/lantern-share-qr.test.mjs` 19/19，日志 `work/v10/temp/aperture-c2.log`。

- 02:18。主脚本 `python -B -X utf8 scripts/verify-aperture.py http://127.0.0.1:49441 --out outputs/v10/aperture/first-all --case all` 退出 0。1440/390 三维与 320/667 二维的实拍组合、鼠标或触摸/捏合/射线点件、5 组拆装、4 色、正背、放大、复位、光圈、焦点、提示与拒绝分支通过；1280、320 的演示，以及 826、568 的减弱动画，568×320 首屏能完整显示拆装键。减弱动态时一次转向只绘制一帧，留在弹窗和停止操作后均未继续画。保存的背面透明图和正面像素确实不同。临时测试及手机为桌面 Chrome 模拟。
- 02:20。初始全域测试普通检测器出现漏读。调整展签码每个单元尺寸，在 Chrome 的整幅缩图与两档弹窗尺寸检查定位。第一次修订位置结果 `matrix4` 普通检测 1533/1536，ArUco 1536/1536。用相同生成器比较多个固定位置，选用展签坐标 (1032,1667) 和边长 697。正式脚本 `--case matrix --out outputs/v10/aperture/matrix5` 再次生成全部 384 张二维展签，普通与 ArUco 两个检测器对每项整图 320、390 宽，加上分享码 123、164 宽，全部得到严格一致的正式网址，合计 3072/3072。实际下载重跑 `--case paper --out outputs/v10/aperture/paper4`，三维、二维和原图、两档手机宽均 12/12。前者用浏览器高质量整幅缩小，后者用 OpenCV 面积重采样。保留两个探测器均应解出的回归断言。未做印刷品和实体手机扫码。

### C 最终交接 · 2026-12-30 北京时间

- 02:20–02:23。禁 WebGL 的 `work/v10/temp/isolated-boot1.py` 首次在网络记录里发现 bench、three、model 等 9 个三维资源。按 C2 补充合同把上下文获取提前，复用同一块画布。相同检查 `isolated-boot3.py` 已无这些请求。阻塞首个三维动态分包时先拆装并换配方，另模拟加载中丢上下文、网络中断后重新加载，均恢复到酒红、f/11、远处灯塔与后镜组。修改后的窄屏手记标题一行，正文 16 像素，滚动时保留关闭按钮。
- 02:23。全树 `node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false` 与 `node node_modules/eslint/bin/eslint.js app/studio/aperture components/aperture lib/aperture lib/hub/share-qr.ts tests/lantern-share-qr.test.mjs tests/v10-aperture*.test.mjs` 均退出 0，无诊断。日志 `work/v10/temp/aperture-tsc3.log` 与 `aperture-lint3.log`。02:24，`node --experimental-strip-types --test tests/v10-*.test.mjs tests/lantern-share-qr.test.mjs` 扩到 42/42 通过，见 `aperture-c3.log`。
- 02:23。临时 `node work/v10/temp/aperture-weight.mjs` 为独立 Vite 内存打包，排除 React、Next、图标和工作台共用组件，模块单独 gzip 大小相加。入口、静态引用和样式共 22,140 字节，照相机及 Three.js 分包 143,277 字节，交付绘图、二维码分包 8,706 字节。见 `outputs/v10/aperture/isolated-size.json`；这组数描述独立构建条件，站点构建、访问链路及设备性能另验。
- 02:24。无 WebGL 按需载入修改后重跑 `--case matrix --out outputs/v10/aperture/matrix-final`，四档×双检测器仍为 3072/3072，详见该目录 `review.json` 与 `readings.json`。浏览器通过实时镜头代码生成四版缩略图，选用 `hero-final/forest.webp` 作为 `public/assets/portfolio/aperture.webp`，1200×675、100,868 字节，最终版逐字节一致。没有第三方模型文件、客户照片或名称。

- 02:25。`python -B -X utf8 scripts/verify-aperture.py http://127.0.0.1:49441 --out outputs/v10/aperture/complete --case all` 退出 0。Chrome 159.0.8154.113，含三种慢启动情形、刻字与输入边界、异常片段、真实下载两种展签及透明图，复制成功替身 / 拒绝、无权限画布 / 恢复、图像编码失败 / 重试、Canvas 二维结构图、三维丢失 / 重试。两张实际展签每张 1800×2400，普通和 ArUco 两个检测器在原图及整张缩至 390 与 320 宽时共 12/12，重开保留预设且无刻字和查询串。1920×1600 透明图外缘 8 像素透明，正背不同。桌面、触屏等宽高从 320×410、320×568、390×844、568×320、667×375、826×768、1280×720 至 1440×900 分项执行。826 与 568 转到正面时分别 55、56 次绘制，减弱动态后均为 1 次，空闲与被弹窗覆盖时停止。演示中切到 Chrome 真正的另一个标签页 3.8 秒，WebGL 绘制调用数与标题未变，切回继续。离屏测试也通过。检查 `complete/review.json`、`input-*`、`tour-*`、`motion-*`、`export-*`、`placard-*`、`cutout-*` 和 `retry-*`，已自审窄屏、横屏、桌面与成品。
- 范围包括独立开发树的 Vite 回环地址、匿名隔离页面、Chrome 软件 WebGL 2 和禁用 WebGL、桌面端模拟触屏及剪贴板。实物打印、真实手机、硬件 GPU、其他浏览器、主站导航接入、托管部署与用户手动验收待各自环境确认。主控维护账本，办理公共入口与合并，检查 `lib/hub/share-qr.ts` 的既有白名单和本站新增条目同时保留。
