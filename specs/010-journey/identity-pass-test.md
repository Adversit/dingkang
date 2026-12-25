# 010 / T05 · 本机合成账号验收

## 验收矩阵

| 编号 | 条件 | 可检查结果 | 方法 |
| --- | --- | --- | --- |
| AC1 | 已验证甲、乙、访客与未授权成员 | 私有数据独立，错误所有者不能提交。会员入口由站点真实配置决定。 | Node 代理与服务夹具，浏览器入口 |
| AC2 | 持有会话时上游中断、会话到期、匿名 | 中断时私有接口 503 且不清 cookie。过期与匿名按原路径。公共入口保持原行为。 | Node 代理 |
| AC3 | 草稿编辑时同账号复核、离线和身份返回异常 | 当前人草稿与已加载进度保留，重连后继续。 | 桌面和移动 Chrome |
| AC4 | 另一标签登录乙，切回甲，再退出 | 先前标签清除旧临时展示，加载新身份内容，访客不读写私人存档。晚到回包不得回填。 | 双标签 Chrome |
| AC5 | 架构实验室编辑、换肤、断网留存、换人、重连 | 换肤保留实例，换人重建。甲可取回自己的待传记录，版本变化显式冲突。 | Node 存档桥与 Chrome |
| AC6 | 公开作品、日历批量编辑、备份、身份隔离与离开保护 | 公开展示无身份探针，现有操作保持。 | 关联回归与 Chrome |

本地执行已完成，以下记录均使用合成数据。真实登录与正式发布由主控另行核对。

## 首轮定位

- `node --experimental-strip-types --test --test-reporter=spec --test-name-pattern="a verifier outage|malformed verification" tests/hub-session-proxy.test.mjs tests/storage-bridge.test.mjs` 首轮两项失败。合成上游中断时，代理仍将私人健康检查转发，桥收到结构异常的身份信息时把自己永久锁定。
- 调整私有数据路径的 503 响应并区分异常身份与明确登出后，同命令 2/2 通过。

## 页面首轮

- 加入页面复核前，`scripts/verify-identity-pass.py --area calendar` 触发焦点恢复，9 秒内未发起会话复核。接入后，1280×844 和 390×844 两组 Chrome 在 AC3、AC4、公开展示隔离完成首轮验证，含旧请求在乙接管后才返回。
- 首次单独运行 `tsc` 遇 Vite 写入的 `.next/types/routes.js` 缺路由声明。运行 `pnpm exec next typegen` 重新生成声明，再执行 `pnpm exec tsc --noEmit --pretty false --incremental false` 通过。

## 存档和文件首轮

- 实际浏览器脚本 `verify-identity-pass.py` 的 `--area backup`、`--area lab` 在 1280×844 和 390×844 通过。延迟文件读完后无跨账号预览。甲的待传副本在乙登录后保留，返回甲按版本重试，云端较新时弹出两份选择，手动保留本机后版本从 3 更新到 4。夜航浮层背景透出正文，需调整可读性。
- `verify-access-v7.py --cases guest files --widths 390 1280` 本地四主题 16/16 通过。`verify-portfolio-take.py --area identity` 通过。
- 首次关联 Node 回归 202/203。旧存档桥夹具把 `authenticated: false` 和已登录的 `userId: "alice"` 同时发出。实际会话接口访客为 `userId: null`。调整默认夹具贴合该契约，保留原有过期清理与拒绝断言，新增矛盾数据用例单测暂不可用。

## 直达和菜单

- `verify-identity-pass.py --area direct` 在补上独立窗口复核前首次出现 5 秒无会话请求。实现后 Chrome 1280、390 均通过一次中断与一次账号切换，乙不读取甲的笔记。
- `--area menus` 两个尺寸、四个主题共 8 条路径，逐一打开包含甲笔记的导出框，核实换人时关闭，乙重新导出没有甲的内容，关闭后工具菜单隐藏。核查夜航、暖居移动截图，版本选择区域底色遮住了下一层文字。
- 默认会话夹具按 API 对齐后，关联 Node 203/203 通过。日历既有 `--area interruptions`、`--area boundaries` 覆盖 401、未收到回执、冲突、待保存时切号、重连和登录文案，均通过。

## 写入队列首轮

- `verify-identity-pass.py --area preferences` 中截留甲的偏好请求回执，再让乙修改主题。原代码等待 3 秒后超时。以已核实身份为队列边界后，1280 和 390 均完成乙的独立提交，甲的迟到回包不会覆盖乙的版本。第三次写入使用乙的第一版，最终乙的偏好为版本 2。

## 最终复核 · 北京时间 2026-12-25 23:27

基于 `57b99c3` 的本次工作树。Vite 独立端口 `http://127.0.0.1:49314`，Chrome 159.0.8154.113。专用浏览器上下文，截获 API。合成账号、匿名态和模拟网络响应。下列命令用 `BASE` 代表该本地地址，截图及 Node 输出保存在主工作区忽略目录 `outputs/v8/tools/identity/`。

| 命令 | 结果 |
| --- | --- |
| `python -X utf8 scripts/verify-identity-pass.py BASE` | 7 个场景组 × 桌面 1280×844、移动仿真 390×844，14/14 通过。覆盖 AC3 到 AC6，导出面板组每次另遍历四套主题。 |
| `python -X utf8 scripts/verify-access-v7.py --base BASE --cases guest files --widths 390 1280` | 访客与文件路径共 16/16 通过，四主题和两种宽度。 |
| `python -X utf8 scripts/verify-daybook.py BASE --area interruptions` 与 `--area boundaries` | 两组均通过，含断线、CAS、旧回包与离开保护。 |
| `python -X utf8 scripts/verify-portfolio-take.py --base BASE --area identity` | 公开作品预览、合成登录与文件 401 清理通过。 |
| `node --experimental-strip-types --test --test-reporter=spec` | 18 个文件，203 项通过、0 失败、0 跳过。含 AC1、AC2、匿名与过期清理、成员白名单、站主能力、身份隔离、版本冲突与存档恢复。 |
| `pnpm exec next typegen` 后 `pnpm exec tsc --noEmit --pretty false --incremental false` | 通过。 |
| `pnpm exec eslint app/page.tsx proxy.ts public/hub-storage.js tests/storage-bridge.test.mjs tests/hub-session-proxy.test.mjs tests/hub-theme.test.mjs` | 0 错误，`app/page.tsx` 有 2 处旧图片提示。相同 ESLint API 对比 `57b99c3`，该文件未增加提示，存档桥两处未用变量已清理。 |

Node 文件为 `lib/hub/server.test.mjs` 以及 `tests/` 下的 `backup-preview`、`calendar-daybook`、`calendar-intent`、`calendar-review`、`hub-launchpad`、`hub-session-proxy`、`hub-spaces-v5`、`hub-theme`、`identity-isolation`、`personal-storage`、`portfolio-take`、`portfolio-touch`、`portfolio`、`storage-bridge`、`storage-panel`、`workspace-auth` 和 `workspace-calendar` 各自的 `.test.mjs`。

视觉证据为 `a-draft-{390,1280}.png`、`b-return-{390,1280}.png`、`conflict-{390,1280}.png` 和 `tools-<主题>-<宽度>.png`。复看两张冲突图，弹层区域清晰显示本机版本 1、云端版本 3 和选择按钮。

## 手动复核路径

1. 独立测试环境中用甲打开「个人管理」，输入两条日程，切换主题并断开身份验证。回到该账号时，确认两条草稿仍可改。再在另一标签切换乙，原标签恢复后只展示乙的日程。
2. 在「Agent 架构实验室」输入甲的研究笔记，经工作台菜单导出本机存档。让弹窗保持开启并切换乙，确认旧弹窗收起，重新导出看不到甲的笔记。切回甲取回已保存的内容。
3. 模拟甲断线待传并修改模拟云端版本。重新进入甲的模块可看两份版本，用户明确选择后才继续同步。用访客完成一次本页记录再登录，确认未自动上传。
4. 从公开作品展示页开始，检查无账号请求。进入工作空间后复核登录文案随返回头切换，复核期间不发起真实授权。

未执行真实 OAuth、外部平台身份配置、生产写入、实体手机或用户手动验收。跨账号的临时草稿不持久化，保留范围是同一账号复核及其按模块隔离的待同步副本。
