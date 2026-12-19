# T59 · 一稿成书验证

2026-12-19，北京时间。工作树 `codex/v7-astra`，基线 `0b5f85f`。以下使用虚构短文《渡月来信》及模拟 API，不接触实际用户草稿、账号和模型。

## 首轮检查

- 23:47，Node 22.14.0 运行 `node --test tests/novel-edition.test.mjs`。新增用例首次发现站主导出第二章时，首章署名被自动带入。将自动提取书级署名收窄到单页稿件后，5 项通过。
- 23:53，`pnpm exec eslint public/apps/novel-studio/canvas.js "public/apps/novel-studio/edition*.mjs" tests/novel-edition.test.mjs` 无诊断。Node 以 `--experimental-strip-types --test` 运行全部 `tests/novel-*.test.mjs` 和 `tests/tools-v7.test.mjs`，首次 347 项通过，0 跳过。
- 23:53，Chrome 159.0.8154.112 首次打开时，未接入文档的模板画布没有绘出标题文字。接入文档后绘制，并校正印章坐标。在 1140 × 750 逐张查看烟渡、星轨和燕归的《渡月来信》样书，烟渡封面首屏显示竖题、署名及完整印章。
- 23:53，Chrome 点击「下载 EPUB」实际获得 `outputs/v7/novel-edition/preview.epub`。Temurin 21.0.11 与 EPUBCheck 5.4.0 按 EPUB 3.4 规则独立验证，0 致命、0 错误、0 警告、0 信息。PyMuPDF 可离线打开，总计 6 页，书名《渡月来信》、作者沈一舟，目录 4 条指向第 3 至 6 页，逐页读出中文正文。

## 浏览器分项

- 12 月 19 日 23:59，Chrome 访客首次打开检查标题区域实际墨迹，分别另存三张 1200 × 1800 JPEG 并下载三本 EPUB。ZIP 解压验证三次封面图与各自书内图逐字节相同，部分选章后试读和导出都跳过未选章。退出保留未保存提醒，校对、TXT、MD 快捷下载和阅读预览可用。
- 12 月 20 日 00:00，普通成员模拟 HTTP 403，触屏视口 390 × 844、844 × 390、320 × 568。检查翻章、横屏通栏阅读、勾选和下载。主站全局降动效原有 0.01 毫秒过渡，在成书区设为零后通过零时长断言。站主模拟恢复冲突、原生保存 HTTP 409、模型列表晚到，制书区已改署名及章节选择保留。导出未发出任何新增 API 请求，草稿和待确认命令保持原样。注入标签、外链及表情均按纯文本读取。

- 12 月 20 日 00:02，整套脚本首次完成。实际导出 11 份虚构 EPUB，逐份验证 ZIP、OPF、目录、正文、图像和引用范围，60 章长稿共 492,581 个字符，末章试读与逐段比对通过。七份代表样本用 EPUBCheck 的 `--failonwarnings` 检查，均返回 0 且无警告。PyMuPDF 1.27.2.2 独立打开烟渡版，目录四个链接均能读出对应完整段落。503、插画失效、压缩库或入口模块失效、编码失败再试、断网下载、重复点击与关闭中断检查均通过。

验收清单见 [规格](novel-edition.md)。

## 12 月 20 日 00:06 最终复核

| 验收 | 结果与范围 |
| --- | --- |
| N1 | 访客、403、站主、409 及恢复草稿的浏览器模拟均通过。模型列表晚到未破坏选章。关闭移除样书窗口并把焦点送回入口。空稿引导写正文。 |
| N2 | 专项 Node 6 项，覆盖序、分卷、括号副标题、重名、未选首章署名隔离、文件名和 XML。60 章长稿导出逐段一致，阅读末章时取消又勾选相邻章节，当前滚动位置保持。 |
| N3 | 桌面 1366 × 850 和三档触屏完成初始标题墨迹、三封面、翻章、导出、键盘、降动效与横竖屏检查。旋转瞬间曾采到旧的弹窗高度。记录连续帧确认浏览器先改视口、下一绘制帧更新动态高度后，脚本改在该帧测量，完整保留下载按钮边界和横向滚动断言。 |
| N4 | 重跑 11 份 EPUB 全部通过包头、CRC、媒体、目录、页面、引用和敏感字段检查。烟渡、星轨、燕归、部分选章、站主、转义、长稿 7 份都通过 EPUBCheck，0 致命、0 错误、0 警告、0 信息。PyMuPDF 复查烟渡的作者、题名、6 页和 4 条目录。 |
| N5 | 失败和重试、重复点击、关闭中断、断网下载、原有下载与离开保护重跑通过。Node 共 348 项通过，0 跳过，改动脚本 ESLint 和 `pnpm typecheck` 返回 0。UTF-8 重读、替换字符检查和 `git diff --check` 无异常。 |

## 复现

在隔离终端运行 `python -m http.server 5175 --directory public --bind 127.0.0.1`。下列 PowerShell 命令在工作树根目录运行。浏览器验证使用本地 Chrome、Python Playwright 和 Pillow。独立阅读与校验参数另需 PyMuPDF、EPUBCheck 及 JRE。

```powershell
$files = Get-ChildItem -Path tests/novel-*.test.mjs | Select-Object -ExpandProperty FullName
node --experimental-strip-types --test $files tests/tools-v7.test.mjs
pnpm exec eslint public/apps/novel-studio/canvas.js "public/apps/novel-studio/edition*.mjs" tests/novel-edition.test.mjs
pnpm typecheck
$jar = "outputs/v7/novel-edition/checker/epubcheck-5.4.0/epubcheck.jar"
$java = Get-ChildItem "$HOME/.cursor/extensions/redhat.java*/jre/*/bin/java.exe" | Select-Object -Last 1
python -X utf8 scripts/verify-novel-edition.py --reader --epubcheck $jar --java $java.FullName
git diff --check
```

本机证据在忽略目录 `outputs/v7/novel-edition/`。包含 `verification.log`、`novel-tests.log`、`lint.log`、`typecheck.log`、三份封面 JPEG、测试 EPUB、桌面与触屏 PNG。验证工具和下载文件均不进仓库。

## 交接

打开小说工坊，写下书名、署名和两段分别以「第一章」「第二章」开头的正文。点击「一稿成书」，切换封面、取消一章并点章名试读，下载 EPUB 与封面图。在阅读器打开书和目录，再返回写作查看原稿。验收范围为本地 Chrome 模拟和独立文件验证。主站集成、真实登录、实体手机或墨水屏、正式发布和用户手动验收由主控另行记录。
