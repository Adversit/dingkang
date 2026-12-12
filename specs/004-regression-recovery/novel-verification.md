# 004 小说工作台回归验收

2026-12-02 在 Windows、Node 22.14.0 的工作树上验证。原有六组 51 条断言通过 51 条，其中包括 [004 诊断记录](./TEST-RECORD.md) 中的 44 项失败。新增的 V4 正文恢复用例通过 8 条。七组共 59 条通过，失败、跳过均为 0。

## 两个可到达的工作台

门户默认进入 [V4 正文与六节点视图](../../public/apps/novel-studio/canvas.html)。[共同侧栏](../../public/apps/novel-studio/studio-shell.js)提供「高级创作」，任何小说原生页面都可进入，多幕创作结束后可点「创作画布」返回正文。[高级页面](../../public/apps/novel-studio/advanced.html)复用了提交 `8ce3933` 中最后一个通过原 51 项断言的[执行脚本](../../public/apps/novel-studio/advanced.js)和[版式](../../public/apps/novel-studio/advanced.css)。六组旧用例改为加载这个公开页面实际执行的脚本，保留原有名称、输入和断言。

| 入口或操作 | 实际保护与验证 |
| --- | --- |
| 正文保存、定稿与模型请求 | 本地输入与服务端草稿、定稿、场景及预览依据分别核对。草稿或定稿失败时停止编译和模型请求。写入期间输入的新文字留在编辑器中。已有相同正文版本时复用该版本。实现见 [canvas.js](../../public/apps/novel-studio/canvas.js)，服务端回执见 [store.mjs](../../modules/novel-studio/server/store.mjs)。 |
| 待确认保存与编辑恢复 | 按登录账号保留原命令 ID、期望版本和内容。按账号、作品、章节保存本页编辑和候选。重放命令后显示服务器确认的状态；发生版本冲突时用户先读取云端原文，对照后决定下一次写入。回归用例覆盖写入前断线、已提交后掉包、401、409、刷新、换账号与中途继续打字。[正文回归测试](../../tests/novel-v4-save-recovery.test.mjs) |
| 模型与候选 | 模型目录失败有可见状态，保留手输模型、刷新和新标签模型设置。返回结果绑定预览散列、场景修订与档案版本。模型请求发出后发生中断或超时时标出结果、费用的不确定性，保留原候选，重新生成由作者触发。采用候选后仍需明确保存。[V4 正文实现](../../public/apps/novel-studio/canvas.js) |
| 设定的证据与批准 | V4 填入原文摘录及陈述，按实际 `propose_fact` 契约保存提案。作者从「进入事实审阅」进入已有的准备报告、填写判断、批准、提交步骤。后端重新核对当前依据。[事实工作台](../../public/apps/novel-studio/consistency.js) · [正式批准服务](../../modules/novel-approval/service.mjs) |
| 高级创作 | [自动多幕](../../tests/novel-auto-canvas-ui.test.mjs)、[画布验收](../../tests/novel-canvas-acceptance.test.mjs)、[节点、输入与恢复](../../tests/novel-canvas-workflow-ui.test.mjs)、[画布主操作](../../tests/novel-canvas.test.mjs)、[模型选择](../../tests/novel-model-picker-ui.test.mjs)、[大纲导入、隔离和恢复](../../tests/novel-portable-plan.test.mjs)分别在实际高级入口的脚本上执行。 |

## 执行记录

从仓库根目录执行，通过结果见本机 `.sites-runtime/004-regression-recovery-20261202/novel-final.tap`。

```powershell
$suite = @(rg -l 'public/apps/novel-studio/(canvas|advanced)\.js' tests -g '*.test.mjs')
node --experimental-strip-types --test --test-concurrency=3 @suite
```

Chromium 140.0.7339.16，1440 × 1000。使用新的浏览器上下文、回环 HTTP 服务、仓库工作台 HTML/JS/CSS，以及生产 `executeCommand`、`readArchive`、`requireGuardedFactCommit` 和 `executeGuarded`。存储适配器只使用测试进程内存。模型响应和两章 SSE 为本地合成数据。

1. 打开已有定稿章节，在另一个 HTTP 请求中修改云端草稿，再在 V4 输入新正文并点 AI 续写。浏览器收到真实存储服务的 409，此时只有草稿 POST。点「读取云端版本」，核对两份文字并保留本地编辑。再次点击续写，请求依次为 `save_draft → save_revision → context → draft`。
2. 刷新后读到上次候选，点追加，保存时让请求到达存储服务后丢弃 HTTP 响应，再输入更新的正文。刷新并点「重试原操作」，完整请求体与原命令相同。档案版本停在 6，第二次输入仍在编辑框，明确保存后进入最新定稿。
3. 在 V4 填入原文摘录创建提案，在事实审阅页依次生成报告、填写判断、批准、确认正式提交。读回同一档案，已确认事实为一条。
4. 从侧栏进入高级创作，输入构思并导入两张章卡。启动创作后，实收请求含 `一：寄信`、`二：收件`，两章模拟流式内容出现在页面。点「创作画布」返回，读到步骤 2 的定稿。上述路径的页面异常计数为 0。

本机浏览器脚本、HTTP 夹具、JSON 回执及截图分别为 `.sites-runtime/004-regression-recovery-20261202/` 下的 `novel-browser-check.py`、`novel-browser-fixture.mjs`、`novel-browser-evidence.json`、`advanced-browser.png`。本轮覆盖浏览器操作和真实领域服务，线上登录、真实供应商、生产 D1、用户手动验收及发布均未在这份记录中执行。
