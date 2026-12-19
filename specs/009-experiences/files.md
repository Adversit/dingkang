# 009 · 数据中心旧附件查找

2026-12-19 22:21 北京时间。对应 [AC02、AC09](spec.md) 和 [T11、T40](tasks.md)。主控已确认输入和返回字段，并负责列表、表头与文档入口。

## 需求和路径

用户在数据中心按文件名找一年前的附件，也能从最近一页逐次向前翻。原有列表按时间取前 201 条，返回最近 200 条和是否还有更多。更早内容无法通过列表继续访问。采用服务端筛选和稳定顺序，用户不必先翻完所有页面再找文件。

第一轮核对 `app/page.tsx` 的读取、刷新、上传和下载，`proxy.ts` 的成员路径，`app/api/hub/files` 的列表与单项路由，`lib/hub/server.ts` 的登录、归属、元数据和文件生命周期。第二轮检查 `state-contract.ts`、`state-modules.ts`、`db/schema.ts`、`lib/platform/{vercel-bindings,postgres-binding,sqlite-query}.ts`、`scripts/render-postgres-schema.mjs`、`lib/hub/{README.md,server.test.mjs,migration-manifest.ts}` 和会话代理测试。附件独立于统一状态的备份、历史和模块原生材料。保留下载、上传、删除、访问控制、对象路径、日志和数据格式。没有新表、索引、迁移、依赖或远程模型调用。

## 契约

服务器验证身份后读取该账号的 `hub_files`。列表与游标都不使用请求里指定的所有者。前端继续传原有的账号切换校验头，搜索或模块改变时从第一页读取。打开下一页时保留原条件。成功回包后使用新的游标。旧游标被删除或不再符合筛选时，清空游标刷新首页。新上传后从第一页读取。

| GET /api/hub/files 参数 | 语义 |
| --- | --- |
| moduleId | 可选，单值。原有允许模块。空值 400，未知模块 404。省略为本人的全部数据中心附件。 |
| q | 可选，单值。去掉首尾空白，空字符串等于无筛选。与上传名称一致，最长 200 个 UTF-16 代码单元。只对文件名按字面子串查找，英文忽略大小写，保留中文、百分号、下划线和叹号。过长或包含空字符返回 400。 |
| before | 可选，单值。上页 `nextBefore`，即末条文件 id。省略为首页。空值、格式错误、已删除、跨账号、当前模块或关键词不匹配统一返回 400，响应不标明归属。 |

三个条件的任一个重复均返回 400。未登录或账号切换返回 401。数据库不可用沿用已有缺失绑定和失败处理。成功响应使用原有私有不缓存策略。

```ts
type FilePage = {
  files: Array<{id: string, moduleId: string, name: string, mimeType: string, size: number, createdAt: string}>
  hasMore: boolean
  nextBefore: string | null
}
```

每页最多 200 条。还有符合条件的结果时返回当前末条 id，否则 `nextBefore` 为 null，`hasMore` 为 false。没有匹配时 `files` 为空数组。SQL 和响应均不选出对象路径或账号列。

## 实施范围和取舍

- 只改 `app/api/hub/files/route.ts`、`lib/hub/server.ts`、`lib/hub/server.test.mjs` 和本规格、[验收记录](files-test.md)。移除仅按时间排序的固定首屏分支及列表里的 SELECT *。保留原列表字段和模块校验。单文件的内部对象路径仅用于下载、删除，单项响应不变。前端和 `lib/hub/README.md` 由主控接入。
- 按 `created_at DESC, id DESC` 排序，保持同一时间的确定顺序。首次取一页和一条探测记录。继续页用同一账号与文件 id 的单行子查询找到时间与 id，使用二列比较包含起始行。先验起始行是否等于提供的游标，再将它移出结果，继续页额外取一条补齐。一次读取能区分有效末页与失效游标。新增的较新文件不会让上页末条再次出现。依据 [SQLite 行值查询](https://www.sqlite.org/rowvalue.html) 与 [PostgreSQL 单行比较](https://www.postgresql.org/docs/current/functions-subquery.html#FUNCTIONS-SUBQUERY-SINGLE-ROW-COMPARISON)。
- 动态组合固定条件，值全部绑定。用 lower 与 LIKE 配合 `ESCAPE '!'`，先对 !、% 和 _ 逐字转义。依据 [SQLite 表达式](https://www.sqlite.org/lang_expr.html#like) 和 [PostgreSQL 模式匹配](https://www.postgresql.org/docs/current/functions-matching.html#FUNCTIONS-LIKE)。[SQLite 默认 lower](https://www.sqlite.org/lang_corefunc.html#lower) 支持 ASCII，其他语言的大小写折叠随数据库而异。协议范围为英文大小写和中文原文字面匹配。
- 验收用合成数据、内存 SQLite 以及实际 PostgresStatement 与 postgresQuery，连接端由测试内存代替。不会连接部署数据库、读取真实用户或访问实际文件对象。

## 验收

- [x] F1 默认请求、模块和文件名联合筛选均可获取 200 条以外的文件，同时间与不同时间的记录无重复或遗漏。验证 0、200、201、超过 400 条及插入一条更新记录。
- [x] F2 关键词支持中文、英文大小写、空白、标点和 SQL 通配符字面查找。查询结果不含内部路径与账号，大小与时间保留。
- [x] F3 身份不符、重复参数、空值、超长、非法或失效游标和跨账号边界均拒绝。失效后无游标重新获取成功。旧的上传、下载、删除与模块回归通过。
- [x] F4 实际 PostgresStatement 参数转换和结果形状符合契约。明确本地与生产核查边界，记录 ESLint、类型、Node 和编码验证。
