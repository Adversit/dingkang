# 011 · AI 小说工坊，先试写，再落笔

对应 US2 / AC06、AC07。Spec Kit 0.10.2。先核对 010-journey 的手工改稿、带走成果与隔离契约，再以进程内 SPECIFY_FEATURE=011-workspace-live 运行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，返回本专项所在目录、research.md 与 tasks.md。

## 计划与两轮核查

1. 浏览器以虚构稿件检查原版。访客主屏把三分之一留给单一开场提示，作者手机正文从约 428px 才开始，创建入口重复。优先让书稿、试写和成果进入首屏。选择宋体书页、海蓝墨色和原创夜渡插画，以小幅彩色书签点出正在写的章节。桌面保留并排工具，手机将目录与创作助手置于可达的次级位置。专注时保留退出入口。访客直接写或点开篇句，作者空作品直接填写原创建表单。
2. 核查 catalog → canvas.html → studio-shell / canvas.js，追踪 hub:open-menu、HubBeforeLeave、session、canon、sessionStorage 恢复与冲突、生成候选、阅读校对、TXT / MD 和 edition.mjs → edition-book.mjs。保留旧入口 index.html、advanced、consistency 及制书数据契约。设计与操作依据见仓库 specs/009-experiences/novel-edition.md、specs/010-journey/spec.md 和 scripts/verify-novel-edition.py。图形与交互在模块内原创。

## 接口与边界

1. 单一真相为当前作品与章节上下文、draftTitle 和 draftBody。试写候选仅存在于当前页的对照框。访客、403 成员草稿继续只留此页，作者沿用原会话恢复、版本冲突与显式保存。
2. 输入为正文、光标或选区的 UTF-16 范围。选区优先，无选区时取光标所在的非空段，空行就近选择正文。只在确认“采用新版”时替换对应范围，通过原 input 链更新字数、离开保护、导出和候选状态。提供单步撤回，后续正文改动或切章后失效。取消、Esc 保留原文。改写全程无需模型。输出仍为现有 TXT、MD 与 EPUB。
3. 修改范围在 public/apps/novel-studio/ 下的 canvas.html、canvas.js、canvas.css、edition.css 中旧下载栏样式、night-ferry.svg、trial.mjs及必要的 studio-shell.js 画布专用入口，测试在 tests/v9-novel*.test.mjs，记录为本文。临时脚本与截图分别在 work/v9/novel 与 outputs/v9/novel。共享导航、后端、账号、存储结构和第三方资源不变。
4. 移除原访客大面积静态封面、作者重复创建按钮、空作品无效面板、首屏重复状态及正文上方冗余命令。保留四种主题共用的入口、授权边界、工作空间按钮、流程画布、撤离拦截、校对与制书功能。
5. 正常验收按下表执行，两端测试使用本地 49411 预览、拦截所有 API 的隔离 Chrome 上下文与合成文稿。
6. 空白正文禁止试写，纯空白或未改的候选不可采用。打开期间稿件变化须中止替换。试写未采用时离开需保护。试写工具加载失败可继续编辑，错误可见。保留登录失败与档案 503 重试、409 冲突恢复和模型迟到保护。缩窄或减少动态时仍可操作。保留空草稿与特殊字符，用户文字按纯文本显示。

## 自动验证清单

- [x] N1　1440、390 访客首屏可输入、换句与插入、阅读后继续写、进入与退出专注，正文至少 16px、辅助至少 14px，无横向溢出。
- [x] N2　选区、光标、空行、重复段、中文、换行及 emoji 试写只影响目标范围，支持对照、取消、采用与撤回，继续编辑后无法误撤回。
- [x] N3　访客本地校对、离开保护、TXT 与 MD 字节内容匹配，EPUB 仅含选定的当前稿件。未采用候选隔离，成员 403 和 503 重试保留。
- [x] N4　合成作者空作品可创建首稿，已有作品可切章、保存、切换流程与专注，模型迟到、冲突、恢复有回归证据。检查桌面与手机截图和键盘焦点。
- [x] N5　专项 Node、项目制书流程、UTF-8 回读和范围审查。分别记录自动化与待人工项。

## 验证记录

原版截图位于 outputs/v9/novel/before-{guest,owner}-{1440,390}.png。新版对照可查同目录 guest、first、owner、trial、accepted、focus、workflow 各自的 -1440.png 和 -390.png。

### 过程记录

- Node 初检，v9-novel-trial 的 6 项区间和对照规则、novel-v4-save-recovery 与 tools-v7 中的 11 项小说用例通过。
- Chrome 159.0.8154.113，work/v9/novel/check.py 初检访客 1440×900 与 390×844，换句、插入、试写、取消、采用、撤回、预览、专注、本地校对、TXT / MD 原文、EPUB 章节、外部变动拦截和隔离断言通过。作者脚本切回正文时匹配到两个入口，改用工具栏内的入口再检查。
- work/v9/novel/regression.py 调用未改动的 scripts/verify-novel-edition.py，重定向到 outputs/v9/novel/edition。首轮前五组通过，长稿在 Playwright 的 6 秒 fill 上限内未完成。保持原超时参数单独执行 work/v9/novel/long.py，用时 5.62 秒，492581 字符、60 章及 EPUB 检查通过。待最终重跑。

### 双端复核

- Chrome 159.0.8154.113，python -X utf8 -u work/v9/novel/check.py 通过。访客、模拟作者及首次创建作者各跑 1440×900 和 390×844，手机开启触摸，访客与已有作品手机使用减少动态。桌面 Ctrl+Enter 打开与采用、Esc 取消，触屏点按开启和采用。真实切入阅读、专注、菜单、画布、校对，验证撤回、选区和正文改变后的保护、离开提示、TXT / MD 字节与 EPUB 章节。延迟模型返回期间保留试写内容，作者试写沿用现有会话记录。模拟首次创建和保存各拦截一次 POST，检查版本与请求正文、切章及撤回后同步状态。单独屏蔽试写模块的手机用例能继续编辑。所有 API 由脚本拦截。
- python -X utf8 -u work/v9/novel/layout.py 在访客、403 成员、作者三种状态分别检查 16 种宽度（320 至 1440），48 组无页面水平溢出或工具栏相互遮挡。检查使用长标题、深色系统偏好和减少动态。手机 390 作者的正文输入框 y 坐标为 279px，访客为 387px。
- 定向 ESLint 检查 canvas.js、studio-shell.js、trial.mjs 和 tests/v9-novel-trial.test.mjs，退出码 0。

### 大段粘贴排查

- 整组第二次在同一处触发 Locator.fill 的 6000ms 超时。work/v9/novel/profile.py as-is 通过更长的诊断观测窗记录 Playwright 在 Chrome 159 上实际发出的 input，并记录事件文本长度与耗时。与脚本相同的 60 章、492581 字符一次填入，在本机产生 359 次等长的 input 事件。诊断样本优化前 fill 7.703 秒，增加完整字符串相等判定后 1.594 秒，事件数仍为 359。每个数值来自一次本机测量，耗时受并行负载影响。把同值事件过滤放在正文、标题和试写对照输入处，保留同长度不同内容的编辑。
- 本项新增 Node 回归，重放 359 次相同文本以及等长换行替换。制书验收始终保持仓库原有的 6000ms 上限。

## 最终执行结果

- `node --experimental-strip-types --test tests/v9-novel-trial.test.mjs tests/novel-v4-save-recovery.test.mjs tests/novel-edition.test.mjs tests/novel-create-draft-atomic.test.mjs tests/novel-workspace-navigation.test.mjs tests/module-navigation.test.mjs` 通过 41/41。另以 `node --experimental-strip-types --test --test-name-pattern="^novel " tests/tools-v7.test.mjs` 通过 3/3。针对本模块的 44 项均通过，覆盖试写、重放、会话恢复、版本冲突、候选验证、创建、路由、导出和访客保护。
- 最终重跑 `python -X utf8 -u work/v9/novel/regression.py`，项目制书脚本六组全过，原 6 秒输入上限内完成长稿填入，492581 字符、60 章完整导出。检查三款封面、目录、选章、ZIP / OPF / XHTML、触摸、键盘、断网、字面标签、图片或压缩包组件加载失败和重试。结果摘要在 work/v9/novel/edition-final.log。
- 最终重跑 `python -X utf8 -u work/v9/novel/check.py` 和 `python -X utf8 -u work/v9/novel/layout.py`，双端 7 组交互与 48 组布局均通过，覆盖首次创建后活动章节的保留。首屏图片使用预加载，去掉全幅噪声滤镜，截图在图片解码后采集。补充 `python -X utf8 -u work/v9/novel/retry.py`，在同源模拟父页点按 503 重试恢复原章节，点按工作空间收到 hub:open-menu 和正确的 moduleId。
- `node --check` 检查 canvas.js、studio-shell.js、trial.mjs。以上三份源码和 tests/v9-novel-trial.test.mjs 定向 ESLint 均通过。git diff --check 和本专项 9 个文件 UTF-8 回读通过。仅变更前端 7 个文件、1 个 Node 测试文件和本记录。无数据库、第三方包或共享导航变更。

## 交付与复核

- 首次创建使用原子命令 create_project_with_scene_drafts，接口要求首章带有正文。去掉原有占位文字入库路径，作者须键入真实开篇或点“插入正文”。单段试写可用 Ctrl / ⌘ + Enter 打开和采用，Esc 取消，继续改动正文前可点“撤回试写”。访客仍应在离开前下载稿件。
- 人工复核可从工作空间进入小说工坊，换句插入，选中一处文字试写并取消，再采用、撤回和下载。作者用空作品创建首稿，保存后切章，核对工作空间返回和当前稿。等待用户代码 review 与手动验收。
- 证据限本地预览 127.0.0.1:49411、桌面 Chrome 和触摸模拟，使用虚构文稿与拦截的接口。真实账号、付费模型、真机输入法、全站构建、正式环境、外部阅读器和用户验收均未验证。无提交和发布操作。
