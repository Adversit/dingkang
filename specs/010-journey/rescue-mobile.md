# T06B · 星屿大营救「双星同行」移动交付

## 计划与取舍

先查玩法、图集和声音的来源，再在隔离目录验证一套玩法、两个宿主、三份成品。收件人打开单文件就能试。接手者把相应平台工程解压后交给开发工具做预览。前者支持鼠标、真实触摸、键盘和本地带走成果，后者需要平台工具。资料与试用包分开，避免把说明、账号或测试代码带入小游戏。

- 开场即有棋盘。上方显示得分、目标、剩余步数和本次动作反馈。下方给一句操作提示。开局学会点金框，长按看到橙色邻队，松开一并带回。沿相连同类拖回起点可全救并恢复双星能力。
- 结束可拜访四位岛民、按真实顺序听本局岛歌、交给朋友同盘挑战或换一局。重玩和传给好友都留在当前设备。同盘继承发牌序列和上一人的分数，不写账号或历史。H5 可保存 1080 × 1440 海岛卡和本局 WAV。两份原生工程以本地同机分享为限。
- 选择现有手绘图集与 Canvas 2D。两端无引擎、后台服务、广告、付费、埋点、登录或联网请求。游戏和发布操作分开。工程导入、真实设备、资质及送审需平台开发者实测。

## 接口及范围

单一真相为 `lib/short-games/starfall-creature-isles.ts` 的 `create(host)`。宿主把逻辑 360 × 420 内的点按、拖动、取消与计时传给原局，岛民沿 `round.home.residents` 命中，按数字键 1–4 到原局。绘图读 `round.draw` 与 `rescue-island.ts`，提示读 `instruction / home.message / status`，结算来自 `result / score / turns`，同盘始终走 `rematch()`。音频独立于棋盘随机源。

- 首轮原型在 `work/v8/rescue-mobile/` 隔离试验。正式版本经主控同意归位至 `scripts/mini-games/rescue/` 和 `tests/rescue-mobile.test.mjs`，包含构建、独立舞台、图集与路径适配、音频、平台入口、离线入口、操作指南、协议与浏览器测试。成品及证据在 `outputs/v8/rescue-mobile/`。本规格与 `rescue-mobile-test.md` 管理交付。保留在站点已有的短局入口、存档、旧版 RPG、测试和现役规则，清理项为空。
- 使用 Vite 隔离构建并明确列出装包文件。构建期将浏览器的图集构造与 Path2D 映射到包内图集和本地 Canvas 路径。无现代绘图方法时，在本游戏内补圆角和曲线，避免修改全局原型。两平台用原生 `tt` 或 `ks` 的画布、图片、触摸、音频、前后台事件。项目根直接有 `game.js`、`game.json` 和本地资源。只给抖音写无账号的项目描述。包内路径无盘符、外链和跨层相对跳转。
- 音乐取自 `starfall-creature-isles.ts` 的旋律及 `rescue-song.ts` 的岛歌。H5 复用 `audio.ts` 与双声道原混音。小游戏从同曲预生成短 WAV，按回合顺序、角色、双星回应和围圈播放。音色与演奏次序保留，原生分句时值和强弱简化，避免假定快手小游戏具备浏览器混音器或可写用户目录。退后台停声、取消按压并暂停，回前台需点继续，关声或音频失败不影响闯关。触摸只跟随第一根手指，多指打断、移出后取消。
- 纯 H5 将图集内嵌，使用本机浏览器的手势、生命周期及音频接口。浏览器限制下载时可改用可长按的图与本地试听。无账号、地址栏参数、系统剪贴板或表单输入。暂不做网页存档和原生跨设备对战。
- 失败分支覆盖缺图、音频能力缺失、触摸取消、后台、窄屏、横屏和包体漂移。导入平台实际限制以开发工具为准，互动教学与重玩不依赖网络。

## 来源与发布边界

1. `public/apps/starfall-creature-isles/credits.html` 记录本项目 OpenAI 生成图集。使用 `assets/creature-atlas.webp` 中的苔芽狸、焰团獾、泡沫獭、绒霜兔。背景、标记、岛景来自本项目绘制指令。打包不引入旧 RPG 的外部音乐、表情包和字体。保留来源说明，商用前由发布主体核对生成记录、平台要求和权属。
2. 抖音官方[小游戏原生开发](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)、[音频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/audio)及[代码包](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction)用于核对画布、包内音频和目录约束。
3. 快手官方[小游戏接口](https://open.kuaishou.com/miniGameDocs/gameDev/api/api)、[音频能力表](https://open.kuaishou.com/miniGameDocs/gameDev/api/media/audio/InnerAudioContext.html)及[代码包说明](https://open.kuaishou.com/miniGameDocs/gameDev/framework/code-package)用于核对触控、前后台和 WAV 支持。两端工程都按解压后小于 6,000,000 字节自检，给平台工具保留余量。

## 验收清单

| 编号 | 输入 | 通过标准 |
|---|---|---|
| A | 两个工程与 H5 检测 | 白名单文件与解压内容一致，重新生成一致，入口直达棋盘，无广告、外部资源或凭据 |
| B | 同一固定随机流，真实触摸点、按、拖回起点 | 首步双星救 8 只得 105 分，围圈沿用原判定，聚圈和重充可用，同盘重演同一结果 |
| C | 过关、步尽、换局、拜访 | 分别显示原局胜负、统计与岛民反应。好友同盘有比较，新局清空比较 |
| D | 长按途中后台、移开、取消、多指，开关声 | 无误扣步、无后台声画或返回自动打扰，手动继续后正常。无图片与无音频仍可完成该局 |
| E | 手机 320 与 390 宽、桌面、横屏 | 主要文字与按钮可见，热区对应画面，横屏可以操作或有明确转向提示。H5 支持键盘 |
| F | 本机 Chrome 离线载入三个成品 | 真实 Canvas 呈现角色、局面和岛景，音频能解码与播放，岛歌对应回合，单文件结果导出在本机 |
| G | 交接 | 最小操作说明给出解压目录、操作、素材来源、验证口径及剩余真机与平台步骤。明确哪些属于模拟宿主 |

## 归位与再现

- 独立新增 `scripts/mini-games/rescue/` 内的 build.mjs、sounds.mjs、sdk.ts、stage.ts、drawing.ts、offline.ts、index.html、guide.md、harness.js、observe.js 和 verify.py。构建导入 `scripts/build-lantern.mjs` 的无副作用 ZIP 函数，测试直接消费现有短局和内存构建物，不读取本机交付包。
- 从根目录执行 `node --experimental-strip-types scripts/mini-games/rescue/build.mjs` 产出，再加 `--check` 做字节比对。Node 协议测试运行 `node --experimental-strip-types --test tests/rescue-mobile.test.mjs`。有 Python Playwright 和本机 Chrome 时执行 `python scripts/mini-games/rescue/verify.py` 复现离线浏览器矩阵。
- 只转交 `outputs/v8/rescue-mobile/Starfall-Mobile.zip` 或单独的 `index.html`。解压工具可能改写工程目录，先复制一份再导入平台。构建脚本拒绝未约定的文件和目录，避免将测试现场打入包。
