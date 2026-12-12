# 007 · 潮汐灯港小游戏宿主

## 验收范围和契约

发布前先准备抖音、快手本地开发包和离线宿主测试。本次不登录小游戏控制台、不上传、不请求真实广告。第一轮核对 [游戏规格](lantern.md)、`lib/lantern/host.ts` 的调用链。第二轮核对两个平台的画布、触摸坐标、存储、宿主事件、原生音频、激励视频、侧边栏和导入要求。原 Web 站、账号桥、其他游戏存档及其上传流程独立。

- 游戏核心 `lib/lantern/game.ts` 持有棋盘、解锁、时间、音效偏好和奖励。输入 `LanternHost`，输出 `LanternGame`。平台接收逻辑像素坐标，以设备像素比绘制，单指触摸调用 `tap`，前后台调用 `visible`，窗口变化刷新尺寸，关闭销毁监听与声道。计时遵循核心可操作时间，不把视频和后台时长累计进去。
- `lib/lantern/platform.ts` 对接各宿主，按 `dingkang.lantern.v1` 读写本机字符串。未存返回 null，存储异常交给游戏提示。启动不触发声音，核心按需播放 `audio/harbor.mp3` 循环及 `turn/light/win.mp3` 单次，隐藏或观看广告停播。
- 广告默认关闭。宿主和对应命令行广告位同时存在才开放额外操作。游戏提供等大且可直接进入下一关的普通按钮。点击明示的广告按钮后展示，完整观看一次返回 true，主动跳过、取消和无结果为 false。原生接口失败或无填充会拒绝 Promise，游戏区分失败和提前退出，允许直接进入下一关。按请求移除监听，重复调用和重复关闭最多结算一次。iOS 可因视频本身触发显隐，`onShow` 不代表完播。抖音完整标志取 `isEnded`，快手有 `count` 时优先按实际次数判断。广告收益限定为下一关海色。
- 抖音按官方模板在文案左侧绘制等比图标，以按钮高度的 40% 取邻近 4 的倍数。同步监听启动来源，`tt.checkScene` 确认能力后提供侧边栏入口，用户点击才调用 `tt.navigateToScene`。取最新启动事件，侧边栏返回时授予本关海色。拒绝和设备不支持均不影响普通游玩。
- `scripts/build-lantern.mjs` 以 Vite 构建独立 IIFE，产物严格限于 `outputs/lantern/{douyin,kuaishou}` 下入口、竖屏配置和四段本地音频。另输出同名 ZIP，根目录直接包含 game.js、game.json、audio/ 及平台需要的工程配置，从同一份文件表生成并解包逐字节核对。沿用宿主声明，平台启动模板单独存放。抖音工程配置不写 AppID。未新增第三方 SDK、网络请求或第二套规则，无旧平台包需迁移。

## 官方依据与发布前检查

- 抖音按[开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)和[代码包约束](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction)导入。核对[必接侧边栏复访](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/Introduction-for-tech)、[激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/ad/incentive-ads)、[广告规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/norms)和[官方图标 PDF](https://sf1-cdn-tos.douyinstatic.com/obj/microapp/frontend/docs/images/microapp.pdf)。
- 快手按[开发者工具](https://open.kuaishou.com/miniGameDocs/gameDev/start/devtool.html)和[代码包约束](https://open.kuaishou.com/miniGameDocs/gameDev/framework/code-package)导入。核对[平台接口](https://open.kuaishou.com/miniGameDocs/gameDev/api/api)、[广告规范](https://open.kuaishou.com/miniGameDocs/operation/specification/ad-auth.html)、[关闭回调](https://open.kuaishou.com/miniGameDocs/gameDev/api/ad/rewardAd/rewardVideoAd/RewardedVideoAd.onClose.html)和[资质规范](https://open.kuaishou.com/miniGameDocs/operation/specification/qualifications)。
- 上传前需在各自平台落实主体、小游戏标识、备案与权利材料、平台开通状态和正式广告位，完成开发工具预检、真机调试、审核及发布。游戏包不包含凭据或用户记录。

## 清单

- [x] 适配宿主和打包脚本，确认默认无广告入口、包内资源完整，记录字节数。
- [x] `tests/lantern-platform.test.mjs` 覆盖两个宿主、触摸、异常存储、隐藏与恢复、计时、广告无填充、跳过、重复回调、侧边栏和清理。
- [x] 对两端 IIFE 执行本地隔离启动，确认无浏览器依赖。正式开发工具和真机验证分开记录。

## 打包和验证记录 · 2026-12-12

运行 `node scripts/build-lantern.mjs`，在 `outputs/lantern` 下分别生成 `douyin`、`kuaishou` 开发工程及同名 ZIP。目录和 ZIP 均由构建生成，Git 忽略。将相应目录独立复制到开发工具的工作目录，再填真实 AppID。本次构建采用无广告默认值。脚本不读取项目环境文件，若已有产物含开发工具配置变更或额外文件，将停止覆盖并给出路径。

- `scripts/lantern/douyin.ts` 与 `scripts/lantern/kuaishou.ts` 使用各自宿主入口，真实广告开关分别为打包命令参数 `--douyin-ad-unit` 和 `--kuaishou-ad-unit`，参数后跟平台提供的广告位 ID。只对传入值的平台生效。广告按钮仅在适合领奖的结算界面出现，设备无能力、存档不可写、每日关或末关不出现。两端 Vite 按平台分别编译，含广告位的产物需独立保管。抖音图标在 `scripts/lantern/douyin-icon.ts` 转写平台规范要求的官方路径，模板 SHA-256 为 `3be360a5f3688ff59953d9e5b714ca7cf4a610b0bbbc89e92a33a8576f7c1023`。
- 区分键盘和触摸输入后重新打包，抖音 920939 字节，快手 920645 字节，均为输出目录文件内容总和，含四段 MP3，未压缩。两个默认 `game.js` 均无广告创建调用，不含页面 DOM、站点路由和账号接口。定向 TypeScript 命令 `pnpm exec tsc --noEmit --skipLibCheck --target ES2019 --module esnext --moduleResolution bundler --strict lib/lantern/platform.ts scripts/lantern/douyin.ts scripts/lantern/kuaishou.ts` 退出 0。
- Node 22.14.0 的普通 `node --test` 可直接运行平台测试，另两套测试直接导入 TypeScript，需加类型擦除参数。运行 `node --experimental-strip-types --test tests/lantern-platform.test.mjs tests/lantern-game.test.mjs tests/lantern-rules.test.mjs`，26/26 通过。覆盖键盘立即进入下一关、触摸防连击、30 关可解和每日题，以及下列平台模拟项目。
- `node --test tests/lantern-platform.test.mjs` 共 11/11 通过。测试将两端实际构建的 IIFE 置于独立 Node VM，模拟原生画布、可控时钟、音频、存储和平台事件。前台累计 1600 ms，中间隐藏 18000 ms 后，保存记录仍为 1600 ms。另测单指坐标和安全区、音频、横向尺寸变化、旧进度读取、损坏存档和配额异常、无广告默认包、缺广告 API、未点击不展示、连续点击、跳过、无填充、回调重复和晚到、视频触发隐藏与恢复、在后台完播、广告收益保存与重启、侧边栏回访。
- Python Playwright 无头 Chrome 另加载带虚拟广告位和模拟宿主的内存产物。抖音 390×844、快手 375×700 均通过触屏完成第一关，点击广告入口后模拟完播、领取并进入第 02 关。截图在本机忽略目录 `work/v5games` 下，文件名如 `douyin-won.png`、`kuaishou-next.png`。
- 平台开发者工具、真机启动、真实广告、媒体音质、平台资质、预检、提交与线上审核均未验证。发布前需在各平台重复侧边栏可用性、授权、切后台、重启存档、实际广告的成功与跳过路径。

### 最终 ZIP 复核

`scripts/build-lantern.mjs` 复用项目锁定的 Three.js 所附 fflate 生成压缩包。Node 专项测试分别解压、比对每个文件内容。本机另用 Python `zipfile.ZipFile.testzip()` 检查两个落盘 ZIP 的 CRC，并逐字节与输出目录比对。两包均通过，根目录有 `game.js` 与 `game.json`，不含额外目录层级。以下哈希对应本次落盘副本。

| 文件 | 文件数 | ZIP 字节 | SHA-256 |
| --- | ---: | ---: | --- |
| `outputs/lantern/douyin.zip` | 7 | 879465 | `70be4cde393aaa99aeee8ed4ad807a65b358aa814a583450a62ef0d22728a28b` |
| `outputs/lantern/kuaishou.zip` | 6 | 879195 | `09a6ddba79a1f3bf947e0a57883069a3d326a37d5864b4d009d376db85829371` |
