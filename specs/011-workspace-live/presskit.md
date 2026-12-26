# 011 手机试玩册与朋友圈海报

## 范围和计划

承接 AC01–AC09。已读 AGENTS.md、011 的 spec 与测试记录、工作站、小说和动态工坊专项。Spec Kit 0.10.2，以进程内 SPECIFY_FEATURE=011-workspace-live 执行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 识别 research.md 与 tasks.md。先核对真实入口和视觉构图，再采图、排版、解码与归档。模拟未登录游客，单个无头 Chrome 串行使用，主站由主控提供。

1. 唯一来源为本轮主站真实界面与地图入口。对照 lib/hub/theme.ts、catalog.ts、app/page.tsx、scripts/verify-corridor.py 以及各专项记录核实命名和操作。URL 使用 dingkang.vercel.app 下的正式路径，不走第三方缩短服务。正式响应与本地新版交互分开核查。
2. 输入为 --base 本地预览，输出到 --out。按手机阅读设计竖向 PDF，含真实截图、可点的简短入口和二维码。先以沿路飞览、沙盘、八项游戏为主，再看四套工作台与 2D/3D 切换，最后两页给出研究、写作、个人管理与动态创作可带走的成果。另做一张独立的竖屏海报。
3. 写入范围为本文、work/v9/presskit 复跑脚本及临时证据、outputs/v9/presskit 成品与截图。全程无账号、写 API、上传或投放。静态截图可排版裁切，保留真实内容；只可用产品本身的功能生成示例成果。
4. 排除旧图、虚构界面与开发状态文案，12:18 后复采片头和门楼，检查最终选图。无需替换产品逻辑、路由或存储。
5. 验收按下方清单执行。报告区分浏览器模拟、公开 HTTP、机器解码与真机。
6. 若界面未加载、WebGL 降级、二维码错链、文字溢出、素材过期，重新采集或调整排版后复查。正式站未同步则保留已核实的产品入口并显式记录，不声称已上线。发现产品问题交主控。

## 清单

- [x] P1　主站访客真实操作，八款游戏与四个工作台各有实图，刷新最新片头和门楼。
- [x] P2　图册按手机比例逐页渲染，核查中文、留白、图文关系与点击注释。正文按 390px 预览 16px，辅助 14px。
- [x] P3　海报独立可读，PDF 与海报中每个码均从成品解码，核对点击目标及正式域名。
- [x] P4　提供复跑方式、验收记录及边界，检查 UTF-8 和产物范围。

## 图文和复跑

- 竖屏《西李庄到口头集》采用村口门楼实拍画面作为封面。第 1、2 页展示飞览和沙盘，第 3–6 页为八款游戏各设独立入口。第 7、8 页展示四个工作台及灵感轨道的真实双视图。末两页从摘录回查、试写成书、空档邀请到短片与提示词复用。海报以启程门楼为主景，配山径、蓝印和枣舟三个实景小窗。地图出处和游戏用途直接排在相关页面与海报底部。
- 截图脚本复用 scripts/verify-corridor.py 的 STOPS。使用单个无头 Chrome、390×844、DPR 2、移动与触控模式，独立游客上下文，不读取浏览器账户。仅允许本地预览读请求，会话模拟未登录，其他 API 返回游客拒绝，不允许写请求。live.py 单独执行无登录的正式站公开 GET。
- 在仓库根目录执行。已使用 Python Playwright 1.55.0、ReportLab 4.4.3、PyMuPDF 1.27.2.2、qrcode 8.0、NumPy 2.5.3 与 OpenCV 4.13.0。Chrome 和 Windows 字体预先存在，未安装依赖。字体路径可传 --fonts，需其中的 msyh.ttc、msyhbd.ttc、STZHONGS.TTF、STXINGKA.TTF、georgiab.ttf。

```powershell
python -X utf8 work/v9/presskit/rebuild.py --base http://127.0.0.1:49411 --out outputs/v9/presskit
python -X utf8 work/v9/presskit/rebuild.py --reuse
python -X utf8 work/v9/presskit/live.py
```

第一条依次重新取图、逐个打开对应入口、制作成品和验证。第二条从已有截图离线重排并校验。第三条独立检查公开域的 HTTP 响应。开发中单独刷新门楼和片头可用 `python -X utf8 work/v9/presskit/capture.py motion route` 后接第二条。截图日期、动画帧和游戏局面随重新采集变化，复用原图可保留本次构图。

## 本轮记录

- 采集见 outputs/v9/presskit/shots/capture.json。本机北京时间 12:15:16–12:19:16 共 51 份画面。四套工作台通过真实主题开关进入，灵感轨道执行 2D → 3D → 2D，3D 帧检查实时画布。个人管理使用页面示例后打开「找空档」，知证试读内置 PDF 后切目录并打开批注，小说插入开篇、编辑、试写采用、打开成书预览。12:18:12–16 切换三个工坊场景，改片名与落款并定位到 7.2 秒。12:18:22–37 双人纸鸢换道，其余七个游戏分别开始操作并返回。12:18:51 后重新采集飞览，拖动到 82、1954、3396、5310 米，通过游戏内「拍照」保存四张照片，另切换暮色、高空与沙盘。未将示例操作推断成真人数据、导出文件质量或整局通关验证。
- 初采等待了不适用于所有主题的按钮、研究页访客响应中断、首次飞览拍照过早，修正采集脚本并重新采图。成品从明确文件名取图。12:26:04–25 另跑 `python -X utf8 work/v9/presskit/capture.py --check-links`，用相同查询参数及片段在本地预览逐个直接打开 18 个入口。核对四套主题属性、飞览与沙盘及纸鸢模式、七个游戏容器、四个工具目标，包括动态工坊画布进入视口。结果 18/18，见 shots/opened.json。
- 正式站公开 GET 于 12:15:21 起检查，纸鸢首次超时，12:24:37 用 live.py --retry 重查。合计 18/18 返回 HTML 200。两个时段 /apps/xilizhuang-koutou/corridor/route.mjs、/apps/xilizhuang-koutou/corridor/landmarks.mjs 和 /apps/novel-studio/trial.mjs 均为 404，见 work/v9/presskit/live.json。正式新版入口仍待主控同步后复核，HTTP 成功只表明页面可达。未启动服务、推送、部署、对外分发或修改产品。

### 成品校验与交接

12:27:23–12:27:46 运行 `python -X utf8 -u work/v9/presskit/rebuild.py --reuse`。首稿个别二维码在手机宽度下模块边界不齐，改用整像素网格。调整工作台、日历、书稿和片头的取景后逐页回看。成品取自 23 张独立原图，证据在 outputs/v9/presskit/proof/layout.json、checks.json 与 01.png 至 10.png。

|交付|实测结果|
|---|---|
|xingtang-guide.pdf|5,363,572 字节，10 页，每页 390 × 720 pt。逐页检查渲染图，正文按 390px 宽度排版，核对文本层最小字号 14、公开文案、页内 3 个目录跳转、22 个外链热区、18 个不同地址及对应二维码中心点击目标。|
|PDF 扫码|对实际 PDF 分别按 390 和 1170 像素宽渲染，OpenCV 在原尺寸码区直接解出各 18 个网址，共 36/36 与公开链接逐字一致。|
|xingtang-poster.png|2,212,143 字节，1560 × 2080，竖向 3∶4。原图和 780px 宽 JPEG 码区均解码成功。对原图及缩至 390、480、720、780、1080px 宽的 JPEG（质量 77）整张识别，6/6 指向 https://dingkang.vercel.app/?app=xilizhuang-koutou&map=flight 。|
|交付范围|Git 共享工作区 codex/v7-games，新增本文。脚本和校样在 work/v9/presskit，成品及证据在 outputs/v9/presskit。UTF-8 严格回读本页、脚本与 JSON。无产品逻辑和共享文档修改。|

本轮为浏览器移动模拟、PDF 注释检查与机器解码。手机摄像头、微信实际压缩、读者设备打开 PDF、正式站新版内容和用户审阅均待验证。正式分享前由主控复查新版线上内容。公开成品为 PDF 与 PNG，两者可单独发送，校样和记录留在本地。
