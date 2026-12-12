# 月下问仙录 · 月华炼丹

2026-12-12 · `codex/v6-rounds-b` · [AC06](spec.md) / [T107](tasks.md) / [宿主契约](short-games.md) · 对照仓库 spec、plan、tasks、checklist 模板。

## 用户场景与两轮走查

- US1（P1）玩家点进月下即可按住屏幕添火，看炉火和温度指针，松手降温。在金框内累计足够的时间，炉中结丹。键盘玩家用上下方向键切换火候。
- US2（P1）失焦后恢复不继续按压。成功和超时均可重开，再进原版沿用修行进度。
- 第一轮核对 `lib/hub/catalog.ts` 的模块 ID、`app/page.tsx` 的 iframe 与离开检查、共享类型和星屿样例。按 [计划](plan.md) 由主控切换默认入口和原版。
- 第二轮核对原版 `public/apps/moonlit-immortal-chronicle/index.html`、`public/assets/moonlit-immortal-chronicle/game.js`、`public/hub-storage.js`、`lib/hub/storage-panel.ts`、`lib/hub/legacy-import.ts`、存档桥与旧档导入测试。原版独占 `moonlit-immortal-chronicle-v1` 和云档。短局无网络、日志、导出、账号或迁移操作。

## 1. 状态归属

每次 `create(host)` 返回一局独立内存状态，持有炉温、目标区、按压、剩余时长、累计有效时长、分数及结算。宿主持有实例、音频、暂停、时钟、重开和导航。

## 2. 输入输出

- 唯一运行时导出为默认 `ShortDefinition`。360×420 画布内任意位置按下升温，松开降温。↑ 开火、↓ 收火，重复按同方向保持状态。第一次点火前停表。
- 初温 20，宿主随机选择目标中点 52、58 或 64，左右各 15 度。每秒升 24 度或降 16 度，限制在 0 至 100。按 `tick(dt)` 的秒数计算穿过目标区的时间，15 秒内累计 6 秒获胜，每满 0.1 秒得 1 分。离开目标区保留已得分数，最后时刻达标优先获胜。
- `status` 给出进度和剩余秒数。首帧用月色、层山、铜炉、莲纹和火焰构图，金框与刻度标识目标，指针与文字标识炉温。原创 16 拍旋律与点火、进度、结算音由宿主播放。

## 3. 实施计划与文件

先定契约和清单，再在 `tests/short-moonlit-immortal-chronicle.test.mjs` 编写专项，在 `lib/short-games/moonlit-immortal-chronicle.ts` 实现规则与 Canvas 2D 绘制。结果登记在本文件。共享宿主、注册、全仓验证和浏览器联调由主控负责。

## 4. 旧逻辑移除

本分项为新模块，无旧适配器待删。主控移除主站默认先等原版 iframe 就绪的逻辑。原版取名、存档桥、嵌套页面、旧档导入和直链均保留。

## 5. 验收与清单

- [x] CHK001 已执行 `specify --version`（0.10.2）和 `./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，识别 `008-rebuild` 与 `tasks.md`，核对宪章、共享规格和分支。
- [x] CHK002 US1 用单指和方向键分别通关各配方，检查分数、跨区计时、持续过热超时、截止时刻和重开。
- [x] CHK003 US2 检查空输入、越界、取消、减弱动态、绘制无副作用、结算冻结，复读 UTF-8 并记录专项。
- [ ] CHK004 主控浏览器检查 1440、375、390 宽及横屏。按住约 1.75 秒升至 62，随后循环松开 0.6 秒、按住 0.4 秒直至成功。重开后持续按住 15 秒应超时。核对暂停、失焦、静音、换肤、退出、原版进度和离开同步。

## 6. 失败分支

忽略无效起点、空输入和无关键。越界移动、抬起和取消释放按压，移回需重新按下。暂停期间宿主停表，恢复后按实际输入计时。减少动态时冻结环境动效，温标、分数和火力仍随操作变化。结果锁定后输入及计时均无效。静音和音频不可用均可完成本局。

## 专项记录 · 2026-12-12 北京时间

- Windows，Node v22.14.0。测试先行时模块尚未创建，出现 `ERR_MODULE_NOT_FOUND`，提前截断输出同时触发 `EPIPE`。初版实现后，长帧误按预期成丹时刻截断，超时和临界判定 3 项失败。改为只有本帧在出框前确能达标时才提前结算。
- 执行 `node --experimental-strip-types --test tests/short-moonlit-immortal-chronicle.test.mjs`，修正后 6/6 通过。覆盖 3 个目标区 × 2 种输入 × 20/60 帧每秒共 12 组通关、越界和取消、首次输入前停表、超时、截止时刻及延后 0.1 秒、重开、冻结和模拟画布首帧。减弱动态使用键盘路径，未评估视觉效果。
- 使用主工作区现有 TypeScript 工具执行 `node G:/AI_projects/1124/node_modules/typescript/bin/tsc --strict --noEmit --skipLibCheck --target ES2017 --lib ESNext,DOM --moduleResolution bundler --module esnext lib/short-games/moonlit-immortal-chronicle.ts`，退出 0，无诊断。三文件按 UTF-8 复读。
- CHK004、真实听感、移动设备、旧档、全仓构建、发布与用户验收未在本分项执行。

## 组内复核 · 2026-12-12 北京时间 11:35

- 三款专项合跑 `node --experimental-strip-types --test tests/short-mistbound-letters.test.mjs tests/short-moonlit-immortal-chronicle.test.mjs tests/short-yunque-sanguo.test.mjs`，19/19 通过，无跳过。使用现有 TypeScript 5.9.3 对三份实现执行严格、无输出的定向编译（ES2017、DOM、ESNext、Bundler），无诊断。ESLint Node API 使用 Next 核心网页指标、TypeScript 规则与已安装的 React 版本检查三份源码和三份测试，无诊断。
- 临时 Node 脚本交替启用减弱动态，帧间隔随机取 10–50 毫秒。复用 CHK004 的按压节奏，100/100 局获 60 分。Windows 上的 Node Canvas 初次使用通用字体时中文显示为方框。温标、操作和键盘提示已优先使用微软雅黑，保留通用字体。复看初温与 62° 时的画面，中文和上下箭头均可辨。
- 使用 `@napi-rs/canvas` 在内存中检查本款 44 帧，绘制前后的分数、状态、结果、随机数与音效调用次数一致。另查新局隔离、唯一默认导出、旋律与提示音的 MIDI 范围。浏览器宿主、设备和实际听感另验。
