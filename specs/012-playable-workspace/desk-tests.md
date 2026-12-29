# 012 US3　个人安排和作品直达实测

记录北京时间。独立树 `codex/v10-desk`，初始版本 `3e39fa7`。Windows、Node 22.14.0、pnpm 11.25.0、Chrome 159.0.8154.113。脚本证据位于此工作树 `outputs/v10/desk/`，为匿名和合成会话。实机、真实账户、线上和用户验收分别记录。

## 基线　2026-12-29

- 23:37　`pnpm assets:restore` 报告 15 件校验还原，干净工作树。Spec Kit 前置检查 `.specify/scripts/powershell/check-prerequisites.ps1 -RequireTasks -IncludeTasks -Json` 返回本轮目录及 tasks.md。初次 Vite 将缓存放到 work/v10/vite，遇到 commonjs 重复 default export。调整为本树临时目录的 `work/v10/temp/node_modules/.vite` 保留 Vite 缓存识别。启动 `node work/v10/dev.mjs` 本机 127.0.0.1:49421，未改共享依赖。
- 23:38–23:39　`python -B -X utf8 work/v10/before.py`，复用 verify-portfolio-route 的匿名上下文，四主题、390×844 触摸模拟和 1440×900 桌面各打开个人管理及作品集，共 16 页记录。初始无页面错误。文件为 before-主题-宽度-空间.png 和同名辅助功能树。按经典、夜航、灵感轨道、暖居顺序，手机输入框顶边约 534、533、547、407 px，桌面约 349、571、311、356 px。23:40 用 `work/v10/compare.py` 在独立浏览器对照桌面截图。

## 本地迭代

- 23:45　新增的 `node --experimental-strip-types --test tests/desk-calendar.test.mjs` 在规则实现前因缺少 arrangePlans 失败，见 red.log。23:46 初次实现后同命令 8/8，见 first.log。覆盖本机识别、排时、时长、固定日程、午休、凭据、原行保留、改排与七天边界。
- 23:48　`node_modules/.bin/tsc.cmd -p work/v10/tsconfig.json --pretty false` 初版检查应用入口报 prepareCapture 的 draft 可能为空，见 first-types.log。改为保留可空的原对象，由分支完成类型缩窄。最终检查另列。

### 2026-12-29 夜间至 2026-12-30 凌晨的浏览器检查

- 12 月 29 日 23:55–23:59　第二次入口类型检查退出 0，见 second-types.log；规则和原日历、查找测试共 58/58，见 rules.log。桌面和手机初始图在 mid-*、pass2-*。首次预留按钮暖居配色冲突，夜航月亮与时刻距离过近，第二轮 320 宽灵感轨道输入框下边界超出 7.8 px。修正按钮前景及背景的样式优先级，移开月亮，收紧窄屏轨道间距。23:58 用 work/v10/probe.py 从命令面板录入原句、排时，见 probe.log。
- 12 月 30 日 00:00–00:01　日程示例「明天 9 点开会」带空格时，新增测试出现预期 09:00、实际无时刻，见 clock-spaces-red.log。修正中文时刻及冒号空格后 10/10，见 clock-spaces-green.log。排时后按时间排序、按原始偏移定位再次 10/10，见 clock-order.log。初版 ESLint 0 错误，沿用 3 个已有 img 提示，见 first-lint.log。
- 00:01–00:02　`python -B -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v10/desk/daybook --area layout`，四主题、访客及模拟成员各 320、375、390、812、1280 宽，40/40，见 layout1.log。检查原示例、手改、选择、下载、未保存保护、日期点击和键盘移动。320 宽灵感轨道输入框下边界 676 和 678 px。
- 00:03　`python -B -X utf8 work/v10/smoke.py` 及参数 night-harbor kinetic cozy，调用 verify-desk.py 中的 check_plan 通过 8 组首页输入、追加、勾选、排时、撤回、下载、模拟账号一次提交与历史。见 smoke.log、smoke-other.log、smoke/。发现 390 宽的默认时长标签竖排，调整选择框样式优先级。全量复查另列。

- 00:05–00:08　`python -B -X utf8 scripts/verify-desk.py http://127.0.0.1:49421` 在四主题、390 和 1440 宽、访客和合成账号安排 16 组，访客空档、过期、周末、顺延、换主题保留和撤回 8 组，账号异常 4 组，均完成，见 desk-full1.log。模拟断网重试版本 [3,3]，切人收到 401 后清空，冲突 409 重读后 [3,5]。同命令加 `--width 320 --area plan` 8 组，见 desk-narrow1.log。下载内容独立按 ICS 解读，访问者无 PATCH，正常成员一次提交，保留来源顺序和选择。
- 00:08　`node --experimental-strip-types --test tests/desk-public-works.test.mjs` 在建目录前缺少 public-works.ts，加入后 2/2，通过实际小说读取器逐条检验原句和目标，见 books-red.log、books-green.log。
- 00:12–00:13　`python -B -X utf8 work/v10/works.py` 试读区第一次走查，四主题各 320、390 和 1440 宽，见 books1-主题-宽度-{top,shelf}.png。320 宽时经典、夜航和暖居标题折为两行。入口 tsc 同上，退出 0，见 third-types.log。作品相关脚本纳入 ESLint 后 0 错误，同 3 个 img 提示，见 second-lint.log。

- 00:18–00:19　`node --experimental-strip-types --test tests/lantern-share-qr.test.mjs` 新增短篇目标规则初测 10/11，三条短篇分享路径尚未开放，见 card-red.log。接入固定路径后 11/11，见 card-green.log。既有暗码、字段、授权和开源声明测试全部保留。`node --experimental-strip-types --test tests/desk-public-works.test.mjs` 加上原作者标记和版式行长后 2/2，见 card-books.log。
- 00:20–00:21　`python -B -X utf8 work/v10/works.py books2 320 355 390 768 960 1440` 24 个访客窗口，标题实际高度均为一行行高，页面宽度吻合视口，见 books2.log、books2-主题-宽度-{top,shelf}.png。查看四套 320 宽、768 和 960 宽实图，启用 340 宽紧凑顶栏后仍可在 320×680 看到主操作。初版书卡在真实浏览器下载 1080×1620，见 probe-card.log。Windows 简体中文 OCR 将两个「百」误读为「白」，见 probe-ocr.log。改为 48 px 常规体原句和 42 px 署名，更易在手机阅读。
- 00:22–00:23　`python -B -X utf8 work/v10/card.py` 与 `powershell.exe -NoProfile -NonInteractive -File work/v10/read.ps1`，抽取四个主题四张卡，原图 OCR 逐张能读出书名、完整原句、署名和扫码提示。夜航雪篇分隔点读为小数点，二维码附近夹杂符号，见 probe-card2.log、probe-ocr2.log。OpenCV 普通及 ArUco 解码 1080、540、390、360、320 宽均得到同一本机书址。全书目另列。

### 作品、字幕与扫码检查

- 00:24–00:26　`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421 --theme classic` 首次在雪篇 360 px 的普通解码失败，ArUco 同图可读。更改码区边长 408 → 405，使模块按 3 倍对齐。见 books-first.log、books-read-b.log。布局首检发现灵感轨道旋转后书封超出实际可点范围 8–12 px，改为将变换直接施加在链接本身。相同浏览器命令加 `--mode layout` 后四主题各 14 宽共 56 组检查通过，见 books-layout-a.log、books-layout-b.log。
- 00:26–00:29　离线浏览器用本地 Vite 提供模块，分别装入 `https://dingkang.vercel.app` 模拟来源和本机来源。先前正式地址同形的雪篇 360 宽有 3 个样本普通阅读器未识别，见 origin-b.log。局部 JS 对照时遇到连续下载超时，改用同一离线页读取本地 PNG blob 作编码比对。官网同形和本机都用两段字节及 M 级纠错，保留原分享目标的码型，见 origin-splitM2.log。`python -B -X utf8 work/v10/check-origin.py` 去掉试验替换后，四主题三书、两来源、5 尺寸、两种解码 240/240 同址。见 origin-c.log。未访问线上，也没有真实手机摄像头实扫。
- 00:28　`python -B -X utf8 work/v10/future.py` 只在浏览器中临时补入主控的两个目标名及固定路径，四主题分别检验 320–1440 中 24 种宽度、复制及拒绝后手选，无文字折断或命中区错误，见 future-first.log。示意图 third-gate.png。两条路由本体、上线后的跳转和扫码由集成时复核。
- 00:29　`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421` 在 390×844 触控模拟和 1440×900 桌面，四主题分别打开书架、独立首章、拒绝后手选、再次复制、模拟 PNG 空结果重试、共 24 次真实下载，OpenCV 4.13.0 两种阅读器回读 240/240 当前本机书址，见 books-read-c.log。Windows 简体中文 OCR 见 origin-ocr.log，三处原句误识，四主题 12 张并排核对见 origin-12.png。暖居《木头秤》的横线穿过原句，轨道《十七秒的雪》的车轮末端被裁切，调整了线距、版面与车体位置。复验另记。

- 00:28–00:31　`python -B -X utf8 work/v10/check-origin.py` 更新车轮和暖居横线后 240/240 同址，见 origin-d.log。鲸篇第一排文字过密，改选第一章给鲸办户口的段落，再运行同命令，见 origin-e.log，仍为 240/240。正式地址形状的 12 张图由 `powershell.exe -NoProfile -NonInteractive -File work/v10/read.ps1 outputs/v10/desk/origin/official-*.png` 在 Windows OCR zh-Hans-CN 回读，见 origin-ocr-e.log。12 个书名正确。00:38 使用原图的文字框再读，按汉字核对，11 张完整，夜航鲸篇「我说」连读为「兑」。打开原始输出对照确认图上是「我说了句」，并核对书名、扫码说明、署名，见 origin-ocr-quote1.log 和 pgroup2.png。识别结果中的直引号和标点不作为源稿内容。
- 00:33–00:34　`node --experimental-strip-types --test tests/desk-public-works.test.mjs` 初次缺少 findPublication，实作后 3/3，见 book-search-red.log、book-search-green.log。`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421 --mode search` 四主题 390 触控和 1440 桌面共 8/8，分别从日历带着草稿，通过命令和目录查找书名、查看首章、中文输入法不误触、清除后保留草稿和写作入口，见 search1.log、book-query.png。
- 00:37–00:38　初轮汇总 Node 133/133，ESLint 0 错误，同三处 img 提示，入口类型检查退出 0，见 d1-node.log、d1-lint.log、d1-checks.log。调整公开页的滚动留白后，在 1440 宽暖居点击「新作」时，作品区滚到静止的鼠标下方，触发 pointerenter 导致默认试读切换为雪篇。该轮 7 组通过，最后 1 组捕捉到此问题，见 d1-books.log 和 cozy-focus.png。

### 第一批复核　12 月 30 日 00:37–00:48

`BASE=http://127.0.0.1:49421`。访客路径覆盖登录前的临时试用台与无需会话的公开作品链接。命令使用清洁临时会话，无外部服务调用。

- 00:37–00:41　`python -B -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v10/desk/daybook` 共记录 117 条 PASS，见 d1-daybook.log。含布局 40，通知 24，跨夜 32 及 21 条输入、手改、历史、保存中断、登录切换与冲突复核。个人管理部分在此后首批中无变动。
- 00:40–00:42　`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421 --theme cozy --width 1440` 专门核对首次跳转后选书。先失败于标题为雪篇，改为收到实际移动才跟随鼠标，复核通过。见 focus-shared-red.log 和 focus-shared-green.log。键盘聚焦和手机按钮仍可切换。
- 00:43–00:46　`python -B -X utf8 scripts/verify-desk.py http://127.0.0.1:49421` 共 28 条 PASS，`--width 320 --area plan` 追加 8 条 PASS，见 d1-flows.log 和 d1-narrow.log。带入、追加、键盘和触摸输入、保存过程、草稿保护及导出回读均使用浏览器自动化。
- 00:43–00:46　`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421` 共 8 组，24 张真实下载逐个通过 5 种宽度、2 种解码器，见 d1-read.log；同命令加 `--mode layout` 共 56 组，见 d1-books-layout.log。包括 812×375 横屏、320×680 触控模拟、1440×900 桌面。临时三入口注入重新跑 96 个样本，见 d1-future.log、third-gate2.png，最终读书卡组合对照见 pgroup2.png。
- 00:44–00:47　`python -B -X utf8 scripts/verify-portfolio-route.py --base http://127.0.0.1:49421 --out outputs/v10/desk/portfolio --area layout` 共 20 条 PASS，参数改为 `--area internal --themes classic cozy` 及 `--area internal --themes night-harbor kinetic` 共 8 条 PASS，见 d1-portfolio.log、d1-public-hand.log、d1-public-hand2.log。原八音盒试用、切换展品、回到作品区和地图路径在本地复测。
- 00:44–00:46　`python -B -X utf8 scripts/verify-workspace-visitors.py --base http://127.0.0.1:49421 --out outputs/v10/desk/visitors --cases handoff spaces` 共 16 个 ok，`python -B -X utf8 scripts/verify-visitor-search.py --base http://127.0.0.1:49421 --out outputs/v10/desk/find` 共 5 个 PASS，见 d1-visit.log 和 d1-search.log。覆盖原有访客模块跳转和村镇模糊查找能力。
- 00:43–00:46　`python -B -X utf8 work/v10/motion.py` 四主题动态与降低动态切换完成，见 d1-motion.log。受管页切标签时没有触发隐藏，另用 `python -B -X utf8 work/v10/tab.py` 建立隔离标签。初始化脚本需先启用 Page 事件，第二次在展品水合前读取 DOM 过早，见 d1-tabs.log、d1-tabs2.log。以可操作状态为准，八个页面实测可信 hidden / visible 事件，隐藏运行数为零，回到页签恢复为原运行数。个人空档时钟按经典、夜航、灵感轨道、暖居依次 0、2、1、1，试读书封同时只动一本。见 d1-tabs3.log。
- 00:37–00:48　自动验证命令如下。Node 共 133/133，见 d1-node.log。第二轮 ESLint 退出 0，沿用 app/page.tsx 两处与 HubLaunchpad.tsx 一处 img 提示，见 d1-lint2.log。Vite 停止后执行全仓类型检查，退出 0，见 d1-types-all.log。

```text
node --experimental-strip-types --test tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/calendar-overnight.test.mjs tests/calendar-review.test.mjs tests/desk-calendar.test.mjs tests/desk-public-works.test.mjs tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs tests/meeting-card.test.mjs tests/personal-time.test.mjs tests/portfolio-route.test.mjs tests/portfolio-take.test.mjs tests/portfolio-touch.test.mjs tests/portfolio.test.mjs tests/v9-portfolio.test.mjs tests/workspace-calendar.test.mjs
node_modules/.bin/eslint.cmd app/page.tsx components/HubCommandPalette.tsx components/HubLaunchpad.tsx components/WorkspaceCalendar.tsx components/WorkspaceCalendarComposer.tsx components/WorkspaceCalendarOpenings.tsx components/WorkspaceCalendarPlanner.tsx components/WorkspaceClock.tsx lib/hub/calendar-intent.ts lib/hub/calendar-openings.ts lib/hub/calendar-review.ts lib/hub/use-workspace-calendar.ts tests/desk-calendar.test.mjs components/portfolio/PublicWorks.tsx components/portfolio/StoryCover.tsx components/portfolio/ProjectJump.tsx components/portfolio/Portfolio.tsx lib/hub/public-works.ts tests/desk-public-works.test.mjs lib/hub/share-qr.ts tests/lantern-share-qr.test.mjs lib/hub/reading-card.ts
pnpm typecheck
```

本批为工作树独立本机验证，未发布、未操作线上数据库、未动真实账户或外部存储。真实设备扫码、手机浏览器保存到相册、正式部署和用户代码及手动验收另计。局部对照脚本放在忽略目录 work/v10/；随源提交的回归入口为 scripts/verify-desk.py、scripts/verify-desk-works.py 和 Node 测试。
