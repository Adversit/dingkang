# 010 US2 · 潮汐灯港「跳潮双鲸」

2026-12-25 北京时间。项目 Spec Kit 前提检查指向 010-journey，依照本轮任务 T06 与 [009 灯港](../009-experiences/lantern-product.md) 延伸。先试首局与原有分享，再核对关卡、求解、原存档、双平台生命周期与包边界。

## 选择与计划

390×844 初体验中，主线首关已能按一次「点这里」点亮灯塔。战绩页的再玩会重复相同的棋面，礼物链接也只能拿到原题。保留这条练习路径，选择新增一套两岸接力的玩法。限时模式会惩罚初学者，纯换海色不改变操作，独立放一个游戏会增加找入口的成本。沿用选关和胜利界面，让玩家一步进入「跳潮双鲸」。

体验预期为「转亮左岸 → 双鲸隔海传光 → 转亮右岸，接上灯塔 → 看海图、听水路、把同题交给朋友」。首次双鲸用两步短题，全程可看提示。后续一键换图，鲸的位置、两岸线路和起始朝向发生变化，给朋友同一个题号即可复现。先实现传光与求解，再做引导、画面和声部，再验证 Web、平台与分享。

## 规则和数据

1. lib/lantern/rules.ts 的 Level 是唯一海图源。保留 c01–c30 与 d 加合法日期。新增小写 w 加四位十进制数，w0000 为教学。其余题号经整数变换选择两条独立岸线和起始朝向，固定 5×5 布局，中列是海沟，左右鲸岛分别占第二、第四列。生成不使用系统时间、身份和网络，日题保持原算法。相邻海图改变起始形状，画面不得与其他题号发生同题碰撞。
2. Cell.whale 记录另一座鲸岛的坐标索引，端点固定，互相对称。光触达任一端时跨海进入另一端。trace、最短提示和弹奏层序共用同一条额外连接，向另一端传播占一层，不计步。解题仍要求左岸到右岸并点亮全部灯岛。双鲸板第一步会即时触发传光，误点、撤销和试转不能遗失引导或修改真实盘面。
3. game.ts 持有本次挑战和当前题号。复用临时同题机制，离开保持原关卡、计时、撤销栈、音效、主线与日题星级以及港口进度。若本次教学通关，从下一题继续，主动重玩保留原图，退出灯港后不另存新模式记录。双鲸不触发奖励广告和侧边栏换色，默认包无广告位，不添加持久字段。保留旧版 dingkang.lantern.v1 和损坏存档保护。
4. 新手画面明确鲸岛、光带、传光方向和灯塔，切换为静态也能看清。利用原版 turn、light、win、harbor 及其倍速能力，鲸岛呼应在回看时随实际层序先后响起。保留开关、原速节拍降级、前后台停播和键盘操作。沿用原插画工具绘制两只鲸和传光效果，浏览器与平台相同，不用外部图像或离线视频。
5. 分享用真实当前题号，语言为「同题」，不传成绩、地址片段或解法。网页只生成同源 /?space=play&demo=lantern&beacon=wNNNN，可附白名单主题。游戏中切到新题，站内顶部分享也应指向新图。沿用输入题号、复制失败手动复制、战绩原图 PNG、二维码失败题号版。双平台只通过主动触发的分享传递 beacon，接收冷、热启动去重，未给授权或缺少接口时仍可玩。全程无真实转发和广告请求。
6. 边界为 lib/lantern/{rules,art,game,host,postcard}.ts、components/LanternGame.tsx，以及获授权的 lib/hub/share-qr.ts 中 isBeacon 函数和 tests/lantern-share-qr.test.mjs 增量。专项 tests/lantern-*.test.mjs、scripts/verify-lantern-next.py、两份 lantern-next 文档及 outputs。旧独立平台构建与平台适配按原有契约复用。移除「分享题号只认 c 与 d」及固定原局顶栏分享的假设。保留共用注册、工作台路由、原有控制和旧测试。

## 平台依据复核

2026-12-25 核对公开官方页面和本仓 [007 宿主规范](../007-three-spaces/platform.md)。官方未给出所有页面的逐次修订差异，本表列可核实的现行规则和要检查的差异，未推断平台近期曾修改规则。

- 抖音的[行为规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-rule)与[广告规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/norms)要求标识清晰、用户主动触发、免广告主线路径，不得用奖励诱导分享。按[激励视频指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/ad/incentive-ads)核对 isEnded。这次只做本地离线宿主，不请求展示。保留[侧边栏](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/Introduction-for-tech)原有入口。官方[主动分享](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/retweet/tt-share-app-message)说明生成的分享链接有 45 天期限，题号可独立使用，服务端可用性须上架后核实。
- 快手的[广告使用规范](https://open.kuaishou.com/miniGameDocs/operation/specification/ad-auth.html)和[关闭回调](https://open.kuaishou.com/miniGameDocs/gameDev/api/ad/rewardAd/rewardVideoAd/RewardedVideoAd.onClose.html)保留 count、isEnded 区分。避免广告与继续混淆，主玩法不受广告状态限制。[分享](https://open.kuaishou.com/miniGameDocs/gameDev/api/repost/ks.shareAppMessage.html)与[启动参数](https://open.kuaishou.com/miniGameDocs/gameDev/api/base/lifecycle/ks.getLaunchOptionsSync.html)通过 query 传题号。[资质](https://open.kuaishou.com/miniGameDocs/operation/specification/qualifications)页面列企业主体要求，未核实用户资质。
- 双端均不增加插屏或横幅。打包核对[抖音代码包](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction)未分包 20 MB 与[快手代码包](https://open.kuaishou.com/miniGameDocs/gameDev/framework/code-package)主包 6 M、总包 30 M 的公开限制。记录原始文件字节和 ZIP 体积，离线检查与开发工具导入、平台审核和真机结果分列。

## 验收清单

- [x] W1 教学真正两步，走光、断光、撤销、试转可复现。全部题号可解且初态互异。最短提示、评分和呼应层次正确。畸形输入被拒。
- [x] W2 选关与战绩一键进入，可再来一题和重玩。前后台、误触保护、键盘焦点、音效开关、减弱动态、横竖屏及存档隔离通过。
- [x] W3 Web 实际触摸与桌面键盘，战绩图和链接指向同题。复制失败、无二维码、输入题号和分享后原局恢复可操作。回归 009。
- [x] W4 重新构建两端默认离线包，核对文件、体积、预检。离线模拟双端真实入口脚本，实际触摸流程、冷启动与热启动、声音和分享参数，确认不产生任何广告请求和网络发送。
- [x] W5 专项 TS、ESLint、Node、UTF-8 与 diff 检查。记录本地结果、证据和待验项目。

五项对应本地范围，[复核记录](lantern-next-test.md)另列真实设备、上架和作品集二维码的待验边界。
