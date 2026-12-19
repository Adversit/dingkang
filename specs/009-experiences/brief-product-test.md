# T57 · 研发工程包验证记录

对应 [研发工程包](brief-product.md)。2026-12-19 北京时间。

- 23:15–23:20 检查 `ac4d121` 基线的真实路由、旧脚本和模板。首次 `pnpm exec eslint modules/evopm-workbench` 为 1 错误 3 警告，均在 page.tsx。既有 three 附带 fflate 可在 Node 本机创建与读回 ZIP。
- B1–B6 待实施。验收使用合成输入与模拟身份。

- 23:21–23:25 先写 8 组 Node 合同测试。首轮缺少 meeting.ts，截取输出时也出现管道提前关闭。改为完整保存后检查退出码。实现会议拆分、交叉核对、外部回复合同及工程文件后，`node --experimental-strip-types --test tests/brief-product.test.mjs` 8/8。Node 复读了 ZIP 内全部七份 UTF-8 文件，后续用浏览器真实下载及 Python 的独立 ZIP 读取器复核。原有依赖 three/addons/libs/fflate.module.js 与 Zod 已足够。

- 23:26–23:30 模块接入访客和项目入口后，3 个闲置导入已删除。首轮把读取和重试分开，但旧 ESLint 的 effect 同步置状态诊断仍存在。将同步动作留在重试事件，effect 只监听读取 Promise 的异步结果，卸载或重试取消旧请求，稍后复测身份和失败分支。

- 23:32–23:35 `pnpm typecheck` 和 `pnpm exec eslint modules/evopm-workbench tests/brief-product.test.mjs` 均为 0。原脚本研发台 5 类身份/连接状态 × 3 宽度通过。新脚本在 1440、1280、820、812 横屏、390、375、320 的工程页、原稿、待澄清、文件和外部复核初轮通过，截图复看发现小屏向下滚动后工作台悬浮菜单会覆盖第一个页签的一部分，需修正。

- 23:36–23:40 实测 390、1440、320 的下载、复开、离线报告、改变关联和外部建议回填。起初 Playwright 禁用 Service Worker 的初始化脚本会触碰沙盒预览页的受限 navigator 属性，title 节点也不能按可见文字断言。改用浏览器标题检查，在隔离上下文显式断言没有 Service Worker，保留报告的空 sandbox 和 CSP。随后复开包时发现 review.json 同值字段的顺序不同；统一序列化字段后同一会话和新上下文导出的 7 份文件均逐个字节一致。专项 Node 此时 10/10。
- 390、1440、320 三档选择 9 段材料中 8 段，实际 ZIP 7,749 字节、清单 2,384 字节、HTML 3,668 字节。复核稿按当前勾选计算指纹，覆盖错误格式、过期版本、伪引文、额外命令、重复、过长、未选来源等 7 类拒绝，外部两条建议只采纳 1 条，未触发模型。实际点击操作覆盖 4 类账号/重试、11 个文本读取异常、6 个伪造工程清单、移动端取消返回、沙盒 HTML 与重新编辑。小屏页签位置重新复测。余下复核窄屏复核弹窗标题、交付说明和大稿行为。

- 23:41–23:45 冲突口径关口专项首测为 11/12，修订后与工具、存储和身份回归合计 65/65。新脚本运行 24 个场景，含 27 个应用上下文、5 个离线 HTML 上下文。冲突稿 ZIP 7,554 字节，明确稿 7,418 字节，180 段稿 31,225 字节。pnpm typecheck 和研发台 ESLint 通过。复读报告发现移动端验收引文编号常与末尾数字挤在一起，准备分行。还需核对冲突约束、手填特殊字符和生成文件的关系。

## 23:46–23:48 最终本地记录

Windows，Node 22.14.0、pnpm 11.25.0、Python 3.12.4、Playwright 1.55.0、Chrome 159.0.8154.112，独立开发端口 5174。材料全为本机合成，账号为模拟响应。

- B1、B2 新增全局约束矛盾与异常批注后，首轮 12/14。将需求阻塞项统一放回 review，校验人工输入后，`node --experimental-strip-types --test tests/brief-product.test.mjs` 14/14。核对 40 条和 60 条两种单页上限，交付前不生成具体开发任务，去掉 60 条后恢复。人工/外部建议只列作待确认，不单独充当依据。
- B3 冲突稿 1440、390、320 分别实际下载 ZIP 7,579 字节、JSON 2,384 字节、HTML 3,822 字节。重新载入后逐份对比 7 个文件，字节一致。明确稿 1440、390 分别下载 ZIP 7,439 字节，HTML 3,544 字节，有 2 项功能、2 项成功标准、无待澄清占位。Windows 原生 System.IO.Compression.ZipFile.OpenRead 配合严格 UTF8Encoding 对两份 390 下载共 14 个文件逐个读取，未发现解码错误。Python zipfile.testzip 校验归档和固定路径，另有 Node 解包回归。180 段上界的实测 ZIP 31,249 字节。未以文件大小作为稳定性断言。
- B4、B5 `python -X utf8 scripts/verify-brief-product.py` 通过。7 个视口检查、3 组冲突交付及复开、3 组外部建议、3 组人工校对、2 组无冲突交付、4 类身份和重试、1 组导入异常、1 组全局约束及异常批注、1 组上限，共 25 个场景、28 个应用浏览器上下文和 5 个离线 HTML 上下文。拦截非 GET、外站和未知接口，核对本地存储与敏感标记；没有发模型请求或上传材料。外部回复用人工构造 JSON，未使用实际模型生成。复看 390 和 1440 截图，金额与来源号已分行。
- B5、B6 `python -X utf8 scripts/verify-tools-v7.py http://127.0.0.1:5174 --module 0 --role all` 15/15，含 409 未保存表单与 503 故障入口。新版脚本另测 503 重试恢复。原生工作台项目读取采用模拟状态，未接触真实用户数据。
- B6 `pnpm typecheck`、`pnpm exec eslint modules/evopm-workbench tests/brief-product.test.mjs` 均退出 0，模块无警告与错误。`node --experimental-strip-types --test tests/brief-product.test.mjs tests/tools-v7.test.mjs tests/storage-panel.test.mjs tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs` 为 67/67，无跳过。`git diff --check` 及 12 个变更文件的 UTF-8 复读、尾随空白、异常问号和替换字符检查通过。

本地复核材料存于忽略目录 `outputs/v7/brief/`，重点为 `guest-390-review.png`、`guest-1440-review.png`、`guest-390-ready-report.png`、`guest-390-package.zip`、`guest-390-ready-package.zip`、`brief.log`、`tools.log`、`node.log`。复跑会按新结果更新同名文件。

未覆盖 iOS、Android 真机、Safari、Linux 原生解压、实际客户仓库、真实账号、部署和用户手动验收。文档可作为待评审工程包，不会执行目标仓库脚本。引文指纹帮助检查所选原稿是否变动，不证明外部材料来源真实性。最终集成与发布由主控协调。
