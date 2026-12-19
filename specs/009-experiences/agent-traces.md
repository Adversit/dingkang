# 009 · T55 Agent 运行复盘

北京时间 2026-12-19 22:58。衔接 [工具专项](tools.md)、[作品集](portfolio.md) 和[模块原始规格](../../docs/spec-plan-task/modules/agent-architecture-journey.md)。目标是让研发、模型测试和交付团队用一次真实的导出文件，找出哪段运行值得追查，比较另一轮观察，并带走可以转给同事的材料。项目和团队内部的名字留在本机。

## 现场与方案

第一轮核对 `lib/hub/{catalog,portfolio,module-navigation,launchpad}.ts`、主站入口及 `public/apps/agent-architecture-journey/{index.html,lab.js,lab.css,trace-model.js,lessons.js,handout.js}`。访客默认看到三条模拟场景，每条可逐步或自动运行，切换故障、选择修复、复测，下载 Markdown 轨迹和可选笔记的 HTML 讲义。模拟步骤有上下文和数据示例，没有采集时间。教材、示例代码和配套资源保留。

第二轮核对 `public/hub-storage.js`、`public/apps/hub-workbench-unified.css`、`lib/hub/{state-modules,storage-panel,server}.ts`、`app/api/hub/state/[moduleId]`，及 `tests/{tools-v7,personal-storage,storage-bridge,hub-spaces-v5,games-api}.test.mjs`、`scripts/verify-tools-v7.py`。原有 `dk_agent_lab_v3_state` 只保存教学状态、掌握情况和笔记。访客为页内内存，账号按现有身份和版本同步。离开前的笔记提醒、来回跳转、账号切换和埋点边界均维持。未发现分析文件需要的历史、后端或迁移入口。

将分析附加到教学长页会把两套数据混在一起。独立新站又增加返回和发现成本。选同一实验室的两个平级视图。默认仍为「模拟推演」，进入「运行复盘」即见真实格式的合成 A/B 演示和可操作的失败记录，切回不改变教学进度。显示一张时间线，右侧为当前记录，窄屏改为上下布局。无须先读文档或登录。

```text
Agent 架构实验室        模拟推演   运行复盘        返回
内置示例 / 本机文件     选择文件   添加对照   导出
A / B 及轨迹选择       首尾跨度   明确失败   观测差值
时间线    全部 / 失败与线索      选中项的证据与父子关系
            A/B 同名操作的耗时与次数变化
```

## 来源与取舍

- [OpenTelemetry OTLP JSON](https://opentelemetry.io/docs/specs/otlp/#json-protobuf-encoding)、[官方 trace.proto](https://github.com/open-telemetry/opentelemetry-proto/blob/main/opentelemetry/proto/trace/v1/trace.proto)、[官方示例](https://github.com/open-telemetry/opentelemetry-proto/blob/main/examples/trace.json) 定义层次、十六进制 ID、时间和整数枚举。[File Exporter](https://opentelemetry.io/docs/specs/otel/protocol/file-exporter/#json-lines-file) 支持逐行 JSON。接受其中用于分析的 trace 子集，不宣称兼容任意日志或全部供应商方言。
- [错误记录](https://opentelemetry.io/docs/specs/semconv/general/recording-errors/) 和 [异常事件](https://opentelemetry.io/docs/specs/semconv/exceptions/exceptions-spans/) 区分已处理的异常与操作结果。依据 [GenAI 属性定义](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/model/gen-ai/spans.yaml) 和 [工具执行](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/execute-tool.md) 读取少数固定操作类型和上报的 token 数。语义约定仍可能演进。
- 参考 [OpenTelemetry 敏感数据处理](https://opentelemetry.io/docs/security/handling-sensitive-data/)，限定收集和输出字段。OTLP 请求、推理内容、事件正文和异常栈可能含敏感数据。默认位置标签使用编号。站点已加载的账号/笔记请求与分析分离，无新网络分析或外部模型调用。

## 文件与状态契约

- 原生目录 `public/apps/agent-architecture-journey/`。修改 `index.html` 与 `lab.js` 添加两视图及暂停，保留原选择器、存储初始化顺序和导出。新增 `trace-reader.js`（校验、归并、计算）、`trace-worker.js`（隔离解码）、`trace-example.js`（原创模拟 OTLP）、`trace-report.js`（白名单复盘及两种文件）、`trace-review.js` 与 `trace-review.css`（界面）。新增 `tests/agent-traces*.test.mjs`、`scripts/verify-agent-traces.py` 和 [实测记录](agent-traces-test.md)。主控负责目录与作品集，不改共享 API 或安装依赖。
- 唯一分析状态是本页选择的轨迹和规范化的 Span 列表。每批可选 1–2 个文件，每文件最大 4 MiB、5,000 个 Span、100 条轨迹。支持同一批内切换轨迹和增添对照，同一份多轨迹文件也能比较。一次导入原子替换。新导入、清空或离开销毁旧 Worker，迟到消息不能恢复旧状态。文件选择值即时清空，允许重选。切回教学暂停推演且关掉本机名称显示，离页移除本机数据。旧笔记的离开警告独立。清空后可以再次看示例。
- 输入是 UTF-8 `.json`、`.jsonl`、`.ndjson` 的 OTLP 对象 `resourceSpans[] → scopeSpans[] → spans[]`，或本站本版本原样导出的 `.md` 模拟轨迹。JSONL 每行一个请求。每份最多 48 层 JSON 嵌套、250,000 个逗号与开括号，服务名和操作名各限 512 个 UTF-16 码元。同一文件按 traceId 合并多个资源、scope 或行中的同一条轨迹。ID 以 32/16 位非零十六进制小写匹配，父级缺省或空串为根。时间戳按无符号 64 位十进制读取，数字精度不足时用原始 JSON 数字串，旧浏览器提示改用字符串。计算使用 BigInt，先做差再排版。旧 Markdown 核实教学模板，忽略所有笔记，回放模拟顺序，明确没有计时。禁止样例与外部轨迹误拼、模拟时间与实测时间混比。
- 导入 Worker 只回传必要结构。忽略无关字段，不执行、不拼接到 HTML。名称与操作比对键只在本机内存，关闭显示时不进入 DOM。用户主动开启才可查看本机名称，明确提示风险。日志、页面地址、浏览器持久存储、剪贴板、账号笔记及报告均不自动写入这些信息。文件名、账号、提示词、自由文本、错误原文、载荷、原始标识、绝对时间与 URL 都不传入报告。脱敏交付为独立无脚本的可打印 HTML 与 Markdown。允许固定词表、编号、父级序号、相对计时、聚合数量和数值证据，保留样例标签、方法与局限。两种报告共用同一份受限数据。
- 无需移除旧存储字段。移除关于入口只可模拟的限制。不依赖日志正文建立父子关系，不把本机输入注入旧 Markdown 讲义或复用教学的下载文件名。

## 计算和异常

- 每条轨迹按开始到结束的全体边界报告观测窗口，同时给出各 Span 的起止偏移与耗时。直接子项先裁到父区间，再按并集扣除，得到“子项未覆盖”时间，重叠段只算一次。缺父级单独展示，子项越界标记。该时长不能用于认定 CPU、自身计算或等待原因。时间跨度为上报样本边界，缺失和分布式时钟偏差都会影响解读。
- 明确失败为 `status.code=2`，1 表示显式 OK，缺省或 0 为未设置。异常事件、error.type 出现和 HTTP 4xx/5xx 单列为线索，不替未设置状态下结论。优先显示结束最早的失败或线索。输入、输出 token 按单项实际报告显示，不估费用或重复叠加。没有证据时不归因。
- A/B 用 B 减 A。按相同服务名与操作名建立本机可解释的对应关系，双方均缺服务名时按操作名，无操作名时独立列出，同名重复操作分别列次数和平均耗时，单侧记录标明新增或缺少。整轮耗时使用观测跨度。保留复核建议与采样缺口。表格按批次显示，限制一次创建的 DOM。
- 对空文件、错误编码、未知形状、格式破损、深层嵌套、无效 ID、重复 Span、循环引用、负耗时、超限文件和 Worker 失败给出不含原文的改正建议，保留上一份可用结果。无法启动分析时示例和原教学仍可使用。只处理本地文件，不跟随其中的链接。支持撤销读取和主动清空。
- 真实数据只用公开规范与本地构造材料测，禁止读取私人记录、真实账号或生产数据库。

## 验收

- [x] AT1 真实 OTLP 结构、多资源与多行归并、多轨迹、乱序、同名重复、极短与重叠区间、缺父级、越界和自环校验。无时序的旧 Markdown 给出五个步骤且不泄露笔记。
- [x] AT2 A/B 差值、单侧分组、状态与线索独立、回到父项、失败筛选、较大数据分批展示。示例与本机数据身份明确，观测时长与推断边界在屏幕和报告内可读。
- [x] AT3 实际导入、切换、清空、撤销与恢复。恶意输入不能执行脚本或发起外部请求。验读下载的 HTML 和 Markdown，注入标记、载荷、绝对时间与笔记均不出现。验证 HTML 离线可读。
- [x] AT4 Chrome 320、390、桌面及宿主 iframe 交互，验证键盘、减少动效、原三条教学流程、笔记保存和旧课堂导出。用隔离夹具检查文件内容未进入请求和存储。运行相关 Node 测试与 ESLint，生产、实机及用户验收分开记录。

### 23:15 易用性复核

- [x] AT5 进入新视图、重新选择文件后标题和文件操作应完整可见，避免滚动锚点把按钮推到宿主菜单下。A/B 表内可用次数与均值直接回到对应轮次的记录，同名多次时优先失败，随后线索，再选耗时最长的记录。
- [x] AT6 独立 HTML 加入各侧可打印的相对时间条。A/B 共用从零到最大跨度的刻度。按树顺序保留前 12 项和优先核查项，明确总数及完整明细的位置。轨迹很短、零时长、教学无计时时显示真实边界。用 Chrome 离线和打印样式检查图表及数值，确认不引入脚本或外链。

完成标记对应本地专项。操作与报告的验证范围、样例和待验项见[实测记录](agent-traces-test.md)。
