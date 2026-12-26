# 011 · 日历与文件接口复核

2026-12-26 北京时间。独立工作树 codex/v7-tools，基线 a142585。本地 Vite 49421，Chrome 的 API、会话和文件由合成样本拦截；真实账号、凭据、私有文件、登录平台和生产 API 都不参与。以下证据路径以本树 outputs/v9/personal/api/ 为根。

## 基线与首轮

- 11:45–11:46，两个标签共享合成日历。首标签 PATCH 保存，另一标签回前台后只有 GET /api/hub/session，日历仍未出现新安排。文件列表显示 200 条时点全选，提示上限 50 份，选中 0 份。见 before.txt、before-200.png。
- 11:46，`node --experimental-strip-types --test --test-name-pattern="calendar recheck|bulk selection" tests/personal-files.test.mjs lib/hub/server.test.mjs`，新增接口和选择函数实现前 3 项失败，之后 3 项通过。见 api-red.log、api-green.log。
- 11:51，关联 Node 首轮 101/101，通过数见 api-node.log。定向 ESLint 首轮退出 0，api-lint.log 为空。
- 11:53–11:55，Chrome 390 宽首轮先诊断测试时钟。Playwright 对同一上下文所有页面设置时间，在第二页水合前切换合成日期会与服务器日期冲突。改为两页水合后切换日期、聚焦录入并核对日历日期。账户竞态测试中，浏览器请求事件早于本地拦截回调，改为确认旧请求已进入模拟服务端再切号，保留请求归属断言。见 api-smoke.log 至 api-smoke5.log。经典风格 390 宽双页、1,201 条历史、200 份文件及超时中断四组分别通过。

## 定稿核对

- 11:58 新增“云端 / 本次”逐项对照和编辑中原项已改期或删除时的保留策略。Chrome 320 宽五组通过，见 api-smoke6.log。检查窄屏发现核对按钮单独占行、冲突提示被顶栏遮住。调整为窄屏总数允许分行，冲突时焦点和滚动进入决策区。正式脚本检查两按钮等高位置、焦点与可见位置、备注展开及搜索尾部命中。
- 11:59 定向 `node node_modules/eslint/bin/eslint.js app/api/hub/calendar/route.ts components/WorkspaceCalendar.tsx components/WorkspaceCalendarOpenings.tsx components/WorkspaceFiles.tsx components/WorkspaceFilesArchive.ts components/WorkspaceFilesBundle.tsx lib/hub/use-workspace-calendar.ts lib/hub/server.test.mjs tests/personal-files.test.mjs lib/hub/workspace-calendar.ts tests/hub-session-proxy.test.mjs --max-warnings 0` 退出 0，api-lint3.log 为空。运行 `node --experimental-strip-types --test tests/personal-time.test.mjs tests/personal-files.test.mjs tests/calendar*.test.mjs tests/workspace-calendar.test.mjs lib/hub/server.test.mjs tests/identity-isolation.test.mjs tests/hub-session-proxy.test.mjs tests/backup-preview.test.mjs tests/portfolio*.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs tests/workspace-auth.test.mjs tests/personal-storage.test.mjs`，177/177，无跳过，见 api-node2.log。包括两个独立成员、可用与关闭的登录入口、上游中断、匿名及过期、会话声明、CAS、迁移兼容、桥接恢复与两条日历条件读测试。PostgreSQL 用实际语句类与参数转译，执行器为内存 SQLite。
- 11:59–12:02，`python -X utf8 scripts/verify-personal-api.py --cases tabs reconnect many fault files` 退出 0，api-extended.log 中 40/40。四主题 × 320×680 和 1440×920 × 5 组。第一组同源双页真实 BroadcastChannel，已保存会议将另一页在选的首个时段从 10 点移至 11 点，不改输入。编辑中延后核对，双方从版本 8 竞争，获胜写入更新至版本 9。第二组单页重连后远端已删，保留编辑和起始版本 7，确认读取云端后未重建。第三组 1,201 项计划显示 40 行，翻页至 41–80，按最后一项的备注定位。200 件文件检索时输入三字符未重新格式化行日期，选前 50 份、去掉一份、跨搜索追加一份。校验下载恰好 50 次，ZIP 内文件名和内容按序逐一复读。后两组含切号和迟到响应、读取失败、503、401、过时版本、断流、无效上传回执与重试，默认将 AbortSignal 的长时限加速到 480ms。
- 12:00 在 SQLite 内存数据库执行实际 GET SQL 的独立查询计划检查。9,960 条合成日程分四个月，存档正文 1,943,489 字节，主键索引命中本人和模块，版本相同时返回 SQL NULL，HTTP 用例验证 204 的正文为 0 字节。变化时按现有快照序列化为 1,943,552 字节，见 sql-plan.json。该值表示此样本的未压缩正文大小。
- 已复看 browser/ 下四种手机布局、历史、冲突和桌面截图。两套 Chrome 同时请求本地 Vite 时，开发服务日志有同一 Provider 多渲染器警告。脚本捕获的页面错误为零，未用此环境推断线上构建状态。

- 11:59:30–12:05:32，`python -X utf8 scripts/verify-personal-api.py --native --themes classic --widths 390 --cases fault files --out outputs/v9/personal/api/native` 退出 0，见 api-native.log、native/。本轮不缩短浏览器计时。挂起首次读取、已提交的 PATCH 回执、条件核对和文件列表，实际等待各自的 20 秒上限。单件下载、ZIP 内单件及上传分别等待 90 秒。重新核对后无重复写入，不完整文件无下载，上一人的迟到响应未带给新账户。时间为本地浏览器应用级等待时限。

## 原功能与登录边界复验

| 时间 | 命令 | 退出与证据 |
| --- | --- | --- |
| 11:58 | `python -X utf8 scripts/verify-access-v7.py --base http://127.0.0.1:49421 --out outputs/v9/personal/api/access --cases guest files --widths 320 1440` | 0，api-access.log 16/16。原登录提示、访客旧备份、文件分页、下载、上传和切换账户 |
| 12:00–12:03 | `python -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v9/personal/api/daybook` | 0，api-daybook.log 85 行 PASS。原单项、批量、冲突、超时前的错误恢复、四主题及横屏 |
| 12:02 | `python -X utf8 scripts/verify-identity-pass.py http://127.0.0.1:49421 --out outputs/v9/personal/api/identity` | 0，api-identity.log 14/14。甲乙和访客、双标签、备份、公开展览、直接打开模块、离线存档、重试、冲突与四主题导出 |
| 12:02–12:03 | `python -X utf8 scripts/verify-personal-live.py --out outputs/v9/personal/api/live` | 0，api-live.log 32/32。四主题 320、375、390、1440，真实下载 ICS、ZIP 与隐私检查 |

- 12:04 运行中的 vinext 会生成不同的 .next/types，直接运行 `node node_modules/typescript/bin/tsc --noEmit --pretty false` 只出现四个 .next/types/validator.ts 的 TS2305，见 api-ts-direct.log。正式项目类型检查使用 pnpm typecheck 生成当前 Next 类型。

- 12:05–12:06 停止本工作树 Vite 后，`pnpm typecheck` 在重新生成路由类型和 tsc 后退出 0，见 api-types.log。必要的账号代理测试只在原有两组矩阵里追加日历 GET。全部变更以 UTF-8 复读，无替换字符。

## 手动路径和范围

1. 同一测试账号打开两页个人管理。第一页试排并打开「找空档」，第二页保存一项占用候选的新会议。检查原稿、被移走的候选与新的邀请时间。双方再各自编辑同一项，先保存一页，观察另一页的内容对照。
2. 从「历史总览」查标题或备注、翻页并点「核对云端」。在「文件与存档」载入超过 50 份文件，选前一批，调整后按名称查找追加，下载并复读 ZIP。
3. 仿真手机不替代真机，未使用实际云端、OAuth、生产账号或真实用户材料。此次未执行全仓构建和部署。会话、偏好与通用存档桥主动时限转交 transport 专项。
