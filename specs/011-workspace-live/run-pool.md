# 011 · 村口台球主站通关验收

2026-12-26 北京时间 12:12。沿用 stops.md、pool.md 和 scripts/verify-corridor.py 中的主站路径。只编写 scripts/verify-trip-pool.py，本记录和本地证据 outputs/v9/run-pool/。游戏代码、账号、存档和任务账本不变。

## 路径与接口

- CLI 传入 --base 和 --out，默认本机共享 49411，Chrome 390×844 触摸模拟和 1440×900 鼠标分开执行。主站 /?app=xilizhuang-koutou&map=sandbox → iframe[data-module=xilizhuang-koutou] → 三维沙盘 → 沿途游戏 → 村口台球 → 清台 → 返回沙盘 → 沿途游戏确认已盖印。
- 导出 earn(page)，接收 Python Playwright sync Page，已在主站台球默认开局。沿用调用方现有页面，完成单人三球，验分并确认沙盘印记，关掉列表返回可交互沙盘，不导航新站、不关页面、不清除其他印记。
- 以界面显示为判定依据，按真实画布尺寸换算俯视瞄点，使用鼠标、触摸和键盘。单人、双人均沿用原始球位、杆数和游戏判定。通过浏览器可见性切换检查隐藏期间停止，恢复后正常结算。不注入脚本修改产品状态。超时、平面降级、进球错误或未盖印应明确失败。

## 清单

- [x] AC1 真实主站及三维沙盘可用，开局未盖印，调用 earn 后 450 分并回到已盖印的沙盘。
- [x] AC2 单人和同屏双人验证瞄准、角度、力度、进球、轮换、胜负与再来一局。
- [x] AC3 交互中切换可见性验证暂停与恢复，保留桌面和手机证据。记录实际命令、结果及未验证项。

## 验收记录 · 2026-12-26 北京时间

12:17:00–12:17:47，Windows 本机 Chrome 159 无头模式，经共享 Vite 主站运行以下命令，进程退出 0。

```powershell
python -B scripts/verify-trip-pool.py --base http://127.0.0.1:49411 --out outputs/v9/run-pool/final
```

- 390×844 开启 is_mobile、has_touch、reduce，1440×900 为鼠标和默认动效。两个新上下文均从三维沙盘的沿途游戏列表确认未盖印后进入台球。首杆点黄色球，左右键调整角度并对比画布，力度从 64% 调至 66%，空格出杆。后续点紫、红球并点出杆。逐杆确认 1、2、3 个进球，三杆 450 分。退出核对已盖印、关闭列表回到三维沙盘。主控可在同一 Page 进入台球后直接调用 earn(page)，无需传出图目录。
- 同页重进双人局，比分依次 1∶0、1∶1、2∶1，界面依次提示二号、一号，结算一号胜、200 分。再来一局恢复 0∶0、一号、六杆、64% 力度，退出印记保留。两端均无 pageerror。结果与操作画面见 final/ 下 390.json、1440.json 和对应的 start、aim-solo、solo、stamp-solo、returned、second-player、duel、replay、stamp-duel 截图。
- 普通 Playwright 页面默认模拟焦点，切标签仍报告 visible。改用同一 Chrome 的独立临时浏览上下文，以浏览器协议开启主站 map=pool，等到出杆按钮可点击后派发鼠标按下和抬起。先前只检查按钮 enabled 时过早点击未触发，已加主站和 iframe 两层命中检查。切到空白标签后，主站和 iframe 均实读 hidden，2.5 秒后仍处于出杆中、0 球、按钮禁用。切回后两层均为 visible，进 1 球且可再次出杆。证据见 before-switch.png 和 visibility.json。页面读取只涉及控件、坐标和可见性。
- 触屏模拟下点彩球中心可稳定辅助瞄准，键盘角度微调能看到线位变化。未验证手机真机、真人手感、生产站及与其他六项脚本串联。未改产品代码、存档或账号。

## 12:24 · 连续通关触摸路径

- [x] AC4 触屏页面的 earn(page) 沿用开局 64% 力度，点黄、紫、红三球与出杆按钮，盖印后回到三维沙盘。禁止脚本调用键盘或鼠标接口。桌面专项保留方向、力度与空格出杆检查。

12:25，北京时间。用 python -B 标准输入脚本和 runpy.run_path 加载 verify-trip-pool.py，真实共享主站 49411，Chrome 390×844 触屏模拟且减弱动态。在测试进程以 unittest.mock.patch 禁止 Playwright Keyboard、Mouse 的输入方法以及 Locator、Page 的 press、click、dblclick，记录 tap 并调用原方法。默认 earn(page) 三次 Touchscreen.tap、六次 Locator.tap，进球数 1 → 2 → 3，三杆 450 分并获印，关闭列表后原页面仍打开在 map=sandbox。未改浏览器页面或游戏状态。

同轮直接运行 run(browser, base, None, width)，390 与 1440 的单人 450 分、双人 2∶1 得 200 分、重开和盖印返回均通过。390 单双人均纯触摸，1440 保留键盘微调。此次不写新截图，前述 final/ 截图对应 12:17 的旧脚本。八章串联由主控验证。
