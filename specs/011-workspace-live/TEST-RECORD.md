# 011 · 测试与发布记录

记录时间均为北京时间，截图和完整日志在本机 outputs/v9。各专项验证的范围按分支和版本分开。

- 2026-12-26 11:10　开发基线 a971084，pnpm assets:restore 校验 15 项，无需恢复文件。
- 11:16　.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks（SPECIFY_FEATURE=011-workspace-live）识别正确目录和 tasks.md。
- 11:19–11:22　node --experimental-strip-types --test tests/hub-theme.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs。先复现搜索、保留地图参数和二维码三个失败（42/45），加入七个目的地后 45/45。见 routes-red.log、routes-green.log。此处范围为主站路由，游戏内交互另测。
- 11:34　work/v9/view.py 以本机 Vite 49411 直接打开游戏，Chrome（SwiftShader）390×844 触屏模拟与 1440×900 鼠标读取到 2846 处轮廓和 15685 棵示意树，进入路口、切换飞览、双人、游戏列表与回村，无脚本异常。截图 outputs/v9/try1。发现全景边缘清成黑底、窄屏下拉截字以及未归因的 404，需复查。此轮未判定玩法通关。
- 11:37　work/v9/view.py 第二次运行，390×844、320×670、844×390 和 1440×900 的沙盘、进站、飞览、纸鸢、列表与回村流程完成，地形外部改为透明，未再遇见 404 和脚本异常。截图 outputs/v9/try2。320 仍有罗盘和路标冲突，继续调整。
- 11:38–11:41　合并 1b6ef3d 工作站和 a142585 个人管理专项。各自的类型、浏览器、Node 和模拟身份记录见 kinetic-test.md、personal-test.md，以下集成验证另记。
- 11:45–11:46　类型检查首跑 media.ts 闭包空类型失败，明确函数范围后 pnpm typecheck 完成。node scripts/build-hometown-kiosk.mjs 构建 17 文件 6,284,705 字节，离线交互待验。
- 11:46　python -X utf8 scripts/verify-motion-studio.py http://127.0.0.1:49411 --out outputs/v9/films。Chrome 在 390 夜航和 1440 轨道两个视口运行，场景切换、横竖屏、文字颜色、草稿、拒绝坏文件、撤销、取消动图和 PNG 导出完成。用浏览器重新解码 720×1280 与 1280×720 两个 MP4，均为 8 秒，三个时间点读回不同画面。Pillow 解码两个 GIF，均为 80 帧、8000ms，分别有 78 和 80 帧内容不同。见 films/checked.json。截屏发现暂停后改稿时计时文本可能仍显示先前数值，需修正。
- 11:48　修改播放时间同步、动图尺寸和焦点指示后，以同一脚本 --widths 390 1440 375 320 四主题复测，四组完成。暂停后编辑回到第八秒的滑杆和读数同步。PNG 及 MP4 分辨率 1280×720、720×1280，GIF 为 432×243、243×432，共 80 帧。见 films2/checked.json。
- 11:52　c1.log 的 9/9 项 Node 用例覆盖路线、19 个路口、建筑轮廓、单人与双人风圈、合印、丢帧、工程重开及异常输入。合入 5765993，灵感轨道专项的双渲染器与命中测试见 kinetic-test.md；游戏大厅的导航与四套主题见 play-test.md。
- 11:54　scripts/verify-corridor.py --out outputs/v9/tour1 --widths 390 1440，从未登录主站深链进入，Chrome 桌面鼠标和触屏模拟两组均完成缩放、旋转、俯视、跳站、地图与三方网址、音频开关、飞览前进暂停到终点重开、纸鸢键盘与双触点、单人换道。全景四标和「沿途游戏」列表各完成一次台球出杆、出牌、跳跃、闪避并返回沙盘和回村，零页面异常。初测只确认各局入口与交互，通关看各自专项。
- 11:54　scripts/verify-corridor.py --out outputs/v9/tour1b --widths 320 844。Chrome 手机竖屏、横屏触摸模拟，启用减少动态。单人和双人各按游戏屏幕目标操作，20 圈、四枚合印、3490 分，重新开始回到 0 分，回村成功。
- 11:57–12:01　无 WebGL 时 320 宽度下的常驻提示拦截罗盘点击（t1-flat.log）。把提示改为临时状态和说明内可操作的重试，t2-flat.log 中 390、320、844 均完成操作。随后 t2-3d.log 发现单人开始后暂读双人旧提示。切局先更新界面、风圈避开顶部面板，进出场销毁独占渲染上下文。t3.log 及 t3/results.json 的 320、844、390、1440 全部通过，窄屏单人与双人达到 3490 分、桌面和触屏首批四局均可返回。
- 12:00–12:01　Linux WSL Ubuntu-22.04，Node 22.14.0、workerd 2026-05-15，214 个 test.mjs 并发 3，1496/1499。两项原站公开作品预加载测试与开发中的 echo 失败，日志 linux-beta.log、work/v9/linux-2pgDul8A/full.tap。后续按集成版本重跑。
- 12:01–12:02　为 tests/public-studios.test.mjs 补齐 React 副作用与挂载模块的桩。发现新增的三处页内跳转在导入、导航锁期间也能启动（anchor-red.log）。GameHall.tsx 同步禁用，保持原公开五入口和原入口锁。node --experimental-strip-types --test tests/public-studios.test.mjs tests/v9-play-workshop.test.mjs，4/4 通过（anchor-green.log）。
- 12:03　搜索、分享与二维码同一组 45 项先加入三款新游戏（42/45），主站标题与白名单合并为 mapWelcome 后重跑 45/45，含「颗粒度对齐」检索。pnpm typecheck 成功。见 more-red.log、more-green.log 与 type2.log。此次为主站路由层。
- 12:06–12:07　合并个人管理 fbfe772，专项包括真实 20 / 90 秒超时和合成会话，见 personal-api-test.md。家乡活动注册收归 corridor/route.mjs 的 games。角色音效、旧存档、地图和山谷合奏的关联 Node 20/20（rhythm.log）。scripts/verify-corridor.py --out outputs/v9/t4 --widths 390 1440，主站未登录 Chrome 双端操作纸鸢及 7 个游戏，做一次出杆、出牌、跳跃、闪避、调音与看提示、启动合奏、开声与划桨，每项都回沙盘，原地切换地址正确。新游戏完整通关与声音隔离另验。
- 12:09–12:10　scripts/verify-corridor.py --out outputs/v9/t5 --widths 390 320。Chrome 手机模拟切换高空低空、暮色晨光、四个摄影点，保存带来源与里程的 PNG，390 得到 956×2070，320 得到 956×1981。导出空白与首枚印记纪念卡各一张 1080×1440，手机实机长按未验。该版本不含四座门楼。curation 专项的临时离线包已验证七作、音效隔离与蓝印成图，见 kiosk-test.md。
- 12:13–12:15　合入四门楼 8c43d2a，摄影低空可见，切高空或沙盘隐藏。t6.log、t6/results.json，390、1440、320 和 844 切昼夜高低、四段里程截屏、导出 PNG、两种纸鸢及七局联动通过。详见 t6/390-arch-82.jpg、t6/390-twilight.jpg。
- 动态工坊首版配乐接线，55 项 Node 通过（films3-node.log），修正项目导入的 TS 模板类型收窄后 type4.log 通过。lint-core.log 0 错误、app/page.tsx 既有 img 两处提醒。scripts/verify-motion-studio.py --widths 390 1440 320 375 四组成功，编辑、取消、草稿、下载有声横竖两版、GIF、PNG 见 films3/checked.json。ffprobe -show_entries stream=codec_name,width,height,duration,sample_rate,channels 逐个核对 films3/*-video.mp4，4 个文件均为 8.00 秒 H.264、8.00 秒 AAC 48 kHz 单声道，第一组 720×1280，桌机 1280×720。第三套片头另测。
- 12:15–12:16　禁用 WebGL 后，390/320/844 仍可打开地图说明、手动缩放、切换飞览、触摸纸鸢和下载纪念卡，低动态下单人双人均 3490 分，见 t6-flat/results.json。12:17　Supabase 项目 ACTIVE_HEALTHY。通过插件仅 SELECT 合成 VALUES 验证 calendar 增量条件 revision > known 和 owner_id + module_id 过滤，检查 information_schema 四个列名，isolated 和 has_expected_columns 均 true。无数据库写入或业务行读取；非真实用户登录验收。
- 12:16–12:18　全量 Linux WSL RC1 通过 1538/1538，220 个测试文件，Node 22.14.0，3 路并行，69.18 秒。见 linux-rc1.log 和 work/v9/linux-2xakj7FJ/full.tap。第一次 pnpm build:vercel 在 CSS 模块纯选择器检查阻断，ProjectDetails.module.css 的 h2 规则范围收至 .details。另见 568×320 横屏回村按钮被上方导航遮盖（kiosk/camera-568/photos/error.jpg），已重置窄屏导航宽度及 flex，等实际复测。
- 12:18–12:25　修正样式后 pnpm build:vercel 完成全部路由构建（next-rc2.log），pnpm build 退出 0（vinext-rc1.log）。离线 Chrome 复测 568×320 导航命中，七款新游和既有项目经 14 组离线入口验证，详见 kiosk-test.md。工作台复制提示残留新增用例在修改前复现，切换成功时清除、离开失败保留、延迟回调无跨页污染，三组 Node 专项 31/31 见 journey-node.log。两种构建在本次工作台导航补丁前运行，发版前重检。
- 12:29–12:31　八章第一次连续通关已记录在 passport.md。Chrome 390×844 手机模拟，同一主页与 iframe 内，纸鸢 20/20、其余七局、领取 8/8 和下载校验，153 次触摸，无鼠标和键盘。应用 6e72a03 的超时与恢复方案后保留主站的访客路径补丁。带偏移的地图新增 7 项测试先复现 6 项误差（22.28 到 70.96 px），修订后 7/7，见 map-input-before.log 和 map-input-after.log。

## 当晚接续（2026-12-26，北京时间）

- 22:43–22:47　接续 ffd446b，Vercel 正式域名仍指向 a971084（READY），Supabase 报告 ACTIVE_HEALTHY。工作区未提交的远林剔除、时钟和手势修正仍在。复核本机 12:31 的 Windows 结果，1555/1557，失败来自 asset-pack 建立测试用文件符号链接的 EPERM，详见 windows-win1.log。保留断言，Linux 独立验证。pnpm assets:restore 验证 15 份，离线包重建至 6,346,858 字节，见 zip-night.log。新增林木变换、颜色、雾后剔除与释放断言。v9-grove、v9-map-input、v9-corridor 和 hub-theme 共 43/43，timing-node.log。
- 22:46　Chrome 159、RTX 4070 Laptop、390×844 移动模拟低空飞览，5,322 米用时 57.443 秒，稳定段平均每帧 285,447 个三角形，间隔 p95 6.2ms。独显条件与手机硬件分开。全程与软件渲染对照见 flight-perf.md。
- 22:47–22:50　观察到两个独显视口从 0 米至 1 米，首帧计时修订生效。四个全程真实时钟回放均到终点。各宽度三次上下文均退出，减少动态可逐站，隐藏采用模拟事件。软件渲染 390×844 同段三角形下降约 45.6%，p50 96.7ms，仍达不到 30fps。详见 flight-perf.md。
- 22:50–22:53　Linux WSL Ubuntu 22.04、Node 22.14.0 全量 223 文件 1559/1559，无跳过，linux-nightA.log。pnpm typecheck 通过。194 个改动脚本与源文件 ESLint 对照 a971084，最初多出两项台球未使用导入，已去除，并复跑台球、展台、沿途 18/18 及两个新测试和台球文件 ESLint（nightA-pool.log、nightA-lint-pool.log）。原有晚灯 AvatarStage 三处 React 诊断和五个图片元素建议在 nightA-lint.json。未在此条声明整仓 lint 通过。
- 22:51–22:53　访客 handoff 与 spaces 4 主题 × 2 视口共 16/16，见 visitors-A/results.json。两尺寸七条合成身份回归 14/14，见 identity-A.log。全程游戏 390/1440/320/844 四组与 390/844 两组无 WebGL 通过，详见 route-A/results.json、flat-A/results.json，照片、双人两指/键盘、逐圈、重开、分享和回村。
- 22:53　Chrome 159 的 switch-A.log 两种宽度从游客→甲→游客→乙→游客→甲→游客，每轮原页面回返 6 次、写入 0 次，使用虚拟身份。offline-A.log 对 17 文件同一包的 7 组任务均通过，含 15 种布局、七作、相片、模拟离线与失败回程。此轮使用手机视口模拟。
- 22:52–22:54　集成版本 pnpm build:vercel、pnpm build 均退出 0，见 nightA-next.log、nightA-vinext.log。构建和离线实测包 SHA-256 一致，为 bd6497e99de5869f13a5ef7d404795afe32480ae055352ef312fc47a3c2e8657。316 个改动文件 UTF-8 扫描未命中替代字符或连续问号，git diff --check 通过。当前部署状态需与托管服务核对。

## A 版投产

- 22:55　GitHub main 从 a971084 快进至 e2940513b63b1eebfa1f04566d7aa88dccac60ed。22:58　[生产域名](https://dingkang.vercel.app) 与部署的提交同为 e294051，Vercel READY，Supabase ACTIVE_HEALTHY。见 outputs/v9/release-A.json。
- 22:58–23:00　正式站 390、1440、320 和 844 浏览器模拟全部达标，liveA-t/results.json。liveA-passport/results.json 新匿名访客同 iframe 实际通关八章，0 键鼠，153 次触摸，约 122 秒，双读码器从下载图识别出正式站沙盘入口。尚无物理手机验收。
- 23:00–23:03　[动态工坊](https://dingkang.vercel.app/?space=play#motion-studio) 四主题四视口均实际导出 PNG、8 秒 GIF 与 MP4 并重新解码（liveA-films/checked.json）。231/231 公开页面、拒绝匿名私有访问和资源字节检查完成（v-http.json），正式匿名会话身份为空，站主登录入口，无 ChatGPT 成员按钮。liveA-flat 中无 WebGL 两组通过。桌面浏览器按 Enter 打开 SpecKit 与知证失败，见 liveA-workspace/results.json，需要单独诊断。
- 23:05–23:09　正式站访客全组 27/30。四主题换肤及空间 16/16 手机与桌面一致，手机两条相同工具路径通过，另有 390-classic-motion 在 home 断言失败。一次回车复现时 DOM 尚有 5 条旧结果，随后收为 1 条，第二次回车能启动，见 debugA-visits.log。Vite 本机同操作没有复现。
- 23:10–23:11　Next 16.3.4 本地生产构建 49412 和线上重复取样。SpecKit 从输入事件到回车为 9–10 毫秒，输入框的值短暂还原为空，随后恢复。第二次进入成功。详见 nextA-visit.log 和 liveA-visit2.log。
- 23:12–23:14　线上 390 搜索以外的工坊路径再次测得间歇异常。liveA-motion2.log 第二轮停在打开新页面；liveA-motion3.log 独立复现一次主文档 net::ERR_CONNECTION_CLOSED，一次已登录界面就绪的匿名用户加载多张封面耗时 7.5–10.5 秒，16 秒时编辑区画布仍隐藏。Next 本机 motion 两尺寸路径可用。分开跟进网络与首屏资源的影响。
- 23:14–23:15　catalog-b1.log 50/50，visits-b1.log Vite 两尺寸工坊与两个编辑器 6/6。catalog-check-b1.log 提示 matchesAction 递归推断 TS7023，改为独立意图判断。已开始本地 Next 生产构建复核。
- 23:15–23:16　catalog-b2.log 50/50。pnpm typecheck 通过，pnpm build:vercel 成功，见 nextB1-ts.log、nextB1-build.log。接入 scripts/verify-catalog-enter.py 检查逐键输入、IME、动图关键词、同页换肤和页面就绪后断网首绘。
- 23:16–23:17　本机 Next 生产构建。nextB1-edit 六组首次进入、操作、换肤和返回全部通过。nextB1-offline 中首页账户状态就绪后断网，经典和暖居各两尺寸进入工坊、画面取样和标题编辑全部通过，命令按钮开始到画面非空与锚点可见为 516–953 ms，Chrome 159，多套浏览器并行。排除首次加载首页的耗时。
- 23:17–23:18　首次补充换肤测试错误定位了手机折叠菜单中的桌面按钮（nextB1-search）。改为从顶部可见的换肤工具直接切换。原断言保留，四主题 × 两视口 nextB2-search 8/8，次序覆盖连续输入、合成确认、多结果、清空、工坊快捷进入、已有标题、收藏过滤、返回和前进。nextB2-offline 8/8，从命令搜索到断网画面非空 500–969 ms，口径同上。
- 23:18–23:19　Next 本地正式构建完整访客 30/30（nextB2-visitor/results.json），含手机、桌面、目录快速提交后返回以及工坊分享。pnpm build 成功（nextB2-vite.log），改动的 TS/TSX/MJS ESLint 0 错 3 个原生图片标签警告（nextB2-lint.log）。

## B 版与三维地表

- 23:20　GitHub main 从 e294051 快进至 c164d018b4bb83c4ad81cc65136b37f3223c2610，GitHub 连接器核对 SHA 一致，Vercel BUILDING。
- 23:21　Chrome 159.0.8154.113 用道路和两组建筑生成的清除区 SHA-256 为 430f8bf5e911e0a069cac806ebd5cab0f947031a3dbd63fe6ef913c8e7709829（clearance-first.log），对应初始浏览器实测前缀 430f8bf5e911e0a06（grove-diagnosis.log）。传输为 27992 字节，展开 720000 字节；旧 RGBA 数组为 23040000 字节。
- 23:21:50–23:21:53　Vercel 部署与生产别名同时 READY、目标 main@c164d01，Supabase ACTIVE_HEALTHY，见 release-B.json。
- 23:22–23:23　B 版正式站原访客脚本，SpecKit、知证与工坊在 1440、390 两种视口 6/6，见 liveB-visitors/results.json。此前失败的三个场景均完成，未放宽原断言。
- 23:23–23:24　clearance-second.log 使用 --check 复建一致，grove-c1.log 专项 40/40。browser-forest 的三种引擎均识别 15685 株、2846 幢。WebKit 26 和 Firefox 142 全程成功，Chromium 141 逐站飞览立即读到站号 0，预期 1。修正读数发布时机后按原断言复测。
- 23:22–23:26　正式 B 版 vB-http.json 231/231，liveB-offline 8/8。liveB-search 7/8，390 经典首页响应超过 10 秒，未到输入步骤。保留首次记录并单独复验。23:25　browser-forest2/results.json 三引擎各 2 项 6/6，通过逐站按键后立即检查、两人过圈、拍照下载、切换小游戏和静帧导出。forest-ride.log 手机、横屏、丢失图形上下文、平面与缺高程 5/5。
- 23:26–23:28　正式站 liveB-confirm 经典两端按相同访客脚本重跑成功。forest-offline.log 的 15 个布局通过，里程条 End 首次回归失败，按键给出的终点在同步时被旧值覆盖。已调换事件处理顺序。
- 23:28–23:29　forest-offline2.log 17 个文件的包重新运行 7 组任务全部通过，含 15 种布局、平面、全程、七款游戏、拍摄、重试与中途退出，SHA-256 0b4912ab067d7060191e9d5b3ade0c4cbef3cbe157e8552b1b7ab4fa21b5d238。browser-forest3/results.json 加入 Home、End 与触屏点选滑条后共 6/6。
- 23:30–23:32　work/v9/show-charms.py 在本机 Chrome 的原生 WebGL 中检查三姿态。蓝布燕 24 次绘制、10934 个三角形（bluebird2/swallow.png），花灯鲤 22 次、10144 个三角形（redlantern2/carp.png）。调整燕翼俯仰、衔接鱼尾与鱼身、减少尾部最大侧转。此处为独立造型检查，尚未集成到游戏。
- 23:34　枣枝鹿独立模型三姿态实测见 jujube/deer.png 与 jujube.log，48 次绘制、16120 个三角形。三件均在 60 次与 20000 三角形内。
- 23:41　寻影首轮在 390×844、1440×900、320×568、844×390、568×320 浏览器拿到三景图和下载文件（hunt1.log、hunt1/）。Playwright 临时样张脚本 work/v9/hunt-preview.py，开启减弱动态、鼠标点击，验证对象可见、取景居中和下载，尚未覆盖计时抢拍、纯触屏和读码。
- 23:42–23:43　hunt2.log 五尺寸换用 82 m、2775 m、5310 m 的定制机位，五张 PNG 均由 cv2.QRCodeDetector 从整图解码为 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=flight 。手机首尾机位包含虚构的启程和归乡牌坊。
- 23:43　准备同一音频上下文的三段快门专项，实测以之后条目为准。
- 23:45　shutter-audio.log 用 Node 跑 travelMusic、飞览和骑行影片 15/15。快门只在已开声音时开始，三条波形可区分，切到后台、静音和销毁后断开音源。该轮用测试音频上下文，浏览器发声与动作另测。
- 23:46　sights-c1.log 13/14，测试画布缺 scale。补齐绘图测试环境后，sights-c2.log 的 v9-viewfinder、v9-gates 和 v9-souvenir 共 14/14，覆盖三档时机、手动对准、极宽机位、几何资源释放、动作可重放与 QR 逐格内容。
- 23:48–23:49　sight-first/results.json 13 项中 11 项完成，含手机触摸定时拍摄、桌面 Space、320、844、568、旋屏、编码失败重试、无图形及缺层降级。手机和 320 核对 3 次快门 PCM 非静音且音频上下文处于 running，其余保持静音。每次生成 1080×1980，两个检测器完整解码。Playwright 对管理的页签强制保持前台，切页 3.5 s 无隐藏事件，加载取消的路由钩子传入 Python 内置方法导致启动失败，均待改用独立浏览上下文和标准事件处理器检查。
- 23:50　sight-retry/results.json 记录独立 Chrome 390 标签页真实切出与恢复，两个 visibilitychange 均为 isTrusted，恢复后保持暂停，点继续可回到飞览。加载取消已触发，等待整页空闲 15 秒超时，继续检查明确的模块请求与回返。包含寻影的展台原有 7 组均通过（sight-package.log）。
- 23:51–23:52　调整展台测试，从解压后首页按可见的飞览按钮进入。sight-zip2 的 320 和 390 已走通断网拍摄和导出。sight-released 的取消、解除阻塞后观察、重新进入和通关成功。移除 Playwright 在已经断开的标签页里异步等待 Response.finished 引发的日志噪声，改验浏览器确实完成模块请求。
- 23:51–23:53　sight-zip2/results.json 7/7，Chrome 断网打开离线展台进入飞览的正常、手动和故障回退。sight-clean 用 requestfinished 验证取消通过，下一轮独立页签触摸在打开寻影前未命中，已让测试先检查主窗口与子页点击中心可达。B 版初次停用缓存的公开飞览，首个样本 paintMs=11078，iframe 发出 63 笔同源资源，传输体 1201825 字节，冷启动数据见 origin-b-start/results.json。
- 12 月 26 日深夜至 27 日 00:56　回读 sight-switch2.log 和 results.json，前台转后台后恢复暂停及取消加载、重新进入两个场景均完成。origin-b-start/results.json 的 B 版正式飞览三次冷启动分别为 11078、9578、9984 ms，中位数 9984 ms。首条样本中 corridor/main 在游戏文档启动 4172 ms 后开始，terrain 在 4840 ms 后发出，最后一层建筑贴图脚本在 7585 ms 返回。
- 00:56–00:59　scripts/verify-journey-start.py 在 140 ms、下载 2,000,000 B/s 的禁缓存 390 触摸环境验证未改打包的同版本。Vite（start-C-source）中位数 8594 ms。pnpm typecheck、pnpm build:vercel 完成后 Next 生产服务（nc_base-ts/build/server 与 nc-base-before）三次为 4078、3515、3531 ms，中位 3531 ms，每次 64 个游戏资源、传输体 1311641 B。后续受控对比以同一个 Next 环境计算。
- 01:00–01:02　打包识别到多个同名 main 分包的哈希带消歧后缀，改为接受 8 位及以上。early-c1.log 的 Node 三组验证全部完成。nc_1-ts、nc_1-build、nc_1-server 完成 Next 构建并返回 200。nc-1-routes.json 核对 9 种访问地址，沙盘、飞览和纸鸢用派生页，普通、台球、骑行、未知值、地图和合奏保留原生页。nc1-after 的 390×844 相同限速三次为 2281、1750、1656 ms，中位数由 3531 降至 1750 ms（-50.4%）。游戏页的子资源请求由 64 减到 12，传输体由 1311641 降到 1018579 B。请求和体积均不含 HTML 文档，样式已合并入文档。
- 01:02–01:03　nc-live-probe 4/4，新分包在桌面、手机、阻断加载和取消后重新进入均可使用。nc1-sk 限速打开沙盘和纸鸢各 1 次，分别为 1859 和 2750 ms，各 12 个子资源，完整房屋与林地。回看 320 图，进入寻影时开音乐提示尚在，底部署名换行贴到快门。
- 01:04–01:05　reticle-before.log 4/5，双倍像素时裁切中心错位。snap-before 原版小屏及手机声音提示覆盖，模拟 960×540 相纸创建失败后重绘丢失重试信息。适配 CSS 高度、清理旧提示并保留重试文字后 reticle-c2.log 8/8，snap-source-2 在 320、390 重拍、390 实时、568 横屏及旋屏共 5/5。复看 small-swallow.jpg 与 retry-retry.jpg，底部快门与署名分开，未成功的照片原位再次按快门即可完成。
- 01:05–01:06　Ubuntu 22.04/Node 22.14、workerd 2026-05-15，225 份测试脚本 1574/1574（linux-nightC.log，full.tap 校验 cdc08e8e4a0e2db9aa9c190fbc1b9c1514ce79b258471e4340c0d4bf5a633dca）。nightC-lint 发现用 module 命名了循环变量，改为 sourcePath 后 early-c2 的三个脚本构建测试均完成，nightC2-lint 比较 a971084 共 219 份文件，新增 0 错误 0 警告，现有 3 错误 5 警告。nc_2-ts、nc_2-build、nc_2-server 的类型检查和 Vercel 生产构建完成，启动后 /api/hub/session 返回 200。
- 01:06–01:09　c2-kiosk.log 的 17 项离线 ZIP 为 6388761 字节，SHA-256 916b512fbbb77d1d89a5a570de407963dba1f1c46723fa7b49cb7ee7bcb165ab，15 个窗口、纸面入口、道路、七款小游戏、两种拍照与回退共 7 组完成。pnpm build 的 Vinext 构建成功，静态分析仍提示部分动态路由无法分类。nc2-identity.log 共 14 项，nc2-login.log 分别在 390、1440 沿游客、模拟 A、游客、模拟 B、游客、A、游客各返回飞览 6 次，写入 0 次。全程使用合成账号，未开通公众 OAuth。nc2-hunt 14/14，浏览器标签、鼠标和触屏、双倍像素、小窗、旋屏、声音、三联照、断开图层、任务取消、重试与无 WebGL。browser-nc2/results.json 在本机 Next 服务用 WebKit 26 和 Chromium 141 的 390 触摸、Firefox 142 的 1440 桌面共 6/6，三个引擎都读出 2846 和 15685，能拍照并下载 1080 × 1980、退出回原里程、双人纸鸢、蓝印与动效工坊。
- 01:08–01:10　nc2-corridor 和 nc2-flat 在 390、1440、320、844 三维以及 390、844 无 WebGL 共 6/6，可进出游戏、以单人或双人完成纸鸢及导出照片。nc2-zip 解压上述离线包并断网，触摸 320、390、844，桌面、编码失败、丢失上下文、无图形、相纸失败重拍 8/8。nc2-speed 三次同机 140 ms 冷启动 2437、1750、1719 ms，12 个游戏子资源。nc2-passport 发现脚本限制 Vite 端口，启动即退出。增加本机 127.0.0.1:49412 生产预览，保留原有域名、访客状态及通关行为断言。
- 01:10–01:11　nc2r-passport 在本机生产页、Chrome 159 390×844 同一份游戏文档使用 153 次触摸、0 次鼠标或键盘输入，到第八印 69.39 秒。1080×1440 的纪念卡八个区域均有印花，两种解码器读回公开沙盘直达地址。新版 verify-journey-browsers、build-hometown-live、v9-journey-start 单独 ESLint 无诊断。
- 01:12–01:14　2c0506f 从 c164d01 非强推同步到 Adversit/dingkang main。GitHub 01:12:24 返回同一提交，Vercel 01:14:41 与 01:14:42 分别按部署号和正式域名核对 READY，别名 dingkang.vercel.app，耗时 144.041 秒。Supabase 01:14:43 为 ACTIVE_HEALTHY。证据 release-C.json。
- 01:14–01:16　liveC-routes.json 正式站 9 个 URL 全部返回 200 并保持原地址，三种地图用预期的派生页，余下入口继续使用源页。origin-c-start 390×844 关缓存无模拟限速，三次 7625、12281、14484 ms，中位 12281 ms。子资源均从 B 版 63 减到 12，体积由 1201825 减到 929498 B。公网这组中位没有复现同机改善。第三次游戏会话查询在游戏文档创建后 8843 ms 才发出，11373 ms 返回，前一批 11 个文件同时排队，最迟一个 9757 ms。进一步把会话初始化从大资源队列中提前，保留服务端鉴权。
- 01:15–01:20　正式域名 liveC-hunt 14/14，390 触摸、1440 键鼠、320、844、568 小屏、切标签、旋转、重拍、编码和资源异常等。liveC-passport 同一访客文档 153 次触摸完成 8/8，抵达最后一印 81.34 秒。纪念卡 3375247 B 校验值与 nc2r-passport 一致，二维码解码指向公开沙盘。正式站使用手机仿真。
- 01:20–01:24　2c0506f 的正式访问、访客边界和未改动源文件比对 242/242（vC-http.json），liveC-corridor 与 liveC-flat 三维 4 组、禁用 WebGL 2 组完成。head-before 原版启动顺序 2/3，提前桥接后 head-after 中 16/16。opening-dev 与 opening-nc3 暂停并恢复或阻断入口重试，各 4/4。截图复核发现父文档不透明的等候背景遮住了子页剪影，需再次实拍确认。
- 01:23–01:26　head-speed 中首例因地表缺失转平面，原三维条件超时，其余两例完整。head-trace 14 次中一次第 2 幅图层失败。head-phases 在标记 fetch、响应体读取与位图处理后复现 cover.png 200、123497 字节完整回传，Response.blob() 抛出 Failed to fetch。页面展示重试三维。此错误发生在读取响应体阶段。
- 01:25–01:27　26 次相同限速剖析中 6 次完整返回后卡在 cover.png 的 Response.blob()，见 head-phases.log。opening-source-old 在 1440 定向拒绝 cover.png、clearance.bin 的 blob()，3 个对照访问成功，注入组无三维树木，已得到最小回归用例。
- 01:27–01:30　切换响应体读取后 nc_4-ts/build/server、nc4-eslint、nc4-node（55/55）完成。nc4-cold 的禁缓存 140 ms、2 MB/s 相同条件 26/26 均完整显示 2846 栋、15685 株，首屏中位数 1656 ms，每次游戏文档的 11 个子资源中会话恰好 1 次，发起在 308–347 ms，均早于第一个地图图层返回。opening-nc4 生产服务四种尺寸全部完成，含入口被阻断、重试和禁用 Response.blob()。nc4-login 两种尺寸各返回 6 次，合成访客、A、B 累计零写入。旧入口 welcome-c4 的 4 主题五组及时恢复，缺图处理与延迟加载符合预期。nc4-kiosk 7 组、nc4-ride 手机、横屏、丢上下文、平面及缺高程共 5 组完成。Vite 首轮 opening-source-c4 844 触摸重试有一次等待飞览超时，test-taps 记录同一场景 7 次真实触摸重试均可恢复，未推断偶发超时原因。
- 01:30–01:31　opening-source-c4-final 全套复跑 4/4，含横屏中断重试。nc4-hunt 的缺少净空图、上下文丢失、中止加载、重拍和手机计时 5/5。browser-nc4 的三引擎地图、飞览、寻影照片、同机双人、小游戏及工坊共 6/6。
- 01:31–01:33　4c658ef 从 2c0506f 非强推同步 main，GitHub 已返回目标提交。release-C4.json 01:33:28–01:33:30 核对 Vercel production、正式域名均 READY（89.746 秒），Supabase ACTIVE_HEALTHY。动效工坊旧版在 d-audio-before 的 390 移除 AAC 后，导出前找不到静音提示。
- 01:32–01:35　d-audio-1 在 Chrome 159 390 与 1440 用修改后的 verify-motion-audio.py 仿真无 AAC、发布模板与切换标签各 3 组共 6/6，包含导出前提示、静音文件名、正常 AAC 48 kHz 单声道、8 秒、384000 个样本，解码与试听相关系数约 0.99984，另测 WAV、GIF、静音主动关闭和导出中断。origin-c4-start/results.json 公开站关缓存无模拟限速 5 次为 9594、10438、4281、6406、5985 ms，中位数 6406 ms，11 个游戏页子请求，会话均在地图首层抵达前发出。网络随时间变化，本组与 B 版三次（9984 ms）、C 版三次（12281 ms）分别列示。
- 01:35–01:37　liveC4-open 4/4，公开域名入口被阻断后，390 和 844 的触摸重试回到原地图。liveC4-shoot 手机、桌面、图层缺失、重拍和切后台均完成。vC4-http 首轮下载 atlas.kmz 连接断在 215779 字节。vC4-independent 随后独立取回完整 KMZ 和离线包，响应均为 200，字节与已构建档案一致，KMZ 校验 cbd0a55f43d8f8b2895d66daf8fa4e1116a06428dc4d32f30fde3decced2917a，ZIP 校验 d1c8ad17ede2977f6a13c22026c89942d22ee44f0823d3d99cd48ccb247a7fd5。d-sound-1 现有三首与新增展台配乐、工程文件共 16/16。
- 01:35–01:41　liveC4-passport 单一新访客手机模拟累计 153 次触摸、零鼠标与按键，八项均完成。保存 1080×1440 八印图的 QR 经两个检测器解码指向正式站沙盘。vC4-http 243 个不同 URL 中首次完成 242 个，唯一中断的 KMZ 在独立下载通过，连同前述复查覆盖 243/243。
- 01:43　nd-types1 类型通过，nd-node1 工坊、音轨和工程现有用例 18/18。d-show-1 用 Vite、Chrome 159 在 390 和 1440 操作第四个场景，下载带声竖横两版，浏览器与 ffprobe 解码成功，8 秒、48 kHz、384000 样本，音轨与试听的相关系数 0.99938。此轮为展台初稿。
- 01:44–01:45　d-show-1/showcase-wide-contact.jpg 逐帧核对发现横屏结束时展台底缘在画幅之外，进入新一轮构图。nd-node2 补入本地图片、旧草稿读写、导出字段白名单、伪造类型及越界，共 20/20。
- 01:45–01:47　d-show-2 两种画幅重导，Chrome 解码及独立音视频核验 2/2。横版 7245120 字节、竖版 7327910 字节，配乐相关系数 0.99938。回看 showcase-wide-contact.jpg，开场近景与后撤、定格衔接，底座在横版片尾完整可见，台面能看到阴影和拉丝反射。
- 01:47–01:49　d-image1 首次比较 PNG 文件发现字节不同。drift 5 次重定位的差异为 1 个像素的绿色通道相差 1/255 或完全相同，后续解码逐像素，峰值不超过 1 且全图绝对误差之和不超过 128。d-image2 390、1440 通过，含禁用上下文再恢复、草稿撤销、PNG/JPEG/WebP、非法文件拦截、角标、网络与站内存储检查，1440 另有暖缓存断网重开。320 手动屏蔽 WebGL2 后，恢复前后像素差达到 94，继续定位。ds-eslint1 工坊代码和两组变更测试通过。
- 01:49–01:51　flat-probe 重新打开前后 PNG 原图字节完全相同，预览相差 1451 个像素，边缘图见 diff.png。单调平滑级别 flat-high 与 flat-medium 仍差 807 个像素。flat-sized、flat-cpu 和 flat-both 在等比绘制前使用原生大小的已解码画布，三组预览与海报逐像素相同。把同一程式应用到展品后，d-image3 Chrome 320、375、844、390、1440 均完成，含 320 平面版、390 主动丢失 WebGL 后重载、竖横图片四角、异常、撤销、隐私和本次会话缓存断网。检查截图发现 844×390 首屏画面和播放键无法同时完整看到。
- 01:51–01:54　d-transfer-chromium 在 390 和 1440 导入 Chrome 草稿并撤销成功。默认环境缺 Python 对应的另外两个浏览器版本。使用临时目录的 Playwright 1.56.0 匹配已安装的 WebKit 2215 和 Firefox 1495。d-py56-firefox 2/2。WebKit 26.0 390 读入外部草稿四角可见，其本机重开稿件后红色通道的 2658 个像素各增加或减少 1，d-webkit-color 显示 PNG 内容在第二次转码后变化，落在彩色角标。d-entry-before 新的指定样片分享和空间清理两项未实现，17/19。
- 01:54–01:56　nd-types2 完成；d-entry2 的隔离 VM 未提供 URLSearchParams，补入与浏览器相同的全局对象并检查服务端首屏，d-entry3 77/77。d-image4 Chrome 五组全部完成，含 844 横屏首屏完整播放键和编辑区、390/1440 新访客打开公开样片。Firefox d-py56b 两组完成，WebKit 390 完成，1440 在 context.set_offline(true) 后出现文件读取异常，需独立复现。
- 01:56–01:58　d-webkit-file2 在 about:blank 如实隔离验证，WebKit 26.0 自动断网开关对内存 new File(['abc']) 也报 NotReadableError，磁盘、内存、ArrayBuffer、FileReader 均受影响。d-py56c-webkit 2/2，1440 人为断网先确认原稿保留、中文提示，再屏蔽全部 HTTP(S) 重开，海报与原稿一致。390 完成含外部草稿、重开、原图四角与失败路径。d-gallery1 Chrome 390、1440 和 320 平面完成，三组均存下自定义图片的 GIF 80 帧、MP4 与静帧，GIF 最后一帧四角完整。d-entry4-lint 比较 a971084 至工作树的 223 个源文件，零新增，原 3 错 6 警告现为 3 错 5 警告。
- 01:57–02:00　d-vinext、nd1-ts 与 nd1-build 完成。Next 49412 由 nd1-server 运行，GET 会话 200。nd1-products 以未登录身份打开带 film=showcase 的入口，用本次从正式站保存的八印纪念图和三联照分别创作，编辑后由网页输出草稿、静帧及 MP4。ffprobe 核对 xingtang.mp4 720×1280、7528813 字节，postcard.mp4 1280×720、7412032 字节。两版均 240 帧，画面与音轨各 8 秒，48 kHz。首轮 UTF-8、文件名与异常标记检查 20 项未见异常。
- 01:59–02:02　linux-nd1 在 WSL Ubuntu 22.04、Node 22.14.0 的 225 个测试文件 1583/1583，无跳过。nd1-enter 与 nd1-offline 四主题 390/1440 的快速搜索与无网首帧分别 8/8，nd1-visitor 默认入口与分享 2/2，nd1-old 四主题编辑、旧草稿、静帧和 GIF 均完成。nd1-full 320/375/390/844/1440 五组成功，跨引擎导入 WebKit 的 390 草稿，在独立访客中核对公开样片，五组均下载 MP4、PNG、GIF 及工程文件。仅使用浏览器模拟视口。
- 02:00–02:03　Next nd1-audio 四模板的真实试听与解码、标签页切换、主动静音和无 AAC 模拟，390 与 1440 共 12/12。nd1-compat 的 WebKit 26.0、Firefox 142、Chromium 141 各两组真实操作下载并读回，6/6，WebKit 断网开关的限制同前。检查 d-image4 844-picture.jpg，左右布局下控件、机位和整张图都在视口内。已核对预览和导出，实体手机、扬声器听感和用户审阅各自保留。
- 02:03–02:05　GitHub 正式分支从 4c658ef 到 cef4164，非强推且托管提交读回一致。02:05:28–02:05:29 release-D.json 中 Vercel READY（101.428 秒），正式别名指向同一生产提交，Supabase ACTIVE_HEALTHY。本次没有迁移数据库。
- 02:05–02:08　liveD-stories 从正式站工坊使用原游戏八印和寻影真实成图，导出 2 份 JSON、PNG、MP4，横竖视频均为 240 帧，48 kHz，画面和声音均为 8 秒。liveD-full 正式站 390、1440、844、320（禁 WebGL）、375 均完成换图、编辑、返回、分享、草稿和媒体下载。新相册的本地 f-base 44/44，f-types 完成，f-lint1 零错误、原有图片提示 2 项。
- 02:08–02:10　vD-http 首轮 243 个地址中 242 个成功，ferry/view.mjs 远端断开，vD-independent 独立读取状态 200 且内容与 Git 相同。ft1 在 390/1440/844/320 分别核对地图拍照、纪念卡、预填展台、项目图片和原图的缩略比较、重开以及返回时 URL、iframe、blob 和里程一致。截图显示 390 预览后导出按钮在首屏下方，下一步先放导出，再展开编辑。
- 02:10–02:12　ft2-reel 四主题对应的四种屏幕，均从相册导出飞览照片 MP4、PNG、草稿和纪念卡静帧，双开、切模板、取消、Esc 和原图保持均完成。ft2-flat 390/844 无 WebGL 的纪念卡可用，ft2-shots 390/1440/320/844 三联照直接进入，390/1440 均有视频。320 竖屏长图在上一版需要滚动，进一步按高度分配空间，并补了导出按钮启用和 100% 可见断言。
- 02:11–02:14　ft3-shots 四种屏宽均可在首屏直接导出三联照，摄影后再进游戏保留里程和原图。ft2-earned 手机模拟无账号新访客以 153 次触摸完成八项，进相册、做片、返回并继续游玩，草稿与成图、原图复核，八印 QR 两个解码器均正确。ft3-media.json 是独立 ffprobe 和 FFmpeg 全片解码结果，游戏中直接生成的 7 支短片与 liveD-stories 2 支均 240 帧、8 秒、48 kHz，九个文件无解码错误。ft3-lint 对照 226 个文件无新增问题。
- 02:13–02:15　nf1-ts 类型通过。nf1-build 在 Next.js 收集页面、使用 31 个 worker 时进程退出 3221226505。nf2-build 只对本地该命令设置 CIRCLE_NODE_TOTAL=5，Next.js 收集和生成改用 4 个 worker，构建和 49412 启动成功。未改 Vercel 配置。nf1-kiosk 的 17 项离线包、15 种视口与七组入口回归完成，ZIP 6391653 字节，校验 c1e9cd53478701bce3203caad083f2409928eb4a0171d610a3989ba3d7411846。日历基线 overnight-before 复现 2026-12-31 23:30–次日10:30 值班把结束时间归入标题，导出缺少 DTEND，1 月 1 日 09:00 仍显示可约。
- 02:14–02:17　nf2-node 场景与路由相关 119/119；并发运行 nf1-kiosk-photo、nf2-reel、nf2-earned 时，离线桌面定时捕获第二张未计入、320 触摸投递超时，桌面 Chrome 的 captureScreenshot 无法截图。nf2-earned 台球后等待地图时超时，备用取证无进展，核验临时浏览器进程链后终止该实例。此轮作为失败保留，未确定根因。关闭空闲 Vite、释放本机资源，分开复测。nf2-flat 的 390/844 和 nf2-shots 四组均通过。
- 02:17–02:20　单独运行本地生产构建 nf3-earned，手机模拟新访客 153 次触摸、8 项通关，卡片 QR 双解码正确，卡片成片和回程完成。nf3-reel 在 390、1440、844、320 完成照片和卡片成片、草稿与返回。nf3-kiosk-only 离线手机、桌面、窄屏、横屏四次实拍均完成。nf3-media.json 逐帧解码 nf3-reel 4 支、nf2-shots 2 支、nf3-earned 1 支，7/7 视频 240 帧、8 秒、720×1280 或 1280×720，音频 48 kHz，FFmpeg 未报告错误。没有改变上轮断言或场景代码。
- 02:20–02:22　本地 Next 服务复测 390/1440 的原工坊 nf3-old 两组完成，nf3-sound 横竖无 AAC 后备下载与切换标签 4/4，nf3-login 在飞览内访客、模拟 A、访客、模拟 B、访客、模拟 A、访客，两组均未发生写入。nf3-identity 模拟身份、四套导出菜单、独立的保存队列等 14/14。核看 nf3-reel/320-card-studio 与 390-photo-studio 屏幕，返回、预览、导出均在首屏。累计 20 份变更范围文件按 UTF-8 读取通过，未发现凭据标记和乱码，git diff --check 无错误。
- 02:22　补充 nf4-reopen，390/1440 预热后离线从同一相册再次进入展台，原画和静帧按钮可用。网络恢复后切模板、取消 GIF、关闭窗口、核对原图均完成。未验证未首次加载模块时的完全离线网页。
