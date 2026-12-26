# 011 · 个人管理专项验证

2026-12-26 北京时间，codex/v7-tools 独立工作树，49421 本地 Vite，Chrome 159，模拟会话与文件、日历，证据位于 outputs/v9/personal/。基线 a971084。这里的浏览器操作由脚本执行。

## 开发过程中的回归

- 11:09 首轮手机和桌面走查，见 before-*.png。独立 Node 测试在两个新增模块创建前因找不到实现而失败，见 red.log。随后两份规则测试首轮 8/8。
- 11:16 首轮抽取新增表单的共享预览时，组件丢失 selectedDate 引用。输入即报错，恢复后重新实际输入，再打开找空档。320 宽跨年日期曾把「日」单独折行，已改窄屏显示月日数字。初次直接 tsc 另见运行中的 vinext 生成的 .next/types 与 Next 路由校验类型不匹配，type-first.log 保留首次诊断。最终在独立树停止 Vite 后按项目 typecheck 脚本重新生成类型。
- 11:17–11:21，`python -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v9/personal/daybook` 退出 0，daybook.log 计 85 行 PASS。包含四主题 320、375、390、812 横屏、1280 宽的访客和账号输入、原文与导出，预约时间修改、跨月、记录、保存失败、冲突、身份切换和重试。新选时面板另列。
- 11:24–11:25，`python -X utf8 scripts/verify-access-v7.py --base http://127.0.0.1:49421 --out outputs/v9/personal/access --cases guest files --widths 320 1440` 退出 0，access.log 及 access/results.json 16/16。访客备份、新旧 JSON、离开清空、登录标签、搜索、分页、单件下载、上传失败与成功和两位模拟成员切换。未访问真实账号。

## 首轮实际交付流程

- 新脚本固定合成的 2027-01-04 北京时间 09:07。首次在页面加载前固定浏览器时钟，服务端仍按当天渲染，水合报错。改在页面水合完成后为合成预约设定时钟。独立 Vite 冷启动曾超过 7 秒，首次载入使用标准 30 秒超时，保留后续点击与内容断言。见 smoke1.log、matrix.log。
- 11:30–11:33，`python -X utf8 scripts/verify-personal-live.py`。matrix-final.log 与 browser/ 记录第一轮 32/32。检查截图后调整展开清单的视口定位。手机 375 宽时下载按钮此前在底边、需要继续滚动。复验新增 99% 可见判定，同时核对读文件期间切号与取消。选时初始周末开关跟随实际用来推算的起始日。
- 11:30–11:31，`node --experimental-strip-types --test tests/personal-time.test.mjs tests/personal-files.test.mjs tests/calendar*.test.mjs tests/workspace-calendar.test.mjs lib/hub/server.test.mjs tests/identity-isolation.test.mjs tests/hub-session-proxy.test.mjs tests/backup-preview.test.mjs tests/portfolio*.test.mjs` 97/97。node-final.log 含纯规则、现有日历、身份、备份、作品集及 SQLite 内存服务端测试。两项时间窗均不包含命中的会议标题或备注；本地文件路径、重名、字节超限、取消及中断见 tests/personal-*.test.mjs。
- 11:34–11:35，`python -X utf8 scripts/verify-daybook.py http://127.0.0.1:49421 --out outputs/v9/personal/daybook-narrow --area layout --width 320` 退出 0。layout-reviewed.log 四主题 320 像素窄屏 8/8，新增输入下沿最深到 y=622，视口高 680。图见 daybook-narrow/。
- 11:35–11:36，`node node_modules/eslint/bin/eslint.js components/GuestFiles.tsx components/WorkspaceCalendar.tsx components/WorkspaceCalendarOpenings.tsx components/WorkspaceCalendarComposer.tsx components/WorkspaceFiles.tsx components/WorkspaceFilesArchive.ts components/WorkspaceFilesBundle.tsx lib/hub/calendar-openings.ts tests/personal-files.test.mjs tests/personal-time.test.mjs --max-warnings 0` 退出 0，lint-reviewed.log 为空。

## 定稿复核

- 11:34–11:37，`python -X utf8 scripts/verify-personal-live.py --out outputs/v9/personal/final` 退出 0。matrix-reviewed.log 32/32，经典、夜航、灵感轨道、暖居，各 320×680、375×812、390×844、1440×920 宽高，访客与模拟账号各一。final/ 留存 160 张截图、32 个 ICS 和 32 个 ZIP。复看四主题桌面和手机截图，展开清单后「下载 ZIP」按钮至少 99% 在视口内的自动判定通过。
- 合成会议在北京 2027-01-04 09:07。访客试排 09:00–10:00，成员另有 09:00–10:40，默认首项各为 10:00–11:00 与 10:45–11:45。模拟复制允许和拒绝后选中文字，没有访问系统剪贴板。核对选择、关闭保留原稿、单项 ICS 时间与隐私，未发出日历写请求。
- 访客断网 ZIP 核对重名、顺序编号和误选移除。模拟成员跨查询和分页勾选，文件下载前检查未读取内容。Python ZipFile.testzip 与逐份原始字节对照通过。模拟短文件、503、取消、身份切换中断、401，确认只发生预期的两份下载。
- 11:36，`python -X utf8 scripts/verify-access-v7.py --base http://127.0.0.1:49421 --out outputs/v9/personal/access-final --cases files --widths 320 1440` 退出 0，8/8，files-reviewed.log。
- 11:37，Node 用 8 份 4 MiB 合成数据达到上限，ZIP 33,555,254 字节复读通过，zip-32MiB.log。新增 1,000 组日程，对照每 15 分钟逐一检查的结果。按上述 Node 命令复跑 98/98，无跳过，见 node-reviewed.log。增补测试执行 `node node_modules/eslint/bin/eslint.js tests/personal-time.test.mjs --max-warnings 0` 退出 0，lint-test-final.log 为空。
- 11:38–11:39，停止本树 Vite 后运行 `pnpm typecheck`，Next 路由生成和 tsc 均退出 0，见 typecheck.log。

## 复核路径和边界

1. 个人管理中输入「明天 9 点到 10 点评审」，点「找空档」，对照忙闲时间条，选候选后复制邀请。清空后单选一段可下载 ICS，关闭后可继续编辑原稿。
2. 访客打开「文件与存档」选择两份同名文件，勾选「按顺序编号」，命名并下载 ZIP，解包核对内容。
3. 模拟成员从「我的文件」点「全选已显示」，搜索添加其他条目，展开底部清单，检查重名或移除项并下载 ZIP。

计算以本机持有的计划和已勾选试排为限，默认工作日未包含法定调休，未连接其他人的日历。ZIP 以 STORE 保留原内容与内嵌元数据，不加密。以上为本地 Chrome 和移动视口仿真，不含手机真机、系统日历导入、真实账号与云端、全仓生产构建、部署或用户手动验收。
