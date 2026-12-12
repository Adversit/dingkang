# 008 · 多账号隔离联调

2026-12-12，基线 e0219df 与当前本地 T004 改动。按 [身份规格](identity.md) 和 [状态规格](backend.md) 核对。

1. 权威状态来自 Supabase 已验证用户、服务端代理注入的 UUID 和统一状态表。浏览器提示 ID 只能阻止跨账号写入。
2. 输入为站主密码或普通用户授权流程产生的模拟会话 Cookie。依次经过 Next 代理、session、游戏与工作台存档、退出。读取输出身份、版本和内容，验证账号切换时拒绝旧页读写。
3. 既有认证、代理、存档和访客桥测试各自独立。新增 `tests/identity-isolation.test.mjs` 贯通 Cookie 到服务端存档的链路，使用仓库 SQLite 建表文件。只替代外部认证服务和存储绑定。
4. 保留原有认证、存储及测试。新增场景不直接构造已验证的身份头，不触及线上记录。
5. 验收站主及两名同名成员独立保存进度，匿名无权访问云存档，切换账号旧页面收到 401，退出不删除云存档，重新登录可恢复。
6. 异常覆盖错误用户提示、过期或缺失会话、授权撤销和网络失败。真实授权及远端服务另行验收。

## 测试记录

北京时间 2026-12-12 11:40，Windows、Node 22.14.0。检查 `app/page.tsx` 的账号切换清理、存档请求校验和登录回跳，复查授权入口、回调、代理、会话和云存档处理器。新增测试将原先分开校验的会话 Cookie、代理转发、两条存档路由及备份导出连起来。

```powershell
node --experimental-strip-types --test tests/identity-isolation.test.mjs tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs tests/games-api.test.mjs lib/hub/server.test.mjs tests/storage-bridge.test.mjs tests/storage-panel.test.mjs tests/personal-storage.test.mjs
pnpm exec eslint tests/identity-isolation.test.mjs
```

8 份文件合计 98 通过、0 失败、0 跳过。专项 ESLint 退出 0。

- 新增用例中，站主与两名同名成员先后保存同一游戏，三人初始版本均为 0。各自从工作台和备份只读取自己的进度。提示用户与真实会话不符时，导出与写入均为 401。三人依次退出、匿名读取被拒、重新登录后原版本与内容一致。
- 既有用例覆盖访客进度不上传、账号切换时阻止待同步写入、认证中断不自动降级为访客、错误回调、成员访问付费接口受限及本机退出撤销失败提示。以上范围未复现回归。
- 使用 Supabase SSR 客户端与 Next 请求响应对象，本地模拟提供方网络、独立 Cookie 集合和 SQLite 存储。未在真实浏览器跨标签页操作，未连接生产、真实提供方或线上数据库。多用户功能实际开放状态待部署方核实。
