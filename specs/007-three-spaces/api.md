# 007 · 三空间目录、共享存档和游戏访客模式

## 规格

用户可以按用途找到应用，访客从分享链接直接进入可试玩的游戏。账号数据仍按服务端核验的用户和模块隔离。

| 对象 | 权威来源 | 读写契约 |
| --- | --- | --- |
| 空间和应用 | `lib/hub/catalog.ts` | `HubSpaceId` 为 `personal`、`portfolio`、`play`。目录保留原 ID、category、path 和归档标志。日历是个人管理内置功能 |
| 公开目录 | 共享注册表和主题图像表 | `GET /api/hub/catalog` 返回 `{spaces,modules,showcases}`，showcases 提供潮汐灯港和潮汐剧场的公开标题、空间和链接。每个空间含 id、name。应用只投影公开字段。游戏大厅和 `GET /api/games` 共用 `gameCatalog`，额外返回 artwork、capabilities。两个接口均无私人记录 |
| 账号存档 | `hub_states` 和 `hub_state_versions`，按 owner_id、module_id 定位 | Hub 和游戏两种地址共享 GET 当前值、history=1、revision=N 与 PUT 的 values、expectedRevision。旧版导入导出格式、最多 20 份历史及 409 的 current 保持一致 |
| 访客试玩 | 同标签页的 sessionStorage，按游戏 ID 分区 | 仅 7 款明确启用的游戏在初次会话返回 authenticated=false、userId=null 时使用。HubStorage.guest 为 true，status.state 为 guest。页面间读取同一份临时进度，flush、exportData 可用。浏览器限制存储时用内存并显示有效期。访客数据不发送到服务器 |

个人管理包括晚灯和已归档的同住。技术作品集包括知流、知证、Agent 架构实验室、SpecKit、AI 小说工坊及两项研发归档。游戏与 Demo 包括九款游戏。吉大校园漫游保留多人会话，西李庄到口头集保留独立访客机制。游戏脚本只有同时满足白名单与 data-guest="true" 才能开启访客模式。

## 方案与关联面

1. `lib/hub/catalog.ts` 新增用途，旧 category 继续服务房间物件和历史入口。`lib/hub/game-catalog.ts` 供 `app/api/games/route.ts` 与 `components/GameHall.tsx` 使用，删除重复的游戏元数据、首屏请求和回退列表。新增 `app/api/hub/catalog/route.ts`。检查 `lib/hub/games-client.ts` 的旧类型和无调用包装。
2. `app/api/hub/state/[moduleId]/route.ts` 与 `app/api/games/[gameId]/state/route.ts` 共用 `lib/hub/state-route.ts`，移除重复鉴权、版本解析、错误映射和写入逻辑。对齐 `lib/hub/server.ts` 和 `lib/hub/backup-preview.ts` 的键值检查。保留独立的 `state-modules.ts` 授权清单。使用现有 SQL 事务、Origin 和账号切换保护。无数据库迁移和新增日志。
3. `public/hub-storage.js` 在首次初始化时选择存档来源，访客不读账号缓存、不排队重试、不写云端。同步修改 `components/ModuleStorageGate.tsx`、`components/HubStoragePanel.tsx`、`lib/hub/storage-panel.ts`、`app/m/yunque-sanguo/page.tsx`。其他六款由游戏线修改各自入口和提示，口袋游乐场含远征子页，月下问仙录采用内层文档。保留账号待存草稿和冲突恢复流程。
4. 第二轮核对了 `proxy.ts`、Supabase 绑定、DB schema 和迁移清单、日历、备份预览与导出、附件、工作台独立业务 API、桥接脚本、嵌套 iframe 退出守卫及其测试。原生业务表、文件对象、隐私数据不进入公开目录。
5. Vercel 在带有会话 Cookie 时需要由 Supabase 核实身份。若身份服务暂时无法访问，`proxy.ts` 对 `/api/hub/session` 返回 503，避免把异常当成初次访客。无会话、已登出或已过期仍使用匿名结果。

## 验收与任务

- [x] API1 目录有 3 个空间、原 18 个入口、3 个归档和 9 款游戏。匿名和带账号请求输出相同，静态入口和路由可追溯。新增演示可单独注册。
- [x] API2 两个存档地址交叉读写、历史及冲突结果相同。匿名、跨站、非法版本、非游戏、校园多人、超限、错误类型与空体返回原错误码。新旧备份预览和导出通过回归。
- [x] API3 模拟访客刷新、进入子页面、切换游戏、新标签页、导出、登录使用独立存档。浏览器临时存储满时准确提示。无权限模块无法启用。
- [x] API4 初次请求失败或返回非预期结构、账号变化、授权中断、旧离线缓存、写入冲突均不转访客。登录与访客间不传递数据。退出守卫继续阻止未保存账号数据的离开。
- [x] API5 运行相关 Node 用例、TypeScript 和浏览器检查，分开记录本地与部署证据。

## 验证记录

- 新增访客测试时，原版桥接脚本在游戏匿名初始化报 SecurityError。实施后 `node --experimental-strip-types --test tests/storage-bridge.test.mjs tests/storage-panel.test.mjs` 本机 52/52 通过。覆盖访客跨文档、临时存储满、账号切换、首次会话异常和既有离开守卫。真实浏览器实操待核对。
- 2026-12-12 初次代理回归重现验证失败仍返回 200。分类修正后，`node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-session-proxy.test.mjs tests/workspace-calendar.test.mjs tests/backup-preview.test.mjs lib/hub/server.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs` 本机 83/83 通过。使用进程内 SQLite、模拟 D1 与对象存储、真实 Next 中间件请求和模拟 Supabase 认证。无生产数据库访问。GameHall 改为直接使用 gameCatalog 后删除了无调用的 games-client.ts。
- 09:35 上述命令加 `tests/workspace-auth.test.mjs` 共 90/90 通过。Playwright CLI 在隔离的本机匿名测试页加载真实 `hub-storage.js`，点击写入后刷新，访客值从空变为 42 并保留。各游戏入口交互另见游戏分项记录。
- `pnpm exec tsc -p work/v5auth/tsconfig.json --pretty false` 用临时范围配置检查上述接口、共享状态、登录和存档组件，退出 0。并发期间全量 tsc 曾报告生成类型及开发中的前端文件错误，整仓结果以最终总记录为准。
- `pnpm exec eslint app/auth/workspace lib/platform/supabase-auth.ts lib/hub/state-contract.ts lib/hub/state-route.ts lib/hub/catalog.ts lib/hub/game-catalog.ts app/api/hub/catalog/route.ts proxy.ts tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs tests/helpers/workspace-auth.mjs` 退出 0。
