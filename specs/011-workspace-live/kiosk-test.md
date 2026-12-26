# 011 · 离线展台启动项验收

2026-12-26 北京时间，Windows，Chrome 159.0.8154.113 本机无账户环境，离线模拟与真实 file 页面。输出统一位于 outputs/v9/kiosk 下。测试阶段依次核对源码、候选压缩包、最终生成物。

## 11:56–12:00 原有路径与界面

- Node 22.14.0 对新版菜单契约的初次检查提示尚无 exhibitMarkup 导出，接入后 `node --test tests/v9-kiosk-launch.test.mjs` 2/2。当前原目录有四项，后续新增项待接线。
- 用 scripts/build-hometown-kiosk.mjs 的 kioskFiles 和相同 zipSync 参数在输出目录生成临时候选。第一版 320×568 检查通过，812×375 对话框纵向溢出 7px。附 first/short/error.png。缩短横屏合为单行标题，保留每个按钮至少 44px。竖屏的地点与里程移至标题下方，避免文字压住村门。
- 第二版 6,286,362 字节，SHA-256 3fd758164b5a1769d91f420bec552cade73102c5adab0fbd2a4aeeacb4a72cba。运行 `python -X utf8 -u scripts/verify-hometown-kiosk.py --zip outputs/v9/kiosk/candidate.zip --out outputs/v9/kiosk/base`。原 7 组全过，17 个文件和校验表一致。1440、390、320、812、无 WebGL、地图资料和开场昼夜均无外部请求、未捕获异常、策略违规或本地存储写入。骑行三组各完成 12 站并出票，开场二维码与票面链均为正式公开骑行页。对照中两份 GLB 与站内原件匹配，地图下载与 compare 的 ?map=route 返回、取消重开和确认清参通过。截图与分组记录在 base/。

## 12:02–12:05 新路径与键盘

- 旧四项目录下，新专项 `python -X utf8 -u scripts/verify-hometown-kiosk-launch.py --zip outputs/v9/kiosk/candidate.zip --out outputs/v9/kiosk/launch --cases paper road games` 通过。390×844 关闭 WebGL、低动态，纸鸢双人逐个点蓝红鸢方向、过圈，20 组全中，3,490 分、四印，再飞得分归零，重开回到选人。1440×900 正常飞览可暂停、跳到终点、重播，单人键盘可转向和停飞。触摸试玩台球、山径、石兽、纸牌四作，均能退回沙盘、回村并重开。
- 首次 `--cases layout` 在第二次按 Escape 时关闭了整个启动层。对照事件记录，第一次 cancelable=true，第二次变为 false。转为在键盘事件内完成切页后，临时候选 0792996ccbeb5b888bb2e1663b2c0c0a4ce4dcb1681cae26b387f14ca4143d3f 的 11 个布局与连续三次打开、退回、再按 Escape 入村均通过。证据在 launch 和 keyboard。
- 追加投影尺寸检查。1920×1080 标题末字换行，纵向多出 5px，2560×1440 和 3840×2160 同样多一行。见 first/1920.jpg。

## 12:06–12:08 七作接入

- 当前包 6,326,208 字节，SHA-256 a09b88d67715452036ed008e6d546b4b33ee9cc840f7d39ea7cd94d255363436。目录中的 load 与地图键均采用原模块。运行 `node --test tests/v9-kiosk-launch.test.mjs tests/hometown-kiosk.test.mjs` 共 5 项通过。新增三款在实际离线 HTML 中可进入。见 projection/package.json。
- 运行 `scripts/verify-hometown-kiosk-launch.py` 同上，改用输出目录 projection，依次检查 `--cases layout paper` 与 `--cases games road`。第一次取印记仍期待旧文案“已体验”，核对已更新的项目清单用词为“已盖印”。后一次按实际按钮打开清单，确认新文案和可见性，截图 projection/games/stamp.jpg。四组通过。15 组开场与七款列表检查标题、可见、焦点、命中和溢出；1024、1280、1366、1440、1920、2560 六宽度扫码保留相同公开地址。手机和桌面两种沙盘点击分享，以浏览器内 share 替身核对正式地址，未向外部发送。
- 390 触摸从开场逐一选游戏。村口台球实际击球、山径闯关跳跃暂停再继续、石兽闪避、纸牌打出首张。蓝印对花的五块花版触摸对齐后得 1000 分，真实下载 1600×1600 PNG，解码并确认有图案。山谷合奏听第一句后跟灯接对，枣舟过河开音效、双人、划桨改变剩余数。七作均回到全程沙盘，蓝印合印后沙盘内有印记，确认重新开场再进沙盘已清零。蓝印和渡船的音效开启后返回村庄仍为“开启声音”。逐次回村、取消、确认，存储写入、网络、网页错误为空。桌面当前有 2846 处轮廓，平面双人纸鸢与键盘单人均可退出。证据在 projection 下对应组的 evidence.json、截图和 games/indigo.png。

## 12:12–12:15 纪念卡和摄影

- 门楼更新前的临时包 candidate.zip 为 6,341,565 字节，SHA-256 845a69d8e8e9dde93385acf99af2e87532c64da27aca84b777870749058b5de7。新增的 6 组启动与游玩检查通过，原有 7 组展台回归通过。证据位于 final 与 final-legacy。实际查看 390 手机飞览两种光色、高低机位，桌面终点视景和纸鸢、蓝印两张独立印记，预览来源和保存按钮可见。
- 12:14 在门楼、路标、摄影和七款游戏整合后，以相同构建器生成 release.zip，6,346,374 字节，SHA-256 a3ad1b11e7af6953592fca506294d5fe7de8269dfba83dcc75444ce4a06f86cf。临时包与线上下载文件分开。
- 含共享 theme.ts 的 v9-corridor.test.mjs 需要 Node 类型剥除开关。首次普通 node --test 因 .ts 扩展加载报错。使用 `node --experimental-strip-types --test tests/v9-kiosk-launch.test.mjs tests/hometown-kiosk.test.mjs tests/v9-souvenir.test.mjs tests/v9-corridor.test.mjs` 四文件 15/15。运行 `pnpm exec eslint public/apps/xilizhuang-koutou/kiosk.mjs tests/v9-kiosk-launch.test.mjs` 无诊断。按 7 个文件范围检查 git diff --check 无空白错误，提示工作区换行符下次改写为 CRLF。

## 12:14–12:17 门楼整合与窄屏追加

1. `python -X utf8 -u scripts/verify-hometown-kiosk-launch.py --zip outputs/v9/kiosk/release.zip --out outputs/v9/kiosk/release` 6 组通过。真实断网 Chrome 由中文和空格目录进入，15 种开场布局、7 项沿途入口逐一操作及重开、纸鸢双人 20/20 和 3,490 分、三维与平面沙盘、关网延迟响应后退出与三维缺失时三个游戏的回退均可用。沙盘的地址经本地替身捕获，未触发系统对外分享。六组证据均未记录非预期请求、未捕获错误和存储写入。
2. 1080×1440 的空白两张、纸鸢一张和蓝印一张均从实际下载文件解码至 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox 。逐个读取八处印记色块，分别为空、第一枚及第六枚，重开后为 0 / 8。预览和下载共用同一链接，关闭后已回收。摄影桌面 1510×1185，手机 956×2181，晨光、暮色和高空实际下载且内容变化。首张人为使 toBlob 返回 null 时显示重试，关闭后能重新拍摄。核对手机起点门楼、远山、道路和图下里程、署名，详见 release/photos/day-preview.jpg。无 WebGL 控件隐藏，纸鸢纪念卡可保存。
3. `python -X utf8 -u scripts/verify-hometown-kiosk.py --zip outputs/v9/kiosk/release.zip --out outputs/v9/kiosk/release-legacy` 原 7 组全部通过，包括 17 项解包、骑行、二维码和票、模型、地图文档下载、参照页回到路线图、重开和动画。结果见 release-legacy 分组 evidence.json。
4. 另在同一 release 解压目录调用脚本的 photos 检查，将视口改为 320×568、812×375、568×320。前两组含三种拍摄、下载、返回和重开通过，照片分别 956×1829、1510×950。第三组可拍摄和保存，顶部 .cr-tabs 覆盖回村键导致触摸超时。短横屏预览内关闭按钮测得 38×38，保存按钮可命中。证据在 camera-320、camera-812、camera-568，见 camera-568/photos/error.jpg。已反馈共享场景维护者。

## 12:18–12:21 最终离线包复核

主控更新短横屏导航、照片关闭按钮和远山天空。临时 gate.zip 与工作树 public/downloads/xingtang.zip 的 Get-FileHash SHA-256 均为 1386df8f776f31e94fc922aed32449ad0d48e71c92d14e46785d2966848abd5d，6,346,636 字节。测试从临时包解压打开，未写入 public。

- `undefined`。568×320 通过，单独检查回村、声音、分享、地图说明、三个切换按钮与三个摄影按钮实际中心命中。模拟第一次保存失败，关闭后分别下载晨光、暮色和高空 PNG，1510×1096，关闭后可回村，取消、确认重开均通过。门楼、前景道路、地平线和薄雾可见。390×844 同项检查通过，图为 956×2181。见 gate/landscape、gate/photos 中的 camera-controls.jpg、day-preview.jpg、evidence.json 和原图。
- 同一命令 7 组均通过，可信来源为 gate 下各组 evidence.json。布局 15 种，最窄 320、最宽 2560，所有开场操作至少 44px，6 档大屏扫码至公开骑行页。纸鸢 20/20，蓝印 1000 分，沿途七款均有实际输入。三维沙盘记录 2,846 处房屋，终点“归乡”门楼和 5.32 公里均可见。新旧光色三档下载尺寸和印章、整图扫码结果与前一包相同，空卡无印、第一枚是纸鸢、第六枚是蓝印。四张卡均 1080×1440。延迟地图响应途中退出、平面地图三款三维失败现场返回、取消与重新开场都通过。统计七组均无意外请求、存储写入、CSP 违规或未捕获页面错误。
- 额外复测同一 gate 包 320×568、812×375、568×320。按脚本 photos 页面进出、故障重试和真实下载，在截取预览截图时测量 .cr-album 的保存与关闭按钮。每项 3 张图共 18 处，均至少 44×44，处于视口，中心命中按钮。原始坐标在 gate-camera-controls.json，图片和测试记录保存在 gate-camera-320、gate-camera-812 和 gate-camera-568 的 photos 目录。
- `python -X utf8 -u scripts/verify-hometown-kiosk.py --zip outputs/v9/kiosk/gate.zip --out outputs/v9/kiosk/gate-legacy` 原 7 组回归全部通过，逐组记录见 gate-legacy/。校验 17 项解包内容和摘要，骑行三次逐站到终局并保存票和二维码，乡村及城镇模型、历史路线及其下载、开场、退出、重开和低动态均可操作。

## 交付边界

截至北京时间 12:21，展台启动项、七作与摄影、纪念卡完成本地断网自动检查，等待用户代码 review 和现场体验。实测浏览器为 Windows 桌面 Chrome，窄屏触控与无 WebGL 为浏览器模拟。未在手机文件预览器、真实触摸一体机、Edge、现场硬件或外部 Google Earth 复验，未发起线上分享、提交、推送或发布。公开包由主控统一构建，部署状态另验。
