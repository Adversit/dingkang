# 012 · 吉大校园漫游实测

[查看本轮合同](campus.md)　北京时间 2026-12-30，起点 codex/v10-pockets 的 1dbc9dc。证据位于该树 outputs/v10。Chrome 浏览器自动化的移动和触控使用模拟窗口。

- 01:30–01:32　work/v10/temp/game-audit.py 以全新访客上下文访问 https://dingkang.vercel.app/?space=play&demo=lantern 与 /?app=jlu-campus，另看本地 49431。只放行同源静态 GET，登录态模拟匿名，校园会话 POST 和天气请求被拦截。灯港首轮直接点无障碍覆盖按钮被 canvas 截取，校园前景图仍是加载中。改用物理坐标触摸和等待真实页面后，公开资源 200。灯港一步入第二关，校园可打开地图、点地和查看当前位置。见 game-audit-web-b.log、game-audit-web-b/{lantern-start,lantern-mid,lantern-second,campus-start,campus-map,campus-walk}.jpg 和 game-audit-local 目录。校园离线提示由测试隔离产生。此项为改动前静态页面基线，不检验实际网络或账号服务。
- 01:34–01:37　Node 读取 qianwei-south.json、qianwei-north.json 并通过 createWorld 对照出生点、入口和自动寻路，六点在 0.65 米半径可通过，南区首段到 (968,766) 经过 (978,760)，第二段直走，北区两段均可按直线路径行走。拟纳入可复验 Node 测试。
- 01:39　先写 tests/v10-campus-birdwatch.test.mjs，node --test tests/v10-campus-birdwatch.test.mjs 因尚无 birdwatch.mjs 失败。实现纯规则后同命令 12/12，包括两套地图的所有路线、六个镜头的 360 个时刻与两种焦段、最高星机会、低动态时刻、空与坏存档和重拍规则。见 campus-red.log 和 campus-model-a.log。
- 01:48　work/v10/temp/campus-art.py 在本地 Chrome 用真实模块重绘六张 480×432 取景图，各取 0、60、210 三个时刻。campus-art-a/art-{0,60,210}.png 呈现首版景物和姿态。逐图发现远侧鸟亚像素模糊、三组前景树枝和长椅过于相似、衔果和花瓣特征不够突出。下一版调整透视、落脚点和前景层次。
- 01:49–01:50　campus-art-b 和 campus-art-c 再绘三时刻，后者检查 6 张明信片与两校区三联张。伴鸟改为独立像素层缩放，构图分别增加晨钟花丛、衔果与秋林、池水纸船、雪地石栏、花径篱笆和双排路灯。campus-art-c/postcards.png、sheets.png 是真实浏览器缩放预览。下载和手机操作将在接入后另测。
- 01:58　work/v10/temp/campus-check.py 用匿名 iframe 入口 /?app=jlu-campus，逐个打开相机、点快门、开相册、返回并进日新楼。四个窗口 390×844、320×568、812×375 和 1440×900 都取得 5 张截图，见 campus-ui-a。角色仍小，夜色压暗名牌和立面，320 与横屏相册的继续按钮靠下，下一版处理。这里未覆盖实地逐站步行。
- 02:02–02:03　campus-unit-a.log 使用 node --experimental-strip-types --test tests/campus-*.test.mjs tests/v10-campus*.test.mjs，97/97。campus-ui-b 剧情入口依次检查了 390、320、812、568、1440 的相机及相册，首帧举起相机展示「喜鹊开口了，快拍！」和三星提示。390 的室内落点与下方离开按钮靠近，568 首屏截图取早、仍见工作台加载层，后续等待外层按钮可点且核实退出位置。
- 02:06–02:08　scripts/verify-campus-v10.py 初跑在 Playwright 的同步 WebSocket 拦截器内关闭连接，Vite 重连持续占用检查线程。campus-walk-diag.log 定位后终止这两次检查，修改为只在路由本地消费、始终不连接上游。campus-walk-b 找到室内触屏实错，离开按钮中心在控件树中被相册外层的空格挡住。将离开按钮直接放进原本会腾出的第一格，保留原出口判定，进一步检查实际进出。
- 02:08–02:09　campus-walk-c 的首次室内出生点距实际出口区约一米，测试直接点离开未满足原游戏位置条件。campus-walk-d 改用真实摇杆向南，走到室内 (32.688,85.016) 后离开，390×844 从原地图走完南北六站，含地图定位、聊天入口、摇杆接管、清除目标、定格、点空重试、低星不覆盖、本机重入、两校区三联照和单卡下载，采到 Web Audio 有声和静音切换。全程仅出现被本地拦截的 /session。后续给室内按钮加上附近出口箭头，等临近出口后再提示离开。
- 02:10–02:13　campus-walk-e 在 320×568 集齐三站后新增导出按钮，表头比空相册多 16px，触发相册高度检查。小屏继续按钮移到右上角。campus-extra-a 的合成双人房间抓到旧连接详情反复覆盖主界面短状态，连接文案统一在 renderConnectionQuality 内生成。campus-extra-b 收到 3 次本地同步且只见原字段，联机、聊天与本机保存、568×320 的持续动画和暂停切换均完成。未来存档测试在 about:blank 写合成样本被浏览器拒绝，限制到校园路径内后再跑。
- 02:13　campus-extra-c/checks.json 的 6 个独立场景通过。390 模拟双人同步只放行本地合成的创建会话、获取房间、加入房间和位置同步，3 次同步字段保持原样，没有消息发送或照片上传。其余场景覆盖 568 动态时机、暂停恢复、320 未知相册版本原样保留、390 禁用声音与存储并模拟导出失败可重拍、桌面写满后关闭相机取消迟到下载、地图读取首错后重载恢复。外部请求均拦截，未连接真实房间。
- 02:14–02:16　campus-tabs-a.log 的独立 Chrome 标签页收到了由浏览器发出的两次 visibilitychange 事件，后台取景画布新增 0 帧，音频挂起，返回后仍是定格，没有误拍，主动继续后可以拍照。campus-walk-f 中 320 和 812 已分别完成南北六站。campus-ts-a.log 类型检查退出 0，campus-lint-a.log 无错误，保留了 4 个待清理的旧变量警告。
- 02:16–02:20　campus-walk-f 三个窗口通过，后续动作更新后重跑。campus-timing-red.log 先验证新镜头节奏、双鸟边缘与每校区总星数，加入 automaticAim、scoreSheet 和各站起始动作后 campus-timing-a.log 为 14/14。campus-extra-d 新增同一设备双标签页，各拍一站后两张均保留，随后模拟高版本相册，旧页可重拍且没覆盖高版本。7 个附加场景完成。campus-natural-a 实际按时机拍齐 6 张取得 18 星，日志取文件名时把字符串当 Path 处理导致脚本退出 1，修正并重跑。work/v10/temp/campus-clip.py 在浏览器播放该轮 390×844 的 57.68 秒 WebM，campus-view-a.log 与 campus-natural-a/playback-*.png 保留 3、8、16、26、34、45、52 秒的实际画面。观察到步行途中名字很长时距离会截断，北区大楼后的角色需要更清楚。
- 02:21　campus-natural-b/checks.json 记录动态模式从日新楼走到北区绿荫路口全程 18 星，六张照片和 378 帧实际取景，录屏 outputs/v10/campus-natural-b/ac89db7d161a0b6289d743fc87e283ba.webm。该录屏为合成昵称、游客离线、模拟天气、1.5 倍步行速度下的浏览器流程，使用 Playwright 页面录屏，不含系统音频。
- 02:19–02:25　campus-walk-g 的四种主题嵌入窗口均走完六站，地图加入拖动检验，右下主按钮可手动停止和继续步行。campus-compact-a 的 568×320 小横屏全程同样到达六站，实际查看小屏地图、相册和建筑遮挡。campus-unit-b.log 99/99，含两个新增时机用例。进一步修正横屏相册文字换行、路线距离和地图后角色的可见性，把位置变更上报放在跳过背景重绘之前，确保取景时同步静止姿态。后续在最终代码上重测。

## 最终代码核查

在本工作树以 Vite 的 127.0.0.1:49431 服务静态文件。使用 pnpm 锁定的依赖。原用户记录、主目录和正式站点均未改动。

- 02:26　pnpm typecheck 退出 0。node --experimental-strip-types --test tests/campus-*.test.mjs tests/v10-campus*.test.mjs 为 99/99，无跳过，包含 14 项这轮新增的相册、时机与两张地图的规则验证。pnpm exec eslint public/apps/jlu-campus/app.js public/apps/jlu-campus/engine.js public/apps/jlu-campus/bird*.mjs public/apps/jlu-campus/walk-art.mjs tests/v10-campus-birdwatch.test.mjs --max-warnings 0 退出 0，无警告。原始输出分别在 campus-ts-final.log、campus-unit-final.log 和 campus-lint-final.log。
- 02:30　work/v10/temp/campus-audio.py 使用同一套浏览器隔离，只从校园游戏自身 Web Audio 的输出节点录取，未访问真实设备或系统声音。390×844 开始无合成声，主动开启后进入日新楼取景并拍摄。MediaRecorder 导出 campus-sound/field.webm，在 Chrome 内解码得到 48 kHz 双声道 4.8 秒，左声道峰值 0.15645、均方根 0.02911，四个完整的一秒区间均有非零信号，关闭后分析器读数归零。见 campus-sound/measured.json 和 campus-audio-final.log。此项检验合成与解码链路，不代替用户试听。
- 02:31　work/v10/temp/campus-typography.py 在 390×844、320×568、812×375、1440×900、568×320 共五个主站嵌入窗口逐个打开相机，读取 12 处 computedStyle。拍照与相册入口、光线、焦段和定格按钮 16px，时机正文 18px、相机标题 19–21px、快门 19px，计数、地点、星级和手势提示均为 14px。检查所有可见相机控件中心未被遮挡且不小于 40×40 CSS 像素。见 campus-type/computed.json、campus-typography-final.log。
- 02:26–02:32　python -X utf8 -B -u scripts/verify-campus-v10.py --base http://127.0.0.1:49431 --out outputs/v10/campus-final --case all --sizes 390,320,812,1440,568 --record。前五个窗口按主站入口依次通过六站，含日新楼进出、地图与定位、聊天入口、停止与继续、摇杆接管、改目的地、切校区、离线静音、单指与键盘、误拍与取消、重拍不降星、刷新保留六张。每轮打印 1600×1440 PNG 且与预览逐像素一致，另存南北两张 1280×3280 三联照。按精确对焦的定格点还抽查了取景框和明信片鸟身像素。取图监测记录了 0 次从主游戏 Canvas 取画、0 次向照片写入合成昵称或消息的操作。看到 390-entrance、390-guide、390-apple-entry、390-bell-finder、390-cloud-photo、320-north-album、568-entrance、568-wing-entry、568-cloud-finder、568-south-album、812-guide 和 1440-entrance 的实际截图，均为同目录 .png 文件。
- 02:32　上述脚本后续 7 个附加场景通过。合成房间在五次位置同步内先走动后举起相机，最终上报 moving=false，无照片、昵称增量字段及聊天发送。保留聊天查看、房间、选项保存与本机照片。另 6 个情形为动态取景暂停继续、未知版本不覆盖、禁用存储与声音并模拟导出失败后再拍、模拟本地存储额度用尽和取消旧下载、地图首次 503 后重载、双标签页先后各拍一张并保留较新格式。校园会话、房间与同步全由浏览器合成拦截，实际线上会话和外部天气服务均未调用。见 campus-final.log。
- 02:32–02:33　同一进程以普通动态在 390×844 走完全部六站。日新楼开镜立即满星，其余五站从两星等动作再拍。实看 390-ready-bell、390-waiting-apple、390-ready-apple、390-waiting-cloud、390-ready-cloud、390-ready-wing，各处等待和抓拍提示与星级一致。6 张共 18 星，取景计 383 帧。真实 Chrome 页签切换收到了隐藏、显示两次 trusted 事件，音频挂起，后台新增 0 取景帧，回来仍已定格、没有写入，主动继续才能拍照。整个命令退出 0，campus-final/checks.json 共 14/14。
- 02:33　work/v10/temp/campus-clip.py campus-final 在 Chrome 内实播 campus-final/fc984613ecaab030fc625afaf953b935.webm。390×844，时长 54.8 秒。查看 playback-*.png 在第 3、8、16、26、34、45、52 秒的画面，有出发、林间麻雀、过路与遮挡、南区相册、切换北区、月下双鸟等。此为合成访客与模拟天气下以 1.5 倍步速游玩，没有麦克风或系统声音轨。声音证据独立见 campus-sound。
- 02:34　暂存范围核对为校园内 13 个文件、Node 与浏览器测试各一、两份规格与记录共 17 个文件。git diff --cached --check 退出 0。Python 严格 UTF-8 复读检查替换字符、连续异常问号、行尾空格和末尾换行，17/17。Git 有 Windows 的工作区换行提示。

## 复验顺序

从 /?app=jlu-campus 进入日新楼前。点画面中的喜鹊，听到或看到动作提示时点快门。拍错可再试，想留住这张照片可直接保存。点下一站自动步行，右下「停下」或摇杆随时接管。从南区集齐三张打开相册，保存三联照。切北区再拍三张。重开后点相册查看保留结果。切回南区靠近日新楼正门，进入后按出口方向走几步，再离开。

本轮只在隔离 Chrome 中验证，触控由模拟输入产生，未使用真实账户、聊天或移动硬件。等待用户代码 review 与亲自试玩。主站构建、远端部署和正式站点复验由主控独立记录。验收脚本的 tabs 模式会拦截外部 HTTPS，请使用本地 HTTP 站点复验该模式。
