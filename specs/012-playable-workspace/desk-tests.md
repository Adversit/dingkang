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

## 第二批　已保存待办排时

本机分支 `codex/v10-desk`，基于 `bc2da6e`，北京时间 2026 年 12 月 30 日。日志前缀 `outputs/v10/desk/d2-`，合成数据。

- 00:52–00:57　`node --experimental-sqlite --experimental-strip-types --test lib/hub/server.test.mjs`。原 22/22（before-server），先加 3 项新契约测试后 22 通过、3 失败（red）。实现服务端重算、版本与身份核验、历史撤销后 25/25（api-a）。测试内存库，不接线上。
- 00:54–00:55　`node --experimental-strip-types --test tests/desk-calendar.test.mjs`。新增直连时长、会议口令后 10/11（rules-red），改写用户主动排时下的后缀识别和口令保护后 11/11（rules-green）。
- 00:54–00:56　`node --experimental-strip-types --test tests/desk-schedule.test.mjs`。实现前模块缺失（pure-red），实现后 3/4（pure-a）。ICS 测试把原计划直接当作导出项，修正夹具以复用产品的 `calendarEntry` 转换后 4/4（pure-b）。

- 01:05–01:07　`node_modules/.bin/tsc.cmd -p work/v10/tsconfig.json --pretty false` 初次检查报预览可能为空（ts-a）。为默认时长读取加上空值分支后 TS 通过（ts-b）。`node_modules/.bin/eslint.cmd app/api/hub/calendar/route.ts components/WorkspaceCalendar.tsx components/WorkspaceCalendarComposer.tsx components/WorkspaceCalendarPlanner.tsx components/WorkspaceDaySchedule.tsx lib/hub/calendar-day.ts lib/hub/calendar-intent.ts lib/hub/calendar-openings.ts lib/hub/server.test.mjs lib/hub/use-workspace-calendar.ts lib/hub/workspace-calendar.ts tests/desk-calendar.test.mjs tests/desk-schedule.test.mjs` 初查通过（lint-a）。Chrome 159.0.8154.113 `python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421 --area flow --theme classic --width 390` 在触控模拟下执行预览、时长更改、取消、重排、保存、下载和撤销，一组通过（flow-a），PATCH 版本为 3、4，核对导出顺序与无外发备注明文。

- 01:07–01:08　`python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421 --area flow` 在 4 个主题 × 390／1440／320 像素共 12 组通过（flow-b）。主动查看 `gallery390.png`、`gallery1440.png`、`gallery320.png`，发现经典和轨道已占用与建议色块色相接近、桌面日期栏滚出、轨道宽屏图例折行。后续视觉调整另记。

- 01:09–01:10　区分占用色与块高，给经典、轨道和暖居的大屏日历加随滚动停留，压缩宽度不足时的排版，控制首次展开、取消、确认、撤销与错误焦点。复跑 `python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421 --area flow` 12/12（flow-c）。增加首开时可见比例、日期栏和焦点断言，按下 Enter 及触屏点击分别走完整提交。逐张比对 `d2-fit1440.png`、`d2-fit320.png` 与首轮，确认原位日期可见、图例对齐、建议色块与已占用同时有颜色与高度差。截图为模拟设备。
- 01:10–01:11　`python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421 --area faults` 10/10（faults-a），模拟 503、已写丢回执、无效回执、409、401、422、延后回执、失败后重读、撤销丢回执和撤销冲突。重试保留同一操作与版本，丢回执后获取到相符的云端记录，版本只增一次。409 保留对方改动，禁止覆盖。401 清空本地展示。
- 01:11　`python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421 --area updates` 2/2（updates-a）。通过真实 BroadcastChannel 触发 5 次复核，验证新版本使预览失效、核对失败锁定保存、同版本保留撤销、新版本关闭撤销及全天保护项。另 `--area draft` 2/2（draft-a），分别以访客和成员在桌面及触控模拟中追加命令，保留手动修改、固定会议和未勾选会议号，接着排入空档再统一撤回，未写云端。

- 01:12–01:13　`python -B -X utf8 scripts/verify-personal-api.py --base http://127.0.0.1:49421 --out outputs/v10/desk/api --themes classic` 10/10（api-web-a），覆盖 320 与 1440 的双页、重新连接、长清单、错误和文件中断。测试脚本默认缩短超时。补跑 `node --experimental-sqlite --experimental-strip-types --test tests/transport.test.mjs` 3/4（transport-red），原 PostgresStatement 测试加载器缺少新增模块。

- 01:13–01:14　`python -B -X utf8 scripts/verify-personal-live.py --base http://127.0.0.1:49421 --out outputs/v10/desk/live` 32/32（live-a），四主题 × 320／375／390／1440 × 成员与访客，本地复核会面时段与文件归集。修正路由依赖夹具并增加以实际 PostgresStatement 执行的 PATCH 与撤销用例后，`node --experimental-sqlite --experimental-strip-types --test tests/transport.test.mjs` 5/5（transport-b）。SQL 对接内存 SQLite，不接外部数据库。

- 01:16–01:19　用自带 `/signin-with-chatgpt` 本机入口检查 Sites 开发服，账号为预览内置用户。新工作树首次本地状态查询为 500，只有创建后空白的 D1 数据库，无业务表。停本树开发服，核对真实路径与 sqlite_master 为空，通过 Python sqlite3 按 `drizzle/0000_sad_lucky_pierre.sql` 建立 hub_files、hub_states 和 hub_state_versions 三张本地表。重启后该账号的日历返回 200、版本 0。
- 01:18–01:19　`python -B -X utf8 work/v10/verify-desk-local.py`（本机临时脚本）。首次从经典界面填入并提交 7 项真实本机日历数据时，测试误把输入顺序当作底层顺序，写入成功后顺序断言失败（int-a）。对照实际存档确认新增时逐项头插，排时采用已存列表的原有顺序，调整测试期望后从刚写好的版本 1 接续，同一浏览器两页通过真实 API 排好 3 项并撤销（int-b）。夜航页同步刷新。另以 SQLite 只读方式核对同一模拟用户日历归档 1、2 和当前 3，7 个 ID 一致，4 条固定事件逐字段相同，3 条依次为 09:30–09:45、10:30–11:00、14:30–15:15，撤销后除更新时间外逐字段还原。截图 `d2-d1-live.png`。这是实际本地 Sites 与 D1 路径，登录身份由项目自带模拟器提供。
- 01:17　重启后第一次 `python -B -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v10/desk/daybook` 在首个页面导航中超出脚本设定的 9 秒（book），未进入交互测试。后续在同一开发服按相同命令重跑（book-b）。

- 01:21–01:23　把已有批量创建时按头插顺序落盘纳入 `tests/desk-schedule.test.mjs`。第二批相关 Node 回归 191/191（node-all），另检查新增测试和所有本批 TS/JS，ESLint 退出 0，无警告（lint-b）。`verify-daybook.py` 原命令重跑通过 117 条（book-b）。

```powershell
node --experimental-sqlite --experimental-strip-types --test --test-concurrency=1 tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/calendar-overnight.test.mjs tests/calendar-review.test.mjs tests/desk-calendar.test.mjs tests/desk-public-works.test.mjs tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs tests/meeting-card.test.mjs tests/personal-time.test.mjs tests/portfolio-route.test.mjs tests/portfolio-take.test.mjs tests/portfolio-touch.test.mjs tests/portfolio.test.mjs tests/v9-portfolio.test.mjs tests/workspace-calendar.test.mjs tests/desk-schedule.test.mjs lib/hub/server.test.mjs tests/transport.test.mjs tests/hub-session-proxy.test.mjs tests/workspace-auth.test.mjs
node_modules/.bin/eslint.cmd app/api/hub/calendar/route.ts components/WorkspaceCalendar.tsx components/WorkspaceCalendarComposer.tsx components/WorkspaceCalendarPlanner.tsx components/WorkspaceDaySchedule.tsx lib/hub/calendar-day.ts lib/hub/calendar-intent.ts lib/hub/calendar-openings.ts lib/hub/server.test.mjs lib/hub/use-workspace-calendar.ts lib/hub/workspace-calendar.ts tests/desk-calendar.test.mjs tests/desk-schedule.test.mjs tests/transport.test.mjs
```

- 01:23–01:25　`python -B -X utf8 scripts/verify-desk.py http://127.0.0.1:49421` 28/28（verify），复核新建草稿、空档与登录边界。`python -B -X utf8 scripts/verify-desk-schedule.py http://127.0.0.1:49421` 全流程 26/26（flow-full），包括四套共 12 组布局与实际下载、10 组异常、2 组版本与保护项、2 组追加。查看 `schedule/member-*-preview.png` 与对应撤销截图。合成用户测试由脚本在浏览器内拦截请求。

- 01:26　停止本树 Vite，`pnpm typecheck` 退出 0（types-full）。本批未操作外部登录、真实设备、线上数据或部署。模拟器的手势、真实本地接口与用户手动验收分开记录，正式环境由主控合并后核查。

## 第三批　作品集四种阅读布局

北京时间 2026 年 12 月 30 日，本地分支 `codex/v10-desk` 基于 `f168d21`。日志位于 `outputs/v10/desk/d3-*.log`。

- 01:26–01:28　对照主树已合入的四张 390 宽截图，先在本分支加载两个合成作品入口。执行 `python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --theme classic --width 390 --area layout --out outputs/v10/desk/pre-editions`。重启开发服的首次导航超出原脚本 15 秒（layout-red）。同一命令再次加载，复现预期布局失败 `classic-390-2`（layout-red-warm），第二项只占 x=16–192，右半行空置。工具借用本页 Vite 模块，在隔离浏览器中临时替换只读目录的运行时副本，不改源码登记或共享链接。

- 01:33–01:34　`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --width 390 320 1440 --area layout` 新布局 4 主题 × 1、2、3 项 × 3 个宽度共 36 个组合通过初查（layout-a）。本轮以分享视图打开。查看 `d3-layout-390-3.png`、`d3-layout-320-3.png`、`d3-layout-1440-3.png`，确认目录、全景插画、轨道和书架的实际布局差异。初次局部 `node_modules/.bin/tsc.cmd -p work/v10/tsconfig.json --pretty false` 与 `node_modules/.bin/eslint.cmd components/portfolio/PublicWorks.tsx components/portfolio/StoryCover.tsx` 均退出 0（ts-a、lint-a）。

- 01:35–01:37　注册脚本模拟第四项「镜头展台」后，`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --area layout` 在经典普通视图 812 像素出现「十七秒的雪」末字折行（layout-b）。减少目录两侧内边距和间隙，给书名留足单行空间。再跑 `python -B -X utf8 work/v10/ed-size.py`，4 主题 × 普通／分享 × 53 个宽度共 424 组四项导航通过（boundary-a）。
- 01:37–01:38　`python -B -X utf8 work/v10/ed-jump.py` 逐本测量切换前后书名、目录、阅读按钮与模块高度。受摘录长短影响，部分尺寸按钮纵向偏移 16–32 像素（jump-a）。将相同字体和宽度下的三个短篇字号、换行高度以 CSS 网格统一测量，当前页面向读者公开选中一段。

- 01:40–01:41　重复 `python -B -X utf8 work/v10/ed-jump.py`，每主题 17 个窗口宽度，按容器宽度去重后 63 组读数，目录、上下本和读全文按钮相对位置与模块高度的切换偏差均为 0 像素（jump-b）。`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --area motion` 四主题通过，逐本确认动态开关和系统减弱动态生效（motion-a）。
- 01:41–01:43　`--area read` 初版在 320 宽经典界面，极速合成横划紧接的点击未打开新窗口（interact-a）。`python -B -X utf8 work/v10/ed-debug.py` 追踪到有效的触摸与抬手，但首次未发出 click；用 `work/v10/ed-pacing.py` 将六次连续触摸移动改成逐帧减速，首次点按有真实 click 和读者窗口（debug-a、debug-b）。验收脚本沿用逐帧手势，增加纵划及按钮定位检查，保留一次点按即打开的断言。产品页面未加入点击重试。
- 01:43–01:44　`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --area read` 共 12/12 通过（read-c）。Chrome 159 在 320 和 390 宽触屏下试读，横划循环、轻触与纵划不误选，点书后核对书名、第一章及窗口隔离；1440 宽用鼠标、键盘方向键、Home、End 和 Enter。每组验证四项导航受阻手动复制和成功复制、预览按钮位置、切换四种主题与返回。查看 `d3-final-390-read-scale.png`，四种页面均显示了木头秤正文与目标。

- 01:44–01:45　`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --area layout` 第一轮完成 512 个组合的目录位置、字号、满行、无越界、关闭动效和最小点击面积检查（layout-c），4 主题 × 工作台及分享 × 1 至 4 项入口 × 16 种宽度。查看 `d3-final-320-4-shared.png`、`d3-final-390-4-portal.png` 和 `d3-final-1440-4-portal.png`。最后一张经典工作台有一部分新作导航被顶部工具栏挡住，原脚本缺少固定导航遮挡断言，继续追查。
- 01:44–01:45　`node_modules/.bin/eslint.cmd components/portfolio/PublicWorks.tsx components/portfolio/StoryCover.tsx` 退出 0（lint-final），下列 17 文件 Node 回归 134/134（node-final）。
```powershell
node --experimental-strip-types --test tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/calendar-overnight.test.mjs tests/calendar-review.test.mjs tests/desk-calendar.test.mjs tests/desk-public-works.test.mjs tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs tests/meeting-card.test.mjs tests/personal-time.test.mjs tests/portfolio-route.test.mjs tests/portfolio-take.test.mjs tests/portfolio-touch.test.mjs tests/portfolio.test.mjs tests/v9-portfolio.test.mjs tests/workspace-calendar.test.mjs
```
- 01:45–01:46　`python -B -X utf8 work/v10/tab3.py` Chrome 真实前后台标签切换，个人与作品四主题共 8/8，隐藏时循环数均为零，恢复正常（tabs）。`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421 --out outputs/v10/desk/d3-origin --mode read` 8/8（origin-read），含三本书 24 次 PNG 下载、OpenCV 4.13.0 两种解码器对每张图五档宽度，240 次解码验证目标 URL。本条覆盖本树 49421 端口的原导出实现，主控另行验证不同链接内容和实际集成的二维码。
- 01:46　`python -B -X utf8 work/v10/ed-margin.py` 在 390 或 1440 初始窗口按「新作」后，以 16 个宽度依次重复点击。两种初始窗口的经典工作台均定位在固定顶栏下，390 时为 y=110，顶栏最下缘为 100；1440 时为 y=76，顶栏最下缘为 66（margin-a）。补充布局用例走实际「新作」按钮，增加顶栏遮挡与焦点断言。
- 01:46–01:48　`python -B -X utf8 scripts/verify-desk-works.py http://127.0.0.1:49421 --out outputs/v10/desk/d3-origin --mode search` 8/8（origin-search），含 390 触摸和 1440 键盘下的工作台搜索、命令面板、输入法、草稿与读写小说分流。将 `--mode` 换成 `layout` 后原测试 56/56（origin-layout），四主题 14 组普通入口尺寸。核对 `d3-classic-click.png`，脚本依次改变宽度并点「新作」和重新打开页面后直接点「新作」两种方式，1440 经典页均显示完整标题与导航。
- 01:49　逐字节比较 `outputs/v10/desk/d3-origin` 与 `outputs/v10/desk/public` 内按「主题-宽度-read-书名.png」命名的 24 张书卡（Python `Path.read_bytes()`），24/24 完全一致。本批更换页面中 SVG 的使用方式，保留第一批实际下载的完整二维码、中文书名及原文画面。
- 01:47–01:49　`python -B -X utf8 scripts/verify-desk-editions.py http://127.0.0.1:49421 --area all` 最终复验（all-d），4 主题、普通和分享两种视图、1 至 4 项、16 个宽度共 512/512 个布局均以实际按钮定位并检查焦点、顶栏下完整显示及导航满行。12/12 交互与 4/4 动效检查通过，桌面按 Tab 从新作依次进入四个链接与各自复制按钮。查看 `d3-checked-320-4-shared.png`、`d3-checked-390-4-portal.png` 和 `d3-checked-1440-4-portal.png`。桌面和触控均采用本机 Chrome 159.0.8154.113，手机宽度使用模拟触摸和 Chrome 的触摸事件。2 至 4 个作品使用隔离浏览器临时列表，只验真实导航、链接属性和复制，未验证新增作品站点内部行为。
- 01:49–01:50　结束本树 49421 开发服务，`pnpm typecheck` 退出 0（types）。本批只交付本地分支，等待主控合并后验证全量登记、分享来源及线上部署。真实手机与用户验收由实际结果另记。
