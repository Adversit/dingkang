# 010 · T09 摘录复核验证

对应 [专项规格](return-tools.md)，2026-12-25 北京时间。本地 codex/v7-tools，基线 `ecba199`。工作树内 Vite 单独监听 127.0.0.1:49314，隔离缓存。浏览器采用项目已安装的 Python Playwright、Chrome 和合成资料，账号与工作台 API 使用本地响应夹具。

## 开发检查

- 22:10—22:11 `node --experimental-strip-types --test tests/excerpts-transfer.test.mjs` 首次报缺少 excerptArchive。实现后一起运行 `tests/excerpts*.test.mjs` 得 9/9，含同名错件、重复原句、改名、页行定位、损坏、旧版、含脚本式批注与 100 条长批注。
- 22:13 `scripts/verify-excerpts.py http://127.0.0.1:49314 --area reader --width 390` 原流程通过，截图 `outputs/v8/tools/guest-390-{home,read,notes}.png`。重开与更换在已打开资料时使用不同文件筛选。旧生成的 Next 类型声明缺少 routes.js 的四个字段，执行 `pnpm exec next typegen` 后 `pnpm exec tsc --noEmit --pretty false --incremental false` 退出 0。

## 浏览器与文件复核

22:19，Chrome 159.0.8154.113，Playwright 合成资料。以 `python -X utf8 scripts/verify-excerpts-transfer.py --out G:/AI_projects/1124/outputs/v8/tools` 验证 1280×840、390×844、320×680。三档均通过，桌面键盘与窄屏触控操作分开。独立浏览器在断网环境打开 3988 字节的首稿，不发起 HTTP 请求。第 11 行和第 10 行相同，复核准确勾选第 11 行。在另一已载入的访客工作台断网操作，支持两份文件任意顺序、分次选择与改名，重名错件、改过的文件和取消替换保留原稿。延迟释放的读取在取消后没有覆盖刚写的批注，离开保护生效。重新编辑后导出的次稿再次重开。合成 PDF 第 2 页与 HTML 同选可恢复，保持 PDF 已载入后，断网单选 HTML 可定位原页文字。未验证断网首次获取工作台和 PDF 阅读器。

22:16–22:19，重跑 `scripts/verify-excerpts.py` 的 reader 六种宽度（1280、820、390、375、320、812）、pdf 三种宽度（1280、390、320）、errors、roles 及 `scripts/verify-evidence-product.py --area handoff --width 390` 通过。旧脚本用 runpy 指向上述同一临时产物目录。覆盖模拟访客、受限会员、站主、空课题和双 PDF 清单反序重载。截图、可读 HTML 与批注二稿在工作区 `outputs/v8/tools/`。

22:19，`node --experimental-strip-types --test tests/excerpts*.test.mjs tests/evidence-product.test.mjs tests/tools-v7.test.mjs` 通过 41/41，包含改写版本、超限批注、虚假位置、附加字段与过量条目的拒绝。

22:20，触达的四个模块 TS / TSX 和专属 Node 测试运行 `pnpm exec eslint --max-warnings 0` 零诊断，`pnpm exec tsc --noEmit --pretty false --incremental false` 退出 0。检查桌面复核右上角按钮断字后改为单行，并在浏览器脚本加入高度断言。全部 9 个文件按 UTF-8 复读，无替换字符或连续问号。

## 手动验收路径

1. 打开 `/?app=zhizheng-research` 的「证据对照」，选「单份摘录」，导入有文字层的 PDF 或 UTF-8 TXT、MD。选择几段，写标题和批注。窄屏点「已选」切到批注区。
2. 点「下载摘录单」，断网后直接用浏览器打开 HTML。核对标题、每条引用、位置、批注及文末来源指纹。打印预览查看完整内容。
3. 回到已打开的知证，选「重开摘录单」。同时选 HTML 和原件，或先选 HTML 再按提示指定原件。点击页码或行号，修改批注并下载第二版。若先打开了原件，直接选 HTML 即可。
4. 把原件改一个字再试，检查不匹配提示。旧版只读网页仍可离线打开。

自动化与代码检查覆盖上述既定范围。等待用户代码 review、实体手机及人工体验，部署与生产状态由主控记录。
