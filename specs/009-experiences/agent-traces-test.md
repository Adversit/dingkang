# T55 · Agent 运行复盘验收

[验收条目及输入输出边界](agent-traces.md)。2026-12-19 22:58 北京时间，准备使用合成轨迹、独立访客与账号夹具，本轮不接触真实用户数据。

## 北京时间 23:12 初次专项

- `node --test tests/agent-traces.test.mjs` 10/10 通过，覆盖 30 个历史 Markdown 组合、5,000 层树、超限输入、精度、归并、父子越界、失败与线索、对照、导出和敏感标记。
- `pnpm exec eslint public/apps/agent-architecture-journey/trace-*.js public/apps/agent-architecture-journey/lab.js tests/agent-traces.test.mjs` 退出 0，无诊断。
- `python -X utf8 scripts/verify-tools-v7.py http://127.0.0.1:5173 --module 5 --role owner` 的模拟账号 1280、390、320 三个视口均通过。原有阅读笔记载入、讲义排除私有笔记、以版本 7 保存已验。未访问真实账号。
- 本轮脚本基于本地 5173 和测试夹具。导入与隐私端到端验收另列。

## 北京时间 23:12 独立格式抽检

通过 Chrome 的本机文件输入载入 [OpenTelemetry 官方 trace.json 示例](https://github.com/open-telemetry/opentelemetry-proto/blob/main/examples/trace.json)，使用公开的原始 JSON 内容，不引入第三方文件。识别服务端 Span 1 个、观测 1 s、状态未设置、失败 0、缺父项 1，符合该示例父 Span 未包含在同一文件的结构。

## 北京时间 23:15 Chrome 首轮

- `python -X utf8 scripts/verify-agent-traces.py` 本机 Chrome 159.0.8154.112 退出 0。首轮夹具把 Worker 构造器作为 evaluate 返回值，已调整为不返回构造器的显式代码块，再跑完成。主站内嵌 1320、390、320、模拟笔记、触摸、单页切换、本机两份 5,000 项导入、跨页、取消与异常、离线报告均检查。
- 复查图片发现内嵌手机切换视图后浏览器锚点有 55 px 偏移，部分偏移位置下宿主菜单遮挡选择按钮。下轮增补回到首屏的断言。

## 北京时间 23:19 本地交接版

| 验收项 | 检查与产物 | 结果 |
| --- | --- | --- |
| AT1 / AT2 | `node --experimental-strip-types --test tests/agent-traces.test.mjs tests/tools-v7.test.mjs tests/storage-bridge.test.mjs` | Node 22.14.0 共 66/66 通过，其中专项 11 项。直接使用 `node --test` 可跑专项，引入旧工具的 TypeScript 文件须启用上述参数。 |
| AT3 | `python -X utf8 scripts/verify-agent-traces.py` | 退出 0。文件选择器导入 JSON、JSONL、NDJSON、课堂 Markdown。支持同文件选两条、添加第二份、换轨迹及取消。原始名称只经勾选以纯文本出现，切视图后消失。载荷含可疑图片标签、异常属性和 URL，未执行、未请求。账号笔记写入只含五个原字段。 |
| AT3 / AT4 | 同一 Chrome 159.0.8154.112 实例的隔离上下文 | 两份 5,000 项并行选入，列表与对照各渲染 24 项，翻页、筛至第 5,000 项。空文件、无效 UTF-8、深层结构、错误形状、第二份失败、超过 4 MiB、5,001 项、选三份、取消、Worker 禁用、再次选择、离页清空均覆盖。错误保留旧结果。 |
| AT4 | 主站 1320×900、390×844、320×680，触屏模拟、键盘、减少动效 | 三个原教学场景成功引入故障并修复。教学笔记、讲义、切页时暂停、复盘切换正常。390 下依次切换经典、夜港、动感、暖居，保留当前导入和失败详情。登录账号和访客会话均由脚本拦截夹具提供。 |
| AT4 | `python -X utf8 scripts/verify-tools-v7.py http://127.0.0.1:5173 --module 5 --role owner` | 1280/390/320 三项通过。原笔记的载入与版本控制保持。 |
| AT5 | 宿主三个宽度下检查初始及导入后的 scrollY，实际点击比较表两列 | 均为 0，已复看首屏截图。分别回到 HTTP 200 和 HTTP 503 的同名记录。 |
| AT6 | 下载的 HTML、Markdown 和 Chrome 离线文件重开 | 两个格式均未出现敏感标记、源文件名、ID、绝对时间、标签、URL 或笔记。HTML 无脚本、表单或外链。两条时间线共用刻度，测试对照两轮总长比例与实测条宽比例相差低于 0.002。320 宽无页面横溢。打印样式复查为黑字白底。 |
| 静态 | `pnpm exec eslint public/apps/agent-architecture-journey/trace-*.js public/apps/agent-architecture-journey/lab.js tests/agent-traces.test.mjs` | 退出 0，无诊断。 |

### 复核入口

- 复跑需本地 5173 或向脚本传入其他本机开发地址、Chrome 与 Python Playwright。浏览器脚本将夹具输出放入已忽略的 `work/v7/agent-traces/`，不提交截图或下载件。
- 主站打开 `/?app=agent-architecture-journey&style=classic`，按「运行复盘」。选择 A / B 或表内对应单元格，筛查失败，回到父项。下载示例 HTML，检查 1.81 s、1.23 s、差 −580 ms 以及明确的合成示例标识。
- `example-review.html` 和 `example-report.png` 是合成示例实际下载和离线截图。另有输入带敏感标记的测试数据后下载的 `team-review.html`、`team-review.md`、`offline-report.png`、`print-style.png`，以及 `sample-{1320,390,320}.png`、`local-{1320,390,320}.png`、`large.png`。这些文件只含测试夹具。
- 目前验证的是本机 Chrome 和合成或公开数据。真实手机与其他浏览器、生产托管、用户手动验收及商业合规审阅待验。报告会保留相对耗时、拓扑、HTTP 状态与 token 数量，转交前仍需按团队保密规则复核。
