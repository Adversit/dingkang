# 011 · 主站石兽守关自动闯关

依据 [专项规则](guardian.md)、[沿途游戏契约](stops.md) 和 [集成测试](TEST-RECORD.md)。本次只添加脚本 scripts/verify-trip-guardian.py 与本记录。原独立页抽测脚本不承担主站验收。游戏、主站和沙盘保持原样。

## 入口和边界

- 主站 /?app=xilizhuang-koutou&map=guardian 加载 iframe[data-module=xilizhuang-koutou]。以界面预警、按钮和血条作为操作依据。只用 Playwright 同步触摸，不注入脚本、存档或时钟，不修改难度。
- earn(page) 接收已打开关卡的主站触屏 Page，首胜后直接返回沙盘，打开沿途游戏确认本关印章再关闭列表。保留调用方的页面、上下文和已有印章，不重置、不导航到新网址、不要求印章总数固定。
- 命令行 --base、--out 默认 49411 本机预览与 outputs/v9/run-guardian。独立运行默认继续打霜雷并重开，--first-only 单独执行 earn(page)。在新的 Chrome 无头 390×844、触屏移动、减弱动态环境中操作。首胜、二阶、重开、盖印和沙盘留图，结果 JSON 记录范围。
- iframe 加载超时、误招、掉血、错误结算、平面回退、缺章或返回失败要明确报错。命令行额外保留失败截图和页面错误。无自动重打。

## 验收清单

- [x] AC1 首局四轮闪避反击，核对两种红招、每次掉甲和满血 700 分。
- [x] AC2 二阶蓝雷格挡、雷斩、普通反击、两次先闪后挡连招，满血 1100 分，再开恢复 6/6 和 3/3。
- [x] AC3 确认主站 map=sandbox、三维沙盘、沿途游戏中石兽已盖印，关闭列表后沙盘可见。
- [x] AC4 另跑首胜串联模式，证明 earn(page) 返回后原页面仍可操作，UTF-8 回读。

## 验收记录

2026-12-26 北京时间 12:13，Windows、Python 3.12.4、Playwright 同步 API、无头 Chrome、390×844 移动触屏模拟与减弱动态。两次从本机主站深链进入，使用不同的临时浏览器上下文。全程未注入状态，无页面脚本异常。

1. `python -X utf8 scripts/verify-trip-guardian.py --base http://127.0.0.1:49411 --out outputs/v9/run-guardian/full` 退出码 0。AC1–AC3 通过。首局每次扣甲 1，满血 700 分。霜雷依次余甲 4、3、1、0，结算 1100 分，再来一局恢复 6/6、3/3。返回主站 map=sandbox，三维画布可见，建筑数量为正，无回退提示。沿途游戏截图显示“石兽守关 · 已盖印”和“1 / 8 枚印”。已查看 first-win、frost-win、stamp、sandbox 截图。完整结果见 [full/results.json](../../outputs/v9/run-guardian/full/results.json)。
2. `python -X utf8 scripts/verify-trip-guardian.py --first-only --out outputs/v9/run-guardian/first` 退出码 0。AC4 通过。earn(page) 首胜 700 分后返回，结果字典含 guardian、stamp、map 三个键，分别为 700、已盖印、sandbox。调用者随后在同一页重新打开并关闭沿途游戏列表，保留沙盘。结果见 [first/results.json](../../outputs/v9/run-guardian/first/results.json)。

串联调用时可用 `runpy.run_path("scripts/verify-trip-guardian.py")["earn"](page)`。需已启用触摸的完整主站 Page，关卡仍在首击前。脚本只核验石兽这一枚章。多关串联、手机真机和线上部署不在本次验证范围。
