# 发行时 66 个失败结果的逐项复核

按[发行时 TAP 记录](TEST-RECORD.md)中的原名匹配 Windows 全量回归。同名断言在本次输出中具有相同结论。**Linux 全量 687/687 通过，原 66 项逐名全部通过。** 本轮使用仓库锁定版本的 Linux workerd，在 Ubuntu 22.04.5 WSL2 上执行 87 个测试文件。Windows 列单列本机创建文件链接的权限差异。[双平台运行摘要与 TAP 哈希](verification/full-runs.json)。64 个结果已通过；文件符号链接的创建受当前 Windows 用户权限限制，对应一个子项和一个父项。目录用例使用实际 NTFS junction，保留原断言。另在 Linux 6.1.0-50-amd64、Ubuntu 24.04.5 用户空间、Node 22.14.0、内核 tmpfs 上执行相同完整套件，20/20 通过，包括文件符号链接和父项。[Linux 原始 TAP](verification/asset-pack-linux.tap)。

| 原 TAP 行 | 归因 | 用例 | Windows 复核 |
| ---: | --- | --- | --- |
| 169 | A | `admin APIs deny anonymous and ordinary users, including spoofed body roles` | 通过 |
| 186 | A | `admin reads are scoped, reasoned and audited without modifying project data` | 通过 |
| 205 | A | `admin pagination bounds and direct HTML routes are protected` | 通过 |
| 224 | A | `audit failure prevents disclosure of project contents` | 通过 |
| 442 | B | `modules\\moonlit-immortal-chronicle\\tests\\storage-adapter.test.mjs` | 通过 |
| 533 | C | `AI PM Studio waits for restored account state before its first retained-key read` | 通过 |
| 553 | C | `AI PM Studio labels follow confirmed bridge states and never confirm a queued write` | 通过 |
| 662 | D | `asset directory` | 通过 |
| 678 | D | `part file` | 文件链接夹具 EPERM |
| 694 | D | `symlinked asset directories and encoded parts cannot escape the root` | 父项汇总失败 |
| 1704 | H | `blank idea streams only actual stages, accepts model and saves candidate as draft only on confirmation` | 通过 |
| 1718 | I | `stream disconnect is unknown and never auto-retries` | 通过 |
| 1992 | I | `editing model invalidates current preview before request` | 通过 |
| 2014 | H | `multi-scene streaming preserves each candidate and saves all received scenes together` | 通过 |
| 2293 | H | `planning preflight exposes prompt and draft plan requires explicit apply` | 通过 |
| 2567 | I | `unsaved automatic candidate warns before page unload` | 通过 |
| 2593 | I | `planning unreadable response is explicitly treated as possibly billed` | 通过 |
| 2614 | H | `book-mode canvas plans a full book, revises the actual returned version, then applies only reviewed chapter cards` | 通过 |
| 2635 | I | `planning failure remains visible on the canvas after the toast and stores only safe site diagnostics` | 通过 |
| 2909 | H | `planner fallback preserves its preflight and returned cards, uses the working manual selection for the next run without replanning` | 通过 |
| 3183 | H | `switch during execution updates the canvas, keeps the original run payload, and does not replay a failed step` | 通过 |
| 3517 | C | `backup accepts actual records and rejects injected IDs and invalid evidence references` | 通过 |
| 3531 | C | `previously stored untrusted IDs are escaped when rendering attributes` | 通过 |
| 3545 | C | `over-capacity backup is rejected before modifying the current state` | 通过 |
| 3559 | C | `valid import adds a distinct project; duplicate IDs leave state untouched` | 通过 |
| 3573 | C | `partial storage failure restores the prior saved values and does not add a project` | 通过 |
| 3587 | C | `heading split preserves all original text including CRLF and shows single-scene option` | 通过 |
| 3601 | C | `UTF-8 import previews without writing, and confirmation preserves original and adds split scenes` | 通过 |
| 3615 | C | `invalid UTF-8 rejects import without showing a confirmation or changing state` | 通过 |
| 3659 | I | `unconfigured model reports a real failure without displaying a candidate` | 通过 |
| 3685 | I | `a network disconnect while generating is an unknown result, not a confirmed failure` | 通过 |
| 4084 | I | `a concurrent server-side edit rejects candidate application without claiming a save` | 通过 |
| 4478 | I | `session expiry after submitting the draft retains the same recovery command` | 通过 |
| 4872 | I | `model timeout is reported as unknown rather than a completed result` | 通过 |
| 5266 | H | `primary start prepares and runs once; graph shows real stages and optional planner stays skipped` | 通过 |
| 5540 | H | `output tabs have distinct content and prompt edits survive switching tabs and page boot` | 通过 |
| 5814 | J | `node selection opens the actual stage input and output, without model requests` | 通过 |
| 6088 | I | `network interruption changes the active node to unknown instead of leaving a spinning state` | 通过 |
| 6362 | J | `mobile initially shows canvas with collapsed setup and zoom preserves viewport position` | 通过 |
| 6636 | I | `host navigation can be canceled when outputs are unsaved, and allowed navigation suppresses duplicate unload` | 通过 |
| 6657 | J | `mobile canvas primary action opens and focuses an empty brief, then starts creation after typing` | 通过 |
| 6931 | H | `optional planning stays dashed with direct bypass until a real plan is adopted` | 通过 |
| 6952 | J | `narrow layout and settings toggles preserve readable 100 percent zoom until explicit fit` | 通过 |
| 7226 | J | `expanded desktop settings own the primary action and collapsing moves it into the toolbar` | 通过 |
| 7500 | H | `public constraints and scheduled reveals travel with planner and writer; private solutions never leave the browser` | 通过 |
| 7521 | H | `new stories, accounts, books and scenes receive only their own notes and prompts` | 通过 |
| 7915 | H | `changing public profile invalidates preview while private-only edits do not change requests; a fresh brief clears old fiction` | 通过 |
| 7936 | H | `book canvas shows the mandatory planning path, two chapters and the full call count even while the plan is running` | 通过 |
| 8211 | H | `a refresh recovers the exact failed chapter, submits only a bound continuation, and keeps earlier review gaps` | 通过 |
| 8485 | H | `manual author recovery explicitly keeps original text, refuses competing pasted text and never treats prior review as complete` | 通过 |
| 8759 | H | `candidate checkpoints are isolated by account, active book/scene, draft identity, original brief and chapter plan` | 通过 |
| 9153 | H | `partial SSE reports failed check and preserves later successful evidence without starting another model call or claiming a pass` | 通过 |
| 9427 | H | `aggregate analysis nodes reserve failure for confirmed failures in every requested chapter` | 通过 |
| 9702 | I | `画布仅在真实响应后显示候选；采用通过版本检查保存草稿` | 通过 |
| 10080 | I | `发起后网络断开标为结果未知，且不自动重试` | 通过 |
| 10458 | I | `预览后修改输入不能调用旧预览；生成后 409 标示结果未知` | 通过 |
| 11470 | K | `connection list supplies actual IDs and selecting one binds request, preserves manual entry` | 通过 |
| 11491 | K | `failed list leaves manual input and avoids invented options` | 通过 |
| 11517 | K | `refresh after changing account default invalidates a pending default-model preview` | 通过 |
| 11543 | K | `model settings opens in a separate tab and does not replace the editing canvas` | 通过 |
| 11957 | H | `closing the whole tab drops sessionStorage; fresh tab with same account restores generated round 2, excludes private inputs, other account and project cannot see it, clear lasts` | 通过 |
| 11971 | H | `pasted/imported plans never claim planner identity or start a model call; only chapter notes are passed on adoption, clear and replacement are explicit` | 通过 |
| 12250 | E | `downloaded upstream originals match independent pinned Git blob identities and carry full license and source` | 通过 |
| 12273 | E | `each original download is unchanged in the all-in-one archive; v41 contains distinct modes and the original shared analysis system text` | 通过 |
| 25290 | F | `SQLite initial insert and subsequent update reject stale writers and isolate users` | 通过 |
| 25532 | G | `learning chapter pages and code references stay in the unified module` | 通过 |
