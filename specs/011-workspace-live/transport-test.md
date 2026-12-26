# 011 · 网络等待与存档恢复验证

## 本地隔离验证

使用 4d17bbb 基线，在 codex/v7-tools 上以合成账号和测试副本核实。输出目录为 `outputs/v9/personal/transport/`。无生产数据、真实用户请求或第三方认证。

- 增加用例后，`node --experimental-strip-types --test tests/storage-bridge.test.mjs tests/hub-theme.test.mjs` 先复现 5 个失败（tr-red.log），对应偏好队列、会话正文无截止、提交回执挂起、断网重发和错误成功回执。
- 2026-12-26 北京时间 12:16，`node --experimental-strip-types --test tests/transport.test.mjs` 通过 4/4（tr-test.log）。其中第 59 行起使用真实 calendar GET、服务端身份核验、PostgresStatement 和 postgresQuery。将生成的 SQL 原样以 $1、$2、$3 绑定到进程内 SQLite 合成表，参数依次为版本、服务端账号、日历模块。五组请求分别覆盖同版 204、落后客户端 200、落后服务端 409、换号 200、空账号 204。前后两种无需返回内容的含记录分支 values_json 为 NULL。此处实测本地参数转换和 SQL 等价语义，未连接 PostgreSQL 服务器或 Supabase。

## 浏览器实测

2026-12-26 北京时间 12:15 至 12:26 在 `127.0.0.1:49421` 运行工作树 Vite。Chrome 159.0.8154.113 使用独立上下文，API 和异常由 Playwright 本地拦截。没有修改浏览器时钟。页面、表单、跨页事件、下载和中止信号走真实浏览器。手机使用触控视口模拟。

- `python -X utf8 scripts/verify-transport.py http://127.0.0.1:49421 --case deadlines` 完成（tr3-deadlines.log）。从发请求到中止实测如下。

| 请求 | 实测毫秒 | 结果 |
| --- | ---: | --- |
| 初始会话 | 12012 | 390 像素灵感轨道文件页隐藏账户和访客操作，重新连接显示本人存档 |
| 应用 PUT | 20004 | 1280 像素经典风格架构实验室，本机笔记保留，网络恢复和重连后服务器累计只收到一次 PUT |
| 偏好 PUT | 20003 | 暖居主题可见，后续排队写入停止，重连读取已提交的版本 1 后才能继续 |
| 导入第二项 | 20011 | 390 像素夜航页确认 1 项并暂停。导出期间仍保留待核对项，重新核对跳过已提交的第二项，第三项须再次确认。三项在服务器各写一次 |
| 整份导出 | 60004 | 390 像素暖居，原按钮改为重试，超时无下载，重试下载后复读 JSON 与合成原件相符 |

首轮截图揭示手机导出错误出现在视口外。后续将错误放回原操作区，复测要求按钮在视口内。首轮合成路由未释放导致 Playwright 退出时报告 CancelledError，补全模拟响应清理后复测无此输出。截图在上述目录下的 session-390.png、bridge-1280.png、preferences-1280.png、import-390.png、export-390.png。

- `python -X utf8 scripts/verify-identity-pass.py http://127.0.0.1:49421 --out outputs/v9/personal/transport/identity` 14/14（tr3-identity.log），含双账号日历草稿、独立偏好队列、模块存档、四主题导出菜单、已选文件晚回、直达与公开展览。
- `python -X utf8 scripts/verify-access-v7.py --base http://127.0.0.1:49421 --out outputs/v9/personal/transport/access --cases guest files --widths 320 1440` 16/16（run-traccess.log），四主题访客与已登录文件路径。此组在存档失败提醒移到操作区前运行，更新后的存档操作区由专项脚本覆盖。
- `python -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v9/personal/transport/daybook` 输出 85 项 PASS（run-trdaybook.log），四主题五种宽度、通知、冲突和丢失回执。覆盖日历区，后续修改限定在备份区和测试。
- `python -X utf8 scripts/verify-transport.py http://127.0.0.1:49421 --case ownership` 18/18（tr4-ownership.log）。1280、390、320 像素各测首次无法核实账号及恢复、甲→乙→甲期间预览/下载/导入晚回、错误成功正文、409。已确认内容无需重发，切号后无待核对项或跨账号下载。

## 工程检查

- `node --experimental-strip-types --test tests/personal-time.test.mjs tests/personal-files.test.mjs tests/calendar*.test.mjs tests/workspace-calendar.test.mjs lib/hub/server.test.mjs tests/identity-isolation.test.mjs tests/hub-session-proxy.test.mjs tests/backup-preview.test.mjs tests/portfolio*.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs tests/workspace-auth.test.mjs tests/personal-storage.test.mjs tests/hub-theme.test.mjs tests/transport.test.mjs` 213/213，无跳过（tr5-node.log）。含 CAS、双调用等待同次写入、超时后迟到正文、待写缓存重开、更新本机内容、云端分歧和恢复副本、切号、导出完整性、服务端权限等。
- `node node_modules/eslint/bin/eslint.js app/page.tsx public/hub-storage.js lib/hub/transport.ts tests/storage-bridge.test.mjs tests/hub-theme.test.mjs tests/transport.test.mjs` 退出 0，0 错误（tr5-lint.log）。旧首页的路线图和主题缩略图两处 Next.js img 建议仍在，基线 4d17bbb 的 app/page.tsx 第 66、690 行。
- 第一次 `pnpm typecheck` 在 transport.ts 第 30 行取异常响应属性时报 TS2339，补明确类型后再次执行退出 0（tr5-types.log）。最后一处类型声明与实测版本用 TypeScript transpileModule 转为 ES2022，比对 2803 字节输出完全相同（tr5-js.log）。
- 专项九个文件 UTF-8 复读均无 U+FFFD 或三连问号，`git diff --check` 无诊断。

## 复核路径和边界

1. 干净测试浏览器进入「个人管理 → 文件与存档」，在合成会话下模拟导出无响应。60 秒后检查原按钮能直接重试，重试成功的文件可被重新选择。
2. 用三项合成备份模拟第二项已写入但断开回执，20 秒后检查「重新核对」。核对过程中没有 POST，预览只剩第三项，按「确认导入」才写。若期间切换账号，原操作和待核对清单清除。
3. 进入「Agent 架构实验室」，编辑笔记后模拟断网。打开工作台菜单重连存档，云端已有相同内容时版本不再增加。有分歧时使用冲突选择和恢复副本。

旧 v1 本地缓存的 pending 标志无法区分未发出的草稿和已发出但未收到回执的写入。重开时若云端无变化、内容仍有差异，保留本机编辑，等待用户重连或明确离开时核对。原缓存格式、历史、访客和服务端接口保持不变。未在物理手机、生产站点或真实账号实测，未执行全仓构建、推送或部署。等待用户代码 review 和手动验收。
