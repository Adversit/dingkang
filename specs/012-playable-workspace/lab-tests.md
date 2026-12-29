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
