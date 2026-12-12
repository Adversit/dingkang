# 09 · 从一句话准备日程

2026-12-12，北京时间。对应 [AC09](spec.md) 和 [T009](tasks.md)。执行 `specify --version` 得 0.10.2，仓库 PowerShell 前置检查带 `-Json -RequireTasks -IncludeTasks` 定位到 `008-rebuild` 和 tasks.md。

## 场景与两轮走查

- US1 已登录用户在个人管理日历快速新增「明天下午三点和小陈开会」，核对明日与保留时间的标题，一次确认保存。普通标题、记录和编辑仍走原表单。
- US2 日期矛盾、无效或缺少事项时原文可改，允许手选日期。访客可在本机试填，明确登录才能保存。
- 第一遍检查主站路由、快捷命令聚焦、WorkspaceCalendar 录入、useWorkspaceCalendar 草稿与 PATCH 契约。第二遍核对账号切换、冲突重试、历史、备份、标题长度与时区。旧日历按天存储，时间放进标题，避免引入未经批准的提醒功能。现有模型推荐只接收应用查询，不复用它处理私有事项。

## 计划与契约

1. **权威状态**。北京时间的自然日期基于 calendar.today。草稿由原 hook 管理，解析候选在渲染时推导。已保存记录依然以服务器当前用户下 hub-workspace-calendar 为准。
2. **输入与输出**。前缀为今天、明天、后天、本周或下周加星期几、完整日期和月日等时，将原文生成单个日期和题目候选，时间保留原文。普通标题无候选，日期歧义返回提示。草稿存在本机，用户点确认后保留 ID、状态和备注，向 /api/hub/calendar 传原有 expectedRevision 和 operation。没有模型调用、日志或新增字段迁移。
3. **联动范围**。components/WorkspaceCalendar.tsx 及模块 CSS，lib/hub/calendar-intent.ts、use-workspace-calendar.ts、tests/calendar-intent.test.mjs。命令面板原聚焦入口不变，原生接口与导入导出不变。
4. **清理**。移除含日期输入的无条件回车即写路径、旧草稿变更后直接重试绕过确认的路径。普通手动录入、编辑和状态操作保留。
5. **验收**。单测跨月跨年、星期、无效日期和普通输入。Chrome 模拟会员 A，输入原文不请求写入，点确认仅发一次正确日期和版本的 PATCH；验证取消、手动、离线重试和 409 提示。访客不写入。手机和桌面检查溢出。
6. **失败分支**。加载、未登录、保存与冲突时禁止重复保存。清空或取消不写入，明确日期冲突不擅自择一。切换账号恢复原有清空机制。无模型或网络仍可本地识别，断线原草稿可重试。

## 任务

- [x] T901 [US1] 日期意图与边界测试。
- [x] T902 [US1] 日历预览、确认、手动切换。
- [x] T903 [US2] 访客体验、失败回放与专项验证。

## 验证记录

2026-12-12 11:35，北京时间。首轮测试因解析器尚未创建而失败。实现后运行 `node --experimental-strip-types --test tests/calendar-intent.test.mjs tests/workspace-calendar.test.mjs`，12 项通过，含 5 组日期意图测试。

本地 5173，`python -X utf8 outputs/v6/calendar-ui.py` 为临时 Chrome 自动化脚本，模拟会话、状态读取与 PATCH。首轮访客输入过早，改为等待会话响应后复测。375 和 1440 像素下，登录用户预览日期、保留时刻、回车零写、取消、歧义拦截、手动填写、503 原样重试、普通标题回车、409 确认重新应用均符合预期，四次 PATCH 版本依次为 3、3、4、6。375 像素访客显示明日与时间，写入 0 次。三个场景均无页面水平溢出。脚本关闭页面时 Playwright 输出 Target closed 异步清理警告，断言均通过。

定向 `pnpm exec eslint lib/hub/calendar-intent.ts lib/hub/use-workspace-calendar.ts components/WorkspaceCalendar.tsx tests/calendar-intent.test.mjs` 在原有日历加载 effect 仍报 1 条 react-hooks/set-state-in-effect。git diff --check 通过。未使用真实账号、远程模型或生产数据库。真机、集成构建、部署和用户验收另计。

## T904 账号切换复核

日历读取以已就绪的登录身份为准。旧实现在首次绘制后清空旧账号的月份与草稿，可能短暂显示旧内容。在 use-workspace-calendar.ts 内用当前身份作为渲染状态所属人的标识，变化时同一轮重置界面，副作用只负责请求与撤销。历史响应继续由 owner 与序号校验，访客无读取与写入，手动及导入后重读仍保留失败重试。按上面的登录、访客和冲突脚本复核，另跑类型检查和 ESLint。
