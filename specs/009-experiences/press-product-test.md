# T63 · 知流选编验证

## 范围与基线

2026-12-20 北京时间。分支 codex/v7-astra，基线 28bab43。开始前 `git diff --name-only codex/v7-games -- modules/zhiliu-radar` 为空。所有本轮浏览器临时文件、缓存和截图放在 `G:/AI_projects/1124/outputs/v7/press`，不提交。已有 5173/5174 服务保持原样。独立 Vite 服务使用 127.0.0.1:5175，仓库默认配置，单独 cacheDir，先按仓库要求 restoreAssets。Chrome 临时上下文不带真实账号。

## 首轮记录

- 01:22，原 home.tsx 的 ESLint 结果含 4 处显式 any、1 处 effect 同步触发更新、1 条缺失 effect 依赖警告。原生操作表单对照 `app/api/radar/route.ts` 发现缺少 source.quality 或 source 整体。
- 01:26，先写的专项 Node 测试首跑因尚未创建 press-report.ts 失败。01:28 接入后 `node --experimental-strip-types --test tests/press-product.test.mjs tests/tools-v7.test.mjs` 通过 22/22。
- 01:32，四个 TS/TSX 改动文件和新增 Node 测试 ESLint 0 错误、0 警告。直接 tsc 时 .next/types/validator.ts 与 Vite 生成的路由类型不一致，4 处 TS2305。01:33 按仓库 typecheck 顺序先 next typegen 再 tsc --noEmit --pretty false --tsBuildInfoFile 指定临时文件，退出码均为 0。
- 01:33，`python -B -X utf8 scripts/verify-tools-v7.py http://127.0.0.1:5175 --module 2 --role all` 首轮 15/15。访客经四主题切换、下载、原有选中顺序与退出，合成站主原有选编与每日简报恢复、409，会员、空态、离线各三档宽度。浏览器截图检查发现较矮的桌面首屏会截住操作栏底部，手机版大纲留白可压缩，进入专项细调。上述结果对应首轮实现。
- 01:37，`scripts/verify-press-product.py` 首轮通过 8 组。补查 100 行文本时复现长稿定位缺陷。点击第 12、90 行后选区内容正确，但 1280×800 窗口输入框的 scrollTop 都停留在 5618，显示第 98 至 100 行。需要按真实换行高度将选区带回可视范围，增加长稿和多行 CSV 的验收。
- 01:39，补充分行高度测量及原行范围后，新增长稿与跨行 CSV 断言通过。核看 long-line-12.png、long-line-90.png，可见选区均已滚进输入框。用例先等待导入完成，避免异步读文件期间命中三条示例。
- 01:40–01:41，补测站主移除与情报重复的本地记录后再次选择情报，首跑发现隐藏本地摘要重新混入下载。调整为先剔除已移除的本地稿，再合并；合成站主的三种宽度复验通过。另用原生同一 PDF 第 32、33 页复现 canonical_url 缺少原文页码，改为在链接主体一致时带回 raw_url 的精确片段。Node 7/7。
- 01:43–01:44，专项 Chrome 8 组、旧验证 15 组及扩展 Node 集合 57/57 通过。ESLint 无诊断，重跑 tsc 时发现 Worker 的 Element.after 声明与浏览器 DOM 参数冲突 TS2345。采用同一容器的 appendChild 放置测量副本，并重新跑类型和相关用例。

## 最终本地验收

时间为北京时间 01:43–01:45，Node 22.14.0，Python Playwright，Chrome 159.0.8154.112。每个验证上下文单独创建。全程未使用真实账号。工作树在 C 盘，测试输出目录在 G 盘，进程级 TEMP、TMP 及 TMPDIR 使用其 temp 子目录。

| 对应项 | 结果 | 观察与证据 |
| --- | --- | --- |
| P1 | 通过 | 57 项 Node 用例通过，0 失败、0 跳过。包括本次新增 7 项、旧工具、存储面板和账号契约。覆盖 URL 集合、带页码或时点的同一文件、逗号坐标、含引号字段、超限、长空白和括号、示例及选编往返。见 node.log。 |
| P2 | 通过 | 主站访客选编 1280×800、390×844、320×680。桌面使用键盘并检查网页版操作完整出现在首屏，两档触屏模拟使用 tap 与 reduced motion。文件选择、勾选、带来源筛看时调序、查找、回原行、拟题、摘要、原稿保护及重新编辑均有断言。另由旧脚本回归四主题与退出。见 reader-*-start.png、reader-*-edition.png、long-line-12.png 和 long-line-90.png。 |
| P3 | 通过 | 三个视口均下载五条选读的 HTML。此版本样例为 7,466 字节，reader-390.html 的 SHA-256 为 `e71a5c8e5f85d91b36e7d0439d353768d7996be2d18d79bce7e95d2a207b55a0`。在离线 Chrome 中按站点、缺少链接、单篇筛看，再切打印媒体，五条均重新显示。复核 href 精确匹配，页面无主动请求、脚本节点、图片、表单或事件属性。开新页面直接导入 HTML 后 Markdown 内容完全相等，调整顺序可再次导出。脚本载荷按文字展示，无凭据网址、排除条目、原摘要或文件名。见 reader-390-filter.png、reader-1280.png、inert.html、browser.log。 |
| P4 | 通过 | 三个宽度的合成站主均可混排，切换页面保留本地稿和每日简报草稿，移除稿不再流入成品。每例仅在主动操作后拦截到预期的 digest-save、source-add、source-test，模拟 409 保留编辑、添加失败仍保留名称和网址。提取质量参数与 requestId 逐项核对。访客选编无写请求、原文自动请求或本地存储泄漏。403 保持选编能力，模拟 503 重新连接至访客，取消替换、剪贴板被拒、空文件、过大、编码错误、伪造 HTML、文件读取与新输入的竞态均验证。 |
| P5 | 通过 | 修正测量方式后，next typegen、全树 tsc --noEmit 和四个改动 TS/TSX 文件加新增 Node 用例 ESLint 均退出 0，ESLint 无警告。最终版专项浏览器 8/8、原有浏览器 15/15。末轮见 static-final.log、lint.json、browser.log、legacy.log。文档和代码显式按 UTF-8 重读，提交范围按路径复核。 |

### 复测

在仓库根目录使用既有依赖，按本机开发服务启动步骤在独立端口 5175 运行当前工作树。可用以下命令复测。若与主树共享 node_modules，先为 Vite 指定独立 cacheDir。本机通过 Vite 的 createServer 传入临时目录和 127.0.0.1:5175、strictPort，未更改项目配置。旧工具脚本由输出目录调用以隔离截图。

```powershell
node --experimental-strip-types --test tests/press-product.test.mjs tests/tools-v7.test.mjs tests/storage-panel.test.mjs tests/workspace-auth.test.mjs
node ./node_modules/next/dist/bin/next typegen
node ./node_modules/typescript/bin/tsc --noEmit --pretty false --tsBuildInfoFile "$env:TEMP/press.tsbuildinfo"
node ./node_modules/eslint/bin/eslint.js modules/zhiliu-radar/app/home.tsx modules/zhiliu-radar/app/press.tsx modules/zhiliu-radar/lib/press.ts modules/zhiliu-radar/lib/press-report.ts tests/press-product.test.mjs
python -B -X utf8 scripts/verify-press-product.py http://127.0.0.1:5175 --out outputs/v7/press
python -B -X utf8 scripts/verify-tools-v7.py http://127.0.0.1:5175 --module 2 --role all
```

### 边界

本轮验证本机 Chrome 和模拟触屏，打印验证使用 print 媒体。仍待真机、系统打印、用户代码复核与人工验收。离线文件在支持 CSS `:has()` 的浏览器中可筛看，旧浏览器显示全稿。页面统计反映输入资料，未自动访问或核验站点内容。实名登录、生产写入、外站抓取、付费模型、部署和上线均不属本轮验证。
