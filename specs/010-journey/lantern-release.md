# 010 · T06 · 潮汐灯港的安静返回、同题直达与离线交接

2026-12-25 北京时间。基线 2ab658a。Spec Kit 前置脚本返回 010-journey 和 tasks.md。承接 [双鲸](lantern-next.md) 和 [T60 后续](rescue-next.md)。先审游戏分发与失败路径，再进入实现。主控授权本专项，不改路由、账号、计费、其他游戏和公共账本。

## 两轮核对

**第一轮，旧题名。** 在本地 git rev-list --all 当时的 121 个可达提交中，git log --all --name-only -S"颗粒度对齐" -- . 只找到 dfd6392、70a01c2 的 008-rebuild/spec.md 与 tasks.md，97af18d 的 009-experiences/tasks.md，ecba199、6e75444 的 010-journey/spec.md 与 bells.md。各处都在等原名对应。复核旧路径、游戏名、玩法与“颗粒、粒子、对齐”相关历史，f303a35 的 [泊车解围](../008-rebuild/arcade-parking.md) 指车辆对齐车位，[前线](../008-rebuild/arcade-frontline.md) 与 [合集集成](../008-rebuild/arcade-integration.md) 的粒子用于画面特效。没有确认“颗粒度对齐”的原作 ID、存档键或入口。保留待核，不用这几款代签。

**第二轮，实际分发。** 从 lib/hub/catalog.ts 与 game-catalog.ts、lib/short-games/registry.ts、components/ShortGame.tsx、public/apps/pocket-arcade-ten 追到双端入口 scripts/lantern 和 scripts/build-lantern.mjs。三款精选与独立灯港要分别验收。

| 游戏与入口 | 试玩和持久化 | 移动发布门槛 |
| --- | --- | --- |
| 灯塔邮航 · mistbound-letters | 网页短局，划线送信，船模缺失有平面图，原作档案单独进入 | DOM、Web Audio 和三维视图依赖网页宿主，未产出 tt 或 ks 包 |
| 星屿大营救 · starfall-creature-isles | 网页短局，点金框或合救，同机同盘，原作存档独立 | 浏览器绘制、图片、音频和下载依赖网页宿主，未产出 tt 或 ks 包 |
| 星海三章 · pocket-arcade-ten | 站内网页，三章接力和单练，访客与登录状态由 HubStorage 隔离 | iframe、DOM、资源与存档桥需专门移植，未产出 tt 或 ks 包 |
| 潮汐灯港 · demo=lantern | 浏览器、抖音、快手共用解谜核，打开点提示位置可通首关。主线 v1 存在本机，双鲸同题不存成绩。音乐默认关 | 两端各有独立游戏脚本和四段 MP3。离线预检后还要用各自工具、真实主体、设备与审核流程确认 |

### 可复现的问题

23:36 使用本机 49331 的 Chrome、390×844 触摸模拟和隔离的 music=true 初始档，打开 w0000，触摸「静音」，连续两次点提示，转到下一张海图。页面状态显示 w0001，地址栏仍为 w0000。触摸「回原局」后 HTMLMediaElement.play 成功播放 harbor.mp3。旧截图见 outputs/v8/lantern-release/old-address.jpg、old-return.jpg。game.ts 回家时把旧音乐值覆写进进度，再调用 audio；网页 startChallenge 更新共享按钮，未同步浏览器当前项。

## 实现计划和清理

1. lib/lantern/game.ts 拥有当前声音是否可播。主线明确切换才更新 progress.music。挑战过程读取该值初始化，同题中主动静音后本轮游戏持续安静，返回、下一题、前后台、演奏和暂停恢复均不能自行解除。挑战中临时开声也不会擅改原局静音偏好。清除 away 的旧音乐快照和无条件覆盖。原主线、撤销、计时、挑战不写入、首次操作前无声、损坏档保护不变。离开模块再启动时按 v1 偏好重新读取。
2. components/LanternGame.tsx 沿用 challengeLink，将游戏回调的 cNN、dYYYYMMDD、wNNNN 作为当前题号。题号校验仍由规则层负责。挑战切换时用 replaceState 原位替换，保留 history.state 与白名单风格，清除无关查询和片段。回原局清题号。手填切题无需先清空再添加。非挑战仍走原分享。HubLaunchpad、app/page.tsx 与 space-navigation.ts 保持原有导航职责。原有剪贴板被拒时手动复制、战绩图扫码与题号兜底均保留。
3. 复核 lib/lantern/platform.ts 和 components/LanternGame.tsx 对热启动、音轨中断、分享得失焦和卸载的处理。采用已存在的 onHide/onShow、Web 可见性与页面生命周期，不凭小程序文档猜小游戏 SDK。模拟平台丢失音源后的实测结果决定是否调整适配层。保留脚本构建参数和默认关闭广告的输出。
4. tests/lantern-game.test.mjs 与 tests/lantern-platform.test.mjs 添加回归，原断言完整。scripts/verify-lantern-release.py 复用匿名 Chrome 测试。scripts/verify-lantern-release-kit.mjs 复用已有平台包预检与固定 ZIP 格式，装配双 ZIP、独立校验器 scripts/verify-lantern-release-kit.py、校验清单和 [接手指南](lantern-release-guide.md)。只读取构建白名单，限制体积、核对路径和 ZIP 内容，离线校验不执行归档代码。检查离线模拟仅用可信的当前构建。新产物位于 outputs/v8/lantern-release 与原 outputs/lantern，均由主控转交。测试写在 lantern-release-test.md。

## 验收矩阵

| 编号 | 实际操作与边界 | 核对方式 |
| --- | --- | --- |
| R1 | 原局开声、挑战静音、返回主线、播放中断、关闭和再开。原局静音、挑战临时开声、返回仍安静。静音后提示与手弹均不出声，主线存档偏好不被挑战写入 | Node 规则、实际打包脚本离线宿主与匿名触屏浏览器 |
| R2 | w0000 换至 w0001、手填其他题、系统刷新、返回原局、站内返回、浏览器后退与前进。每次挑战地址与分享一致，不加历史项，不反复弹窗。重复和非法题号可恢复 | Chrome 触控和键盘，真实位置、历史长度、分享与原存档 |
| R3 | 两端实际归档可解压至独立目录，根目录直接是 game.js，音频、配置与游戏脚本可离线核对。额外文件、路径偏离或损坏应拒绝 | 重新打包加 --check、离线校验器、新解压目录、反例、宿主模拟 |
| R4 | 旧主线与日题、双鲸、扫码、无声音环境、旧记录、提示、错误重试、广告关闭、类型与编码 | 沿用 009、010 脚本和 Node 专项。模拟宿主、浏览器、真实平台与官方审核分别记录 |

## 平台要求与未验证部分

2026-12-25 查阅以下公开页面。未登录、未申请或调用广告、未上传审核。按工具实际显示与当前平台资质要求完成最终核对。

- 抖音 [工程目录](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game) 与 [包限制](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction) 对照无分包工程及 20MB 上限。[资质](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/credential-norms-for-mini-game)涉及名称、授权与备案。[主动分享](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/retweet/tt-share-app-message)列出平台分享链接有效期 45 天。保留可手输题号，平台侧时效待实际核验。
- 抖音 [广告运营规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/norms)、[行为规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-rule)、[激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/ad/incentive-ads)要求用户自选、指定视频标识、实际兑付、可跳过且不锁关。单次激励应以关闭回调 isEnded 为准。付费开通或广告接入均不在本轮范围。若后续启用商业化，当前可选适配直接请求 show，正式接入前要按对应 SDK 版本核对 load、可用状态、库存失败、平台素材与关闭回调，不能依据模拟结果放量。
- 快手 [资质](https://open.kuaishou.com/miniGameDocs/operation/specification/qualifications)公开要求企业主体认证，题材和质量会被评估。[代码包](https://open.kuaishou.com/miniGameDocs/gameDev/framework/code-package)主包 6M、全包 30M，工具真机预览、体验版和正式版分开。分享题号依据 [ks.shareAppMessage](https://open.kuaishou.com/miniGameDocs/gameDev/api/repost/ks.shareAppMessage.html)。
- 快手 [广告规范](https://open.kuaishou.com/miniGameDocs/operation/specification/ad-auth.html)要求清晰文字或标识，禁止误触、隐藏跳过、强制观看和延迟超过三秒才显示关闭键。若以后使用插屏，需另核对首三十秒禁用、两次至少间隔六十秒等要求。本包没有横幅和插屏。[激励广告](https://open.kuaishou.com/miniGameDocs/gameDev/open-function/ad.html)与 [onClose](https://open.kuaishou.com/miniGameDocs/gameDev/api/ad/rewardAd/rewardVideoAd/RewardedVideoAd.onClose.html)列出 isEnded 和完整观看次数 count。当前模拟有正整数次数才认完整，缺次数时要求 isEnded 为真，缺失事件不发奖。真实多次播放与目标基础库需独立核验。
- 两端的项目 ID、主体资质、证件、游戏素材许可审核、开发者工具、原生媒体能力、不同设备安全区、系统中断、广告位权限、实际分享落点、备案、平台提审与发布均未验证。
### 中断与重新开声

首轮触摸中拦截一次 harbor.mp3，声音错误提示出现。恢复网络后关掉并再开，HTMLMediaElement.play 仍未成功，说明缓存的失败轨道阻止重试。R1 增加这一路径。网页在丢失轨道后清除该轨道，重试交给玩家主动开声或已授权游玩时播放。验证页面冻结、显示、重复显示、静音和移除期间的播放次数。原生包模拟被宿主收回的音轨，检查暂停、销毁与恢复，不补造未查明的系统回调。
