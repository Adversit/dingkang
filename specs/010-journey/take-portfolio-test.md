# 010 · T01 作品试用与离线交付验证

[专项规格](take-portfolio.md)，2026-12-25 北京时间。codex/v7-tools，起点 efea0c4。真实 Chromium 内核，模拟触屏、访客与账号，使用项目自带公开素材。端口 http://127.0.0.1:49314。临时截图、离线包和浏览器检查放工作区的 outputs/v8/tools/。

## 首轮检查

- 22:29–22:31，`python -X utf8 scripts/verify-portfolio-v7.py --base http://127.0.0.1:49314 --cases gallery recovery` 在 classic、night-harbor、kinetic、cozy 与 320、390、812 横屏、1440 四档共 32 组上下文通过。覆盖分享白名单、四件试用、产品方案、原授权边界、失败与重载。脚本另加 --out 指向本地 gallery 目录。
- 22:30，`node --experimental-strip-types --test tests/portfolio*.test.mjs` 17/17。包含四种交付分支、受损原件拒绝、手势和已有导航。
- 22:29，TypeScript 退出 0。对触达文件按零警告运行 ESLint 初检，page.tsx 和 WorkPreview 各有两个 @next/next/no-img-element 警告，因此该条命令未通过。后续对照基线并记录。

- 22:32–22:35，`scripts/verify-portfolio-touch.py` 五组通过，含轻触、竖滚、横拨、中断、键盘与声音图；`scripts/verify-portfolio-v7.py --cases launch workbench --widths 1440 390` 四主题 16 组通过。采用同一端口与独立临时目录。
- 22:33，使用 ESLint.lintText 按相同文件路径对照 efea0c4 及工作区，page.tsx 为 2 条既有原生 img 警告，WorkPreview.tsx 同为 2 条。没有新增检测项。
- 22:32–22:35，专项验证第一次读取万花琴节点超时。现有离线演奏脚本读完曲谱即移除 template，改为检查下载字节中的 JSON 加实际八拍按钮。390 触屏的独立四件作品下载、断网操作、身份切换、之前的原模块返回、未完成下载与篡改 PDF 的拒绝均通过。实测发现暖居路书点击区遮住昼夜提示，调序后用相交检查复测。桌面轨道镜面圆角裁掉两个按钮，改为布置在圆内。随后 1440、390、320 四主题可用，812 横屏复制链接后的非交互提示一度挡住沙盘链接，继续核对。

## 复测与自审

- 22:38–22:39，主控核准在全局仅有文字和图标的状态提示条设置 pointer-events: none。Chrome 159.0.8154.113 的 scripts/verify-portfolio-take.py 通过 1440×900、390×844、320×680、812×375、920×620 五档合计 80 项作品布局与连续操作，逐项核对点击中心、边界、按钮文本与标注位置，检查复制后提示条的有效样式。作品切换、身份失效、原模块返回、失败/重试与取消均通过。四作品的离线重开和原件提取在 390、1440 各跑两套主题。
- 22:39，联合 Node 58/58。改动文件 ESLint 0 错误和 4 条既有警告，除 page 与 WorkPreview 外其余触达 TS/TSX/MJS 以 --max-warnings 0 通过。pnpm exec tsc --noEmit --pretty false --incremental false 退出 0。
- 截图复查发现复盘切回漏写后，页眉仍保留导出分支，改为稳定的“本机模拟”。路书打印时隐藏操作按钮。为让证据图易读，先测点击命中再等提示消退截图，保留实际连续操作验证。另加触屏设备模拟打开离线文件、复盘页眉和路书打印检查。

## 人工验收路径

1. 在站点打开 `/?space=portfolio&view=show&work=astra&style=classic`。拨动万花琴，切至家乡打开夜景，到知证选“换一段”，在架构实验室选“补上目标月份”。依次换到夜航、轨道、暖居，再切回以上作品，确认八拍、灯光、引文和两日数量一致。
2. 在每件作品上分别选择“下载乐器”“下载路书”“下载引文”“下载复盘”。断网后直接在浏览器打开四个 HTML。改第一拍、切昼夜并另存 KML、保存两份 PDF 对照第 2 页、切回“模拟漏写”查看日程总数，再看打印预览。
3. 回到知证，从“打开证据对照”进入原工作台，用工作台菜单返回，复核刚才看到的段落。在分享按钮提示出现时立即点下一件作品，并检查分享链接只带作品、风格和页面入口。刷新或身份切换开启新一轮试用。
4. 首次下载文件时需取得同站静态素材，离线范围为已下载文件。村镇双沙盘的在线链接须联网。验收使用专用 Chrome 上下文与触屏模拟，未操作私人账号、实际设备、付费服务或部署。等待用户代码 review 与手动验收。

## 定稿复验

- 22:39–22:41，`python -X utf8 -u scripts/verify-portfolio-take.py --out G:/AI_projects/1124/outputs/v8/tools/works` 退出 0。五档 80 个画面全部通过。经典、暖居在 1440 与 390 的 16 次独立 HTML 下载及断网重开均通过，断网时无 HTTP 读写。样本字节数分别为万花琴 171975、路书 515241、引文 122846、复盘 4213。实取 PDF 与 KML 逐字节核对，操作八拍与灯光切换、复盘分支和打印样式。另验证进入知证返回与前进后退、模拟登录及 401 后清空、PDF 被替换时拒绝下载、恢复重试与切走取消。
- 22:40，`node --experimental-strip-types --test tests/portfolio*.test.mjs tests/excerpts*.test.mjs tests/evidence-product.test.mjs tests/tools-v7.test.mjs` 58/58。再次执行除 page 与 WorkPreview 之外触达文件的严格 ESLint 及完整 tsc，均退出 0。既有四条原生 img 警告保留。
