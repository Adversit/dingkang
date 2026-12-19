# 工作空间日历 · 009 验证

对应 [日历专项](daybook.md)。时间均为 2026-12-19 北京时间。

- 21:57 在 5173 站点使用隔离 Chrome 与模拟接口重现跨天多事项提示，截图及首轮限制见专项规格。
- 22:02–22:03 先编写新增单元测试，首次运行缺少 calendar-file.ts。完成初版识别、重复候选和导出后执行 `node --experimental-strip-types --test tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/workspace-calendar.test.mjs`，20/20 通过、跳过 0。覆盖原版 12 项以及新增跨年批次、时段、行号、连续安排、重复、歧义、长度和 iCalendar 格式 8 项。
- 22:06 个人管理上栏由主控独立调整，最终坐标以更新后的界面为准。账户和写入始终使用合成数据。

- 22:12 个人管理新版上栏与日历首屏组合检查。Chrome 375 和 390 宽，在四个主题、访客和模拟登录分支，录入框初始 y=528–560，框高约 45，位于 812 和 844 高度以内。320 宽 y=525–560，输入框高约 70。另测 1280 桌面，合计 32 组均无页面横向滚动，三件事可见预览。截图 `outputs/v7/daybook/peek-<登录布尔值>-<主题>-<宽度>[-filled].png`。首轮存在轨道手机日期过窄、空输入示例容易被误认成实填，调整后需复核。

- 22:14–22:18 将空框提示改为短示例，扩大触控区。20 项组合测试增加日期后停顿的分句回归，现 21/21。初次运行 `python -X utf8 scripts/verify-daybook.py --area boundaries`，503 读取期间禁写与重读、访客和登录会话换肤/搜索/空间往返、首次提交未返回时切换登录身份四组通过。旧请求延迟到新账号后返回，未带入旧日程，写入版本由 3 切到新账号的 7。
- 首次运行 `--area interruptions` 在 409 后重读剩余列表发现日期被当作手动选择，整段回落为单项。将重审草稿基准恢复为当前选择日，保留原行的绝对日期，再跑五组全部通过。模拟第 2 项 503 时版本序列为 3、4、4、5，模拟版本冲突后重新应用为 3、4、6、7，丢失已成功响应后重试并核对为 3、4、4、5、5。三种情况均各有三条最终记录，重试保持 ID 和原内容。另一组检查重新核对剩余两项，普通单条检查草稿变更使旧重试失效。
- 首轮全尺寸检查发现轨道横屏箭头用字号零隐藏可视文字，改成独立标签显隐。手动编辑首轮脚本按隐式标签定位下拉与带正文的输入框失败，改为核对浏览器中的角色和完整控件名。待最终复查。

## 22:23–22:25 本地完整回归

- 在本机开发站 5173 运行 `python -X utf8 scripts/verify-daybook.py --area layout`。四主题 × 320×680、375×812、390×844、812×375、1280×844 × 访客和合成登录身份，共 40 组均完成。每组检查初始视口能直接输入、无横向越界、浏览器实时文字可读、三项预览、跳回原句、取消一项、下载恰好两条日程、切日和上下月。访客没有读取日历、没有写请求。375 和 390 宽初始输入位置分别为经典 y=535–537、夜航 528–530、轨道 543–545、暖居 403–405，输入高度 76。812 横屏最下缘为 y=371。
- `--area flow` 通过，含一句话、手填备注状态、记录、历史搜索和改删。 `--area interruptions` 六组通过，本轮加入“已写入但响应丢失，用户选择修改剩余项”的分支。先核对服务器新快照，已有项默认取消勾选，新选项取得独立 ID，最终三项标题均保留。 `--area boundaries` 七组通过，含 320 暖居主站会话未指定入口、owner、chatgpt 三种访客显示，对应“登录工作空间”“站主登录”“使用 ChatGPT 登录”，均未发起账号操作。
- 证据在 `outputs/v7/daybook/<guest|member>-<主题>-<宽度>[-preview].png`、`guest-cozy-320-login-*.png` 和失败分支截图。已复看 390 经典多件预览、轨道一周、暖居登录和 1280 夜航的实际页面图像。
- `pnpm exec tsc --noEmit --incremental false --pretty false` 和 ESLint 日历相关 TypeScript、TSX 与新增 Node 测试均退出 0。扩大 Node 回归时 35 项通过，共享文件 `lib/hub/server.test.mjs:222` 存在进行中的语法错误，已知会该文件负责者，待其完成后再跑。

## 22:26–22:29 追加复查

- 补写输入和异常回归后，重现三处问题。先按当前年份校验导致下一年闰日被拒，口述“明天送审，周末出差，后天寄出”把中间片段并入首项，写入失败再遇读取失败时恢复重读会使原操作的重试按钮消失。现已按目标年份校验，周末等歧义另列并可去掉，重读与写入失败分别维护，按同一账户刷新冲突的新版本。重新运行 40 组布局及三个交互区域通过。新增场景包含记录跨月改期保留 ID 和备注、读写连续故障重试保持同一请求、同账号刷新后的 409 选择、用主站的 `X-Workspace-Login` 响应头区分登录入口。同账号重连后版本序列为 3、9、10、11。
- 背景同事修复共享测试文件后运行 `node --experimental-strip-types --test tests/calendar-daybook.test.mjs tests/calendar-intent.test.mjs tests/workspace-calendar.test.mjs tests/backup-preview.test.mjs tests/hub-session-proxy.test.mjs lib/hub/server.test.mjs`，54/54 通过，跳过 0。含内存数据库日历版本写入与兼容性检测。重跑 TypeScript、ESLint，退出 0。
- 在 320×680 四主题上各加测无空格的 120 字符标题和 1,000 字符备注，完成批次、编辑、展开，未检出页面水平溢出。临时证据 `member-*-320-long-{input,title,note}.png`。重看中断截图，已写入和已完成现在分别用状态字和删除线呈现。

## 22:30–22:32 定稿

- 首次在模拟写入和重读都失败时检查可用操作，缺少停止入口。为暂停的批次增加明确确认，拒绝确认保留草稿和离开保护。同意后停止后续操作，保留首条已保存内容。可下载两条待处理项，重新读取成功前仍禁止写入。两个 PATCH 的版本为 3、4，停止过程中无第三次写入。
- 最终分别执行 `python -X utf8 scripts/verify-daybook.py --area layout`、`--area flow`、`--area interruptions`、`--area boundaries`。40 组视口、1 组完整工作流（含 10 次合成写入）、8 组中断、8 组入口与身份检查均通过。补充一次内存 TypeScript 转译与 React 组件服务端渲染，访客未传登录标签显示默认值、传入时覆盖、登录账号不显示登录按钮。
- 定稿代码执行上节 6 个测试文件的 Node 命令，54/54 通过，跳过 0。 `pnpm exec tsc --noEmit --incremental false --pretty false` 通过。 `pnpm exec eslint lib/hub/calendar-intent.ts lib/hub/calendar-file.ts lib/hub/use-workspace-calendar.ts components/WorkspaceCalendar.tsx components/WorkspaceCalendarComposer.tsx tests/calendar-daybook.test.mjs` 通过。
- 范围为实际本机 Chrome、模拟触控视口和合成服务响应，未接触真实账号或发出真实写入。日历文件已验文件名、内容、字节折行与排除项。外部日历应用导入、物理手机、生产环境、用户代码 review 与手动验收待确认。未执行提交或部署。
