# 012 · 知证本机试读验证

2026 年 12 月 30 日，北京时间。分支 `codex/v10-desk` 起点 `7db55d0`，工作树 `G:/AI_projects/1124-trees/v10-desk`。本批日志在 `outputs/v10/desk/r4-*.log`，截图与下载在 `outputs/v10/desk/research`。

- 01:51　`pnpm assets:restore` 核对 15 项，0 项需要恢复（assets）。启动本机 Vite 49421，缓存置于工作树内。
- 01:52　`python -B -X utf8 work/v10/ed-research-before.py` 进入站内知证访客 iframe。使用项目已有 HTTP 隔离夹具和公开原创设计说明，实看 `r4-before-phone.png` 和 `r4-before-desk.png`。旧示例共 37 段，前八段中有页眉、文件名、版本和「屏幕上还有」等断句。未读取真实用户的课题或论文。
- 01:58–01:59　`node --experimental-strip-types --test tests/reading-guide.test.mjs` 首次因模块还未建立而失败（red）。实现段号定位及批量选入后，首批 9/9 通过（core-a），含中英文、参考文献、代码块、跨页重复页眉、超限拒绝与已有批注保留。极短行和重复标题组成的 29.5 万字测试用例约 83 毫秒，属于本机单元测试用时，页面流畅度另验。
- 02:01　`python -B -X utf8 scripts/build-reading-example.py public/assets/zhizheng-research/retrace-v1.pdf` 生成 61,739 字节的原创两页 PDF（pdf-a），使用本机 Noto Sans SC 与 Bold 字体子集。脚本自检问句、方法、结果和局限与原始页码。`pdftoppm -png -r 88 public/assets/zhizheng-research/retrace-v1.pdf outputs/v10/desk/research/retrace` 渲染两页，实际查看 `retrace-1.png`、`retrace-2.png`，逐行核对 2/6 和 5/6 两组数字、图例和教学标注。
- 02:05–02:07　`node --experimental-strip-types --test tests/reading-guide.test.mjs` 新增教学文件指纹后 10/10（core-b）。`python -B -X utf8 work/v10/ed-research-look.py` 以访客方式打开实际 iframe，390、1440、320 初版识别 4 类原句及页号，与 PDF 文字层一致（look-a）。查看 `r4-before-ui-demo-{390,1440}.png` 和 320 截图，窄屏下载原件行换行，速读操作连续被挤到屏幕下面，标题沿用「资料摘录」，继续改善。此临时布局预览仅在内嵌页面试换主题属性，最后一轮另走工作台入口。
- 02:05–02:08　`node_modules/.bin/tsc.cmd -p work/v10/tsconfig-research.json --pretty false` 初次未包含主站声明，且栏目识别使用了项目 es2017 目标不支持的 dotAll 修饰符（ts-a）。在临时配置补入 `lib/hub/storage-panel.ts`，识别代码直接匹配换行，同一命令退出 0（ts-b）。本轮 `node_modules/.bin/eslint.cmd modules/zhizheng-research/app/local-review.tsx modules/zhizheng-research/app/local-excerpts.tsx modules/zhizheng-research/lib/reading-guide.ts modules/zhizheng-research/app/reading-guide.tsx modules/zhizheng-research/lib/local-excerpts.ts tests/reading-guide.test.mjs` 退出 0（lint-a）。
- 02:10–02:11　再次运行 `python -B -X utf8 work/v10/ed-research-look.py`，核对 `r4-v2-demo-320.png` 和 `r4-v2-home-390.png`，首屏显示篇名、教学提示、结果和摘录操作。夜航选中标签的浅字与浅底对比不足，改为深色文字。
- 02:13–02:14　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area layout` 初测把关闭的「粘贴摘录」内部按钮统计在内（layout-a）。`python -B -X utf8 work/v10/r4-issue.py` 确认隐藏提交控件返回不可见，随后按浏览器真实可见性统计；重跑发现暖居「粘贴摘录」的 summary 只有 42 像素高（layout-b），已改为直接限制 summary 最小高度 44 像素。
- 02:14–02:15　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area layout` 入口四主题各 18 种宽度通过，经典 801 宽的示例题名末尾被截（layout-c）。截图 `outputs/v10/desk/reading/guest-801-failure.png` 可见题名与下载区共用一行。改为根据输入所在容器分配的宽度计算字号。将 `--area` 改成 `walk` 后，320、390 触控与 1440 鼠标键盘都通过（walk-c），含示例原件下载、原页、PDF 版面、逐条选择、写批注、批量选择、撤销、真实主站菜单切主题、下载 MD 和 HTML、原件重开及旧示例读取。
- 02:15–02:16　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area files` 三种尺寸的混合语言资料、筛选定位、批注保留、取消替换和错误原件均通过（files-d）。同脚本的 `--area errors` 检查示例文件指纹错误、重试、普通随笔和 99/100 段时批量阻止、单项及撤销。`--area roles` 合成有课题站主、受限成员及无课题账号通过（roles-d）。`--area layout` 通过 144 个布局，四主题实际主站菜单切换 × 入口与速读 × 18 种视口（layout-d）。

- 02:16–02:20　`node work/v10/check-research-css.mjs` 用项目 Next 的 CSS 模块解析器检查两份样式，退出 0（css-a）。`node --experimental-strip-types --test tests/reading-guide.test.mjs tests/evidence-product.test.mjs tests/excerpts.test.mjs tests/excerpts-transfer.test.mjs tests/tools-v7.test.mjs tests/v9-research.test.mjs tests/portfolio-touch.test.mjs tests/portfolio-take.test.mjs tests/workspace-auth.test.mjs tests/hub-launchpad.test.mjs` 91/91 通过（znodeSet-a）。`python -B -X utf8 scripts/verify-excerpts-transfer.py http://127.0.0.1:49421 --out outputs/v10/desk/reopen` 12 组通过（zlegacy2-a）。`python -B -X utf8 scripts/verify-excerpts.py http://127.0.0.1:49421 --area all` 77 项 PASS、0 项 FAIL（zlegacy-a）。覆盖离线重连、受限用户、双份 PDF 对读、版面、下载、恢复与替换。浏览器后端夹具提供合成登录和课题状态。

- 02:20–02:23　查看 `r4-actual-demo-{320,390,1440}.png` 与 `r4-actual-home-390.png` 实际菜单切换后的四主题截图。核对发现示例题名会让清空后的空白页继续提示离场，带走示例片段的原来源栏也没有教学提示。`node --experimental-strip-types --test tests/reading-guide.test.mjs` 新增标题、引用区和半段截断测试后首次 10/13（head-red），调整临时匹配键与原始偏移检查后 13/13（head-a）。加入示例更名和同名资料测试首次 13/14（source-red）。将示例指纹、题名和教学标记收至本机摘录层，后续同命令 14/14（source-a）。未修改还原数据格式。

- 02:24–02:25　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area walk` 与 `--area files` 三种尺寸通过（walk-e、files-e）。在隔离的剪贴板替身中读回来源、四句原文和批注，检查下载的 MD、HTML 都带教学说明，普通资料无此字样，默认题名不触发离场拦截。将布局尺寸检查扩展到顶栏后，812 横屏「退出摘录」「更换资料」「重开摘录单」受旧双文档紧凑样式影响，实际只有 33 像素（layout-e），调整紧凑规则的适用范围。

- 02:25–02:26　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area coverage` 在只有一类、两类和三类的长文中，四主题 5 种视口共 60 种组合通过（coverage-f）。点开第 100001 行，核对全角数字和负值、原句在视窗中可见、关闭焦点、最后一段按钮不重复，加入和撤销。检查 `r4-reading-partial.png`。同一脚本 `--area layout` 四主题、两种页面和 18 个视口再次通过，新增的顶栏最小 44 像素检查通过（layout-f）。`node_modules/.bin/eslint.cmd modules/zhizheng-research/app/local-review.tsx modules/zhizheng-research/app/local-excerpts.tsx modules/zhizheng-research/lib/reading-guide.ts modules/zhizheng-research/app/reading-guide.tsx modules/zhizheng-research/lib/local-excerpts.ts tests/reading-guide.test.mjs modules/zhizheng-research/app/reading-lamp.tsx` 与局部 tsc 退出 0（zlint-b、zts-b）。两份 CSS 通过项目 CSS 模块编译（zcsscmd-b），同上 10 份 Node 测试 95/95（znodeSet-b）。

- 02:27–02:29　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area landscape` 首次进入 812 × 375，原句可见比例 0（landscape-red）。同脚本 `--area walk --width 1440` 新增 Enter 触发批量选择后失焦（walk-red）。短屏打开导读时主动滚至文件来源和原句，键盘触发批量和撤销后回到可操作的当前原句。四主题实际横屏入口和键盘路径复测通过（landscape-g、walk-g），18 宽度布局含数字和单位同框通过（layout-g）。查图 `r4-opening-812.png` 发现左上角文件图标与悬浮菜单交叠，补充短屏菜单留白及对应检测。

- 02:29–02:31　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area landscape` 增加来源与主站悬浮按钮不交叠检测后，812 四主题通过（landscape-h）。同脚本 `--area motion` 模拟普通和减弱动效环境，轨道原句切换动效为 0.23 秒，开启减弱动效后动画关闭（motion-h）。另跑 `python -B -X utf8 work/v10/r4-edge.py` 在 320 × 568、568 × 320、667 × 375 取图测量（edge-h）。568 宽的轨道、暖居主题原句已可见，底部按钮分别超出视口约 22 和 42 像素，调整窄屏分栏断点，将 568 × 320 纳入正式布局和横屏脚本。

- 02:31–02:32　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area landscape` 568、812 共八次横屏打开均可直接读到结果和按钮（landscape-i）。`--area layout` 扩展为 19 视口、152 个组合（layout-i）。检查 `r4-opening-568.png` 时发现暖居有行首逗号，将短数值和单位改为行内连排，十个全角字符以上的长数值允许自然换行，避免撑破窄屏。局部 tsc、ESLint、CSS 和 95 个 Node 用例退出 0（zts-i、zlint-i、zcsscmd-i、znodeSet-i）。`python -B -X utf8 scripts/build-reading-example.py work/v10/retrace-again.pdf` 再次生成 61,739 字节，SHA-256 与仓库中待发布的 PDF 相同，逐字节相等（pdf-i）。

## 最终版本核对

- 02:32–02:34　`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area all` 退出 0（zcmd-final，Chrome 159.0.8154.113）。四主题、19 视口、入口和打开示例 152 个布局组合；320 和 390 触控、1440 键鼠各走原件下载、四句定位、核对 PDF 版面和返回、批量增删撤销、编辑、主题保留、模拟复制、真实文件下载、重开与旧示例。568 与 812 横屏首次进入 8 次可直接核对。1 到 3 栏长文再测 60 个布局组合。含普通文字无证据、错误和改名文件、取消替换、100 条上限、合成课题和权限状态。轨道动效实际 0.23 秒，模拟系统减弱后关闭。最终复查 `outputs/v10/desk/r4-ready-demo-{390,1440}.png`、`r4-ready-opening-568.png`，数字与单位连排，未出现上轮的行首逗号。最终 TSX、TS 和脚本对应 ESLint、局部 tsc、两份 CSS 模块编译退出 0（zlint-final、zts-final、zcsscmd-final）。

- 02:34　`python -B -X utf8 scripts/verify-excerpts-transfer.py http://127.0.0.1:49421 --out outputs/v10/desk/reopen` 再次跑过 12 组访客交接用例（zlegacy2-final）。`python -B -X utf8 work/v10/r4-independent.py` 用本机 Python HTML 解析器、SHA-256 和 PyMuPDF 独立交叉验证三个尺寸实际下载的 HTML、MD、PDF（handout-final）。每份四段引文都在标注的物理页中，批注、教学提示和原件摘要一致。HTML 交接包校验一致，无外链资源，未选示例句未传入文档。

- 02:34–02:36　`python -B -X utf8 scripts/verify-excerpts.py http://127.0.0.1:49421 --area all` 退出 0，日志 77 行 PASS、0 行 FAIL（zlegacy-final）。含原有 PDF / TXT / MD、双文档版本对照、跨会话原件换序、交接包校验、原件替换失败和取消、权限及课题路径。模拟账号下出现的 `GET /ai` 为配置状态夹具，未发送推理请求。

- 02:36–02:37　`python -B -X utf8 work/v10/r4-direct.py` 首次先进入经典，再临时跳转夜航，工作台重新启动时的 `GET /workspace` 被夹具计入本地阅读操作，脚本报错（direct-final）。将临时脚本改为第一次导航直接进入夜航，保留原有请求拦截。按 `/?app=zhizheng-research&style=night-harbor` 直接进入，实测点开原句与 PDF 版面并关闭，通过（direct-fresh）。

- 02:37　删除验证脚本未用的 `import re` 并以 AST 核对余下行为不变，`python -B -X utf8 scripts/verify-reading-guide.py http://127.0.0.1:49421 --area motion` 退出 0（syntax-final）。停止本工作树 Vite 后，`pnpm typecheck` 完成 Next 路由生成及全仓 TypeScript 检查，退出 0（types-final）。用 UTF-8 逐份回读这批源码、测试及文档，另查 PDF 摘要。

## 复核入口与范围

1. 工作树执行 `pnpm assets:restore`，使用本机开发服务，脚本的 URL 参数替换成对应的回环地址。浏览器脚本须能启动 Chrome，使用已有的本机课题和资料夹具。源码范围的 Node 用例可直接运行上列命令。脚本的截图与日志留在本机，未纳入仓库。临时的独立解析脚本用于额外核验，常规回归使用仓库的 `scripts/verify-reading-guide.py`。
2. 进入 `/?app=zhizheng-research&style=night-harbor`，点「试读示例 PDF」。初始结果应为「按旧页码找回 2 次，搜索原句找回 5 次，各试 6 次。」点第 2 页原文，确认与文字高亮和 PDF 一致。切到方法，选择摘录并批注，再一次加入余下三段，撤销后应保留自己的方法批注。通过工作台菜单切换主题，原句、选择和批注应保持。
3. 「下载示例原件」和「下载摘录单」后退出，使用「重开摘录单」一同选入原 PDF 和 HTML 恢复。换同名的其他文件应提示核对失败。使用个人文件时点「制作摘录单」，支持现有可读文字 PDF、UTF-8 TXT 与 MD。只有本机有明确线索的栏目会出现，其他文件保留搜索、逐段选取和手动批注。没有文字层的扫描件需先做 OCR。
4. 本次为 Windows 本地 Vite、Chrome 模拟触控和键鼠验收。两组示例数值来自六种人工改稿的计数。没有使用用户论文、真实课题、线上存储、系统剪贴板或付费模型。复杂跨栏 PDF 的句子顺序仍依赖原始文字层，应点开原件核对。生产构建、版本发布、在线账号与实体手机体验由主控另行验收。
