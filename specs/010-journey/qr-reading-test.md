# 010 · 作品集二维码复核

2026-12-25 北京时间。本记录先列探测，最终结果单独列示。

## 真实地址的本地对照

22:59–23:01 用 Chrome 加载项目内 Nayuki 编码器和四套主题的 portfolioPath，URL 由原生函数生成。正式域名入口在浏览器拦截，只有本地 49331 模块能被读取。使用普通 OpenCV 4.13.0 检测并逐字比较，整图 360 和按整数屏幕宽度缩至 120、180 的探测数据在 outputs/v8/qr-reading/{baseline,pitch,split}.json，对照脚本在 work/v8/arcade/qr_{bench,pitch,split}.py。

- 标准 M、Q、H 级采用原生最小版本和自动掩码，正式源 360 图三组分别都读出 14/16。M 级 120 像素近邻缩图读出 5/16，Q 级为 16/16。
- 保留自动掩码与 UTF-8，按网址边界组织同一符号中的数据段。来源 origin 与其余地址分成两段，Q 级，360 图一格 6 像素。正式域名、localhost:49331、127.0.0.1:49331，16 个产品主题组合、3 档宽度均读回原文。后续用真实网页显示与独立阅读器交叉验证。

## 接入与旧卡

- 23:02 在修改共用渲染前运行新增测试，原实现首个报错为经典工作台 Astra 的 360→120 坐标出现非整像素。改用方案专用双段 Q 级后，原读取和新增整格断言通过。保持原 360、120 两个尺寸和 product-sheet.ts 不动。
- 23:04 Chrome 初次扫描，51 张原图、19 张实际显示的二维码、19 张 A4 印刷区域由普通 OpenCV、OpenCV ArUco 和 jsQR 分别识别，读回地址正确。印刷区域取浏览器生成的 PDF 内嵌图边界，按 192 DPI 栅格化，未加衬、锐化或阈值变换。记录在 outputs/v8/qr-reading/report.json。
- 23:05 在最初复现的 127.0.0.1:49331 上重跑 scripts/verify-lantern-next.py --include-previous --qr-reader <本地 jsQR 路径>，本次把输出单独转到 outputs/v8/qr-reading/lantern/browser.json，009 原有 360 方码和整张战绩图断言均通过。另核对灯港、八音盒、音乐瓷及家乡旧卡按各自纠错和静区计算出的每一个码格，保持一致。

## 最终验收 · 23:07

23:06 新加的 Edge 键盘路径曾在作品页尚未解除 inert 时过早发出按键。脚本现先核对水合完成和作品 ID，再确认按钮获得焦点，按一次 Enter 打开方案。两个窄屏都用触控。无人工等待或重试逻辑。

使用 49331 本地开发站，分别执行以下命令。需要项目现有 Python Playwright、OpenCV、NumPy、PyMuPDF，以及本地 jsqr@1.4.0/dist/jsQR.js，脚本在加载前核对文件指纹。测试浏览器使用独立的匿名上下文。生成正式链接的部分离线拦截页面，只读本地项目 TypeScript 模块，未访问生产账户或真实发布服务。

```powershell
python -X utf8 scripts/verify-qr-reading.py --base http://127.0.0.1:49331 --channel msedge --qr-reader $reader
python -X utf8 scripts/verify-qr-reading.py --base http://127.0.0.1:49331 --channel chrome --qr-reader $reader
node --experimental-strip-types --test --test-reporter=spec tests/lantern-*.test.mjs tests/portfolio.test.mjs tests/music-box.test.mjs tests/porcelain-mesh*.test.mjs
pnpm exec tsc -p work/v8/arcade/tsconfig-lantern.json
pnpm exec eslint lib/hub/share-qr.ts tests/lantern-share-qr.test.mjs
```

每组按单张图计数，普通 OpenCV 4.13.0、OpenCV ArUco 和 jsQR 1.4.0 三者必须均匹配目标完整地址。页面与印刷栏分别检查显示区域和 PDF 中二维码边界，原图栏用未经裁剪的 PNG。

| 本地浏览器 | 360 原图 | 120 显示 | A4 印刷区域 | 数据 |
| --- | --- | --- | --- | --- |
| Chrome 159.0.8154.113 | 51/51 | 19/19 | 19/19 | outputs/v8/qr-reading/report-chrome.json |
| Edge 159.0.4402.78 | 51/51 | 19/19 | 19/19 | outputs/v8/qr-reading/report-msedge.json |

- 每个浏览器覆盖正式源及两个本机源各 16 张原图，再从真实本地产品页的「产品方案 → 下载方案」拿到夜港研究 320 和 1440 宽度、夜港家乡 390 宽度的三个文件，离线打开后核对二维码和可见地址。三个下载和正式域名组合均验证显示与 PDF。空白默认备注下 A4 一页，图片在页内，不与文本交叠。320、390、1440 下均检查图片位于可视宽度内，无水平溢出。智能体复看自动化截图 guest-320-research.png、guest-390-hometown.png，地址可换行，图和文字分离。
- Node 合计 84 通过、0 跳过，见 outputs/v8/qr-reading/node.txt。专项 TypeScript、ESLint 和 git diff --check 通过。五份文件严格 UTF-8 复读。
- 保持 WorkBrief 和 product-sheet.ts 原有图片尺寸与可见链接，无 vendor、家乡静态资源和旧文件改写。正式源测试还原公开网址，不代表本轮已上线。实体手机相机、真实印刷介质和用户手动验收待确认。
