# 云阙三国 · 风林火山令

2026-12-12 · `codex/v6-rounds-b` · [需求 06](spec.md) / [实施计划](plan.md) / [T108](tasks.md) / [共享短局](short-games.md)

## 用户场景与两轮走查

- US1 · P1 访客点一下画面，看四面鼓按军令发亮，按顺序敲回。静音时能凭字、方向和亮圈分辨每一拍。第一次失误后再听同一令。
- US2 · P1 键盘用户用方向键完成全局。结束后可以再玩，也可以经宿主进入原版。
- 第一轮核对 `lib/hub/catalog.ts`、`app/page.tsx`、共享契约、`types.ts` 及星屿示例。短局复用 yunque-sanguo 入口，主控接入宿主。
- 第二轮核对 `app/m/yunque-sanguo/page.tsx`、原版 Game、state、audio、统一存储面板与迁移注册、games-api、legacy-game-import 和 storage-bridge 测试。原版通过 ModuleStorageGate 使用 `yunque-sanguo-v2`。短局没有账号、存档、历史、导出、遥测、外部资源或迁移需求。

## 契约与实施计划

1. **权威状态**。每次 create 新建内存局，持有军令、发令拍位、复奏进度、一次补救机会、分数及终局。宿主管理暂停、时钟、音频、重玩和旧版入口。
2. **输入输出**。唯一默认导出满足 ShortDefinition。360×420 逻辑画布，首触或空格、回车、方向键开始。上风、左林、右火、下山四鼓映射方向键，复奏时同鼓按下和松开算一次。四令依次 2、3、4、5 拍，后令保留前缀并随机增加一拍。每拍 0.78 秒，亮 0.56 秒。复奏不限时，整令通过后每拍计 10 分。status 提示阶段和进度，result 报胜负。程序绘制暮色关城、军旗、铜钉漆鼓和灯环，宿主演奏原创十六拍旋律和各鼓音高。
3. **涉及文件**。本规格、`lib/short-games/yunque-sanguo.ts` 和 `tests/short-yunque-sanguo.test.mjs`。注册、宿主及浏览器集成由主控负责。
4. **旧逻辑清单**。分项无待删文件。默认即挂旧版 iframe 的调整交主控。保留原版页面、存档键、离开同步和导入导出边界，不复用原版音频循环。
5. **验收**。AC1 补齐相邻同鼓间的灭灯空拍，演示期间输入不提前得分。AC2 单指和键盘各完成四令获 140 分。AC3 首错重演同一令且不重复得分，次错结束，终局冻结，重玩归零。AC4 减少动态保留静态提示，重复绘制不耗随机数、不改变局面。
6. **失败分支**。空白、越界、跨鼓松手、取消和演示时的提前按压均不触发复奏。暂停时宿主停止 tick 并取消按压。静音保留画面和文字。切换原版、退出和重开丢弃局内状态。

## 任务与验收清单

- [x] YQ01 核对独立目录和分支，执行 `specify --version` 得 0.10.2，执行 `./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回分支工作区的 008-rebuild 与 tasks.md。查阅宪章和 spec、plan、tasks、checklist 模板，先写本契约。
- [x] YQ02 [US1–2] 实现发令、复奏、画面、音效和结算。
- [x] YQ03 [US1–2] 独立 Node 测试 AC1–4，UTF-8 读回。
- [ ] YQ04 [US1–2] 主控浏览器验证与用户手验分开记录。

## 浏览器复核路径

在 1440、390、375 宽及手机横屏打开 `/?app=yunque-sanguo`。点击画面，记下“看灯”期间每拍字与箭头。“击鼓”时依次敲对应鼓或按方向键。连续答对四令后重开，故意答错两次。另查暂停、失焦、静音、减少动态、换主题、退出及进入原版后的存档。

逻辑坐标按上、左、右、下依次为风 (180, 130)、林 (77, 231)、火 (283, 231)、山 (180, 332)。同一面鼓可能连续出现，按进度区分拍次。

## 专项测试记录 · 2026-12-12 北京时间

- Node 22.14.0 执行 `node --experimental-strip-types --test tests/short-yunque-sanguo.test.mjs`，6/6 通过。用可见提示驱动触摸事件与方向键，均完成四令获 140 分。覆盖同鼓间隔、抢拍、取消、越界和跨鼓、首错重演、次错失败、结算冻结、重玩和减少动态绘制。另用临时 Node 内存脚本遍历四鼓的全部 4⁵ 种五拍序列并按键，1024/1024 获胜。
- 只读借用主仓 node_modules 里的工具。执行 `tsc --strict --target es2017 --lib dom,esnext --module esnext --moduleResolution bundler --skipLibCheck --noEmit --pretty false lib/short-games/yunque-sanguo.ts`，0 项诊断。使用 ESLint Node API 读取本工作区配置，在内存中解析主仓依赖，源码和测试均无诊断。独立工作区未装 React，插件警告按最新 React 版本检查。
- 使用 `@napi-rs/canvas` 在内存渲染 360×420 首屏、亮灯、复奏和错误反馈。首次发现通用字体把字和方向显示为方框，指定微软雅黑和楷体后重新渲染，字形、箭头、亮圈和提示完整。浏览器、真实触屏、实际音频、原版进度、整仓构建与用户验收未在本分项执行。

## 组内复核 · 2026-12-12 北京时间 11:35

- 三款专项合跑 `node --experimental-strip-types --test tests/short-mistbound-letters.test.mjs tests/short-moonlit-immortal-chronicle.test.mjs tests/short-yunque-sanguo.test.mjs`，19/19 通过，无跳过。使用现有 TypeScript 5.9.3 对三份实现执行严格、无输出的定向编译（ES2017、DOM、ESNext、Bundler），无诊断。ESLint Node API 使用 Next 核心网页指标、TypeScript 规则与已安装的 React 版本检查三份源码和三份测试，无诊断。
- 临时 Node 脚本交替启用减弱动态，帧间隔随机取 10–50 毫秒。按 status 中的箭头与拍次读取军令，用模拟按下和抬起完成复奏，100/100 局获 140 分。复看首帧与山鼓亮灯画面，鼓面、提示与高亮一致。
- 使用 `@napi-rs/canvas` 在内存中检查本款 44 帧，绘制前后的分数、状态、结果、随机数与音效调用次数一致。另查新局隔离、唯一默认导出、旋律与提示音的 MIDI 范围。浏览器宿主、设备和实际听感另验。
