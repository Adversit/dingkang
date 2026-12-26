# 011 · Agent 架构实验室

2026-12-26 北京时间，承接 010 US3、US4 与 011 plan。共享树 codex/v7-games。以 work/v9/lab 隔离 Spec Kit 指针，check-prerequisites.ps1 -Json 返回 specs/011-workspace-live，保留根指针。

## 体验与边界

同一次约会，四个结果同时出现。点忙闲格可让一个建议变成冲突。点工具开关让程序查询本页的忙闲表，点记忆开关让程序取回本页的上次偏好。比逐页播放更方便逐项比较。桌面左侧改条件，右侧核对四种结果及下载。手机紧凑纵排，两侧内容顺序不变。默认明天、30 分钟、09 点与 15 点忙、偏好 15 点。无工具猜 09 点，仅记忆猜 15 点，仅工具查到 10 点，两者都开查到 16 点。所有候选按整点、同距取较晚，未查建议由实验台独立比对。用户可修改主题和日期，下载本地日历草稿与四组实验记录。页面明确为规则模拟，无模型、真实日历查询或邀请。

参考 [Anthropic 的增强型模型](https://www.anthropic.com/research/building-effective-agents) 将工具和记忆拆为独立输入，参考 [LangChain 的记忆说明](https://docs.langchain.com/oss/python/concepts/memory) 用此前偏好演示记忆读取。交互、界面、文案和算法独立实现。日历按 [RFC 5545](https://www.rfc-editor.org/info/rfc5545) 使用浮动本地时间、UTF-8 折行和转义。

## 接口与联动

- 入口 catalog、portfolio、module-navigation 至 index.html。保留 hub:return、教材深链、HubStorage 和 dk_agent_lab_v3_state。首屏由新对照台接管，删除默认直入推演和二元切页逻辑，trace-review.js 统一三视图切换，离开推演停播，离开复盘终止解析并隐藏名称。保留原笔记、冲突、访客离开提醒、故障练习、讲义及本机轨迹分析。
- public/apps/agent-architecture-journey/ 下 index.html、meeting.css、meeting.js、schedule.js、lab.js、trace-review.js。表单控件是当前页面唯一输入源。标题、日期 YYYY-MM-DD、分钟、已占整点集合、偏好整点和两个布尔开关 → 四组建议、冲突与选择依据 → 本地 Blob 下载 ICS 和文本。内存状态随页面销毁，无新存档、日志、服务端、迁移或跨窗口协议。复用下载函数，旧文件名不变。
- 表单不等待存档。空白标题、缺失或过去日期禁止生成日历，明示修正方法。全忙或未查无法导出日历，可下载实验记录。重选立即重算。导出排除笔记、导入轨迹和身份，Windows 下固定安全文件名。无后台计时。回退同步撤销上述新增及接线。

## 清单与验收

- [x] AC1 新 tests/v9-lab*.test.mjs 验证四组合、偏好变化、无空与冲突。
- [x] AC2 验证日历时间、输入边界、中文、特殊字符、折行及记录一致性。
- [x] AC3 共享预览 1440 与 390 真实点击或触摸，核对首屏、切换、编辑、错误恢复和两项下载，截图存 outputs/v9/lab。
- [x] AC4 回到原教学与复盘再返回，核对状态、原相关 Node 回归及 UTF-8。账号、构建、发布与用户实机验收由主控另记。

## 本地验证记录

2026-12-26 北京时间 11:20–11:22，Windows、Node 22.14.0，共享开发工作区。测试日志与临时脚本在 work/v9/lab/。独立模块地址为 http://127.0.0.1:49411/apps/agent-architecture-journey/index.html 。

- AC1、AC2、AC4。执行 `node --experimental-strip-types --test tests/v9-lab-meeting.test.mjs tests/agent-traces.test.mjs tests/personal-storage.test.mjs tests/storage-bridge.test.mjs`，target.log 59/59 通过。新增 5 项，遍历 256 种忙闲 × 8 个偏好，覆盖错日、跨年、闰日、空主题、未查、全忙、中文与表情按字节折行、日历字段注入和记录隐私。
- 扩展回归。首次普通 node --test 无法加载 .ts。上述带参数命令追加 tests/tools-v7.test.mjs 与 tests/hub-spaces-v5.test.mjs，node-final.log 83/86，失败为小说访客与成员缺 canUndoTrial、地图入口 sandbox 得到 null。并行工作区出现 canUndoTrial 定义后以同参数单跑两个追加文件，shared.log 26/27，小说两项恢复，地图 tests/hub-spaces-v5.test.mjs:130 仍失败。未修改这两个模块。
- AC3、AC4。执行 `python -X utf8 work/v9/lab/browser.py`，Playwright 驱动 Chrome 159.0.8154.113，匿名会话响应由脚本模拟，减少动态效果，390×844 触摸模拟、1440×900 鼠标均通过。初始两种能力推荐 16 点，关工具撞期 15 点，再关记忆回到 09 点，单开工具到 10 点。点击行、全忙、恢复、空标题、空日期、过去日期、改偏好与忙闲均符合预期。切到模拟推演写测试笔记、自动播放，进入运行复盘后已暂停，示例 Markdown 不含笔记，回到推演导出含笔记。切回对照保留标题、推荐时间。断网下载并读取两份文件，日历为 2034-03-05 当地 10 点至 10 点半，长标题转义和对照结论一致，均无笔记。两个尺寸无横向滚动、无页面异常。截图见 outputs/v9/lab/ 下 390-start.png、390-conflict.png、1440-start.png、1440-conflict.png。
- git diff --check 及本次源码和规格 UTF-8 回读。未验真实手机、外部日历客户端导入、账号和主站主题集成。未运行全量构建、提交或发布，等待主控集成与用户验收。
