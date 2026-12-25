# 010 星屿大营救 · 本地验收

2026-12-25，北京时间。使用本地 49331 匿名会话和项目原生开发站。外部写入、账户、广告服务均不参与。

## 基线与第一轮

- 23:09 Chrome 390×844 模拟触摸打开夜港短局。点一次金框，显示 6 只、75 分。再点单个角色，提示至少相连三只，余步保持 8。见 outputs/v8/arcade/rOld.jpg、rOld1.jpg 和 rOld2.jpg。
- 23:14 初版纯逻辑接入后，node --experimental-strip-types --test --test-reporter=spec tests/short-starfall-creature-isles.test.mjs tests/short-rescue-product.test.mjs，13 项通过。包括旧首盘、闭环、回退、帮手、固定胜负、500 盘单点守恒和原音频。新动效与同盘另行复测。
- 23:19 Chrome 390×844 模拟触摸，通过 CDP touchStart 按第 7 格，松手前预览双星 12 只且分数仍为零。touchEnd 后归家 7 只苔芽狸与 5 只焰团獾，积分 165，余 8 步。见 outputs/v8/arcade/rNew.jpg、rNew1.jpg、rNew2.jpg。该次随机首盘用于美术复核，下方固定局独立复验。
- 23:21 共享壳与歌曲接通。pnpm exec tsc -p work/v8/arcade/tsconfig-voyage.json（ShortGame.tsx 和 lib/short-games）以及组件与五个相关 TS 的 ESLint 通过。work/v8/arcade/r7_guest.py 同步执行 scripts/verify-rescue-product.py 的全套原断言，替换为匿名会话、拦截所有外部及写请求、改输出目录。Chrome 159.0.8154.113 夜港 390×844、经典 320×640 减动、暖居横屏 812×375、灵感轨道键盘 1440×900 减动、经典 375×812 无音频与图集共五次通过。普通 570 分通关、435 分未满、聚圈、拜访、静音/恢复、导出重试和退出销毁均覆盖。完整局 WAV 8.95 s、峰值 21690，未满 12.283 s、峰值 21264。图片、音频位于 outputs/v8/rescue/legacy。
- 23:23 node --experimental-strip-types --test --test-reporter=spec tests/short-*.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs tests/game-refresh.test.mjs tests/arcade-*.test.mjs 共 204 项通过，见 outputs/v8/rescue/node.log。新 8 项覆盖蓄力阈值、取消与回退、选组与落单、消耗与再充、同盘重开和与好友胜负平、500 个初盘重走两遍并核对补给与计分、双声部 PCM 与 WAV。编写新用例时首局围圈曾将救援数写成 9，重查固定种子 3 开局苔芽狸位于 0、7、8、10、13、14、16、21、30、33、34 十一格，按真实开局修正新夹具，原规则与原断言保持。
- 23:25 首轮新脚本发现 320×568 无声时，提示另占一行，棋盘可在手指下移约 32px。结局画布底边约为 607px，超出 568px，底部按钮需向下滚动。另在 390×844 比较同盘两次下载，WAV 字节相同，PNG 两份均可读、尺寸一致，编码不同，非零像素差包围框为 (210,334)–(894,647)。暂未通过这两项。
- 23:28 修整无声提示和极窄竖屏后，python scripts/verify-rescue-next.py --width 分别取 390、320、1440、812，每个命令退出 0。Chrome 159.0.8154.113 禁用 WebGL 读取，Canvas 2D 使用软件模式固定抗锯齿。逐个核对初盘与后续补给五张棋盘、5 步营救 43 只得 630 分、暂停中重开同盘、双方重放同分、随机新盘、旧档隔离和全按钮。真实 CDP 触控按压的三组尺寸包括 320×568 缺图集、静音降级与减动，按住前后画布边框相同。触控三个尺寸均经移动、指针取消和失焦复核。390 额外执行九步营救 38 只得 435 分，朋友用同一开局六步营救 40 只得 570 分，领先 135 分。旧作 iframe 展示游客开局，阻断其既有字体 CSS；宿主页中隔离的原作 v1 主档、备份和偏好字节不变，未读取私人数据。每对同盘的 1080×1440 PNG 与 24kHz 双声道 WAV 均字节相同。正常 Chrome 加速环境图像抗锯齿有像素差，未主张跨设备同字节。

## 复核与最终版本

- 23:29 额外将 320×640 经典主题从同分扩展到领先 135 分。确认分差文字换行后好友按钮下边界达 649px。扩展短屏样式到可用高 640px，头部横向空间与岛图区分开。此组加入脚本常规矩阵，连同 320×568 无声与 390×844 反超检查。
- 23:30 普通 Chrome 触摸及鼠标分别运行 scripts/verify-rounds-b.py 的星屿原断言。触摸连续三个圈 735 分达标，鼠标连续三个圈 840 分达标，两轮原重玩可用。tests/arcade-browser.py short 在 390×844、812×375、1440×900 完成营救、邮船实模与纪念卡，并覆盖邮航 360×740 模型缺失。以上运行时使用 work/v8/arcade 下 rounds_guest.py、p1_guest.py 限制网络和切换输出，在 320px 二次紧凑样式及等价绘制变量简化前运行。
- 23:30 最后一次局部类型和 ESLint 通过。命令为 pnpm exec tsc -p work/v8/arcade/tsconfig-voyage.json、pnpm exec eslint components/ShortGame.tsx "lib/short-games/{audio,rescue-island,rescue-song,starfall-creature-isles,types}.ts" tests/short-rescue-next.test.mjs。11 个文件 UTF-8 回读与替代符、连续问号检查、Python AST、git diff --check 通过。相同 Node 通配命令本次枚举 205 项，全部通过，见 outputs/v8/rescue/node.log。
- 23:31 复跑 r7_guest.py，五组原 T60 均通过，320×640 经典主题的结局画布扩大为 264×308。scripts/verify-short-rounds.py 通过匿名 rshort_guest.py 包装执行，两款在 390×844、812×375、1440×960 共六组通过，包含切换主题保留画布和分数、静音、暂停与继续、390 宽返回原作。
- 23:32 python scripts/verify-rescue-next.py --base http://127.0.0.1:49331 成功退出。夜港 390×844、经典 320×568 与 320×640、暖居 812×375、灵感轨道 1440×900 均通过，五组间以棋盘真实像素核对每一步的 36 个格子。320×640 领先 135 分时按钮完整，五组检查所有可见按钮和伙伴的中心可点击且宽高不小于 44px。无意外请求或页面异常。每组内同盘双方的卡片和歌曲逐字节相同，WAV 为 7.839 秒、16 位、峰值 21377，已复听下载的夜港 WAV。实际测得播放分析器峰值 0.08348–0.08747，320×568 禁用音频上下文，使用本地生成与下载。

### 复现与证据

主站在本机端口启动后，使用 python scripts/verify-rescue-next.py --base http://127.0.0.1:49331。脚本限制回环地址，全新 Chrome 游客上下文，屏蔽外部网络与写请求。脚本用项目原作 newGame、act 和 restoreSave 生成合成旧档，检查原作入口和访客隔离。在旧作内部，游客按原逻辑从独立临时进度开始。未操作真实账户与用户存档。

所有相对路径在 outputs/v8/rescue 内，完整测试日志 complete.log，盘面 boards-all.json。五组截图统一按主题、宽、高与场景命名。

| 证据 | 内容 |
| --- | --- |
| night-harbor-390-844-hold.jpg | 预览合计 8 只，移开取消，落子前零分 |
| night-harbor-390-844-first.png、night-harbor-390-844-first.wav | 首局通关交付物，卡片记录两次同行，岛歌含两次交替答句 |
| night-harbor-390-844-miss.jpg、classic-320-640-lead.jpg | 九步未满与同盘获胜，窄屏不裁掉按钮 |
| classic-320-568-hold.jpg、classic-320-568-friend.jpg | 无图集、无声音、低动态下的长按和同分 |
| cozy-812-375-song.jpg、kinetic-1440-900-song.jpg | 横屏与键盘听岛歌，两队各亮一颗珠 |
| night-harbor-390-844-legacy.jpg | 原作《星屿同行》在游客环境独立打开 |

本地 S1–S5 已按表中范围完成。手机结果来自桌面 Chrome 触摸与视口模拟。未在实体手机或第三方小游戏平台验收。未执行全站构建、部署、账号云同步与人工验收。
