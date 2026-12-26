# 011 · T08 · 星海三章与潮汐对奏

基线 a971084，codex/v7-games。先读 AGENTS.md、010-journey 的 spec、plan、tasks、bells、bells-test 和 lantern-release，复核 011 的 AC06 与 play.md。Spec Kit 0.10.2，`./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 specs/011-workspace-live，research.md 和 tasks.md 就绪。

## 用户场景与两轮走查

1. 同一位访客从游戏大厅进入 [星海三章](https://dingkang.vercel.app/?space=play&app=pocket-arcade-ten)，单指连选岛屿，按航线追星，在下方敲铃。第一步前可看懂目标，选错可撤回，失败立即重试。追到 app/page.tsx 的 ModuleFrame，lib/hub/catalog.ts 的 pocket-arcade-ten 对应 [静态页面](https://dingkang.vercel.app/apps/pocket-arcade-ten/index.html)，由 app.mjs 启动 Relay。线上公开 GET 两个入口均为 200，app.mjs、relay.mjs 按 LF 归一后与基线逐字节相同。lib/short-games/registry.ts 没有另一份同名游戏。
2. 朋友收到一段铃谱，打开就能拨动音珠，配一段回应。已查 public/hub-storage.js、lib/hub/{legacy-import,state-modules,launchpad}.ts、collection.mjs、score.mjs、sound.mjs、旧远征跳转、tests/arcade-* 与 scripts/verify-bells.py。访客和账户沿用原桥、原会话与冲突机制。星海主线的计时、三章接力、单练和旧下载保留。对照 010 原名核查与本次 169 个可达提交的 `git log --all -S颗粒度对齐 -- lib public app components tests specs`，现役注册、游戏实现、存档键均缺该名称的独立对应关系。旧题名待补原链接、画面或规则，专项单独列出。新玩法独立命名，沿用本站原创音色、图形和旋律规则。

## 方案和契约

1. 唯一状态源。Relay、各章实例、book.trilogy 分管关次、局内进度、已完成纪录。选岛预览随手势销毁。潮汐对奏取结算 played 与 accents 的副本，三排偏移与拨动序列只在当前对奏实例中存在。复原后给最后三拨各分配一小节的和声。无需新存档、账号接口、后台日志、迁移或云写入。
2. 输入输出。首章按下岛、划过下一岛、回划撤销、在末岛松手提交，兼容逐点与键盘。夜航点星吸附、最近目标提示，风铃按钮跟随节拍。结算与大厅示例可开对奏。链接为同源静态入口的 `#tide=` 加 12 位 0–5，低三值为铃，高三值为相同铃加合拍，每行四音。链接排除查询参数、用户和分数。只在主动点复制后写剪贴板。选择完整 HTML 下载会增加收件人打开和脚本信任成本，采用可直接复玩的短片段链接。每次点某一排令它右移一格，下一排左移一格，末排接首排。重合的音珠亮起。联动可逆，按图形判定重复周期，以真实可达状态给出下一步提示。可试听、撤回、重奏、保存合奏 WAV。原曲与 MIDI 不变。
3. 联动文件。public/apps/pocket-arcade-ten/ 下 index.html、style.css、app.mjs、relay.mjs、games/{conquest,night}.mjs、score.mjs 及专用对奏模块。复用 sound.mjs 的 ArcadeSound，依现有回放和静音行为接入。专项 tests/v9-arcade*.test.mjs、本文和 work/v9/arcade、outputs/v9/arcade。共享注册、主站和其他游戏由原负责人维护。
4. 移除旧逻辑。替换首章只能按下松开同岛的判断、拾星外缘点中却停在拾取范围外的目标和固定提示。保留三章顺序、20/45/25 秒、空闲停表、重试、旧成绩、旧远征、单练零结算、原声与经典模式。展示结构为封面主按钮和练习，局内画布与手边操作，结算可转入对奏并返回原结果，对奏直接链接可回大厅。
5. 验收见下表。浏览器在主控预览使用独立访客上下文，拦截会话并阻止其他 API 和写请求。真机、听感、主站发布和用户确认另记。
6. 失败分支。水面误触、失焦、取消与多指不误结算，重试不重复计分。缺音、超长、单一音无变化的无效片段不能生成局或污染记录，给出回大厅路径。无剪贴板权限提供可选链接。静音/无 WebAudio 保留视觉可玩与文件导出。退出、切页停止播放并清理临时 URL。低动态关闭装饰位移，键盘可独立完成，正文 16px、辅助 14px，关键触区至少 44px。

## 实施任务与验收

- [x] A1 在公开站点核验真实入口，复查历史题名。主控预览核验原大厅、首次静置、选岛预览、回退、错误重试与单手连续通过三章。
- [x] A2 三排拨动有清晰图形、动作提示与逐音反馈。纯逻辑测试覆盖可解、重复图案、多解路径、撤销、无效链接及合奏采样。
- [x] A3 模拟 390×844 触屏、1440×900 桌面，检查首屏、布局、键盘、对奏链接往返、低动态与静音、真实下载与回放、原成绩和练习不写、无新增 API 写入。保存截图并回读。
- [x] A4 重跑受影响的已有 Node 用例、新专项、项目风铃浏览器脚本和改动范围自审，记录证据及未验证项。
- [x] A5 等到媒体已播放再高亮，等待期暂停后，旧回调不能重启进度。

## 回放时序补充

复验中发现无 WebAudio 时原曲回放的播放位置断言出现一次失败。走查 sound.mjs 的 replay 可见，旧流程在调用 play 之前就高亮第一拍并开始轮询。补充任务 A5，删除这条抢跑路径，将媒体播放成功作为高亮与轮询的唯一启动信号。用户提前暂停或离开时，旧播放 Promise 恢复不能点亮下一局。用延迟完成的浏览器音频替身复现等待期、取消和播放，重跑原五种浏览器场景，保留既有时间窗口。首次失败时未记录媒体内部时钟，具体触发原因待核。

## 专项实测记录

- 公开入口核验。隔离 Chrome 159.0.8154.113 打开正式站点与 49411 的工作台直达链接，匿名拦截会话，均得到 /apps/pocket-arcade-ten/index.html 和数字群岛、追星海湾、林间风铃三项。无其他 API 请求或页面异常。证据见 outputs/v9/arcade/entry.json、live-entry.png。历史 7 次命中均位于 specs/008、009 或 010 的规格、任务与验收文档。
- 开发回归。原交互下 tests/v9-arcade.test.mjs 三例失败，首章无连续预览，星心向右 53 个画布单位松手收集数为零。实现后连同对奏纯逻辑 7 例通过。首轮运行项目风铃脚本 390 定时敲击时，共享预览重新加载到“正在打开星海三章”，见 outputs/v9/arcade/bells/390-in-time.png。
- 隔离热更新。运行 `python -X utf8 work/v9/arcade/bells-isolated.py --base http://127.0.0.1:49411 --out outputs/v9/arcade/bells-stable`。入口只在访客浏览器内拦截开发服务器 WebSocket，以 runpy 调用未改动的 scripts/verify-bells.py。五种场景全部通过。320×568 快击、390×844 定时 11 次合拍、812×375 静音、1440×900 键盘、360×740 禁用 WebAudio。原 WAV、MIDI、停播和记分断言通过，写请求和页面错误均为零。见 outputs/v9/arcade/bells-stable/results.json。
- 完整交互。运行 `python -X utf8 work/v9/arcade/verify.py`，390×844 模拟设备触摸事件和 1440×900 鼠标加键盘从工作台进入，错误重试后按预览航线穿过三章，从结算进入对奏、试听、撤回、求解、下载、复制、重奏及返回。旧档夹具的最佳 9999、最快 2.5 秒、旧接力与 WaterSort 星数保留，尝试 2→3、全通 1→2，对奏不追加记录。两份合奏文件单声道 24 kHz、120120 帧，两个尺寸均读到非零播放信号。320、390、812、1440 四个独立静音低动态页面打开同一测试链接、完成对奏、剪贴板拒绝时手选链接、无效链接返回大厅均通过。Chrome 请求隔离、剪贴板替身、旧存档夹具和证据路径见 work/v9/arcade/{entry,verify}.py 与 outputs/v9/arcade/relay.json。
- 第一轮专项。命令 `node --test --test-reporter=spec tests/v9-arcade.test.mjs tests/arcade-trilogy.test.mjs tests/arcade-bells.test.mjs tests/arcade-conquest.test.mjs tests/arcade-night.test.mjs tests/arcade-archery.test.mjs tests/arcade-integration.test.mjs tests/arcade-v5.test.mjs`，45 项全部通过，无跳过，见 outputs/v9/arcade/node.txt。对本轮七个游戏 mjs 和 tests/v9-arcade.test.mjs 运行 `pnpm exec eslint` 通过。静态游戏使用原生浏览器模块，没有 TypeScript 或注册表改动。
- 交互和回放复验。合奏新增“停止播放”，退出及重置时校验临时音频 URL 已释放。原脚本在并行检查时出现一次 390 的合拍数未达 11，后续两次保留原判定均达 11。中间一次 360 无 WebAudio 模式的回放时间断言失败。A5 的受控延迟用例在旧代码立即收到第 0 拍，改为播放 Promise 成功后启动高亮。上面的 Node 命令重跑共 **46/46**，新增用例验证取消后拒绝滞后信号和按媒体当前时间起拍。证据见 outputs/v9/arcade/node-with-audio.txt。以原脚本同命令改用输出目录 bells-v9，加入指针时间观测，**5/5** 通过，含 360 无 WebAudio 模式。390 第 2 到 12 拍的按下前进度为 75% 至 84%，详见 outputs/v9/arcade/bells-v9.txt、bells-v9/results.json。重试未更改节拍阈值或测试断言。
- 布局复测。运行 `python -X utf8 work/v9/arcade/quick.py`。320×568、375×812、390×844、812×375、1440×900 的大厅和对奏容器宽高检查通过，逐排提示后都可完成。320×568 内嵌对奏的可视高度和内容高度均为 494px，附图 q320-tide.png。对照 390-lobby.png、390-preview.png、390-bay.png、390-bells.png、390-result.png、390-duet.png、1440-lobby.png、1440-preview.png、1440-duet.png 与 q812-tide.png。

## 交付与复验

A5 后重复运行完整浏览器专项，两个脚本都以 0 退出。390 和 1440 均从接力页进入原曲、停止、重播、解谜、合奏下载、重置、回退与原曲复听。实际链接片段为 `#tide=120120120120`，四个隔离页面均按第 2、1、1 排完成，未出现页面异常、账户或云端写请求。见 outputs/v9/arcade/relay-v9.txt、relay.json 和 bells-v9/results.json。八个有改动的游戏 mjs（含 sound.mjs）及新测试的 ESLint 通过。对照工作区改动和新文件核验边界，git diff --check 在游戏目录通过。新增与修改的 13 个源文件、测试和本文按 UTF-8 回读。

[本地完整入口](http://127.0.0.1:49411/?space=play&app=pocket-arcade-ten) 可直接点“潮汐对奏”或完成接力、林间风铃单练后点“把铃谱变成对奏挑战”。[本次挑战](http://127.0.0.1:49411/apps/pocket-arcade-ten/index.html#tide=120120120120) 可手动比较 2、1、1 和 1、1、2 两种按序拨动得到的弦音。链接由当前站点生成，本地演示需主控预览仍在运行。

等待用户代码 review。Chrome 设备模拟、媒体分析仪和测试剪贴板为本次自动验证范围。尚未验证实体手机、实际剪贴板权限、主观听感、真实账号存档和发布后表现。主控负责总构建、合入与发布。旧称“颗粒度对齐”的历史对应关系仍待核实。
