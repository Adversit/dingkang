# 011 · 丁康作品集与项目详情

## 目标与取舍

访客在原展品动手，向下即可查看技术决策和输入如何改变成品。把能力写进能亲手验证的项目。沿用四个作品的主操作与独立下载件。新增详情常显，避免必须打开产品方案或填写表单才了解实现。经典按技术档案左右对照，夜航以横幅和暗色放映台呈现，灵感轨道用网格仪表，暖居用带边注的纸页。手机优先显示成品控件。

## 两轮核查和接口

1. app/page.tsx → HubLaunchpad → Portfolio → 四个 Presentation 与 WorkPreview。作品、外观、返回沿用页面，lib/hub/portfolio.ts 持有作品能力、设计取舍、固定网址。PreviewSession 持有试用状态，切作品及换肤复用，身份变化重置。详情读取相同的八拍、笔记、跨月结果。八拍编辑回写同一 Lens，保留原下载、音乐瓷、机芯参数格式。
2. 检查 WorkBrief、product-sheet、Takeaway、takeaways、route-book、原试用脚本与测试。只读同源公开 roads.json，按节点与边画路网，按 route 顺序定位，显示对应 OSM 节点。数据依据为 public/apps/xilizhuang-koutou/data/SOURCES.txt。两个新窗口只用固定 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox 或 map=flight，不传当前查询或来源。保留骑行、route、compare、村庄和原 KML。无服务器、持久化、历史、迁移、日志或导出格式改动。

## 实施清单

- [x] lib/hub/portfolio.ts 补能力与决策。components/portfolio/Portfolio.tsx 接详情，新增局部组件及 CSS。导出 WorkPreview 的跨月样例供两处共用。保留原方案生成。
- [x] 万花琴可直接改八拍并送往机芯。知证切换原文联动审阅意见。Agent 的漏写与恢复对应同一合成日历。路网切换节点时可核对出处。无录音、登录或外部服务依赖。
- [x] 空路线、请求失败或节点缺失时显示重试，仍可打开入口和来源。离开取消请求，后返回的旧结果不得覆盖新组件。禁用期不触发新操作。
- [x] tests/v9-portfolio*.test.mjs 及既有专项 Node。用 scripts/verify-portfolio-route.py 的本机匿名隔离策略在 1440×900 和 390×844 操作四主题，核对交互与截图、旧入口、失败恢复、成品。证据放 outputs/v9/portfolio。主控负责全局构建、外部集成与发布。

## 验收记录

2026-12-26 北京时间 11:20–11:28。Windows、Node 22.14.0、Chrome 159.0.8154.113。预览 http://127.0.0.1:49411 ，用既有脚本的匿名模拟响应和外网拦截，禁用麦克风。以下临时脚本在 `work/v9/portfolio/`，证据在 `outputs/v9/portfolio/`。

| 范围 | 命令与证据 | 观察结果 |
| --- | --- | --- |
| 数据与回归 | `node --experimental-strip-types --test tests/v9-portfolio.test.mjs tests/portfolio.test.mjs tests/portfolio-touch.test.mjs tests/portfolio-route.test.mjs tests/portfolio-take.test.mjs`，node.txt | 24/24。含 127 个节点原序、累计 5,322 米、空路线与缺坐标、公开地址、触摸与下载。 |
| 局部静态检查 | `node_modules/.bin/tsc.cmd -p work/v9/portfolio/tsconfig.json --pretty false`，types.txt。ESLint 检查本次 TS、TSX、MJS，eslint.txt | 修正响应 JSON 解析处的类型推断后，专项类型检查退出 0。ESLint 0 错误，WorkPreview 原有两张村景 img 仍有 2 条提示。git diff --check 检查范围内已有跟踪文件通过。 |
| 访客交互 | `python -X utf8 work/v9/portfolio/check.py`，browser.txt、32 张 *-details.png 与 16 张入口图、comparison.png | 4 个主题 × 390×844 触摸模拟和 1440×900 鼠标共 8/8。实改首拍并启停试听、曲谱带入机芯再返回，切换项目后仍保留。拖路线并键盘移至末端，核对 OSM 节点 6317591834。知证切换 PDF 与展开例外，Agent 写入和撤销同步主预览。经典两宽模拟路网 503 后重试成功。 |
| 站内标题与窄屏 | `python -X utf8 work/v9/portfolio/layout.py`，widths.txt | 暖居标题在初版桌面截图折行，改按实际书页宽度排版。四主题各 320、390、768、812、920、1024、1440 共 28/28，标题单行，页头与页面未横向溢出。 |
| 骑车和离线成品 | `python -X utf8 work/v9/portfolio/delivery.py`，delivery.txt、delivery-* | 暖居 390 和经典 1440 从村庄夜景入骑行，三维场景均从 0 到 346 米，返回保留夜景。桌面骑行内切四种外观，场景实例和里程不变。断网打开导出的乐器、路书与两种方案，八拍一致且能改音，切换昼夜，导出的 KML 和 KMZ 与站内原件逐字节相同。 |
| 音频与新窗口 | `python -X utf8 work/v9/portfolio/links.py`，links.txt | 夜航 390 和灵感轨道 1440 各播放八拍，观测到 8 组共 34 个振荡器启动和一次 AudioContext 关闭。两端分别点击沙盘、沿路飞览，四个新窗口均在本地拦截，核对 URL、空 referrer 与空 opener。 |

首轮经典 390 在 Agent 写入时观察到页面重新导航，断言中断，原因未确认。完整复跑与页头调整后的最终复跑均完成 8 组。附加音频检查曾遇到预览加载超过 15 秒和开发错误浮层遮挡，最后一次完整执行成功。新入口的目标场景由主控实现和验收。未操作真实账户、物理手机、音响或纸带机芯。全局构建、发布、用户 review 和手动验收不在本会话范围。
