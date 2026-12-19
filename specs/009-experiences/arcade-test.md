# 009 · 精选游戏专项测试记录

基线 70a01c2。工作树 codex/v7-games，时间均为北京时间。未完成的浏览器验收、真实设备、生产部署、用户审阅分开登记。

## 2026-12-19 20:54–20:56 · 实施中

- 运行 `node --experimental-strip-types --test --test-reporter=spec tests/arcade-*.test.mjs tests/short-*.test.mjs tests/game-refresh.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs`，170 项通过，0 失败、0 跳过。包含 18 张算式地图、6 种星图顺序及通关、不同拾星顺序对应不同铃谱、超时、重试分数、练习隔离、旧档读取与损坏输入。覆盖范围限于此时的分支代码。
- 本机 Chrome 在 127.0.0.1:5173 初看大厅、邮航、营救及三章首页与选岛。390 × 844、812 × 375 邮航已加载 GLB。三章选岛在 320 × 568、390 × 844、812 × 375、1440 × 900 没有横向溢出。初次证据在 `outputs/v7/arcade/`。观察到短局标题与上栏重复、船体比例偏小，继续调整。大厅首次打开有一条 hydration 控制台信息，需复查。
- 完整浏览器交互、WebGL 降级、音频、切后台、最终回归和主控集成待核验。

## 20:58 · 类型检查

直接运行 `pnpm exec tsc --noEmit --incremental false --pretty false` 读到 .next/types/validator.ts 的 4 个路由类型缺失错误。运行项目标准命令 `pnpm typecheck`，Next 重新生成路由类型并通过 TypeScript 检查，退出码 0，证据见 `outputs/v7/arcade/typecheck.log`。

## 21:02 · 第一轮交互

- `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 short` 在 390 × 844、812 × 375 和 1440 × 900 的 Chrome 触屏模拟中完成邮航 3 封 390 分、重开，以及营救闭环、失焦暂停与继续。390 宽还验证了三次触礁结算、静音、恢复声音、暂停后重新开始。360 × 740 阻断 GLB 加载并减弱动效，平面版同样通关。指针通过 Chrome 触控事件输入。首次尝试时检查早于前台挂载，已改为等待首帧状态和降级状态再操作。
- `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 trilogy` 分别在上述前三个尺寸完成选岛、冻结、十二颗星、十二次敲铃、全通结算、铃谱重放和回大厅。390 宽另走暂停、静音、恢复和选错重试。首次用 Playwright 默认阶梯等待时在追星末段失败，改为观察帧上实时计数再发下一次真实触摸，三组小局均完成。三次通关分均为 3940 分，连续点按耗时 11.6–11.7 秒。三章时间上限为 20、45、25 秒，实际耗时依操作而异。
- 在游戏 Web Audio 输出总线旁接 AnalyserNode 观察实时采样。390 宽邮航和营救分别观测峰值约 0.161 和 0.239，三章开场和铃谱回放分别约 0.0056 和 0.085。切静音或暂停后，采样低于 0.00001 或上下文已挂起。该证据只覆盖浏览器混音信号，未做物理扬声器试听。案例无访客写账户请求。截图在 `outputs/v7/arcade/127.0.0.1/`。
- 相关路径 ESLint 首次 0 错误，2 条 Next.js 提示涉及大厅原生图片与独立 HTML 的旧远征跳转。继续检查。

## 21:04–21:08 · 旧档、练习与四主题复核

- `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 history practice webgl` 通过。干净访客标签页写入人工样本，从旧记录看到整数最佳分、两种旧拼图星数与单独的接力分，实际继续到旧远征第 4 波。新接力保持旧分 9876，三章初始最佳分 0。损坏主存档显示重载按钮，原值未被覆盖。数字群岛和风铃用键盘完成练习，追星中途旋转横屏，三个练习都没写接力成绩。Chrome `--disable-webgl` 375 × 820 实测无 WebGL，平面船完成三封。
- 早期暖居 1440 × 900 可复现画框超出 62px，已交主控修订。主控改为向内翻页后，`python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 hall` 覆盖四主题 × 390 和 1440 两档宽度，各能操作收藏、取消筛选、复制预览链接及最近玩过。分享用独立剪贴板桩验证 URL，未改用户剪贴板。两种宽度暖居的进入和返回各观察 1 秒、各采集 167 帧，最大文档横向溢出为 0px。
- 首次 hydration 差异为搜索框插入的内联 `caret-color: transparent`，与 Playwright 截图暂时隐藏光标一致。改为等待交互就绪并保留原光标，八组复测均未再出现。后续人工看图发现原 Classic 全局样式覆盖组件，手机说明靠近操作图标，另有两套主题按钮对比度偏低，继续修订。

## 21:09–21:17 · 纪念卡与难度抽查

- 调整 Classic 覆盖和操作区后再跑四主题大厅，8 个组合均无提示文字与收藏或分享图标重叠，主操作文色相对底色的计算对比度 ≥ 4.5。暖居进入、返回两种尺寸各 1 秒，实采 167、166、167、167 帧，最大横向溢出 0px。
- `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 short` 在修订终态画面后通过。实下三份 1080 × 1440 PNG。人工看图核对 `boat-card-390.png` 为 390 分、三封信、实走航迹、三维船模，`rescue-card.png` 为 585 分、7 步、42 只和当局棋盘。缺模型用 `boat-card-360.png`，三图字节分别为 1,176,011、1,008,313、1,100,236。此前 `trilogy` 浏览器流程下载 `bell-score.mid`，132 字节，12 个音符与结算页面顺序相同。
- 直接以 Night 规则对象、1/60 秒步长和每张图开局一次冻结模拟。若按图中存储顺序每拾一星后停 0.8 秒再点下一颗，6 种星图顺序仅 1 种通过。准备调整追赶速度及受击保护，让普通触控节奏也能完整体验三章。该模拟衡量固定输入，不代表玩家通过率。

## 21:18–21:22 · 新星与存档边界

- 新增验证后第一次运行 `node --test --test-reporter=spec tests/arcade-trilogy.test.mjs tests/arcade-integration.test.mjs`，三处失败分别覆盖较慢点按、损坏单项影响全列表、旧远征营地仍可到达的巡山配乐。改动后补入 `tests/arcade-night.test.mjs` 再运行，18 项通过。模拟按 1/60 秒步长、每次抵达留 0.8 秒、每张图一次冻结，6 种图序都能通过追星。同时保留站立被追上、三秒冻结、超时失败和重试断言。
- `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 history lifecycle` 通过。模拟单独两份档案损坏，其他分数和拼图星级可读。用 WEBGL_lose_context 触发 WebGL 上下文丢失，邮航保留首封进度，继续另两封后 390 分。隔离的 headless Chrome 最小化触发受信任的 blur，应用暂停、音频静默。此环境最小化时 document.visibilityState 仍为 visible，另行以模拟 visibilitychange 验证后台停音和清除亮铃。320 × 568 下「经典原声」实际开始播放循环媒体，进入风铃练习、回放、重试和回大厅均可操作。

## 21:23–21:28 · 音色、触区和导出重试

- `tests/short-host.test.mjs` 先复现海浪缓冲区缺失，补齐后 2 项通过。检查单局双通道、重复使用、不推进玩法随机数、关卡乐器不同与结束回收。再次运行浏览器 `short trilogy`，首轮邮航、营救实测 Web Audio 峰值约 0.1984、0.2654。模拟 PNG 编码首次返回空值，结算保留，第二次可以下载且清理错误提示。
- 浏览器复现按一次 Esc 打开暂停框后被浏览器立即关闭。改为消费游戏中的 Esc 按键，第二次 Esc 才继续。两项新增失败断言覆盖岛名底部和敲铃提示牌未响应。修订后 `node --test --test-reporter=spec tests/arcade-conquest.test.mjs tests/arcade-archery.test.mjs` 10 项通过。浏览器 `practice trilogy` 复核按键、练习和完整流程，390、812、1440 宽均可通关。
- 临时 Playwright 几何检查四套主题各 320、360、668、768、910、1024 和 1240 宽。共 28 个组合，没检测到标题、说明、主按键被卡片边界裁切或与分享按钮重叠。样图在 `outputs/v7/arcade/check-*.jpg`。

## 21:30–21:36 · 工作台与专项回归

- 预跑 `scripts/verify-spaces.py http://127.0.0.1:5173 --games`。390 × 844、812 × 375、1440 × 960、320 × 640，四组从工作台一次开始数字群岛，选第一座岛后暂停、分享、换到夜港，原 iframe 与数字合计均保留，游戏栏边界与返回正常。拦截真实 hub-storage.js 时，家乡、YourWar 直达及邮航、营救到原作的返回和分享均不可用，释放脚本后可第一次正常退出。
- `scripts/verify-short-rounds.py` 预跑两款短局 × 390、812、1440 三组尺寸。首步实际得分、静音、暂停、从夜港切换到经典后保留分数与原画布、继续及返回。两款在 390 宽还进入对应原作。短局没有发起账户状态存取。
- `scripts/verify-rounds-a.py` 实际校验 390 和 1440 宽的校园、家乡和 4 个旧深链，各直接打开原页并从工作台返回。校园的联网 API 由浏览器局部替换为 503，真实地图仍可打开。未进入联网房间。`scripts/verify-rounds-b.py` 触屏和鼠标均完成胜利及单击重开，用真实输入事件、低音、重音、采样和旧上下文关闭验证。抽样有随机性，保留胜利断言，极端棋盘下固定策略可能无法获胜。
- `node --experimental-strip-types --test --test-reporter=spec tests/arcade-*.test.mjs tests/short-*.test.mjs tests/game-refresh.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs` 176 项通过，0 失败、0 跳过。日志在 `outputs/v7/arcade/node-tests.log`。首次专项 ESLint 在一处新增测试桩提示 no-this-alias，修订后同范围重新运行 176 项、改动范围 26 个 TS/TSX/MJS 文件的 `pnpm exec eslint`，退出码均为 0。
- 四主题 390 和 1440 宽首次走查中工作台返回触区均至少 44 × 44，不与画布相交，点击均正常回到已记录最近游玩的大厅。人工查看 `frame-*-390.jpg`，主题的操作面板分别为方角白底、深色半透明、浅紫圆角和暖色纸页。暖居进入与返回的两个尺寸各 167 帧，最大文档横向溢出均为 0。

## 21:34:57–21:37:04 · P1 最终联跑

执行 `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 p1`，Windows / Chrome 159.0.8154.112，退出码 0。日志 `outputs/v7/arcade/p1.log`。覆盖 A1 至 A7 的本地浏览器与规则验收。

| 项目 | 本次结果 |
| --- | --- |
| 工作台与恢复 | 4 个尺寸的三章 iframe、4 个冷启动入口、两款短局各 3 尺寸的暂停与主题切换、6 个直达页各 2 尺寸均通过。桌面键盘切换空收藏，原作交接正确。 |
| 四主题 | 4 × 2 套选择、收藏、分享地址、返回及最近标记。8 处均无横向滚动，检查当前主题、44px 返回触区、船模加载和控件对比度。暖居 4 段各 167 帧，最大横向溢出 0px。 |
| 整局与声音 | 触摸与鼠标营救分别 540、675 分。邮航均为 390 分。真实输入事件和胜利重玩通过，第一次声卡上下文关闭，第二次已恢复低音和音效。未发现短局账户状态读写。 |
| 三章 | 390、812、1440 三档均 3940 分，分别计时 10.7、10.7、10.8 秒。实下 132 字节 MIDI，顺序与游戏相同。铃谱复听峰值分别约 0.169、0.160、0.156。 |
| 结果和失败分支 | 邮航、营救和缺模型实下 1080 × 1440 PNG，字节分别 1,173,883、1,027,887、1,100,008。覆盖首次编码失败后重试、WebGL 缺省、中途丢失、无模型、错误档案和有效远征续玩。 |
| 代码检查 | 项目默认 Git 换行配置下，专项 `git diff --check` 通过，Git 输出 Windows LF/CRLF 工作副本提示。对 39 个文本文件严格 UTF-8 复读，5 个 Python 脚本通过 AST 解析。船模和纹理 SHA-256 与 LICENSE.md 的对应记录一致。 |

本次 P1 在本地开发站点用隔离的访客上下文运行。真实手机、扬声器试听、登录用户云端、真实联机房间、用户审阅、生产部署及平台审核另行验收。全站类型、构建与完整非游戏检查由主控集成时复核。

## T77 · 旧远征离场与归来

2026-12-20 北京时间 03:13–03:19。Chrome 159，390 × 844 触控模拟。R6 正式站以临时访客会话复现，旧档显示第 4 波，点击后跳转到无末尾斜线的目录地址，patrol.css 和 data.mjs 在父目录请求并返回 404。原 5 秒断言失败，另做 30 秒网络跟踪复现。新增 Node 回归用例先出现 style.css 所在目录不符。Next 本地还对该旧目录直接返回 404。

- 使用明确页面路径与旧地址重写，主场保存检查点后再离场。数据库、账号与存档格式均无变更。
- node --test tests/arcade-trilogy.test.mjs 11/11。首次联合测试缺少 TypeScript 加载参数，legacy-game-import 无法加载。Node 22.14 加 --experimental-strip-types --test tests/arcade-*.test.mjs tests/legacy-game-import.test.mjs tests/backup-preview.test.mjs，96/96 通过。
- pnpm build:vercel 通过。WORKSPACE_TARGET=vercel 下 next start，python -X utf8 tests/arcade-browser.py http://127.0.0.1:49178 history 通过老分数、老星级、第 4 波保存往返、损坏数据隔离与重试。另用 Chrome 从 rogue/?play=patrol 与 rogue/index.html?play=1 在空档进入巡山，点营地与大厅，均回到星海三章，无 HTTP 错误。正式站复验另记发布记录。

03:19 pnpm typecheck 通过，构建后的实际页面以 5 秒原断言完成验证。
