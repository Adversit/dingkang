# 010 · 晚灯选集验收

使用本机 Chrome、合成访客与合成账号、原创或合成材料。临时输出在 `G:/AI_projects/1124/outputs/v8/tools/evening-book/`。以下为执行前的场景，结果按实际证据追加。

| 场景 | 核对方法 |
| --- | --- |
| B1 | 四个主题分别从主站打开晚灯，空白看样书、有内容看当前篇，核对封面与目录一致。 |
| B2 | 多选本机旧稿及异常文件，试改书名、章名与日期，删除部分记录，再次导出。断网、键盘和手机触控都保留操作路径。 |
| B3 | 设置合成留页、对话和记忆标记，先按默认内容导出，选择后再导出，检查切账号、主体身份、存储、请求和离开保护。 |
| B4 | Node 验证筛选与安全编码，Python 读取导出字节、解析 XML 并检查引用。独立 EPUB 阅读器实际打开、查看位置与可检索文字。 |
| B5 | 访客与原生账号的手账、插画、重试与原离场约束回归。执行类型、ESLint、UTF-8 和差异检查。 |

## 检查环境

站内既有 EPUBCheck 5.4.0 离线包 SHA-256 为 `33350c61038e71dfb3d45a76aed04bf5481e6d5500cb780f6e98db8bbd15a28c`。与 [009 小说成书记载的官方摘要](../009-experiences/novel-edition.md) 相符，逐一核对 40 个 JAR 文件内容与清单无差异，无新安装。

## 容器起步

`node --experimental-strip-types --test --test-reporter=spec tests/evening-book.test.mjs` 首次因新模块未建立而报错，完成日期顺序、篇目、去重、文字和打包逻辑后 6 项通过。见 `red.txt` 和 `book.txt`。最终复查另记。

## 首轮浏览器与阅读器

在 `127.0.0.1:49316` 的 Vite 中用本机 Chrome 和原回归脚本的访客拦截器，390、1440 与 320 三次进入样书、翻阅、下载。初版 `sample-390.epub` 为 346858 字节。EPUBCheck 5.4.0 按其 3.4 规则检查，0 致命、0 错误、0 警告、0 信息。PyMuPDF 实际读取五页并定位三篇，改用 330×520、18 号字后重排成七页。320 窗口的阅读区正文只能显示两行，需要扩大。

Vite 启动后原 `.next` 的框架路由类型失配，直接 tsc 报 4 项。先 `pnpm exec next typegen` 后 `pnpm exec tsc --noEmit --pretty false --incremental false` 退出 0。封面最初同步更新状态被 hook 规则检出，随后改为按动画帧合并绘制并核对书名、日期与当前渲染版本，最终静态结果另记。

## 操作与失效分支

- `verify-evening-book.py --groups layouts` 在 Chrome 159.0.8154.113 分别使用经典、夜航、轨道、暖居。1440×900、390×844、320×568 的 12 组均有入口、书衣与试读截图。窄屏翻开后可阅读大幅正文，返回目录恢复原操作。320 初版标题换行、封面挤压下载区，已改为紧凑的横放书衣，见 `kinetic-320-cover.png`、`kinetic-320-read.png`、`layout2.txt`。
- `--groups local` 桌面与手机断网后混合导入旧稿和普通文本，重复、坏日期、非 UTF-8、过大文件均提示。删除、手动改题和改日、选择自评心情、两次下载后核对 EPUB 原文、无外链、书脊、目录及封面。访客正稿未改，离开仍需确认，重开选集只见当前页，见 `local.txt`。
- `--groups account isolation faults` 已复查合成账户页面多次加入、整月加入与按篇去重，历史关闭不显示私有入口，未改正文或 API 存档。主站从账号甲换乙，再到访客，每次选集关闭，未复用上一人留页。32 个文件被拒绝，随后 31 篇含 12000 字单篇正常交付，独立读取在默认与手机字号形成 50、116 页。模拟封面编码失败重试后成功，生成中关闭未触发迟到下载。见 `access.txt`。
- 复用 Vite 库模式对打包入口单独执行内存构建，校验 OPF 容器随模块输出及零未打包依赖，结果见 `vite-lib.txt`。原回归 `scripts/verify-letter-product.py` 的 layouts、local、album、account、faults 五组均通过，见 `previous.txt`。

## 横屏与隐私复验

- 在 812×375 补入四种横屏，检验下载按钮中心命中、无遮挡、选集整体不溢出及标题行高。320×568 收紧封面与工具栏，三篇目录与底部按键同时可见。四种主题、四种尺寸 16 组见 `final.txt` 与 `final/`。初版 11 份下载件分别经 EPUBCheck 独立检查通过。
- 再次覆盖打开旧稿中关闭、另一次选集不接收迟到文件。序列化检查本机浏览器的 localStorage、IndexedDB、sessionStorage 以及地址中均无注入的隐私标记。两次切换已用主站的前台会话核对逻辑触发。见 `privacy.txt`。原手账回归五组在窄屏调整后重跑也通过，见 `previous-final.txt`。
- 复查保存契约发现账户历史允许 20 字自填心情，范围超过当前五种选项。改为尊重旧页自填值，在明确勾选时原样排版。用户已修改的样书书名在首次导入后保留，心情选择重置关闭。最终复测在下节。

## 交付复核

北京时间 2026-12-26，独立开发服务 `127.0.0.1:49316`，本机空浏览器上下文。交付记录对应 `delivery.txt` 和 `delivery/`，其他截图保留为中途依据。

- `node --experimental-strip-types --test --test-reporter=spec tests/evening-book.test.mjs tests/letter-product.test.mjs tests/personal-storage.test.mjs tests/novel-edition.test.mjs tests/tools-v7.test.mjs tests/storage-bridge.test.mjs tests/identity-isolation.test.mjs` 共 82 项通过，无跳过，见 `associated.txt`。后续书名保留和旧心情改动在浏览器组件中复查。
- 先前置 `pnpm exec next typegen`，再执行 `pnpm exec tsc --noEmit --pretty false --incremental false`，退出 0。对晚灯目录下 book-app.tsx、evening-book.ts、book-jacket.ts、letter.tsx、evening-app.tsx 和 `tests/evening-book.test.mjs` 用 `node node_modules/eslint/bin/eslint.js` 检查，退出 0，无诊断。对应最后的 `types-delivery.txt` 和 `lint-delivery.txt` 为空。
- Chrome 159.0.8154.113 共 16 个外观与视口组合，四种主题分别验证 1440×900、390×844、320×568 和 812×375。核对页面可见入口、44 像素触控目标、16 像素按钮文本、键盘与触屏翻页、退出归还焦点、低动态和无横向溢出。桌面与手机各一次复核离线输入、旧稿与账户边界，包括改过书名后加入第一篇仍保留书名，用户勾选时自填心情可见并写入 EPUB。取消下载、切号和临时存储标记专项重跑通过。
- 选集及其阅读顺序只在晚灯当前对话框内保留。重新打开时从当前正稿或独立样书开始。用户可拿走 EPUB，但继续编辑原稿请保留原 Markdown 或使用手账保存。未在设备安装新程序，未向在线检查器提交任何文字或书稿。

- 完整命令为 `python -X utf8 -u scripts/verify-evening-book.py --base http://127.0.0.1:49316 --out G:/AI_projects/1124/outputs/v8/tools/evening-book/delivery --epubcheck $jar --java $java.FullName`，其中 `$jar` 与 `$java` 分别沿用上述 EPUBCheck 5.4.0 和本机 JRE 21.0.11。共 13 份文件通过 ZIP、独立 XML 解析、资源与个人字段、章节和阅读顺序检查。每份均在 PyMuPDF 重开、重排，逐份运行 EPUBCheck 的结果为 0 致命、0 错误、0 警告。交付用 `delivery/sample.epub` 为 346857 字节，SHA-256 为 `9501ed0c15cd566afe98c46fb7f6b155a2f74020dd5f115294861c2f7565f312`。每次重新制书使用独立书号和生成时刻。
- `python -X utf8 scripts/verify-letter-product.py --base http://127.0.0.1:49316 --groups account local faults` 对最新改动重跑通过，见 `previous-delivery.txt`。49316 服务在浏览器验证后关闭。

## 人工复核路径

1. 在「个人管理」打开「晚灯」，或访问 `/?app=wandeng-evening&style=cozy`。保持正文空白，点湖景上的「做成电子书」，翻开《一叶知秋》并下载样书，在常用 EPUB 阅读器中从目录跳章、改变字号。
2. 返回手账写几句，重新打开选集；多选以前下载的 Markdown 手账或 UTF-8 文本，点篇名改日期，移除不想留的记录。选择是否附上心情，下载后检查只包含想保留的内容。关闭选集后原稿还在。
3. 已启用历史并有留页时，选择「选账户留页」，切换月份，单篇加入或整月加入，再核对日期和目录。普通文本采用导入当天，日期可手动修改。

实测浏览器为桌面 Chrome 和手机视口触控模拟，独立阅读器为 PyMuPDF。实体手机、第三方阅读 App、真实账户和生产构建未在本专项测试。用户代码 review、手动验收以及上线由主控另行跟踪。
