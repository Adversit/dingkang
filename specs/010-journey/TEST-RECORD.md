# 010 · 测试与交付

时间使用北京时间。独立支线交付专项记录，合入后在此登记覆盖范围。代码、生产、用户确认、真机和外部机构的结果分别记录。

## 基线 2026-12-25 22:01–22:05

本轮开始时 git status -sb 干净，HEAD、main、origin/main、git ls-remote origin refs/heads/main 同为 62b0625。另两个工作树是基线的祖先。既有生产证据见 009 和 outputs/v7/RELEASE.md。未沿用历史回归作为新验收。

## 八音盒 · 22:09–22:11

先把新作品目录、曲谱切换、二维码场景写入回归。`node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs tests/hub-launchpad.test.mjs` 首轮 28/31，新三项未实现。接入 89623a3 的可分享地址、目录、搜索和 QR 规则后，31/31 通过，见 outputs/v8/studio-entry-{red,core}.log。纸谱二维码仅包含同源公开八拍配方。浏览器、扫码识别、打印尺寸另测。

2026-12-25 22:16 北京时间 · US1 地图投影。新增测试先因缺少 geo-reference.mjs 失败，接入后 `node --test tests/hometown-reference.test.mjs tests/hometown-earth.test.mjs` 9/9 通过。逐点核对 127 个 WGS84 位置的卫星图与地形图链接、19 个路网节点、异常输入、KML 文件完全一致。链接生成和实际外站可用性分开记录。

2026-12-25 22:20 北京时间 · `python -X utf8 scripts/verify-hometown-reference.py http://127.0.0.1:49301 --out outputs/v8/ref2`。初次使用关闭监视的临时 Vite 服务缓存了旧资源目录，新 geo-compare.mjs 请求 404。启用正常的文件监视后，Chrome 模拟 320×568、1360×816、390×844、812×375 四组通过。访客进入、路口 0/57/126、打开与隔离新标签、原地跳转、平面平移、模型中心。出站由 Playwright 截获，外站在线画面未验。复看小屏后改进按钮换行，新增两个地名点。

2026-12-25 22:22–22:23 北京时间 · 同一参考图脚本 `--out outputs/v8/ref3` 调整后四组 4/4，含地名点、模型平移后的实际中心。`pnpm exec eslint` 覆盖 geo-compare、geo-reference、geo-panel、geo、compare/view、build-hometown-earth、hometown-reference，退出 0。`node --experimental-strip-types --test` 运行全部 `tests/hometown*.test.mjs` 102/102，通过记录 outputs/v8/ref-{eslint,tests}.log。Google Maps 公开网页 22:07 提示异常流量，未通过人机核验。

2026-12-25 22:25 北京时间 · 工作台已合入八音盒组件 616f659、知证与风铃。接入页面、搜索和分享后 `pnpm typecheck` 退出 0，`node --experimental-strip-types --test tests/hub-*.test.mjs tests/games-api.test.mjs tests/lantern-share-qr.test.mjs tests/music-box.test.mjs` 69/69。证据 outputs/v8/{type-integration,box-host}.log。

2026-12-25 22:29–22:31 北京时间 · `tests/hometown-ride.test.mjs` 初次缺少 journey 模块，加入后 5/5。新增 map=ride、搜索和离线印票码后重跑 `node --experimental-strip-types --test tests/hometown-ride.test.mjs tests/hometown-postmarks.test.mjs tests/hub-theme.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs`，55/55。含 48 个种子全部三步选择可解、路线转向、停靠、暂停、踏步、重新出发和二维码矩阵核对。证据 outputs/v8/ride-engine.log。

2026-12-25 22:36 北京时间 · 首轮 `python -X utf8 work/v8/ride-study.py study1 1120x672 ...` 在 Chrome 实际 RTX 4070 Laptop (ANGLE D3D11)，同一场景 21 个指定位置、含 6 个大弯和反向观察，证据 outputs/v8/ride-study1。首屏有路网起点的接缝，角色过低，树冠与空地需要补细节。该样片未含输入与 HUD。

2026-12-25 22:40–22:44 北京时间 · 第二、三轮三维样片。`work/v8/ride-study.py` 读取临时 Vite，390×790 和 1120×672。第三轮覆盖竖屏 15 处及横屏 12 处指定里程/角度。复看 outputs/v8/ride-study3m 的 0、39、5229、5322 和 ride-study3 的 0，入口接缝在该视点已合拢，16 米范围门楼与蓝布院落可辨。画面是 Three.js 运行截图，门楼和演绎布景未作地理实测。输入、音轨及移动性能待下一轮。

2026-12-25 22:55 北京时间 · `python -X utf8 work/v8/ride-quick.py hq1 390x844 1360x800 320x568 812x375`，临时 Vite、Chrome 访客。4 个视口均进入 three 视图，停车切逐站、点选 12 件、到达 5322 米。outputs/v8/hq1.log 和 ride-hq1/ 20 张图。发现竖屏自动票面截去村名、路线终点文字压图标、窄屏停车面板压在人物身上，拟调整。全程计时与设备实机另记。

2026-12-25 23:00 北京时间 · `python -X utf8 -u scripts/verify-hometown-road.py http://127.0.0.1:49301 outputs/v8/road1` 第一轮实际时长 233.035 秒，Chrome 1080×750、RTX 4070 Laptop D3D11、无加速，12 件 600 分并显示结算。失败在终点值自动断言。data-metres 最后为 5315，里程文本已是 5.32 km，readout 按两位小数提前返回，连带跳过了最终位置、进度和 口头集 更新。保留 5322 的断言。见 outputs/v8/road1.log 和 road1/times.json。

2026-12-25 23:01–23:02 北京时间 · 添加窗格与灯彩后 hq2 初轮前两个窗口出现平面降级，新建近景建筑组和原始数据变量同名。修正为 homes 后，`work/v8/ride-quick.py hq3 390x844 320x568 1110x686 812x375` 四窗均进入 three，切换灯会、旋转、俯瞰、逐站、下载至 ride-hq3；夜灯、停车面板、夕照、票面右侧地名和村门入镜见 390x844-{night,pick5,end}.png 与 320x568-{start,pause}.png。逐站均 5322 米。之后将车尾红灯和光源固定至会倾斜的车架上。

2026-12-25 23:04–23:06 北京时间 · [Geofabrik 河北 2026-12-24](https://download.geofabrik.de/asia/china/hebei/hebei-261224.osm.pbf) 109876600 字节，核对发布方 MD5 e5872f54ecb4b099771f4137bda27598。`python -X utf8 work/v8/geo/compare.py` 使用原 build-xilizhuang-map.py 在比较进程中单独校对新快照，未改锁定原始数据。两版 871 节点、891 边、44 路、127 路线点、2 个地名、22 建筑、库面及全字段内容一致（除版本和原文件散列），见 outputs/v8/geo-dec24.log。完整街巷和当地可走性尚待核实。

2026-12-25 23:02–23:06 北京时间 · `python -X utf8 -u scripts/verify-hometown-road.py http://127.0.0.1:49301 outputs/v8/road2`，Chrome 1080×750、RTX 4070 Laptop D3D11、每次在选项出现后按对应的可见按钮、开声音、不跳站。232.943 秒，12 件，600 分，原断言 5322 米通过。30,639 个 requestAnimationFrame 回调间隔，p50 7.5 ms，p95 8.1 ms，p99 8.5 ms，一次超过 100 ms（441 ms 待定位）。计数含自动截屏，未测 GPU 呈现耗时。见 outputs/v8/road2/{times.json,ticket.png} 和 24 个位置的截图。本机浏览器数据不代表手机实机。

2026-12-25 23:06–23:08 北京时间 · `python -X utf8 -u scripts/verify-hometown-ride.py http://127.0.0.1:49301 outputs/v8/rideA small phone wide old audio lost flat no-terrain` 8/8。Chrome 159，桌面与触摸视口逐站到终点、票面下载和原图及裁切扫码、灯会和日光、转向与俯瞰、旧档版本 17 原值保留、退出后再入及到市集，模拟失焦后 Web Audio 挂起、恢复和关闭，无 WebGL、丢上下文、地形 503 仍可完成。`python -X utf8 -u scripts/verify-hometown-ride.py http://127.0.0.1:49331 outputs/v8/rideHostA hub0 hub1 hub2 hub3` 4/4。主站四主题访客、搜索及命令面板、分享重开、返回，classic 开局后四主题来回，帧 timeOrigin 和第一件货均不变。存档与剪贴板使用隔离替身，未调用用户设备麦克风。证据 rideA、rideHostA 对应日志、JSON、截图在 outputs/v8。

2026-12-25 23:09–23:12 北京时间 · 工作台搜索补充测试首轮 8/10，谷歌地图/谷歌地球各一类未命中。改后 `node --experimental-strip-types --test tests/hometown*.test.mjs tests/hub-spaces-v5.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs` 153/153，`pnpm typecheck` 成功。见 outputs/v8/{aliases-red,map-integration,v8-main-a}.log。

`python -B -X utf8 scripts/verify-hometown-snapshot.py work/v8/geo/hebei-261224.osm.pbf e5872f54ecb4b099771f4137bda27598` 用 pyosmium 独立检查地名节点，西李庄村 6319038470、口头镇 6312235444 的 name、WGS84 均与固定参考相符。9 条 way 逐段，共 126 段，其中 674034615、674034616、674034617 连续三条标 S241，沿投影路径从 1238.90 m 到 4445.82 m。所核对字段中没有 bicycle、access 或 oneway 标签，实际通行条件未知。outputs/v8/geo-observe.json。错误散列及新 PBF 传入原生产构建命令分别报 PBF digest mismatch 与 Unexpected PBF checksum，均退出 1，未创建输出，详见 geo-failure.log。

2026-12-25 23:12–23:13 北京时间 · 经站点界面核对 Google Earth 两个原点的卫星影像。相机距离分别 1500 m 和 2200 m，视图均加载到 100%，标注 2024-07-17。西李庄呈院落与耕地、树带相间的布局，口头镇街区和建筑群较集中。视点链接见 ride.md。用于目视对照，未复制底图或提取坐标。Google Maps 网页的人机验证与 Earth 分开记录，实际村巷完整度、骑行安全和当前通行均未确认。

2026-12-25 23:15–23:16 北京时间 · `node --experimental-strip-types --test tests/hometown-reference.test.mjs tests/hometown-ride.test.mjs`，新增地球和实标路段单测先因尚未导出失败，接入后 10/10。`python -X utf8 -u scripts/verify-hometown-reference.py http://127.0.0.1:49301 --out outputs/v8/ref4`，新增地名和路口 Earth 跳转地址、noopener 与位置检查，Chrome 320/1360/390/812 全部通过，外链点击在验证脚本中拦截，两个实访页面的独立记录见上。详见 outputs/v8/{earth-red,earthA,ref4}.log。

2026-12-25 23:18 北京时间 · `node --experimental-strip-types --test tests/hometown-ride.test.mjs` 6/6。以 4,083 个轮廓检查投影路线上每整数米及 12 个选货点，偏移和车道宽度均符合设定，实体视觉轮廓和车身没有相交，原始对象无变化。见 outputs/v8/road-clear.log。

2026-12-25 23:16–23:20 北京时间 · 第三次同命令 `scripts/verify-hometown-road.py http://127.0.0.1:49301 outputs/v8/road3 --size 390x844` 更新镜头向右并逐位置记录。实测 233.018 秒，12 件 600 分，5322 米。S241 可见文本和车道检查通过。30,661 个浏览器回调间隔 p95 8.1 ms，p99 8.5 ms；唯一 >65 ms 在 0 m 第一次选货前（427.9 ms），已在行驶中的各段没有发现同类长间隔。该检查未分解初始 GPU、起音与截图耗时。见 outputs/v8/road3。

2026-12-25 23:18–23:21 北京时间 · `node --experimental-strip-types --test tests/hometown-ride-film.test.mjs` 首轮缺少 film.mjs。加入后与 tests/hometown-film.test.mjs 同跑 6/6，通过时间轴边界、四段轻动态及原地图片头片尾逻辑。见 outputs/v8/film-start.log 与 film-trackA.log，实际成片另测。

2026-12-25 23:21–23:22 北京时间 · `python -X utf8 -u work/v8/film.py clipA 390x844 1360x780` 两个 Chrome 使用真实结算画面保存。以既有 PyAV 检查器在独立进程中改用 map=ride 的公开目标，720×1280 446 帧 / 18.834 秒，1080×1920 453 帧 / 18.828 秒，两份 H264、AAC 48 kHz、末帧扫码命中。预览时观察到对临时 blob 的请求取消，成品可完整解码。首轮抽帧见 outputs/v8/clipA。第 1 镜村名重复，侧拍后轮略被裁切，第 4 镜片尾署名和货物在约 15.95 秒有重叠；需调整后重录。

2026-12-25 23:26–23:27 北京时间 · `python -X utf8 -u work/v8/film.py clipB 390x844 1360x780` 及独立 PyAV、OpenCV 核对。第二版 720×1280 为 435 帧 18.835 秒，1080×1920 为 452 帧 18.824 秒，双份 H.264 与 AAC 48 kHz，末帧目标正确。outputs/v8/clipB 抽帧可见 3.7 秒门楼无遮挡、5.5 秒车轮全，8.7 秒前轮底部仍压在礼篮下方，15.95 秒礼篮与片尾已错开。下一版再留出轮胎空间并加入集市场景。

2026-12-25 23:29–23:32 北京时间 · 临时取景器 `python -X utf8 -u work/v8/frame.py` 使用本机 Vite，浏览器内取同一 composeRide 帧。纸鸢第一版因几何参数顺序错误进入平面版，纠正后真实三维帧 outputs/v8/frame/{8.7,9.23,15.48,16.8,17.8,18.7,p5}.png 可见完整车轮、彩棚、果子、摊主和四只纸鸢。继续调整片尾牌匾与字幕位置，由正式录制验收。

2026-12-25 23:32–23:35 北京时间 · `python -X utf8 -u scripts/verify-hometown-film.py --base http://127.0.0.1:49301 --out outputs/v8/atlas-film --cases desk partial`，原地图两项通过，1080p、448 帧、18.833 秒、AAC，片尾保留 map=route；缺地表明确标注。`python -X utf8 -u scripts/verify-hometown-ride-film.py --base http://127.0.0.1:49301 --out outputs/v8/ride-film --cases phone desktop` 与 `--cases faults module loss` 共 5 组通过。两次各走 12 次用户选货，确认 5322 m、600 分、四份礼篮、只录游戏画布、不请求摄像麦克风、未包含私有参数、关闭释放、离线预览、断网另存、横竖切换、新局清空。720×1280 445 帧 18.834 秒、1080×1920 447 帧 18.829 秒，H.264、AAC 双声道 48 kHz，原图和 405 像素视频帧二维码都指向 map=ride。检查 0.6/3.7/8.7/15.95/17.8 秒，门楼、车轮、纸鸢和货篮位置正常。无编码器、启动失败、绘图失败、音频挂起、MP4 改 WebM、Esc、中止、离焦、隐藏、暂停音频、动态模块失败、WebGL 丢失后平面重录及离开恢复均符合预期。独立下载结果见 outputs/v8/ride-film/{phone,desktop}.mp4、同目录 JSON 和截图，日志见 atlas-film、rideFilmHD、rideFilmFaults。浏览器为本机 Chrome，手机为触摸仿真。

2026-12-25 23:36–23:37 北京时间 · 上述 `verify-hometown-ride-film.py` 分别执行 `--cases flat`、`silent`、`still`、`decode`，四组通过。禁用 WebGL 保存 720p VP9+Opus，音频失败经明确选择保存无声 H.264，减少动态效果时四段场景切换、各段景物差异 0.44/0.42/0.25/0.00。不可播放的 MP4 禁止保存，改用 WebM 可重开。记录与实物见 outputs/v8/ride-film/ 及 rideFilm-{flat,silent,still,decode}.log。此时累计九组完成。

2026-12-25 23:38 北京时间 · `node --experimental-strip-types --test tests/hometown-film.test.mjs tests/hometown-ride.test.mjs tests/hometown-ride-film.test.mjs` 12/12。详见 outputs/v8/rideFilmUnit.log。

2026-12-25 23:35–23:37 北京时间 · 临时探针 `python -X utf8 -u work/v8/start.py a baseline audio shot audio-shot delay-audio delay-shot baseline`。每次新建 Chrome 390×844，PerformanceObserver longtask、RAF 间隔、首次绘图复制与手势的时间线见 outputs/v8/start/a-*.json。三维进入可见 1891–2076 ms，共 7 次，首帧前单个长任务 1318 ms 起，打开音频设备一次 432 ms，另两次 287 / 46 ms，单独截图未复现 400 ms 长间隔。`work/v8/profile.py pre auto fixed hint auto fixed` 本机 Playwright 仅插入测量点，配置比较局限于该批次，AudioContext 约 46–50 ms，固定采样率未见稳定优势，沿用设备默认。场景首个 renderer.render 约 627–665 ms，灯会 183–196 ms，整片树木约 142–147 ms，约 90 ms 整村建筑。见 outputs/v8/{startA,profileA}.log。

2026-12-25 23:40–23:42 北京时间 · `scripts/verify-hometown-start.py http://127.0.0.1:49301 outputs/v8/start-red --repeat 0` 用例先红，下载中可取消，构造时仅呈现一个阶段，无法及时打断。分段及 compileAsync 后 `outputs/v8/startB --repeat 2`，两种退出及四个新建触屏仿真窗口通过；进入三维可选货中位 1506 ms，最长加载任务中位 260.5 ms；两次创建音频设备分别 438 / 290 ms。独立 `work/v8/boot.py` 测得一轮首个微型货物画布编码在开局卡住约 293 ms；将延后编码以缩短返回按钮出现时间。

2026-12-25 23:42–23:45 北京时间 · `python -X utf8 -u scripts/verify-hometown-start.py http://127.0.0.1:49301 outputs/v8/startD --repeat 3`。延后图标编码先测 startC 4 次中位 1501.5 ms，复用果篮、同宽灯串与院落几何后 startD 六次新建 Chrome 390×844 触摸模拟，进入可选货时刻 1349、1375、1342、1421、1281、1346 ms，中位 1347.5 ms。主线程最长任务六次中位 230 ms。两组提前退出后重进并选货通过，另开回村场景自身仍有 844 / 858 ms 长任务。仅用户点声音后才创建音频，三次分别 426、52、56 ms，保留原音频设置；无预开设备。初始诊断约 1.9 秒为主机相近宽度不启用移动仿真的观察，和本组不作严格同口径百分比。详见 outputs/v8/startD.log 与 startD/*.json。

2026-12-25 23:46 北京时间 · 发布前基线。Supabase 连接器的项目 dingkang-workspace 为 ACTIVE_HEALTHY，Vercel 生产 dpl_8CBwBq4XMenWizKfGrGgiZs2kMrG 仍为 GitHub main 的 62b0625 READY，别名 dingkang.vercel.app。全新无登录客户端 GET /api/hub/session 200 私有不缓存、匿名且 X-Workspace-Login=owner；/auth/workspace 与 /signin-with-chatgpt 两个公开入口均为站主登录，没有开放普通访客的 ChatGPT 按钮。GET /api/hub/calendar 不接受该方法，405 不计作鉴权证据。未读真实记录，未启用成员开关。

2026-12-25 23:47–23:48 北京时间 · `python -X utf8 -u scripts/verify-hometown-ride.py http://127.0.0.1:49301 outputs/v8/rideD small phone wide old audio lost flat no-terrain` 8/8；`http://127.0.0.1:49331 outputs/v8/rideHostD hub0 hub1 hub2 hub3` 4/4。认证增量与异步启动共同运行，四主题分享、换肤仍停在 346 m，旧档和地形降级正常。实访官方 [OAuth 应用管理页](https://platform.openai.com/oauth-apps) 跳转登录，当前浏览器未提供开发者平台会话，无法读取组织准入记录。按[网站登录说明](https://developers.openai.com/siwc/website)与[申请流程](https://developers.openai.com/siwc/request-client-id)区分有限试用、测试和正式开放，未向外提交申请。

2026-12-25 23:47–23:52 北京时间 · `python -X utf8 -u scripts/verify-hometown-road.py http://127.0.0.1:49301 outputs/v8/road4 --size 390x844`。装配与着色修订后，第 4 次真实时钟全程 232.721 秒，5322 m、12 件、600 分。Chrome ANGLE D3D11 / RTX 4070 Laptop GPU，30611 个 RAF 回调间隔，p95=8.1 ms、p99=8.5 ms，唯一一次大于 65 ms 为第 1 米开声前后 469.3 ms。该值包含浏览器音频设备准备，非持续游戏速度。5290.jpg 见摊位、四只纸鸢及角色；finish.png 可保存票或做短片。`scripts/verify-hometown-ride-film.py --base http://127.0.0.1:49301 --out outputs/v8/movieD --cases phone desktop faults loss` 全过。新 MP4 手机 445 帧 18.836 秒，桌面 448 帧 18.825 秒，两份成品独立解码及两种尺寸码检测通过，静音与旧纸质版沿用上一轮证据。

- 2026-12-25 23:55–23:57 北京，354970b，`node scripts/build-hometown-earth.mjs --check` 输出 57410 字节，`python scripts/verify-hometown-atlas.py --base http://127.0.0.1:49301 --out outputs/v8/atlas-a --direct` 独立页面 23 项 PASS。日志 `outputs/v8/{earth-check,atlas-a}.log`。Chrome 模拟尺寸、模型与地图回归，主站与真实设备另记。
- 大厅六项焦点基线、无皮肤网址及空位在 [入口专项](studio-entry.md) 二轮记录中，待改后验证。

### 2026-12-26 00:03 北京 · 大厅二轮

- Chrome 隔离访客。第一次 `scripts/verify-studio-entry.py` 在 390 宽首排空位失败，第二次在命令进入八音盒后触发按钮取走焦点失败。第三次在直链的服务端页面尚未解除 inert 时就按键，脚本加上等待可操作状态，以及首拍为 0 的前置检查，保留按键、焦点和真实网址全部断言。证据 `outputs/v8/studios-{red,b,c}.log`。
- `python scripts/verify-studio-entry.py http://127.0.0.1:49331 --out outputs/v8/studios-d` 16 组通过。四主题各 320、390、812、1366，28 次作品进出。夜航 1366 和 390 覆盖六作品键盘或点按、返回或浏览器后退、搜索、Ctrl+K、Esc、工作台切主题时保留首拍变化。16 次大厅进入未创建音频和 WebGL 上下文，截图和焦点坐标在同名目录。模拟触控与缩减动态，独立于实机验收。
- `python scripts/verify-music-box-workshop.py http://127.0.0.1:49331 --case core --out outputs/v8/box-b` 原版脚本 1366、390 通过。无隐式 style，03 号重印、40 孔与同机连续收稿均通过。见 `outputs/v8/box-b.log`。

### 集成候选 df4c803 · 2026-12-26 00:03–00:05 北京

- 合入四作品集新入口时，八音盒标题冲突保留 backLabel 与就绪时标题聚焦。重测 Edge `python scripts/verify-studio-entry.py http://127.0.0.1:49331 --out outputs/v8/studios-e --browser msedge` 16 组、28 次作品进出及两组命令和纸谱通过。见 `outputs/v8/studios-e.log`。作品集独立操作见 [入口实测](portfolio-route-test.md)。
- `pnpm typecheck` 通过。`node --experimental-strip-types --test --test-concurrency=3` 执行 `outputs/v8/node-files-b.txt` 中 177 份已跟踪的 Node 测试。Windows 1296/1298，剩余两个计数来自同一组用例的子项和父项，Windows 在 external.b64 创建文件符号链接阶段 EPERM。Ubuntu 22.04 WSL 的 Node 22.14.0 对同清单 1298/1298，跳过 0。WSL 使用本地 Linux 版 workerd，personal-storage 在独立临时根用逐字节比对过的同一测试，避免临时产物跨系统冲突。证据 `outputs/v8/{type-b.log,windows-b.tap,linux-b.log}` 和 `work/v8/linux-gmo71dSa/full.tap`。
- `git diff --check 62b0625 HEAD` 清洁。144 个变更 JS/TS 文件的 ESLint 0 错误，6 个 img 建议，1 个未用颜色，见 `outputs/v8/lint-b.json`。

- 同一 df4c803，00:04–00:06，`pnpm build:vercel` 及 `pnpm build` 均退出 0，`outputs/v8/{vercel,vinext}-b.log`。vinext 静态分析对部分动态路由分类显示问号，运行时验证另记。GitHub main 复查 62b0625，候选共 40 个提交，范围为项目源码、公共展品与必要素材、规格和验证。

### df4c803 · 生产托管

GitHub Adversit/dingkang 非强制推送，git ls-remote origin refs/heads/main 确认 df4c803800ccbf677abc706d49ccad819ed24807，本地 main 与 origin/main 相同。Vercel 管理接口 2026-12-25 16:09:48 UTC，dpl_CnAjbUXkpDh1sP7EMtKKVMsutKM7 生产 READY，Git SHA 匹配，别名 dingkang.vercel.app，构建 148.93 秒。Supabase 管理接口 2026-12-25 16:10:01 UTC，dingkang-workspace 状态 ACTIVE_HEALTHY。托管状态回执 outputs/v8/release-b.json。无数据库迁移、身份供应商配置或账户操作。实际网页和用户验收另记。

- 00:10–00:12 北京，生产域名原始 `verify-studio-entry.py` 首次 Chrome 载入失败 `net::ERR_TIMED_OUT`，见 `outputs/v8/studios-live-b.log`。用无 Cookie Chrome 手机视口，直接访问 `/?space=play&style=night-harbor`，未替换任何请求。两次均能点入手摇八音盒并聚焦 H1。默认连接首文档 26.281s，六个封面可用 31.219s，作品 33.203s。关 QUIC 后一次采样分别 1.610、12.078、14.844s，GET /api/hub/session 在 11.766s 返回 200。四地址并发网络采样 7/8 成功，直连会话曾有连接错误，另一访问 991ms。仅为本机实站观察，主因待用本地延迟夹具分开确认。日志/截图 `outputs/v8/{first-default,first-tcp}.{log,png}` 和 `sample-latency.log`。

- 00:13 北京，实站 Chrome 390×844、减少动态、触控模拟，新匿名上下文 GET 真实会话、资源、地图，无请求替换，`work/v8/production-ride.py b` 使用 `verify-hometown-ride.py` 的布局、十二站、出票与双区域扫码断言。第 23.006 秒三维首站可操作，逐站选择拿到 600 分、5322 米，已下载的票可解码为正式域名的 map=ride，回到游戏大厅。脚本主动关闭 iframe 时三笔尚在准备的短片和村落模块请求被取消；配置不发写请求，未记录页面异常。证据 `outputs/v8/live-ride-b.log` 和 `outputs/v8/live-ride-b/`。本次为按站快速走通，正常速度另见本地 road4。

- 00:09–00:14 北京，`python work/v8/live.py https://dingkang.vercel.app b df4c803` 未带会话、禁止跟随重定向，只读 120/120。78 个公开资源逐字节等于对应提交内容，5 个作品入口的分享卡元数据正确，8 次私有端点读取均返回 401。目录为三个空间、18 个模块记录、6 个展品、5 个在列游戏与 4 个归档游戏。公开会话为 no-store 匿名响应，登录开关为 owner，两个旧/新登录地址仍给出站主入口。未启用访客 ChatGPT 身份，未读取个人记录。日志 `outputs/v8/production-b.log` 和 `outputs/v8/b-http.json`。

### E3 · 骑行冷启动基线，2026-12-26 00:18 北京

`python scripts/verify-hometown-latency.py http://127.0.0.1:49301 outputs/v8/net-a.json --sample`，4bf194a 游戏，Chrome 新上下文，390×844、减少动态，CDP 140 ms、下行 2,000,000 B/s、上行 600,000 B/s。首站 5623 / 5646 / 5678 ms，中位 5646。独立页面共 83 条资源记录。首组 Cart.glb 到第 3382 ms 才发请求；单独扣住会话响应、路网下完再等 1 秒，完成的模型为 0，尚未启动骑行。模拟条件用于比较依赖路径，实际公网结果另记。

- 00:19–00:20，北京，同一脚本和网络条件。初版同时预加载 net-b 全部通过，3 次 4426 / 4398 / 4422 ms，中位 4422。首个模型提前至约 333 ms 发起，11 个文件无重复下载，但 /session 约 1.8 秒才完成。所有非模块资源设低优先级的 net-c 为 4630 / 4587 / 4646 ms，会话约 1 秒，扣住响应后的模型观测只有 1/11，未通过预加载要求。继续调整竞争顺序。

- 00:20–00:22，net-d 尝试降低大图层优先级，4 次首站中位 4919.5 ms，会话 1300–1323 ms。net-e 让浏览器先发现原本必需的 hub-storage.js，保持原执行位置和接口，预热街景模块、11 个 GLB 及四层地图。4 次首站 5516、4519、4516、4393 ms，中位 4517.5 ms，会话 837–874 ms，单次 JS 请求。扣住会话观察 11/11 模型已取，游戏仍未开始，首站无重复图层和模型请求，普通地图没取骑行场景和 GLB。使用 net-e，完整功能合入后再测。

- 2026-12-26 00:19–00:29 北京。T03B 在 [公开入口](public-studios-test.md) 模拟慢会话、503、SSR、切换身份与灯港保护后合入 4f109e8。T08B 合入 9760591，49331 本地主站独立访客 27/27。声音和 MIDI 6、原哼唱 9、公开作品集 8、站内 4。详情 `outputs/v8/exhibit/sound-integrated/CHECK.md`。T09B 合入 2fb68c3，原提交 bcd9860 范围及 13 份 EPUBCheck 等见 [晚灯](evening-book-test.md)。三项均待集成发布。
- 离线包首样和二样 `node scripts/build-hometown-kiosk.mjs` 各 16 项，解包逐项比对 SHA256SUMS。Chrome 断网 1440/390/320/812 显示真实三维村庄，1280 宽另有两地沙盘模型。`outputs/v8/kiosk-{a,b}-shots` 已复看，二样不再透出村内按键，横屏和 390 署名完整。浏览器功能专项另记。Node 家乡关联 122/122 见 `hometown-kiosk-b.tap`。

- 00:32–00:35，北京。kt-b 最初误在关闭对照页后把 Enter 发给仍聚焦的沙盘按钮，并把纸版状态名读成 flat；kt-c 指定目标按钮、明确纸版为 paper 后，资料按钮有两个导致选择器冲突。kt-d 改用资料入口的完整语义名，复现了建筑文件在本地 blob 下载时没有指定文件名。给两层分别补上 .json 文件名，kt-e 的 KML、路网和两层原件字节、沙盘导出、离线进场和售票分别检查。E2 另复现从 compare.html 的沿路飞览入口到村内，重新开场会因 location.reload 保留 map=route 而跳过开场。离线重开只保留当前本地文件，去掉搜索参数和片段，取消继续原状态。

### 2026-12-26 00:40 北京 · T07B 本地离线分支

- 以 `node scripts/build-hometown-kiosk.mjs` 生成展台，用 `python -X utf8 scripts/verify-hometown-kiosk.py --browser chrome --out outputs/v8/kt-f --cases atlas phone narrow wide short paper motion` 和 Edge 的 atlas phone wide paper 实际解压至含空格中文路径。kiosk-e 版 SHA-256 fcc417aa58ef4affb64c77f5af35fc5fb5cb658e3c627b70c3746d92b875a093 的 Chrome 7 组通过，独立复看发现沙盘进地图、回村确认重开后仍进地图。
- kiosk-f 版 f8841f45d32a0a4a0f2168ab1b980a6bbb83d5233b4a8ff51ad56e6c1eea704a 补了取消和确认重开的定向复现，Chrome 159.0.8154.113 七组及 Edge 159.0.4402.78 四组通过，见 outputs/v8/kt-f.log，kt-edge.log。宽度 320 / 390 / 812 / 1366 / 1440，含无 WebGL、动效和关动效。记录中的外部请求、页面异常、Web Storage 写入为空，确认后地址没有查询参数。图纸、地图来源、实际导出 GLB 与分享 QR 在相应分组断言。原始独立复核见 outputs/v8/kiosk-fair/CHECK.md。此版使用检出的源文件换行，后续统一为仓库 LF。

### 2026-12-26 00:43 北京 · T07B 直达地址回归

- 同一份 zip 校验脚本增加旧地址和本地文件请求约束后，kiosk-g（3f1f7ab3…）在 phone 组报 20 个多余 link，见 outputs/v8/kt-g-authored.log。在线入口显式调用 primeRide 后重建，kiosk-h（0db06b4a8bc6df1f348b992d097baec185673eaccfffdf98c8b2e879b2b8a10e，5,729,500 B）由 Windows Node 和 Ubuntu 22.04 Node v22.14.0 从同一工作树重建 --check 成功，见 outputs/v8/{kiosk-build-hc,linux-kiosk-h}.log。Chrome 七组均通过，见 kt-h.log，包括 ?map=ride 与只允许本地页面导航、内嵌素材加载的附加检查。
- `node --experimental-strip-types --test --test-concurrency=3 tests/hometown*.test.mjs tests/xilizhuang*.test.mjs` 由 PowerShell 展开，125/125（outputs/v8/hometown-h.tap）。新增对联网站文件、Blob 字节与缓存、物种列表导入副作用和预取边界的行为断言。

- 同版 Edge 四组通过（outputs/v8/kt-edge-h.log）。在线骑行第一次复跑七组在旧的 a[download] 选择器失败（rideG.log），现在分别核对 .zip 和 .kml 的目标。用 `scripts/verify-hometown-ride.py` 在 49301 八组小屏、横屏、音频挂起恢复与关闭、上下文丢失、无 WebGL 及缺地形等通过，七组完成 600 分，二维码解回本站。49331 的 hub0–hub3 四套主题保留 346 米进度。见 rideH.log、rideHostH.log。 `scripts/verify-hometown-start.py --repeat 2` 挂起、中断和四次冷启动/开声通过，后四次本地 ready 中位 1285 ms，启动最长任务时长中位 242.5 ms（startH.log），与公网速度分开看。
- 主站工具集成证据在 outputs/v8/tools/integrated/CHECK.md，包含四份 EPUBCheck、四主题的日历纠冲与时刻、知证离线读稿和原件验证、身份交接。该轮发现对照 HTML 被误当成摘录单，另列 T09C，原有下载不改成允许读任意 HTML。八音盒集成证据见 outputs/v8/exhibit/sound-integrated/CHECK.md。

- `scripts/verify-hometown-ride-film.py --cases phone desktop faults loss` 在本地 49301 通过（outputs/v8/rideMovieH.log、movieH/）。Chrome 实录 MP4 手机视口 720×1280，446 帧 18.835 s，桌面 1080×1920，445 帧 18.825 s，H.264 + AAC 48 kHz。尾码均解到公开骑行地址。故障覆盖无录制能力、启动、绘制、挂起、WebM、取消、失焦与音频中断等十条，另有 WebGL 丢失转纸上、pagehide。桌面 Chrome 模拟视口，未接真实手机。

- `scripts/verify-hometown-latency.py http://127.0.0.1:49301 outputs/v8/net-h.json --repeat 4` 冷上下文，Chrome 390×844、140 ms 延迟、下行 2,000,000 B/s。直达骑行到第一个可选站 4477、4420、4419、4426 ms，中位 4423 ms。原版三次中位 5646 ms，少 1223 ms（21.7%）。会话挂起时已有 11 个公共模型，视图和 ready 未提前赋值，放行后模型及四份数据分别只加载一次。普通地图不加载骑行模型。该数字是本地固定网络模拟。 `scripts/verify-hometown-reference.py` 的 320、1360、390、812 四组 Google Maps 对照地址、相机、节点 0/57/126、弹窗隔离、平面图和双 GLB 中心均通过（ref-h.log），与外部服务实际返回分开。

### 2026-12-26 00:50–01:00 北京 · T07C / T07D / T09C

- [沿路走](walk-sign.md) 的手持竖横屏、桌面、旧档和断网首页样本五组证据位于 outputs/v8/walk-sign/verified/。首张图延迟时按钮从跳动 108 CSS 像素到无位移。[知证文件入口](return-entry-test.md) 合入 6ce9258，独立分支记录 42 项 Node、四套主题 14 组本地浏览器交付。H 展演成品及复验见 [展演说明](showcase-test.md)，后续用包含 KMZ 的新版替换。
- `node scripts/build-hometown-earth.mjs --check` 保持 57,410 B。图层测试先因模块缺失和未接下载入口失败（outputs/v8/atlas-red.tap、atlas-before-link.tap）。A 版经独立 GIS 读取，单面均有效，复合面六对来自原始资料的相交致无效。新增分组断言先失败（atlas-red2.tap）。按投影后的包围盒分组后，`node --test tests/hometown-atlas.test.mjs tests/hometown-earth.test.mjs tests/hometown-footprints-render.test.mjs` 为 22/22（atlas-green.tap）。
- B 版地球展台 `atlas-b.kmz` 225,289 B，SHA-256 cbd0a55f43d8f8b2895d66daf8fa4e1116a06428dc4d32f30fde3decced2917a。独立 XML、GDAL 与 GEOS 见 本机 outputs/v8/earth-proof/CHECK.md。地理文件包含 891 段、2,671 个估高、1,120 个缺高、292 个待核轮廓，全部留在原坐标，12 个镜头沿候选线路由村到镇。Google Earth 网页能查看口头镇影像和「文件 → 打开本地 KML 文件」，当前内置浏览器以菜单与快捷键两种方式未收到文件选择器。实际客户端导入、Pro 导览播放、手机实机与实地核对未验证。未向云盘上传。
- K 版展台包含 17 项。Windows `node scripts/build-hometown-kiosk.mjs --check`、WSL Linux 同参数重建均与本机 SHA-256 9f3d43824ed0ab242bbbd79a3496727ac8692079feed5bee40b7a04e94bb8f49 一致（6,184,162 字节，outputs/v8/kiosk-build-kc.log、linux-kiosk-k.log）。本次 132/132 项家乡 Node 测试通过（hometown-k.tap）。

- `scripts/verify-hometown-atlas.py --direct` 本地 14 组，含桌面、手机、窄竖屏、横屏、交接、平面、慢网、数据损坏与恢复、图形丢失、选点。新附件与原 KML 下载核对通过。新版 `verify-hometown-ride.py` 8 组与主站四主题交接 4 组通过，classic 案例在同一局切换了四个主题。正式包 `verify-hometown-kiosk.py` Chrome 7 组及 Edge 4 组通过，`verify-hometown-sign.py --case kiosk` 通过。日志 outputs/v8/atlas-k.log、rideK.log、rideHostK.log、kt-k.log、kt-edge-k.log、sign-k.log。未借用账户。

### 2026-12-26 01:03 北京 · 第二批集成 k

- 10f1c9a 的所有 183 个已跟踪 .test.mjs 文件，以 `node --experimental-strip-types --test --test-concurrency=3` 运行。Linux Ubuntu 22.04 + Node 22.14.0，独立临时目录，1,325/1,325，含符号链接拒绝与路标、KMZ。Windows 1,323/1,325，asset-pack 的 part file 创建符号链接 EPERM 及其父测试各记 1 次失败。未修改主机权限。见 outputs/v8/node-files-k.txt、windows-k.tap、linux-k.log 和 work/v8/linux-RU3NMkIU/full.tap。
- `pnpm typecheck` 成功。62b0625 至 10f1c9a 改动的 176 个 JS/TS 文件 ESLint 零错误，6 条 @next/next/no-img-element 警告（outputs/v8/type-k.log、lint-k.json）。42d057f 另合入展演的 Python、HTML、CSS 和记录，未改变产品构建或 Node 测试脚本。主树校验后另记。
- 展演 K 版由 86d1d34 生成，outputs/v8/showcase/20261226-k/Dingkang-Showcase.zip 共 43 个文件，31,411,806 字节，SHA-256 de06223d0a69e8a3070ced1b4c4a3c249bcd0b5949a861f2728d9b1c398e912d。手摇八音盒、星屿大营救、行唐乡集和晚灯样书的 Chrome/Edge 断网操作见 [专项](showcase-test.md) 和同层 CHECK.md。

- `pnpm build:vercel`（Next.js 16.3.4）与 `pnpm build`（vinext）成功。两份构建日志 outputs/v8/{vercel-k,vinext-k}.log 均重新生成并输出同一 K 版摘要。vinext 的静态分析对部分路径显示 ?，以实际请求另验。核对从 df4c803 至 42d057f 的 105 项变动，不含凭据、用户记录、本机证据或构建包，`git diff --check` 通过。

### 686cee6 · 生产托管

GitHub Adversit/dingkang 非强制推送，git ls-remote origin refs/heads/main 确认 686cee601fd5711db5903432042a0a6bea4f6f77，本地 main 与 origin/main 相同。Vercel 管理接口 2026-12-25 17:07:09 UTC，dpl_5p1eSNwVAZFHBZGaa3DVWQ1QpDdX 生产 READY，Git SHA 匹配，别名 dingkang.vercel.app，构建 128.02 秒。Supabase 管理接口 2026-12-25 17:07:09 UTC，dingkang-workspace 状态 ACTIVE_HEALTHY。托管状态回执 outputs/v8/release-k.json。无数据库迁移、身份供应商配置或账户操作。实际网页和用户验收另记。

- 首次实站抽检 `work/v8/production-ride.py k` Chrome 390×844 匿名点击取得三个附件，见 outputs/v8/live-ride-k.log。KMZ 225,289 B、KML 57,410 B、ZIP 6,184,162 B 与本地逐字节一致，保存在 outputs/v8/live-ride-k/published.*。下载后点「关闭」回到暂停面板，脚本漏点「继续赶集」而停在 paused。修正实站抽验顺序，保留状态断言。另一份匿名浏览器 `work/v8/first-visit.py tcp-k --disable-quic --no-proxy-server` 在 3.797 s 文档到达，5.672 s 八音盒可用，7.125 s 会话响应，8.219 s 打开八音盒（first-tcp-k.log），单次公网观察。

- 2026-12-26 01:13 北京时间，生产 686cee6 网页复核。work/v8/live.py 串行复核 133/133，outputs/v8/k-http.json 和 production-k.log。由真实浏览器取得的 published.zip 用离线按键和触控走完 atlas、phone、wide、paper 四用例，零外联、页面错误或写入，见 k-live-pack.log。
- work/v8/live-products.py 无会话替身的访客实站操作。390 像素下村路首站从 56 m 到 0 m 点路牌完成 1/3，八音盒修改第四音、听修正前后，导出的 edited.mid 核验新音符。晚灯导出三章样书并检查正文和封面。知证复开只读报告首次因两处 alert 选择器冲突中断，缩窄至只读报告提示后重跑通过。见 outputs/v8/visitor-k.log、visitor-k2.log和 visitor-k、visitor-k2。四项均无脚本异常及非 GET/HEAD 请求。walk-story.png 记录到路牌弹出时网络插画尚未就绪，纳入下一批。生产复骑 k2 在首次导航发生 ERR_TIMED_OUT，独立记录，与已取得的原始文件分开。

- 2026-12-26 01:14 北京时间，work/v8/production-ride.py k3 在 Chrome 390×844 匿名实站完成。主站进入骑行，11.854 s 页面可玩，KMZ、KML、ZIP 三个浏览器下载均逐字节相同，ZIP 下载完成时刻为 67.674 s。关闭面板、继续赶集，逐站点选并核对 12 次计数，600 分 5,322 m，行票解码返回原分享地址。退出至夜航大厅，零页面异常与写请求，离开时已卸载 iframe 的 explore.mjs 和 geo-print.mjs 请求被取消。输出 live-ride-k3.log、live-ride-k3/。减动态逐站模式，手机尺寸模拟。

### T07E · 步行认路和首站

- 2026-12-26 01:17–01:25 北京时间。修改前 路标测试进入步行后未请求首幅图（sign-red.log 的 requests 为空，原生产 walk-story.png 为浅棕空框），Node 新测试缺 forkView，plates-red.log。第一次本地 route 进行中开发服务器刷新了页面，单独重跑。第一版登录旧档及步行到站截图复核发现路线南弯出框、横屏有裁切，新增父容器包含断言在 568×320 重现 whole=false，见 sign-plates-clip-red.log。
- 修正后 scripts/verify-hometown-sign.py --case legacy 和 --case route，以本地 Chrome 打开。outputs/v8/sign-plates4-old、sign-plates4 录有 568×320、844×390、320×568、390×844 的实页。网络图片受控延后时能看到院门、树、人物。图到达前后选项 x=31, y=574.015625, 328×48 CSS px，位置差 0 px。从旧档在岔路打开相册，旧村巷图片延迟到达时，地图画布前后像素一致。答错仍为 1/3，重选到 2/3，图上可见地名点连线及街道路段，显示 1.66 公里和 2.66 公里，第三站 3/3。选路途相册重看原插画。浏览器身份和网络为合成环境。
- 01:25 完成最后一处文字换行调整，Node --experimental-strip-types --test --test-concurrency=3 tests/hometown*.test.mjs tests/xilizhuang*.test.mjs 共 133/133，含 67 个路点、地名点、投影轴向及长度。pnpm exec eslint 覆盖三份业务 mjs 和 tests/xilizhuang-koutou.test.mjs，无诊断。node scripts/build-hometown-kiosk.mjs 生成 17 项 6,186,108 字节，Windows 和 Ubuntu Node 22.14 的 --check 字节一致，解压原件逐项核验，SHA-256 14dc4ed5b71c60b247411fc4617a0c5565ef23617d995cb25241eae70533a1f9。见 outputs/v8/hometown-plates.tap、plates-final-lint.log、kiosk-build-m.log、kiosk-build-mc.log、linux-kiosk-m.log、kiosk-m。

- 01:26 北京时间，python -X utf8 scripts/verify-hometown-sign.py --out outputs/v8/sign-m --kiosk outputs/v8/kiosk-m。Chrome mobile / desktop / legacy / route / kiosk 五组全过，含 503 后重试两请求、旧图晚到不覆盖、首帧与正式图像素发生变化且选择无位移、重温、0 到 3 站、无网。脚本 verify-hometown-kiosk.py 跑 Chrome atlas phone narrow wide short paper motion 7/7、Edge atlas phone wide paper 4/4，未外联、写入或报告异常。见 outputs/v8/{sign-m,kt-m,kt-edge-m}.log 及各自截图目录。

### T07F · 沙盘点选

2026-12-26 01:30 北京时间。node --test tests/hometown-pick.test.mjs 初次因新模块缺失报 ERR_MODULE_NOT_FOUND，模块完成后 2/2。两份实际 GLB 分别按原始顶点、索引和矩阵读地形，6 个顶点逐个验证标注、经纬转换前的模型米坐标和原始高程。叠加测试盒核对斜视屋顶取点、垂直投影至地面、不可见屋顶、忽略树和模型外不命中。见 outputs/v8/pick-{red,green}.log。

- 01:33 北京。work/v8/pick-smoke.py，390×844、320×568、812×375、1440×900 依次点击斜看西李庄、俯视口头镇。各自选点到 3.60×，出现 Google 地图和地球外链。人工看过 pick-early/390.jpg、320-north.jpg 和 812.jpg。scripts/verify-hometown-compare.py 在本地 Vite 49301 执行 320 390 1440 768 812 fallback retry，原有多指、缩放、键盘、GLB 原件、无 WebGL、404 和坏压缩恢复通过。verify-hometown-reference.py 320/1360/390/812 的地图、平移中心和外链拦截验证通过。见 outputs/v8/{pick-smoke,compare-pick1,ref-pick}.log。

- 01:35–01:36 北京。verify-hometown-pick.py 首版测试拦截页只传 body，新标签地址暂为空。修正为显式 HTML 并等到目标 URL 后再对照。六种视口的两面选点和键盘中心共 18 例均通过，坐标按原相机和点击坐标独立反推，最大误差 0.00523 米以内（七位小数舍入，不是地理定位精度）。页面的 Google 地图和地球外链由 Playwright 拦截并检查，无来源网址及 opener。发生在 390 的 WEBGL_lose_context 及模拟可见性分支见 outputs/v8/pick2/390.json。568 横屏底部说明被裁，增加底部完整可见检查后复验。

- 01:37 完整页脚约束复验，verify-hometown-pick.py --out outputs/v8/pick3。六种视口均通过，18 处选点最大反算差 0.00579 米，低动态三组中间帧为 0，正常三组各视角 65 至 68 次中间缩放状态。pnpm exec eslint 两个 compare 模块和新测试无诊断，Node 家乡专项 135/135，见 pick-lint.log 和 hometown-p.tap。
- 01:37–01:38 北京时间，独立普通浏览器实际打开了从沙盘点选所得的 [西李庄 Google Maps](https://www.google.com/maps/@?api=1&map_action=map&center=38.5967416%2C114.3411708&basemap=satellite&zoom=19) 和 [Google Earth 同一视点](https://earth.google.com/web/@38.5967416,114.3411708,0a,740d,35y,0h,0t,0r)，两幅清晰影像对应村边的田块、树带和院落，Earth 显示加载 100%、日期 2024-07-17。又打开 [口头镇 Google Maps](https://www.google.com/maps/@?api=1&map_action=map&center=38.6071297%2C114.3852660&basemap=satellite&zoom=19) 看到密集院落、道路和树木。第二处在 19 级显示清晰，额外缩小两级时部分瓦片仍模糊。使用时页面未弹出人机验证，没有处理先前受阻页，没有复制、矢量化或再分发 Google 内容。图像仅用于目视对照，不确定实际通行条件。

- 01:39–01:41 北京。Windows 和 WSL --check 对 P 展台字节一致，17 项 6,188,333 B，SHA-256 993d6fbcc38442693b74c1a3885b8a1caab5528adb14234d9cc2a4cd995cf385。见 kiosk-build-p.log、linux-kiosk-p.log、kiosk-p。Chrome 7/7，Edge 4/4，见 kt-p 和 kt-edge-p。首次 Edge 拾取脚本的 wait_for_function 使用动态求值触发离线 CSP。改用页面属性断言保持 CSP，Edge 完全断网 390、320、1440 3/3，Chrome 网页六尺寸 6/6，见 pick-off2.log、pick4.log。compare-pickp.log 中 320、390、812 通过，静态服务器 49301 缺宿主 iframe，entry 超时。以 work/v8/pick-entry.py 提供匿名会话调用原脚本，49331 主站内从镇区点击、进入、关闭、返回，未提前请求双模型，见 compare-entry-p.log。

### T08E · 八拍录片和路书加入随身展览

- 2026-12-26 01:46–01:49 北京时间。先写 [交付契约](showcase-next.md)。用 Python -B -X utf8 scripts/showcase/build.py --root . --edition 20261226-p --xingtang-sha256 993d6fbcc38442693b74c1a3885b8a1caab5528adb14234d9cc2a4cd995cf385。原料 12 项。含新版村镇展台的 ZIP 39,856,483 字节，SHA-256 70c7d30f4500a82fae653dc342ba82d493de05cafbb7729ee4add51ce249e18f。打包和复检保持原有解压上限。原始音轨、纸谱、课堂材料均为合成或公开示例。
- python -B -X utf8 scripts/showcase/verify.py outputs/v8/showcase/20261226-p --browser chrome 及 msedge，Chrome 159.0.8154.113 和 Edge 159.0.4402.78 离线解压各四种尺寸通过（1440×900、812×375、390×844、320×640）。两份报告核对 47 项原件和 72 个链接，含日游、夜游的灯光切换及两种地理文件原字节，原件播放器、八拍工坊录片入口、纸谱试听和校对、救援、村镇地图、样书。两个 MP4 各有 H.264 1080×1920、非静音 AAC 和能解码的片尾链接。检查 390 路书和 320 导览截图，按钮及来源可读。证据在该版 evidence/{chrome,msedge}/check.json 与同目录截图。
- 片尾扫码需要网络，未做实机扫码。独立成品内八音盒为已签样片版，与之后的主站起音调整分开记录。离线版可选本地音频，麦克风录制留给安全来源。实体机芯、印刷和 Google Earth Pro 本机导入待验。

### 第三批 · 合并主树，生产前

- 2026-12-26 01:50–01:52 北京时间，应用代码基线 4b55673。git ls-files 全量 187 个 *.test.mjs，清单 outputs/v8/node-files-p.txt。原生 Windows 以 node --experimental-strip-types --test --test-concurrency=3 执行，1342/1344。outputs/v8/windows-p.tap 记录一处 part file 的符号链接权限 EPERM 和父用例计数 2，未跳过、放宽断言或更改系统设置。相同 187 文件在 Ubuntu-22.04，Node 22.14、workerd 2026-05-15、独立 /tmp 链接目录下复跑，1344/1344，0 跳过。见 outputs/v8/linux-p.log、work/v8/linux-4rO7nRov/full.tap。pnpm typecheck 通过。62b0625 至本批 189 项 JS/TS 变更文件 ESLint 0 错误，6 条 @next/next/no-img-element。见 type-p.log 与 lint-p.json。
- 49331 匿名工作台重试 T08D 的 --case gap。保留约 606.1 ms 编码启动空隙，首拍从晚 360 ms 改为早 26 ms，八拍最大绝对偏差 34 ms。1080×1920 H.264 / AAC，三次片尾整帧扫码重开同一份 60 BPM 旋律。见 outputs/v8/exhibit/music-film/hub/CHECK.md 和 integrated/gap.json。此结果与独立工坊的 20 ms 分开。
- [邮航实录](voyage-film-test.md) 23.867 秒、480 分、九点最大偏差 36.1 ms。第三次投递切布局时捕获帧间隔约 260 ms。保留实测间隔，未插帧。

- 01:51–01:52，离线包 Q 使用修订版八音盒 pickup 单页（SHA-256 37015c91a8a9469ecddfd420a609435a8b58a5fc1461f3b54e04319c275ce72d）与同版许可，重跑 T08E 构建与双浏览器命令，版号改为 20261226-q。Chrome 和 Edge 各四种尺寸通过。47 文件、72 链接，与 P 相同的两份路书和两部已核样片。outputs/v8/showcase/20261226-q/Dingkang-Showcase.zip 为当前交付，39,857,354 字节，SHA-256 3e16def909baac041e0acd2bff8ac99471f97530a1afaca6d0428e8b469d8add，证据在同目录 evidence。

- 01:53 北京。pnpm build:vercel 和 pnpm build 均退出 0。两次构建前置的行唐站点包与 17 文件 6,188,333 字节的批准摘要一致。vinext 对部分动态路由给出静态分类提醒。日志 outputs/v8/vercel-p.log、vinext-p.log。后续提交仅涉及本机复现工具、离线展包清单及核验报告。T07E/F 的本地功能、布局、离线和 Google 对照已记，生产验收随 T10C 在发布后单列。

### a404c38 · 生产托管

GitHub Adversit/dingkang 非强制推送，git ls-remote origin refs/heads/main 确认 a404c38fb2e9be6a8c7c9cef2a7ab5669c239037，本地 main 与 origin/main 相同。Vercel 管理接口 2026-12-25 17:56:07 UTC，dpl_8qidBjssB4JhQB5FgvQJtMdPgCPx 生产 READY，Git SHA 匹配，别名 dingkang.vercel.app，构建 102.263 秒。Supabase 管理接口 2026-12-25 17:56:08 UTC，dingkang-workspace 状态 ACTIVE_HEALTHY。托管状态回执 outputs/v8/release-p.json。无数据库迁移、身份供应商配置或账户操作。实际网页和用户验收另记。

### a404c38 · 正式站实玩和取件

- 2026-12-26 01:56–01:57 北京时间。work/v8/live.py https://dingkang.vercel.app p a404c38fb2e9be6a8c7c9cef2a7ab5669c239037 未带登录信息，135/135 预期响应，含公开页面、登录入口、私有请求应拒绝、静态资源逐字节比对。见 outputs/v8/p-http.json。登录为站主模式。
- work/v8/production-ride.py p，Chrome 159 390×844 模拟触摸、减少动态。首个可操作逐站状态 7.743 秒。12 站走完 5,322 米、600 分，解码车票回到公开骑行页。KMZ、KML、ZIP 分别为 225,289、57,410、6,188,333 字节，均与本地核准原件一致。回到游戏中心切页时浏览器取消了 geo-print 和 explore 两项预取，页面未报错。另以 first-visit.py tcp-p --disable-quic --no-proxy-server 测得一次首访 3.25 秒见可交互元素，4.593 秒见 H1。记录 live-ride-p.log、first-tcp-p.log。
- work/v8/live-products.py p film voyage route proposal walk music evidence book，不注入登录模拟或响应替身。8/8 通过，未发出写请求或出现页面异常。线上八音盒按 92 BPM 下载 720×1280 H.264 / AAC 9.0568 秒，确认非静音和片尾八拍链接。触控邮航连续完成 390、480 分，回放和纪念卡 1080×1440。下到行唐夜游路书含原 KML 和 KMZ，断网重开可点灯。研学活动方案含自填文字，离线勾选，码回工作页。步行实选首站、调音、知证报告与晚灯样书均按流程复验。文件、JSON 和截图见 outputs/v8/visitor-p，另见 visitor-p.log。
- scripts/verify-hometown-pick.py 正式站 390、320 减动态均过，外部链接在浏览器测试中拦截读取，复核目标 URL 及精度。实际 Google Maps 卫星视图见 01:38 用户侧浏览器记录。

- 01:57–01:58，scripts/verify-hometown-compare.py https://dingkang.vercel.app entry 390。实站 390 双侧倾斜、手势、返回镇区和未提前加载模型通过。见 outputs/v8/compare-live-p.log，未做手机实机。

### T08F、T09F、T10D · 两份独立课包

- 2026-12-26 02:00–02:03 北京时间。行唐课堂按 127 个候选点复算 5,322.36 米，端点投影直距 4,039.51 米。以地名点为中心同尺寸图窗中，村镇各 5 / 9 个三岔及以上路口，纸上只算完整落入窗内的轮廓 302 / 789。3D 沙盘标记 302 / 802，口径分开。八音盒按演奏样片原谱 97 BPM，教师页示例第 4 拍由 A4 上移到 C5。HTML、A4 打印预览、两套工坊实操和图例复算见 outputs/v8/field-class 与 score-class 各自的 CHECK.md。印刷、机芯和实际试教待验。
- Windows 组装初稿目录 rename 遇到 WinError 5。与作品展流程一致，改为复制到新的空目录，最后写清单。初稿浏览器跑通后按两份纸本重新统一首页引导，增加两份 HTML。最终 python -B -X utf8 scripts/showcase/classroom.py，见 outputs/v8/lessons/manifest.json。field.zip 共 29 文件，28,897,330 B，SHA-256 46026010f8271d9cd4b036407f2cd41afaf76383d742a54a611f14743745ec47。score.zip 共 22 文件，13,555,533 B，SHA-256 f6a58521468fa9f3d09b659bfdbe1d7e918ebf247acb47b0b68f7f7102b22271。
- python -B -X utf8 scripts/showcase/verify_classroom.py --browser chrome 及 msedge，12/12。两个压缩包各从中文目录解压。宽 1366、390 与 320，21/16 个链接校对路径和目标高度，实际打开师生电子页、本地播放器、选择第一件货或把转谱示例第四拍 C5 调至 A4。检验各 PDF 单页 A4、清单及字节一致，未捕获网络访问与 JS 异常。见 outputs/v8/lessons/evidence 与 lessons-{chrome,msedge}.log。

### 课堂纸样入口与键盘操作

- 2026-12-26 02:06–02:12 北京时间。四份 public/assets/lessons 原件 SHA-256 与 scripts/showcase/sheets.json 相同，PyMuPDF 检查单页、无作者身份或内置附件，行唐资料外链仅为公开来源。node --test tests/lesson-papers.test.mjs 通过，工作树 188 个测试文件复核 ubuntu-22.04 1345/1345、Windows 1343/1345，同一创建符号链接 EPERM 与其父用例。见 outputs/v8/{linux-s.log,windows-s.tap,node-files-s.txt}，work/v8/linux-E9XryCaS/full.tap。
- 首轮 ESC 复现主窗口和两子窗口丢焦。work/v8/focus.py before2 在首次打样修订后也确认哼唱和两个子窗口回到 BODY。修订对话框卸载清理与加载按钮焦点后，work/v8/focus.py after 的六次关闭都回到真实按钮。焦点修订后重跑受影响 15 个测试文件 68/68，pnpm typecheck、七个变动 TSX/mjs 文件 ESLint 退出 0，见 s-impacted.tap、type-s-final.log、lint-s-final.log。
- python -B -X utf8 scripts/verify-lesson-score.py --widths 1366 1440 320 390 --nested --out outputs/v8/lesson-score/chain。Chrome 159 本地模拟访客，学生、教师、用户改谱的打样 PDF 和 SVG 各 4 份。出谱与纸样互相独立。两桌面宽度新增哼唱与打样 → 拼版 → 校对 01 号 → 拼版 → 打样三级返回，焦点均正确。见 lesson-score-chain.log、lesson-score/chain。另见 lesson-score/CHECK.md 的前后过程。
- python -B -X utf8 scripts/verify-lesson-brief.py，四主题 × 320、1440 为 8/8，16 份固定原件和 8 份带备注方案。研学活动显示下载，换场景时消失，未主动取件。断网尚未载入二维码模块时保留普通链接，见 lesson-brief/CHECK.md。初次自动操作和截图检查后改为按词组平衡标题，复跑见 lesson-brief-final.log、lesson-brief/classic-320.png。以上浏览器用本地模拟触控与桌面键盘，生产访问和用户手验单列。

- 02:12 北京。最终应用代码 pnpm build:vercel、pnpm build 均退出 0，见 outputs/v8/vercel-s.log、vinext-s.log。两次均保留原行唐 ZIP 版本，vinext 提示动态路由静态分类不全。

### 21a546e · 正式站第四批

- 02:15 北京，GitHub main、Vercel production dpl_u5f1Wh8s1ybGHq9f1X2nniASfbb5 为 21a546ee7bf772ebfb221c0dbcfc18f38a0cf155，READY，构建 94.553 秒。Supabase ACTIVE_HEALTHY。见 outputs/v8/release-s.json。
- 02:15–02:17，匿名 HTTPS 139/139，s-http.json。Chrome 真站检查键盘 6 次回焦、骑行 12 站 600 分、三份文件下载、390 和 1440 双尺度点选，见 focus-production.log、live-ride-s.log 和 pick-public-s.log。10 项工作流首轮 9/10，score 在控件仍 inert 时发键，未改动音高。改为等页面允许交互后操作，再单跑成功，读到改后音高、两份 PDF 与原件同字节。见 visitor-s 和 visitor-s2。
- 四个 PDF 真站名均被平台默认 inline 文件名覆盖成 student.pdf 或 teacher.pdf。按 [命名规则](online-sheets.md) 在 vercel.json 添加四条路径专属响应头，不变更应用、原件和 API。新回归先失败，修改后 node --experimental-strip-types --test tests/lesson-papers.test.mjs tests/hometown-atlas.test.mjs tests/hometown-earth.test.mjs 15/15，变更用例 ESLint 与 pnpm typecheck 退出 0。见 headers-before.log、headers-after.log、headers-lint.log、type-u.log。四个文件的真实下载名在下一版核对，见 outputs/v8/RELEASE.md。

## T07G · 2026-12-26 02:55–02:58 北京时间

- 在独立工作目录里运行 Khronos glTF Validator 2.0.0-dev.3.10，故事村的两个原件各报骨架公共根错误与两条蒙皮变换警告。新增节点图测试后执行 node --experimental-strip-types --test tests/hometown-fair.test.mjs，初版 8/9，Donkey has joints outside its skeleton。见 outputs/v8/animal-red.log。
- 按 [骨架方案](animal-skins.md) 对两份副本独立变换，按固定版本原件重新生成 20 件。18 件同字节，另两件与候选件一致。两份动画和几何二进制段不变。实际场景 fair/models.mjs 的 loadVillageModels、actor 和克隆路径采用原版和候选版本 A/B，Chrome 以每步 1/30 秒、每段 61 步比较待机、进食和步行。首轮比较遗漏多材质，第二轮覆盖驴的 8 个网格和柴犬的 6 个网格。共 1,465,830 个世界顶点样本，最大偏差 2.82e-15 以下，三种片段分别存在位移。见 outputs/v8/animals/pose.json。
- work/v8/gltf-audit/audit.mjs 二次检查，20 个故事村模型、2 块独立沙盘和 1 份本机全程 GLB 全部 0 错误、0 警告。信息项包括未使用对象和固定来源里的空节点。见 outputs/v8/corridor/post-gltf-summary.json。node --experimental-strip-types --test 对 23 个 hometown*.test.mjs 通过 126/126。pnpm typecheck、pnpm exec eslint tests/hometown-fair.test.mjs 均退出 0。见 outputs/v8/animal-tests.log、animal-type.log、animal-lint.log。

- 02:58–02:59，node scripts/build-hometown-kiosk.mjs 和 --check 复核 17 文件，6,188,337 字节，SHA-256 9d92181e6750b3d71fbecd04d36a6c70c309466741a96523c5e7d1e244387768。python -B scripts/verify-hometown-kiosk.py --out outputs/v8/animal-kiosk，Chrome 离线 7/7，含 wide、phone、narrow、short、paper、atlas、motion。每项 evidence.json 均 passed 且无外部请求、错误及存档写入。跑完后 PowerShell 复合命令的日志重定向未生效，因此复读了全部七份独立记录。发布平台与真实下载结果另记 outputs/v8/RELEASE.md。
