# 八款游戏反馈升级测试记录

2026-12-02 至 12-03 在 Windows 本地工作区验证。八款均已实施，等待用户代码审阅及手动验收。[浏览器复验脚本](verify-browser.py) · [专项规则用例](../../tests/game-refresh.test.mjs) · [390 像素操作截图](screens-390.jpg) · [实测数据](verification.json)

## 可复现的检查

在仓库根目录启动本机开发服务。浏览器脚本只接受环回地址，使用合成账号和独立浏览器上下文，云存档请求由本机夹具接收。校园联网命令直接访问本机服务。320 像素宽度开启系统减少动态，390 和 1440 使用常规动态。此次使用 Chrome 158.0.8127.88、软件 WebGL、800 像素视口高度。

~~~powershell
node scripts/run-framework.mjs dev --host 127.0.0.1 --port 5195
~~~

另开终端运行以下命令。浏览器脚本依赖 Python Playwright 和本机 Chrome。

~~~powershell
python -X utf8 specs/005-free-game-refresh/verify-browser.py --width 1440
python -X utf8 specs/005-free-game-refresh/verify-browser.py --width 390
python -X utf8 specs/005-free-game-refresh/verify-browser.py --width 320
node --experimental-strip-types --test tests/game-refresh.test.mjs tests/campus-engine.test.mjs tests/campus-interior.test.mjs tests/campus-network.test.mjs tests/games-api.test.mjs tests/legacy-game-import.test.mjs tests/storage-bridge.test.mjs modules/mistbound-letters/tests/hub-storage-adapter.test.mjs modules/yourwar-battle-forge/tests/session-save.test.mjs modules/moonlit-immortal-chronicle/tests/storage-adapter.test.mjs
node tests/campus-interior-live.mjs http://127.0.0.1:5195 .sites-runtime/005/campus-local.json
node node_modules/next/dist/bin/next typegen
node node_modules/typescript/bin/tsc --noEmit --incremental false
~~~

所列 Node 命令最终运行 **119 项通过，0 项失败或跳过**。校园联网命令及类型检查退出码均为 0。类型检查首次读到开发服务器生成的路由缓存报错，用上列 typegen 命令重新生成缓存后复测通过。逐风复核发现旧 HUD 文案覆盖新增跳数，修复后在三种宽度重新操作。

## 逐款实际结果

最终浏览器复验为八款 × 三种宽度，共 24 个流程通过。

| 游戏 | 操作、结果与边界 |
| --- | --- |
| 吉大校园漫游 | 日新楼正门附近加载设备提示，键盘 E／触屏进入室内。桌面聊天框输入 E 后仍在室外。另有两个独立本机会话的 HTTP／WebSocket 出入、碰撞、互见与断线清理检查。 |
| 逐风奇旅 | 开跑后地面可跳 2 次，按键起跳后可跳 1 次，暂停期间距离不变，恢复可继续。引擎另覆盖飞行、缓冲落地和三跳。与 b169cf4 使用相同输入，1,800 次 120 Hz 物理更新的 15 份状态快照及末尾 RNG 完全相同。 |
| 星屿同行 | 两种共鸣石各自显示概率。实投失败显示尚未捕获，下回合两种石头各变化 +1、+2 个百分点。另测入队、满队入驿站和两种石头均为零，屏蔽结果图后文字和操作可用。 |
| 口袋游乐场 | 选第一瓶倒向空的第五瓶，实际步数 0 → 1，撤销回到 0。六关规则用例覆盖预览读取无副作用、可倒列表与实际倒水判定一致。 |
| YourWar | 沙盘悬停有效位置出现「可部署 · 剑士」，无效处显示己方半场或间距原因。实际放置、撤销后预算恢复。另用 CDP 单指触点放下一人，双指缩放人数不变，屏蔽两张准星贴图时仍能操作。 |
| 雾海来信 | 航图预览精力 2 → 1，点航行后听风林变为已经靠岸。精力不足与图标加载失败时仍显示原因，尝试启航不产生云档写入。规则覆盖锁定、原地、无限物资和日期回绕。 |
| 月下问仙录 | 丹药渡劫预览 1 → 0、84%、较普通方式 +24 个百分点，成功显示炼气 → 筑基。另用确定性随机值验失败剩余修为 72／100、无丹禁用、测试模式丹药 1 → 1 和 +0 个百分点。 |
| 云阙三国 | 从队伍入口开战，读取真实接触回合的命中摘要，暂停保留该帧。另在禁用 WebGL、减少动态、3 倍速组合下捕获「伤及 1 人 · 伤害 447」。规则覆盖同目标多段、暴击、持续伤害、全挡、零治疗和多目标治疗。 |

截图取自实际操作页，每款原图为 390 × 800。星落截图保留捕捉结果；校园截图为进门后的室内状态。宽度、触控模拟与真实手机硬件分别记录。


## 工作台动效、系统减少动态与全开对照

12 月 3 日复验发现，宿主关闭工作台动效时，雾海原先仍会播放靠岸描边。静态游戏现在读取当前文档的 data-hub-motion。月下问仙录的 /m 外壳把宿主更新同步给实际游戏 iframe。云阙三国的 hook 同时订阅宿主属性和系统偏好；游戏自带减少动态开关继续有效。

八款各操作三次，共 24 个情景。在系统偏好正常且宿主关闭时、宿主开启且系统减少动态时，新增动效的实际播放／绘制均为 0。两者全开时，逐风画布实际绘制落地贴图 21 次；星屿捕捉回馈、YourWar 就位动作、雾海靠岸、月下莲花、云阙命中标记均捕获一次或观测到对应动画。校园设备提示和口袋目标瓶一直使用静态图文，三组都完成实际操作。各项数值的口径见[复验脚本](verify-motion.py)及[原始汇总](verification.json)。

回归还在已经开始的图文动画中关闭宿主、改变系统偏好或隐藏文档，逐项确认动画取消、监听释放及后续禁播。新增代码只控制界面反馈，实际部署、渡劫、航行、跳跃和战斗结算在两个关闭模式下继续产生与操作对应的文字结果。

~~~powershell
python -X utf8 specs/005-free-game-refresh/verify-motion.py hub
python -X utf8 specs/005-free-game-refresh/verify-motion.py system
python -X utf8 specs/005-free-game-refresh/verify-motion.py full
~~~


## 云阙三国倍速按钮的实际命中

960 像素独立页原先由右下角反馈浮钮挡住倍速按钮中心。独立游戏的战斗栏现为反馈入口留出空间，工作台内嵌布局沿用完整栏宽。在 320、390、960、1440 像素独立页以及 390、960 像素真实工作台，各次均用坐标中心实际点下按钮，从 ×1 切到 ×2。独立页 4 次分别点击反馈入口，均打开反馈对话框。逐次坐标、命中元素和结果见[实测数据](verification.json)，两种入口实际画面见[390 像素对照图](yunque-controls-390.jpg)。

~~~powershell
python -X utf8 specs/005-free-game-refresh/verify-yunque-controls.py
~~~

## 来源与字节

新增 **11 个同源图形，合计 18,861 字节**。五个 Kenney 下载包均核对包内 License.txt（CC0）。两张粒子图重采样至 96 × 96，其他 Kenney 图片直接摘用。Lorc 的 SVG 保留原下载文件，页面按需要调色，作者及作品链接写入游戏资料入口。YourWar 复用 KayKit 模型已含的 Cheer，新增动画二进制 0 字节。仓库分片清单没有这些图形路径。[作者及许可页](plan.md)

| 来源 | 原包文件 | 本次落盘文件 | 字节 | 本次文件 SHA-256 |
| --- | --- | --- | ---: | --- |
| input-prompts | Keyboard & Mouse/Default/keyboard_e.png | [key-e.png](../../public/apps/jlu-campus/assets/feedback/key-e.png) | 262 | `bbc18f4ee9463c07d6c0d50f7727d0cc5fcf8985eae94ee1eac7a94009cfd746` |
| input-prompts | Generic/Default/generic_button_finger_pressed.png | [touch.png](../../public/apps/jlu-campus/assets/feedback/touch.png) | 653 | `14a942dc6be631110e0761e5d5bfea7e1a44bb86334afcb5bdecb0f34a9edf54` |
| particle | PNG/smoke_07.png | [landing.png](../../public/apps/cloudrush-runner/assets/feedback/landing.png) | 5363 | `679293d65f0f2fda56036bde0e3169addd26496d510af39dee319ebff7576fa7` |
| particle | PNG/spark_01.png | [impact.png](../../public/assets/yunque-sanguo/art/impact.png) | 6894 | `2b7ad1bd226718c4b371de161afc92788cd4f5d521d7ab03888e9afb59b8948c` |
| emotes | PNG/Vector/Style 1/emote_heart.png | [caught.png](../../public/apps/starfall-creature-isles/assets/feedback/caught.png) | 384 | `9a71a6967896c0d30c8735f4e371cba2d3aee91e6a976d2736715ee274a34549` |
| emotes | PNG/Vector/Style 1/emote_exclamation.png | [missed.png](../../public/apps/starfall-creature-isles/assets/feedback/missed.png) | 355 | `ea478d2811eadd440cf5c69b9236410d5ce0d0e12f0e19db9864ec28334bacb9` |
| ui | PNG/Green/Default/check_square_color_checkmark.png | [target.png](../../public/apps/pocket-arcade-ten/assets/feedback/target.png) | 555 | `707812431a7ae8c70ed1813b920a25c793e4e6306a1358119311870666c62ca6` |
| crosshair-pack | PNG/Light/crosshair-086.png | [valid.png](../../public/apps/yourwar-battle-forge/assets/feedback/valid.png) | 570 | `fbbf4b8620e4e2d0baff448bfce7ff4ef58916b619c692603da929f631c0ee98` |
| crosshair-pack | PNG/Light/crosshair-071.png | [invalid.png](../../public/apps/yourwar-battle-forge/assets/feedback/invalid.png) | 769 | `e30f9986a72c3eb61922c5ea3f020dcde374285ba82b2f7d11a0092e1c666374` |
| Lorc | compass.svg | [compass.svg](../../public/apps/mistbound-letters/assets/feedback/compass.svg) | 1478 | `8c61f8a80e8d303e8947642eb4fa188caa59ef649d9ff1d66b8ceec0def674bb` |
| Lorc | lotus.svg | [lotus.svg](../../public/assets/moonlit-immortal-chronicle/lotus.svg) | 1578 | `72ddf19d786f09b3de79eeb86ed758ccea92a8bf2400193d41e09b70647325fa` |

| 原包 | 下载文件 SHA-256 |
| --- | --- |
| input-prompts | `703edee3ffe349d17fa8633fcbf2d886beda41dd18f92db22d38cd70e4c7f447` |
| particle | `163b839ba7f62f8a420da93a62beaa80013588d5d6b1eb30841e1a553635ad70` |
| emotes | `96ab3f2c92d7acd860942efca1c9f1295184b11d3db5c79c28da82036e496526` |
| ui | `a8a14a234911eb648c062622915c93e79e94e97cb7f9f375a70f6617f1174318` |
| crosshair-pack | `26cf8f3e135f8c9a3354a8a6e6c2576e78bd8e2db01c841f93ab43ad3205a78f` |

## 浏览器性能样本

390 × 800、Chrome 无头模式、SwiftShader。进入指定操作画面后连续记录三组，每组 30 个相邻 requestAnimationFrame 间隔，以排序后第 29 个间隔作为该组 p95。传输量取该画面实际加载的新增图形的 Resource Timing transferSize，包含本地 HTTP 响应开销。部分采样时间段有其他浏览器工作负载。

| 游戏 | 三组 p95，毫秒 | 新增图形传输，字节 |
| --- | --- | ---: |
| 逐风奇旅 | 66.6 / 115.1 / 78.9 | 5663 |
| 星屿同行 | 24.3 / 18.2 / 18.3 | 655 |
| 口袋游乐场 | 66.7 / 54.6 / 54.6 | 855 |
| YourWar | 187.9 / 121.3 / 127.2 | 1939 |
| 雾海来信 | 6.1 / 6.1 / 36.4 | 1778 |
| 月下问仙录 | 24.2 / 6.1 / 6.2 | 1878 |
| 云阙三国 | 78.7 / 78.8 / 78.9 | 7194 |
| 吉大校园漫游 | 48.5 / 48.6 / 42.5 | 953 |

这些是首轮工作区样本。YourWar 的软件渲染 p95 在该轮为 121–188 毫秒。旧版浏览器取样对七个静态入口使用 b169cf4 的 HTML/CSS/JS，少数画面尚在加载；三国使用当时开发服务器。八款同机新旧版的可操作时间、后台效果计数及真机帧时间未形成完整对照。

## 待验收

用户可按[逐款验收清单](tasks.md)复查日常设备上的触摸、鼠标、切换账户重进后的原存档、操作提示及三维就位动作。专项套件已验证统一 API 的账号／版本隔离、存储桥与旧档导入，隔离 D1 上已逐一实测七款原有统一存档游戏和新增家乡游戏的重登恢复，并对校园及其余八款检查真实标签切换后的输入。生产账号、所有倍速的完整奖励相等性、物理手机与用户手动验收待核。[账号与后台逐款复核](account-resume-review.md)。当前结果对应工作区，尚未提交或部署。
