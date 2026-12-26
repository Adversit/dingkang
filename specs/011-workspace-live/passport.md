# 011 · 一次走完行唐乡路八枚印

## 计划

把可分享的满印纪念卡当作这条旅程的终点。访客只打开一次工作台，在同一台手机和同一趟行程里飞纸鸢、玩七项沿途挑战，随时能看到刚盖上的章。先按实际界面核对各游戏验证脚本的出入口，再将同页连续操作接入一个测试，最后核对下载文件本身、扫码地址与印记，保留现场证据。

## 两轮检查与接口

1. 入口和状态。主站公开地址 `/?app=xilizhuang-koutou&map=kite` 创建模块 iframe，game.mjs 的 mapEntry → showTown → showGeography → showCorridor 将同一 document 的 travelStamps 交给 corridor/main.mjs。纸鸢结算写入 kite，沿途的 openStop 在真实完成时调用 finish(score)，以地点为键，每个地点只算一枚印。shell.mjs 汇总印数，沿途游戏列表显示七项“已盖印”。单人纸鸢的四个合印属于这局的成绩，共计一枚旅行印。
2. 展示、下载与验收。route.mjs 的 games 控制名称与顺序，测试以七个受审的固定 ID 对照界面。沿途游戏的 leave 返回沙盘，主站通过 publish 跟随当前 map；看结果后从游戏清单继续下一项，不刷新或改地址。纪念卡来源为 souvenir.mjs 的八个印位和 souvenir-qr.mjs 固定公开沙盘矩阵，经 album.mjs 输出 1080×1440 PNG。访客当前文档管理印记，测试不读取或赋值内部对象，不改存档、时钟、网络、历史及服务器。独立访客上下文不登录，不对外发送图片和消息。

### 实现边界

- 只新增 `scripts/verify-trip-passport.py` 和本文。已有脚本、游戏、页面、接口和存档全部保留，没有待删除的生产代码。取消将分开的成绩或多个浏览器的截图视为一趟游玩的测试假设。
- 用 importlib 从同目录载入七个 verify-trip 脚本并注册 sys.modules。各 earn(page) 进入时必须处于对应新游戏，成功后应回到已加载的三维沙盘。pool、echo 收 out，cards、indigo、ferry 收 snap，ridge、guardian 收 page。逐关保留原检查，不改子脚本。台球首杆初版含按键操作。12:25 已读到触屏首杆也用点按的版本。用只读的 DOM 事件观察器记录可信触摸、鼠标、键盘数量，观察器不阻止默认动作、不收集按键内容或坐标。主站与游戏文档各保留一个初始引用，逐关比对是否仍为原文档。
- 命令 `python -X utf8 -u scripts/verify-trip-passport.py --base http://127.0.0.1:49411 --out outputs/v9/passport`。本次运行先验本地。正式站由主控安排，将 base 换为 https://dingkang.vercel.app 并另存 outputs/v9/live-passport。输入须为可信站点根地址，输出目录与站点资源分开。
- 证据包含分组截图、PNG 原件和 UTF-8 的 results.json，记录浏览器环境、关卡反馈、每次总数与新章、重试、同一文档检查、导出摘要、错误和耗时。只记可公开游玩的画面和必要诊断。进入下一关前检查原页面与游戏文档身份，重载或改页即失败。打开失败、脚本缺失、入口不同、掉章、下载失败、解码不符及页面报错均保留失败记录。对山径和石兽的实时判定允许在游戏现场退出回地图后按可见按钮重新进入，最多再试两次。回退时先检查原印数不变。已结算却丢印或丢失页面视为失败。

## 验收清单

- [x] P1 Chrome 390×844 匿名触控、减少动态，网址仅打开一次。页面及模块 document 全程相同，沙盘为真实三维场景。
- [x] P2 单人选择纸鸢，按可见蓝鸢提示穿过 20 组风圈，结算 3490 分、最长 20 连穿、四印。点“玩下一站”，沿途列表应为 1 / 8。
- [x] P3 顺序玩村口台球、山径闯关、石兽守关、口头纸牌、蓝印对花、山谷合奏、枣舟过河。通过子脚本原始完成标准后，逐次重新打开清单，比对每一项的已盖印标记和总数，保留全部已得印章。纸牌按五摊完整结算盖印，实际输赢分开记录。
- [x] P4 8 / 8 的清单和卡片均留下竖屏截图。由实际保存按钮下载 PNG，核对预览一致、尺寸、八处朱红印面和整图二维码。用现有 OpenCV 与 ArUco 两个读码器直接读取下载文件，二者都应返回同一链接。固定地址应为 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox`，没有得分和身份。关闭预览后仍可继续游玩。
- [x] P5 留存实际时间、输入形式、重试信息和证据，区分本地、线上、手机模拟与真机，不将启动成功计为通关。
## 本地验证记录

2026-12-26 北京时间 12:28，Windows。七个动态导入的 earn 已逐一核对签名。Python AST 与 UTF-8 回读通过。运行 `node --experimental-strip-types --test --test-reporter=dot tests/v9-corridor.test.mjs tests/v9-souvenir.test.mjs tests/v9-pool.test.mjs tests/v9-ridge.test.mjs tests/v9-guardian.test.mjs tests/v9-cards.test.mjs tests/v9-indigo.test.mjs tests/v9-echo.test.mjs tests/v9-ferry.test.mjs`，九个关联测试文件共 58 项通过。页面实玩单列。
### 单页实玩

北京时间 2026-12-26 12:28:58 至 12:30:12，以 `python -X utf8 -u scripts/verify-trip-passport.py --base http://127.0.0.1:49411 --out outputs/v9/passport` 从纸鸢入口开始。Windows Chrome 159.0.8154.113，390×844 触摸模拟，减少动态，3D 场景，浏览器原时钟。首次全程 73.53 秒，重试 0，记录的页面异常和游戏资源失败 0。此数包含界面操作、浏览器等待及取证，用于复现测试，不代表玩家平均时长。主站与 iframe 初始 document 经 10 次对比均相同。第八次打开印记清单时已收到 153 次可信触摸按下、0 次鼠标按下、0 次按键。记录包括台球首杆触摸操作。脚本没有注入分数、替换时钟、篡改印记或重设页面。

| 已得印 | 触屏实玩结果 | 到达清单的累计时间 |
| --- | --- | --- |
| 1 · 纸鸢同行 | 单人 20/20，最长 20 连穿，3490 分，花布、枣花、山风、乡音 | 4.86 秒 |
| 2 · 村口台球 | 三杆清台，450 分 | 11.41 秒 |
| 3 · 山径闯关 | 单手辅助通过山涧与山门，登上山亭，1450 分 | 39.84 秒 |
| 4 · 石兽守关 | 闪避并反击四次，700 分 | 48.56 秒 |
| 5 · 口头纸牌 | 完成五摊，本局 5∶4 胜 | 50.62 秒 |
| 6 · 蓝印对花 | 五处花纹拼合，1000 分 | 52.88 秒 |
| 7 · 山谷合奏 | 三句合鸣，1200 分 | 67.84 秒 |
| 8 · 枣舟过河 | 三桨摘金灯，三篮满载到岸，1300 分 | 72.77 秒 |

### 导出与证据

- 本地 `outputs/v9/passport/` 的 results.json 记录各关分数、印记、触摸计数、七项脚本摘要和整图读码。1-kite-stamps.png 至 8-ferry-stamps.png 逐项可见章数增长，kite-finish.png 为真实单局结算，preview.png 显示竖屏预览、长按提示和保存按键。
- 点击“保存图片”下载 passport.png，1080×1440，3,375,247 字节。SHA-256 为 `5d5048e19ae48fe3b95f8adfadeb991d94f4d92631590688b876f1d88e2f631f`。与此前独立绘制的 `outputs/v9/souvenir/full.png` 的 SHA-256 相同。现场文件由八关完成后的界面导出。八处章心取样区域朱红色覆盖率为 56.05% 至 70.86%。OpenCV QRCodeDetector、QRCodeDetectorAruco 均直接读取整张原件，返回公开地址 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox 。关闭预览后 8/8 仍在，回到沙盘可继续操作。
- 本轮完成本机 Chrome 模拟触屏验收。真实手机、生产站、外部消息发送与用户人工验收不在本次实测范围，等待用户代码 review。尚未执行线上命令。
