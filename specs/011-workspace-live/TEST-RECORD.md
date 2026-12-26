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
