# 009 · 数据中心附件验收

北京时间 2026-12-19 22:25–22:27。接口契约见 [files.md](files.md)。本轮在 Windows 使用内存 SQLite、模拟对象存储、虚构账号与附件元数据，直接经过 GET/POST 路由和单文件下载及删除路由。未连接真实账号、数据库或对象存储。前端集成与部署验收由主控单独记录。

## 结果

| 验收 | 实际观察 |
| --- | --- |
| F1 | 原实现运行新增四例时 11 项通过、4 项失败。修正后单独运行 15/15 通过。覆盖空页、200、201 和每种执行路径各 405 个符合条件的文件。两组时间戳分别有 205 和 200 条。读完首页再插入更新的一条，原有三页依次返回 200、200、5 条。逐个比较 405 个有序 id，没有重复和遗漏。刷新首页可见新记录。 |
| F2 | 只按名称查找。中文、带首尾空白的大小写英文、单引号、问号、叹号、百分号和下划线都能找到旧附件。比较完整 JSON，文件仅含 id、模块、名称、类型、大小和时间。无匹配或到达最后一条后返回空数组、false 和 null。 |
| F3 | 账号切换和匿名访问返回 401。重复参数、空游标、超长及不合法输入返回 400。跨账号、已删除、不匹配模块和不匹配搜索词的游标错误与不存在的游标一致，重新从首页读取成功。上传、下载、删除、旧模块与私有响应缓存控制回归通过。补测伪造 owner 与 ownerId 均不改变归属，输入对象路径、账号、MIME 或 id 均搜不到无关文件。缺失数据库绑定时返回 503，恢复绑定后可用同一位置重试。 |
| F4 | 在真实 PostgresStatement 和 postgresQuery 中经过参数转换，以内存执行器接收 SQL 及 $1…$N 绑定，验证三页顺序和错误分支。验证了生产适配层转换和结果映射，未执行远程 PostgreSQL 查询。 |

## 复现

- `node --experimental-strip-types --test lib/hub/server.test.mjs tests/hub-session-proxy.test.mjs tests/games-api.test.mjs` 首轮通过 31/31，补充数据库失效与重试用例后通过 32/32。
- `pnpm exec eslint lib/hub/server.ts app/api/hub/files/route.ts lib/hub/server.test.mjs` 退出 0。
- TypeScript 使用仓库 tsconfig，`ts.createProgram` 入口为 `lib/hub/server.ts`、`app/api/hub/files/route.ts`、`cloudflare-env.d.ts`，`noEmit: true, incremental: false`。依赖树预检查 0 诊断。项目整体类型检查由主控执行。
- 变更代码通过 `git diff --check`。Windows 提示工作树下一次处理时转换行尾。3 个代码文件及 2 份规格记录均通过 UTF-8 复读。
