# 009 专项 · 潮汐灯港

2026-12-19 北京时间。承接 [009 体验任务 T20、T41](tasks.md) 与 [007 灯港](../007-three-spaces/lantern.md)。规格先于代码，实测另记 [灯港验证](lantern-product-test.md)。

## 目标和范围

单手点岛，把左岸的光送到灯岛和灯塔。新玩家在棋盘上看见第一步，完成后能看清自己的解法，听见一段由这条水路决定的乐句。朋友从链接挑战同一道题。活动运营者可指定题号、展示玩家自愿提供的战绩图，组织不要求登录的小型解谜活动。玩家带走 PNG 和无答案的同题链接。分数和时间由本机计算，适合轻量互动，无服务端公证、排行榜或收费。

第一轮核对入口、画布与规则。第二轮核对主站路由、存档、求解、广告分支、平台包、音轨和既有回归。现有三章 30 关、每日题、试转、撤销、星级、港口成长与原创乐音均保留。390×844 的首关有中心标记，通关立即遮住解法。844×390 的原版横屏仍按纵向高度缩放，棋盘可用宽度约 148 像素。设计选择如下。

| 方案 | 单手和视觉结果 | 决定 |
| --- | --- | --- |
| 另开新手教学并要求逐页确认 | 遮住真实水道，增加入口步骤 | 在第一关画路径、手势和一行指令 |
| 仅放大整幅竖屏 | 横屏下按钮、棋格仍太小 | 竖屏居中，窄高横屏左侧操作右侧解谜，宽屏让同一港湾延展 |
| 分享当前局快照 | 暴露解法，可能覆盖收件人进度 | 分享题号，临时挑战独立于主线，奖励图不绘制棋盘 |

## 参考与授权边界

于 2026-12-19 阅读公开资料。[Daybook](https://github.com/gandazgul/daybook) 的新手练习、解题提示和独立练习状态，[Sudoku](https://github.com/pankajarm/sudoku) 的确定性日期与分离进度，[Ballpark](https://github.com/nwfella/ballpark) 的无答案成绩分享用于核对交互思路。保留本项目规则、原画、乐音和既有日期生成算法。没有引入上述项目代码、美术、名称或关卡，未制作离线视频或模型。

原生入口参考 [抖音分享](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/retweet/tt-share-app-message)、[抖音参数](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/retweet/share-param)、[抖音行为规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-rule)、[快手分享](https://open.kuaishou.com/miniGameDocs/gameDev/api/repost/ks.shareAppMessage.html)、[快手启动参数](https://open.kuaishou.com/miniGameDocs/gameDev/api/base/lifecycle/ks.getLaunchOptionsSync.html) 和 [快手广告规范](https://open.kuaishou.com/miniGameDocs/operation/specification/ad-auth.html)。玩家主动选择才拉起平台默认转发。分享不影响解锁、继续或奖励。沿用无广告位默认包，保留已有独立测试的激励视频能力。真实主体、审核素材、发布和真机单独验收。

## 接口与单一真源

1. `lib/lantern/rules.ts` 拥有关卡、每日题、旋转、通光、最短提示和星级。既有 BFS 返回各格距入海口的层数，未连通为 -1。动画和演奏都从真实连通层次生成，不按坐标猜测方向。保留原有时间和星级语义。
2. 题号 `beacon=c01` 至 `c30`，或 `dYYYYMMDD` 严格校验公历。Web 构造同源 `/?space=play&demo=lantern&beacon=...`，允许四种白名单 style，清除其余参数与片段。主控集成负责离开灯港时移除 beacon。平台仅透传 `query=beacon=题号`，冷启动读取 getLaunchOptionsSync，回前台由 onShow 接收，重复题号不重置。无效值回原局并提示。六天往期题利用相同临时挑战入口，可随时回到当前主线或今日题。
3. `game.ts` 统一会话、计时、面板、输入和存档。Web 和双平台保留键 `dingkang.lantern.v1` 及版本 1 的 best、active、rounds、music 字段。挑战独立开局，主线的棋盘、步数、时间、已解锁记录和星级均保持。完成、重玩、暂停、切后台、退出挑战都不可把挑战写为主线。无 API、账号数据、自动上传或跨设备同步。日题以进入游戏时的设备日期为准，分享还原指定日期。
4. `host.ts` 声音可带播放速率，静音默认沿用，隐藏停止，低动效直接显示完成状态。网页主动复制同题链接，拒绝剪贴板时给出可选中的干净地址。网页点击“保存战绩”才绘制并下载 1080×1440 PNG，输入限定关名、题号、颜色、成就、步数、用时、灯数与星级，不传棋盘或个人信息。原生只在具备分享 API 时显示分享按钮。导出失败、分享取消、音轨不可用均有可见反馈，可以继续使用解谜和重试。
5. `art.ts` 控制港湾、灯岛、水路桥接、明暗层次、结算与手势。Web 画布使用 `components/LanternGame.tsx` 和 `.module.css`，`lib/lantern/postcard.ts` 负责本地战绩图。原生适配为 `platform.ts`。保持隐形语义按钮、Tab、Enter、Escape，新增方向键选岛。动效偏好变化不重启会话。
6. 删除孤立向外跑的亮点、与本局无关的网页鲸鱼底图、横屏固定竖版比例、依赖动效属性重新创建游戏的路径。替换时保持默认竖屏主控按键坐标、380 毫秒指针保护、键盘即时确认、首局一次点击和试转不记步。

## 原生乐音

23:02 复核 [抖音 InnerAudioContext](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/media/audio/InnerAudioContext/inner-audio-context) 对倍速的限制，以及 [快手 InnerAudioContext](https://open.kuaishou.com/miniGameDocs/gameDev/api/media/audio/InnerAudioContext.html)。快手有 playbackRate 的实例直接设置。抖音在玩家开启声音后通过 [包内 readFileSync](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/file/file-system-manager/file-system-manager-read-file-sync) 读取 2,551 字节的 turn 与 6,940 字节的 light，[解码](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/media/audio/AudioContext/audio-context-decode-audio-data) 后以 [AudioBufferSourceNode](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/media/audio/AudioContext/audio-buffer-source-node) 调整音高。只读包内既有音效，不触碰用户文件、麦克风或外网。

解码未准备好或当前版本缺少该能力时走原速节拍，保留灯岛和普通岛的两种音色。失败可见、切后台停音，退出清除音源。复核原有音轨、关闭广告默认包与模拟回调。实际硬件音色和 SDK 行为独立验收。

## 扫码增量

22:49 主控同意新增通用的 `lib/hub/share-qr.ts`、`lib/hub/vendor/qrcodegen.ts`。引用 [Project Nayuki v1.8.0](https://github.com/nayuki/QR-Code-generator/releases/tag/v1.8.0) 的 [TypeScript 实现](https://github.com/nayuki/QR-Code-generator/blob/v1.8.0/typescript-javascript/qrcodegen.ts)，保留 MIT 许可。为适配 ESM，将上游的三个 namespace 展平为模块导出，未重绑定的引用改用 const，并清理行尾空格。上游原件 41,025 字节，SHA-256 `c4749095a91bf9696e3a303998b9905e467094f53041e64393e65e6d887737fd`。仅在浏览器主动导出时动态加载。本地生成，无外部 QR 服务，无播放器扫码权限请求。

调用方按需 import 后同步调用 `drawShareQr(ctx, href, x, y, size): boolean`。坐标取自当前无旋转 Canvas，内部对齐成图像素，白底保留至少四格静区。返回 false 时保持题号、链接和其他图片内容可用。接受公开部署 `https://dingkang.vercel.app` 或 loopback 开发站点的同源根路径。拒绝 file、外站、身份字段、片段、额外参数、重复键或过小的绘图区域。上游许可随 `QrCode.license` 保留在打包产物，测试压缩后的版权与许可文本。允许四种 style，公开路由为以下三类。

- `space=portfolio&view=show&work=astra|hometown|research|agent`。
- `space=play&demo=tide|bloom|astra|lantern`。仅 astra 可带 indigo 十进制 1–65534，仅 lantern 可带上述合法 beacon。
- `app=xilizhuang-koutou`，可带 `space=play`。

按独立 TypeScript 与 Node 测试验证白名单和输出，浏览器生成真实 PNG，用独立解码器检查可还原相同链接。双平台包检查不含二维码实现及网页入口。开发站二维码仅在同一台机器上联调，正式手机扫码须使用目标部署。

## 实施与验收清单

| 编号 | 用户场景与判断条件 | 位置与证据 |
| --- | --- | --- |
| L1 | 玩家直接看到入水口、中心提示、目标和方向，一次点按首关通关。首关点错会指向可修复入口或出口的一步。试转、提示、撤销、贝壳联动、固定岛、30 关最优解保留 | rules、game、art，Node 与触屏浏览器 |
| L2 | 流动方向按 BFS。通关后水路能自动演奏，点亮的岛屿可当作琴键手动弹奏。回看不计时、不记步，播放和停止有反馈。静音、后台冻结、低动效、重复进入不会产生叠音或额外循环 | game、两端音轨，模拟时钟与浏览器 |
| L3 | 落地链接复现指定关卡或历史日期，非法值、冷/热启动、重复回前台和返回主线有测试。胜利无越级、旧存档和损坏档受保护 | rules、platform、game，Node 与独立浏览器上下文 |
| L4 | Web 结果页可复制题号链接、保存 PNG。仅收到图片时可从网页输入图中的题号重新开局。验证真实尺寸和内容。二维码模块不可用仍能下载题号版。拒绝复制、错误题号和图像导出失败可恢复，原生无分享能力不出空按钮 | postcard、组件、平台包，浏览器和 SDK 模拟 |
| L5 | 390×844、320×568、844×390 和桌面均可完成首局、暂停、选关、回看。键盘、降低动态效果、换方向、切回均可操作，关键控件不遮挡 | 浏览器实测、截图，检查焦点与控制区边界 |
| L6 | TS、专项 ESLint、Node、双平台默认打包与预检。保留广告默认关闭、仅模拟测试奖励，不触发真实服务 | tests/lantern-*.test.mjs、scripts/verify-lantern-product.py 与已有打包脚本 |

按 L1–L3 规则和游戏、L4 宿主和交付、L5 视觉复核、L6 集成前自审推进。日志和截图写入 `outputs/v7/lantern`，平台包沿用 `outputs/lantern`。本分支只改上述专属模块与两份灯港规格记录，主站路由和发布由主控处理。
