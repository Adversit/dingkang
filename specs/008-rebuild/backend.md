# 008 · T004 状态契约和原生接口

2026-12-12，基线 422b2dc。对应 [AC04](spec.md) 和 [身份规格](identity.md)。Spec Kit 0.10.2 的 `check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 识别到 008-rebuild 和 tasks.md。

## P1 用户场景与现状

同一人从工作台和游戏进入同一存档，读到相同版本。另一设备在恢复前保存时，先看最新副本再决定是否重试。切换账号后，旧账号的附件和历史不可见。当前两个入口共用处理器，混用历史查询会被当成成功读取，写入时会忽略历史选择。文件查询传空模块会扩大到本人所有模块。

## 1. 权威状态与接口核对

Vercel 由 `proxy.ts` 清理客户端身份头并根据经验证的 Supabase 会话注入身份。原 Site 使用平台身份。账号提示只校验切换。存储按 (owner_id, module_id) 定位，模块取自路径及 `state-modules.ts`。D1 或 Postgres 绑定的事务归档、条件写入、保留最近 20 版。附件先查本人元数据，再访问存储对象。

| 接口 | 身份及费用边界 |
| --- | --- |
| hub/catalog、games、hub/session、hub/health | 目录可公开，匿名会话探测无账号，健康检查需登录 |
| hub/state、games/*/state、hub/calendar、hub/import、hub/export、hub/files | 本人数据，数据库与对象存储有资源成本，不调用模型。通用导出为本人当前快照，历史另读 |
| campus、games/jlu-campus | 原生多人会话、房间和同步协议，禁用通用游戏存档别名 |
| hub/feedback、feedback/session、feedback/review、hub/admin-import | 提交与审核分离，审核与管理迁移不在成员授权范围 |
| m/wandeng-evening | 成员可读写本人 state、action；由站主付费的 chat 不向成员开放 |
| hub/recommend、m/evopm-workbench、m/novel-studio、m/zhiliu-radar、m/zhizheng-research | 推荐、分析、模型和搜索可能计费。Vercel 成员在代理层被拒，原生数据、密钥配置与调用仍归对应业务 |
| m/roommate-housekeeper、m/ai-dev-collaboration-workbench | 原生家庭及工作台权限独立，成员无代理授权。通用模块 ID 不授予原生 API 权限 |

## 2. 输入和输出

两条 GET 可无选择参数读取当前值，或单次指定 `history=1` 读取版本摘要，或单次指定 `revision=N` 读取非负安全整数版本。PUT 仅向当前版本提交 JSON `{expectedRevision, values}`，values 为字符串字典，成功返回 `{revision, values, updatedAt}`。恢复为先读旧值再带当前版本写入。模块路径不可由查询或正文覆盖。文件 GET 省略 moduleId 时列出本人全部附件，显式筛选必须指定一个合法模块。POST 表单只接受一个模块和一份文件。

## 3. 联动文件

修改 `lib/hub/state-route.ts`、`app/api/hub/files/route.ts`、`lib/hub/server.ts` 和 `tests/games-api.test.mjs`、`lib/hub/server.test.mjs`。核对两条入口、原生 API、代理、导入导出、日历、状态值校验、版本表与存储适配。数据库结构、游戏键名、备份版本和原生协议保持兼容。

## 4. 清理旧逻辑

去掉 history 优先、重复参数取第一项、历史写入隐式改当前值、空文件筛选等同未指定的分支。保留已有版本比较与账号校验。

## 5. 验收清单

- [x] 两条路由相同错误输入得到相同 400，且拒绝写入不改变版本。
- [x] 同一基础版本两次提交恰有一个成功，另一个返回 409 和本人最新快照。恢复生成新版本且保留未知键，B 无法读取 A 的历史或冲突内容。
- [x] 文件筛选边界、重复上传字段、跨账号列举及下载删除均有用例。错误上传不创建存储对象。
- [x] 回归旧版导入导出、保留 20 版、日历、校园多人及站主费用权限。区分代理模拟、SQLite 与线上实测。

## 6. 失败与重试

匿名、切换账号返回 401，跨源写入或成员越权返回 403，未知模块和不可见版本、文件返回 404，歧义或空查询、错误正文返回 400，超限返回 413，存储未配置返回 503。冲突先读取当前副本再显式提交新版本，禁止自动覆盖。配置和网络失败不改写本地或线上身份。

## T004 专项测试记录

北京时间 2026-12-12 11:35–11:37，Windows、Node 22.14.0。修改前只跑前两份用例时 16 通过、2 失败，空历史选择和空模块筛选均返回 200，预期 400。修改后补充数据库未就绪重试、导入伪造 owner、未知字段往返用例。

```powershell
node --experimental-strip-types --test tests/games-api.test.mjs lib/hub/server.test.mjs tests/hub-session-proxy.test.mjs tests/campus-server.test.mjs tests/backup-preview.test.mjs tests/workspace-auth.test.mjs tests/feedback-api.test.mjs lib/hub/migration.test.mjs tests/workspace-calendar.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs
pnpm exec tsc --noEmit --pretty false --incremental false
pnpm exec eslint lib/hub/server.ts lib/hub/state-route.ts tests/games-api.test.mjs lib/hub/server.test.mjs app/api/hub/files/route.ts
```

11 份文件合计 159 通过，0 失败，0 跳过。TypeScript、上述 5 个文件的 ESLint 及 git diff --check 均退出 0。并发用例从两个入口同时发请求，单连接内存 SQLite 按事务串行提交。附件使用内存对象存储，成员和站主使用代理模拟身份。原生业务按接口族审核入口和权限，未逐个运行所有原生业务流程。真实双账号授权、线上 Postgres 竞争、Supabase 对象存储和付费调用未实测。未读写生产数据。
