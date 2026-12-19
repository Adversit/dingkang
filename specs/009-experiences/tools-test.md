# 六工具验证记录 · 009

记录时间为北京时间，2026-12-19。测试工作树 `codex/v7-tools`，基础提交 `97af18d`。本页按验证范围分别记录，实机、用户人工确认与线上平台另由集成线记录。

## 开发中观察

- 20:42 本机 Next 开发服务器遇到跨盘依赖 junction，Webpack 将 `G:/` 前缀解释成当前目录相对路径，页面返回 500。已停止该进程，使用仓库 Vite 配置，端口 5174，隔离缓存 `.sites-runtime/v7-tools/node_modules/.vite`。未变更共享依赖或构建配置。
- 20:43 Playwright CLI 在研发台访客界面点击「填入示例」，截图 `outputs/v7/tools/evopm-first.png`。请求工作区返回预期 401。
- 20:44 初版 `node --test tests/novel-v4-save-recovery.test.mjs` 8/8 通过，覆盖原生章节保存恢复。
- 20:46–20:49 Python Playwright 临时脚本通过 `/?app=...` 分别打开研发台、小说、知流，1280×810、390×844、320×680 的 iframe 文档宽度均等于视口宽度。截图在此工作树 `outputs/v7/tools/draft-{0,1,2}-{1280,390,320}.png`。检查发现小说入口由模块负责返回导航，已补入模块菜单，待后续交互复验。
- 20:49 三工具版本 `pnpm typecheck` 退出码 0。后续最终版本须重跑。

- 20:53–21:02 同一浏览器流程检查知证、晚灯、架构实验室，1280×810、390×844、320×680 的 iframe 文档均无横向溢出，初版截图 `outputs/v7/tools/draft-{3,4,5}-{1280,390,320}.png`。知证证据数组的可空类型阻止初次全工具类型检查，显式过滤 undefined 后 `pnpm typecheck` 和新增源码 ESLint 退出码 0。
- 21:03 首次 `node --experimental-strip-types --test tests/tools-v7.test.mjs` 10/10 通过。覆盖简报分类、选稿去重与来源、文件版本引用、故障分支与跨模块笔记导出、小说 401/403/503 与离开提示。测试中的访客身份来自 session 响应的 `authenticated:false`。
- 21:05 `python -X utf8 scripts/verify-tools-v7.py --width 390` 六个入口均通过。真实主站 iframe，访客输入 → 在四个主题间切换 → 取消离开 → 带走成果 → 回到工作空间。未观察到 API 写请求、模型请求或临时正文落入浏览器持久存储。初次截图在 `outputs/v7/tools/guest-<模块标识>-390.png`。晚灯验证调暗灯光，小说复验菜单、阅读视图与 TXT/MD，知证复验 PDF 打开路径，实验室复验故障分支及自动播放、暂停。

### 21:10 北京时间 · 合成账号分支检查

- 通过独立 Chrome 会话，以相同路径的 API 固定样本拦截公开请求，未连接真实账号、远端存储、模型或支付。初跑研发台报告未匹配的全局反馈会话读取，已加入独立的模拟响应，后续仍对任何未声明 API 报错。
- `python -X utf8 scripts/verify-tools-v7.py --role ROLE --width 390`，ROLE 逐个使用 owner、member、empty、offline、paused、retry。首轮 24 个场景通过。覆盖当前项目文档过滤、小说专注和导出、知流选编与保存冲突保留、知证更换条目与摘要、晚灯手账权限和失败重试、架构笔记带版本写入。以上为合成账号的页面交互与网络契约验证。
- 首轮截图检查发现晚灯独立打开时偏好存档面板顶在正文前，手机标题与面板重叠。调整为优先显示日记正文，独立面板在下方，待下一轮复核。接下来验证交付报告和各尺寸。

### 21:20 北京时间 · 专业交付报告初版

- `python -X utf8 scripts/verify-tools-v7.py --role guest` 与 `--role owner`，真实 Chrome 1280×810、390×844、320×680，分别完成 18/18 和 18/18。访客走主页 iframe 与实际只读 API，owner 走独立原生页面和模拟请求。合成数据没有写入真实账号。晚灯原生独立页已先显示手账，手机与桌面截图均已生成。
- 两套角色覆盖四类 HTML 下载，浏览器离线上下文重新打开文件、检查正文和链接、无主动内容与外部请求、屏幕和打印媒体下无文档级横向溢出。研发台未勾选行不进报告，原生账号只附勾选反馈，切项目清空勾选。知流调整顺序、改摘要和链接保留通过。知证下载原页、出处、批注、两段自有材料与示例隔离通过。实验室正常、模拟故障、答错、答对、应用修复路径与讲义默认隐藏个人笔记通过。
- 证据在 `outputs/v7/tools/{guest,owner}-<模块标识>-<宽度>[-report].png` 及同名报告 HTML，额外有 `-exercise`、`-pasted-report`、`-personal-report`、`-docs`、`-reading`、`-journal` 等场景。截图是桌面浏览器模拟触屏视口，实体手机、账号后端、打印机和真人验收仍需单独确认。
- 下一轮针对原生工作台默认内容、空态、窄屏和操作文案继续复查，再重跑受影响的测试与记录。

### 21:39 北京时间 · 原生子页和公开资料复验

- 21:23 在模拟已有原生反馈、无技术方案时，检查因画布出现“82 单测”与虚构已批准方案而失败。按真实关联重建画布，修正任务输出模板中的转义后 `pnpm typecheck` 通过。21:26 研发台 1280、390、320 全部显示两条真实节点，切项清选、把握度从 72% 到 0%、保留原证据及保存 409 冲突后保留表单均通过。
- 21:31 重新打开研究页，模拟账号选中文献宽度、无模型时操作禁用、全不选禁用、只选一篇生成初稿分别通过。21:38 访客小说重复段、待补记录、中文符号在原文定位及已有章节阅读视图回归通过。
- 21:36 生成两份独立原创 PDF 设计说明，文本使用本机已有 Noto Sans SC 字形子集，原始字体元数据注明 SIL OFL 1.1。约 46 KB 与 43 KB，SHA-256、文件名及摘录详见 `modules/zhizheng-research/lib/reading-notes.json`。逐文档检查两页及第二页完整引文，另从 390px 实际访客页逐个打开 PDF 原页、读取文本层核对原文。证据 `guest-zhizheng-research-390-source-{offline,collaboration}.png`。
- 21:38 再次 `pnpm typecheck` 通过。Node 22 使用 `--experimental-strip-types --test --test-concurrency=3`，选取 `tests/{tools-v7,novel-*,storage-bridge,storage-panel,workspace-auth,personal-storage,hub-spaces-v5}.test.mjs`，418/418 通过、跳过 0，日志 `outputs/v7/tools/node-suite.log`。原生小说三个尺寸再验通过。

### 21:43–21:44 北京时间 · 首轮交付检查

- 知流使用原生 `date`、`event_ids` 和 Markdown 首标题，替换原页面读取的空字段。新增“链接紧跟全角分隔符与摘要”的用例首跑复现 URL 吞掉摘要，修正切分后专项 17/17、上述 Node 集合 419/419，失败及跳过 0。
- 最终 `pnpm typecheck` 通过。对 22 份变更或新增的 JS、TS、TSX、MJS 文件，用仓库 ESLint 配置按文件、规则和消息与 HEAD 对照，新增诊断 0，原有诊断从 69 项降至 59 项。存量文件仍有诊断，详见 `outputs/v7/tools/diagnostics.json`。
- `python -X utf8 scripts/verify-tools-v7.py --role guest` 与 `--role owner`，访客 18/18、模拟原生账号 18/18。修正 URL 后再次 `--role guest --module 2`，知流三种视口通过。另用 Playwright 检查 390px 访客首屏六个文档的可见文本节点，无小于 14px 的文字。
- 21:45 北京时间，继续分角色执行同脚本，不带 `--width`。member 18/18、empty 12/12、offline 18/18、paused 3/3、retry 3/3。计入访客和模拟原生账号共 90 个“身份或状态 × 工具 × 视口”组合。offline 场景注入服务不可用响应，paused 与 retry 独立验证晚灯停存、失败重试，其他工具按各自权限运行。
- 供集成复查的入口截图包括 `guest-zhizheng-research-1280.png`、`guest-zhizheng-research-390-source-offline.png`、`owner-zhiliu-radar-390.png`、`owner-wandeng-evening-390.png` 和 `owner-novel-studio-1280.png`，均在本工作树 `outputs/v7/tools/`，不随源代码发布。
- 交接范围为本工作树源代码、两份原创样本文档、专项测试与 Spec Kit 说明。未连接付费模型、未写入真实账号、未运行生产部署。实体设备、真实用户审阅、客户交付及生产环境验收留待后续记录。
