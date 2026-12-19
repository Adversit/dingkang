# 009 · 集成验收记录

基线 main `70a01c2`。下文时间采用北京时间。各分支的专项记录写明命令、环境、结果和未覆盖项。浏览器自动化、真机、用户签收、生产服务状态分开记录。

## 规划阶段

2026-12-19 20:34，核对 008、项目入口和现有存档设计。尚未执行本轮产品测试。

2026-12-19 20:34，设置 SPECIFY_FEATURE=009-experiences，执行 `./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回目标目录 009-experiences 与 tasks.md。

## 目录与入口规则

12 月 19 日 20:38–20:39，Windows 执行 `node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-launchpad.test.mjs tests/hub-spaces-v5.test.mjs tests/cozy-art-scene.test.mjs`。先增验收再实现。首轮 22/29，7 个失败包括展厅导出缺失导致整个文件无法加载。目录与导航规则更新后 33/33。覆盖公开目录、归档与状态路由、三空间、配方 URL 范围、推荐、暖居 3 个视口的真实多边形命中与退役物件不可启动。日志 outputs/v7/nav-red.tap 与 nav-green.tap。Three 测试使用替代 renderer，真实界面与整合版另验。

## 家乡规则与继承

12 月 19 日 20:48，先增加规则用例，首次因缺少 fair/rules.mjs 无法加载。加入规则和 v1 可选字段后，Windows `node --experimental-strip-types --test tests/hometown-fair.test.mjs tests/xilizhuang-koutou.test.mjs tests/games-v5.test.mjs tests/storage-panel.test.mjs tests/storage-bridge.test.mjs tests/games-api.test.mjs` 返回 85/85。两份日志为 outputs/v7/town-red.tap、town-rules.tap。此轮覆盖图案、果实、音序、纸鸢命中判断、旧字段、跨地图与损坏记录、现有桥接和 API。此时尚未接入新视图。

12 月 19 日 20:57–21:01，隔离 Chrome 首轮工作画面由本地 work/v7/lens.py 通过导入同一组三维模块采集。发现水库镜头被房屋挡住、手机主景太远、集市牌匾压在檐下，重排建筑、树群、视场角与活动区域后再验。这些图没有整站外壳，不计完整游戏验收。

20:59–21:00，直接 tsc 读取到旧 Next validator 与开发期生成的 routes 类型不一致。按仓库命令 pnpm typecheck 再生成路由并运行 tsc，当前游戏支线退出 0，见 outputs/v7/type-core.log。待三支线集成后复跑。

21:01，更新场景与资源后用 work/v7/lens.py 复看桌面四地、枣园近景、夜景及 390×780 村庄、口头集、水库独立画面，浏览器控制台错误和告警 0。水库被屋顶遮挡的问题在该视角已消失。小屏纸鸢和活动标记仍有越界，联机壳层待查。

### 12 月 19 日 21:17 · 村镇与路线接线

`node --experimental-strip-types --test tests/hometown-fair.test.mjs tests/xilizhuang-koutou.test.mjs tests/games-v5.test.mjs tests/storage-panel.test.mjs tests/storage-bridge.test.mjs tests/games-api.test.mjs tests/hub-spaces-v5.test.mjs` 在 Windows 通过 90/90。记录 outputs/v7/home-integration.log。包括原始路线回读、活动规则、私有存储桥与跨空间清理。尚未覆盖最终集成页面与手势。

### 21:18 · 首轮工作台取景

本地开发站的 Chrome 模拟 390×844、1320×860 经 /?app=xilizhuang-koutou&style=classic 实际进入三维村镇，打开四地和各自活动，记录在 outputs/v7/village/w*。390 宽村庄的活动按钮随世界坐标越过左边界，印布面板遮住晾布。人物和地面间缺乏接触感。此轮为取景检查，未统计通关。

### 21:20 · 手机二校

`python -X utf8 work/v7/walk.py 390 844 hub play` 和 `980 690 night hub play`。模拟 Chrome 在工作台内进入三维四地，无前端异常。复看 390×844 的印花、晾布、接唱同屏，入口完整，门匾可读。980×690 夜景有灯光和地面接触阴影。证据 outputs/v7/village/w390village.jpg、w390village-play.jpg、w390market-play.jpg、w980marketdark.jpg。

### 21:21 · 模型、授权与规则

按 21:17 相同 Node 命令更新检测后通过 91/91，见 outputs/v7/home-models.log。24 个上线候选 GLB 对应的两套来源固定到具体版本，逐个核验二进制摘要、内嵌图片和缓冲区，拒绝单色花版存档。模型文件不包含运行时外链。

### 21:23 · 触摸测试工具首轮

Chrome 工作台 390×844 已完成四处互动和错误音符重试，到第四枚章后测试工具寻找明信片时定位到了原生对话框后面的相同按钮，浏览器正确拦截了点击。已把操作范围限定在打开的对话框内，继续复跑。

### 21:24 · 存档与失效路径

`python -X utf8 -u scripts/verify-hometown-v7.py --cases loader storage` 通过。Chrome 模拟 402 宽延迟并中断 GLB，保留中途改的花版，重试进入三维。模拟可见性事件后停止帧及声音，恢复后采摘时强制丢失 WebGL，平面继续完成。390 宽、本地隔离 HTTP 替身与真实 storage 脚本验证半篮进度、版本冲突选本机、老档与不可读存档。无真实账号写入。见 outputs/v7/homeplay-loader.log。

390 宽四枚章与 PNG 下载已跑通，内容审阅发现水库镜头退入建筑内部，需修正并补画面断言。桌面摇摆动画改变风圈按钮大小，使自动操作无法定位，需让动画与点击面分开。

### 21:26 · 五种屏幕和画面检查

`python -X utf8 -u scripts/verify-hometown-v7.py --cases touch narrow wide flat desktop` 在 390×844、320×640、812×375、375×812 禁用 WebGL、1366×900 Chrome 完成四章、重玩、夜间、静音、路线和手记，五张真实 PNG 导出成功。图像采样发现 498/488/555/109/534 个量化颜色，已打开竖屏成品核对月夜、湖面、纸鸢、人物与四枚印章。工作台内浏览器模拟，非实机。输出 outputs/v7/homeplay-touch.log、outputs/v7/hometown/*-download.png。飞览仍需整体验证。

### 21:30 · 工作台接入万花琴

初版万花琴 8833c3e 保存在本地主题分支，再将游戏分支快进。接入工作台目录、搜索、命令面板、深链和延迟加载后 `pnpm typecheck` 返回 0，输出 outputs/v7/astra-integration-ts.log。尚未推送。

### 21:32 · AC13 实际跨作品访问

`python -X utf8 -u scripts/verify-hometown-v7.py --cases tour tour-narrow tour-wide tour-desk` 在开发站四组通过。390×844、320×640、812×375、1366×900 Chrome，工作台访客直达、飞览四个按钮边界不重叠、到集市、Esc、回布坊印麦穗。真实新页只携带 space、demo、indigo=38604，展厅镜面与八个琴键就绪，按播放、停止和分享。剪贴板用本地替身检查分享配方仅新增 lens。退出展厅清理参数，关闭新页后原活动 1/4 仍在。见 outputs/v7/homeplay-tour.log、outputs/v7/hometown/tour*.png。

### 21:46 · 工具与展品本地合流

万花琴补丁 394c1b1 快进后，六工具分支 3cd45f9 合并至工作树 bbcba90。当前无远端更新。对照工具专项记录，原分支 419 项 Node、90 个浏览器身份或状态组合。万花琴分支 21:41 左右完成四主题、录制、隐私和小屏专项。两支证据详见 tools-test.md 和 astra-test.md。首版经典与夜港组件接入的 TypeScript 在 21:45 返回 0，见 outputs/v7/portfolio-first-ts.log。合并后仍需整体验证。

### 21:47–21:48 · 分享首屏检查

开发站 Chrome 的经典 1200×830 分享页出现原有侧栏的 208px 空白，320×640 选择器“架构实验室”最后一个字换行。390×844 夜港分享页有上图下选的底片条。对照经典内部保留侧栏的目标，已收窄侧栏样式和选择器范围，后续走多主题回归。见 outputs/v7/layout/*。

### 21:54 北京时间 · 集成进度

- 已在 codex/v7-games 合入万花琴与六个工具分支，分项范围按 [万花琴](astra-test.md)、[六工具](tools-test.md)、[游戏](arcade-test.md)、[夜航](harbor-portfolio-test.md) 核对。首次水合前禁用未就绪的试用层，12 个上下文首击通过见夜航记录。四套对外呈现已接入同一作品与分享契约，综合验证进行中。
- python -X utf8 scripts/capture-product-samples.py 成功。读取公开示例与万花琴当前画布，生成 research、agent 预览及 1200 × 630 像素的 share.png。肉眼检查本地封面显示完整，生产 meta 和平台抓取待分开验证。

### 21:55–21:59 · 作品分享首轮联测

- `node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-launchpad.test.mjs tests/hub-spaces-v5.test.mjs tests/cozy-art-scene.test.mjs tests/portfolio.test.mjs tests/feedback-api.test.mjs` 47/47 通过，见 outputs/v7/works-api.tap。含展示回退、4 种风格 × 4 个入口、导出的特殊字符、来源与预览图大小。
- 本地开发站 Chrome，`python -X utf8 -u scripts/verify-portfolio-v7.py` 分 gallery、launch、workbench 执行，分别 16/16、16/16、16/16 个独立访客上下文。四种主题各覆盖 320×640、390×844、812×375、1440×900。证据在 outputs/v7/portfolio/{dev-gallery,test-launch,test-workbench,dev-launch,dev-workbench}，文字结果在 outputs/v7/portfolio-*.log。剪贴板用内存替身，键盘实际切换主题与试听，触控视口和鼠标自动操作，下载后以 file: 在新页校验。首次关闭弹窗后未回原键，改在 React 卸载前关闭后重跑 gallery。核实独立作品页试用、导出、切主题期间未触发 /api/hub/ 请求，进工作台才发起会话查询。打开工具后由模块按自身权限加载。
- 对照 outputs/v7/layout 内桌面和手机截图，经典共享页无左栏占位，320 标题单行，夜航、暖居、轨道沿用自己的展品布局。上线后另测正式站元信息和关键路径。

### 22:02 · 个人管理外层

开发站 Chrome 的 390×844 截图中，暖居日程输入起点由约 972px 提前到 498px，日历标题由 717px 提前到约 250px。夜航输入起点从约 727px 提前到 492px。见 outputs/v7/daybook/before-cozy-390.png 和 outputs/v7/layout/{cozy,night-harbor}-390-844-personal.jpg。日历主体仍在后续修改，最终版本另验。

### 22:05–22:09 · 子页与部署基线

- 本地 `pnpm typecheck` 当时被并行编写中的 tide-media.ts:7 TS2345 阻断。已交该模块同步修正，后续重跑。游戏入口更新后，`node --experimental-strip-types --test tests/games-api.test.mjs tests/hub-launchpad.test.mjs tests/hub-spaces-v5.test.mjs tests/cozy-art-scene.test.mjs tests/portfolio.test.mjs tests/ui-classic.test.mjs` 42/42 通过。`python -X utf8 -u tests/arcade-browser.py http://127.0.0.1:5173 hall` 通过四主题各 390、1440 的收藏、链接、启动和最近记录检查，见 outputs/v7/play-updated.tap、play-hall-test.log。
- `scripts/verify-theme-layouts.py` 扩展到快速进出晚灯。经典桌面点击启动后立刻按返回，首次未回到日历，临时复现中出现“存档组件尚未连接”，延后到编辑页加载才可返回。快速返回需要处理初始化时序，保留已输入内容的保护。
- 22:08 读取发布前基线，GitHub main 与 Vercel 生产部署均为 70a01c294b379f83b2be2080c5892ff55533060e。Vercel READY，Supabase dingkang-workspace ACTIVE_HEALTHY。V7 尚未部署。

### 22:10–22:12 · 快速返回复现与守卫

本地插桩记录晚灯首次点击返回的 iframe URL = about:blank，零节点，尚无编辑界面。补充 tests/storage-panel.test.mjs 的初始空文档回归，原代码 19/20，新增场景失败。修正后 `node --experimental-strip-types --test tests/storage-panel.test.mjs tests/storage-bridge.test.mjs` 58/58；`pnpm typecheck` 返回 0。见 outputs/v7/panel-before.tap、panel-after.tap、inner-ts.log。浏览器临时挂起初始响应，四主题的浏览器后退和菜单返回都回到日历，Playwright 在关闭拦截时发出 CancelledError。已把显式释放响应的两种取消流程写入回归脚本。首个整页回归又发现编写中的日历新样式尚未接入，390 输入框一度超过首屏，安排重测。

### 22:13–22:15 · 初始文档与各空间回归

同源新文档进入 loading 且 body 尚未创建，连续快速打开时曾有 7/20 次误判。补充回归初测 20/21，第 21 项失败。更新后 Node 存档和桥测试 59/59，临时重复样本 390 与 1440 各 10 次，共 20/20 回到日历。输出 panel-head-before.tap、panel-head-after.tap、evening-200.log、evening-retry.log 在 outputs/v7。
`python -X utf8 -u scripts/verify-theme-layouts.py http://127.0.0.1:5173` 通过四套主题各 1440×960、390×844、375×812、320×640、812×375 共 20 组和主动挂起首次响应的 8 组取消操作。含日历和晚灯、作品检索、个人日程在手机首屏、地图热点、创作与家乡入口及浏览器后退。见 outputs/v7/inner-views4.log 和 themes/127.0.0.1。
生产 70a01c2 的匿名会话 GET 200 且 authenticated=false，健康查询 401，登录页 HTTP 200 显示站主邮箱路径，未显示 ChatGPT 按钮。读取 Vercel 生产环境配置名（未解密），WORKSPACE_CHATGPT_CALLBACK_URL、WORKSPACE_CHATGPT_MEMBERS、WORKSPACE_OWNER_ID 缺失。未变更账号、访问令牌、存储或生产配置。

### 22:16–22:27 · 会话、备份与文件服务

- 会话代理、账号隔离与授权测试新增入口覆盖，旧实现下新增断言失败，更新后通过。22:25 `node --experimental-strip-types --test tests/hub-session-proxy.test.mjs tests/identity-isolation.test.mjs tests/workspace-auth.test.mjs tests/backup-preview.test.mjs` 29/29（outputs/v7/auth-guest.tap），包括空、非法、UTF-8 超限、旧存档和 HTML 文本。
- 22:19 登录页类型诊断 TS2339，原因是退出时 provider 为 false，现为 null。22:26 接入文件组件后 pnpm typecheck 退出 0。专项 ESLint 首次有备份测试中变量 module 的错误，以及 app/page.tsx 四项警告。见 type-v7.log、auth-lint.log。后端文件联测范围见 [files-test](files-test.md)。

### 22:28–22:29 · 首轮文件界面

- 改用 loaded 保存 Node 测试导出，auth-guest2.tap 29/29 和 auth-lint2.log 0 错误、4 警告，已有警告为 page 的 3 个 effect 依赖与 1 张 img。
- `python -X utf8 -u scripts/verify-access-v7.py --cases guest` 8/8，四主题 320/1440，站主、ChatGPT 与无部署标志的入口，拒绝非法、空白和 34 MiB 超限，识别灰烬和安全预览、离开清空、登录返回地址。API 为本机拦截，未读取真实身份。文件组第一次在 classic 320 报 Download.path: canceled，采样日志未捕获该 GET。截图同时显示两个文件在手机上名称相同，补充 U4。见 outputs/v7/{guest,files}-access.log 与 access/。

### 22:31 · U1–U4 复测

- `python -X utf8 -u scripts/verify-access-v7.py --out outputs/v7/access/files2 --cases files` 8/8，四主题 320 和 1440。已读列表的后续页 503 保留、重试、400 重新读取、旧响应乱序、中文及 %_! 组合筛选、空结果、两个模拟账号切换、过期 401、列表和备份清除均通过。上传检查空文件、4/25 MiB 两档、413、成功后重读全部。首次下载模拟 503，重试后 Chrome 确认文件原名及内容一致。人工复看 classic 窄屏，两份文件的末尾标明初版和第二版，大小和日期另起一行。见 files-access2.log、access/files2。
- pnpm typecheck 退出 0。专项 ESLint 0 错误、4 警告。见 type-v7b.log、auth-lint3.log。以上均为开发站和合成数据，未操作生产账号。

### 22:33–22:34 · 综合测试第一轮

- Windows `node --experimental-strip-types --test --test-concurrency=3` 收集 lib、modules、tests 共 135 件 .test.mjs，976/984，outputs/v7/node-windows.tap。其中资产保护的文件符号链接及父项因 EPERM，工作台主题 VM 缺新增展示模式变量 4 项、暖居房间移入目录层后测试还从旧标题组件查找入口 2 项。调整夹具覆盖真实入口、面板开合、站外展示切换不回写，原五款项目、三款游戏、手账、搜索和禁用验证都保留。WSL 预检已通过。
- lint-delta.log 比较首轮 139 件改动，当前错误 38，比 70a01c2 的相同文件少 3。检查具体来源再处理。万花琴成品文件检查见 [A9](astra-test.md)。

### 22:35–22:38 · 主题和整仓重跑

- `node --experimental-strip-types --test tests/hub-theme.test.mjs tests/cozy-stage.test.mjs` 24/24，演示页未建立会话切主题时无写入。按实际 HubLaunchpad 进入 PersonalStage 和房间地图，覆盖收起、展开、游戏室、个人工具与五个项目。主题和导航的原始断言均在。见 theme-stages.tap。
- 测试目标目录 lib、modules、tests 与本轮 git 暂存目录的全部 .test.mjs 清单逐项一致（135 文件）。Windows 22:37 重跑 983/985，余 2 为 tests/asset-pack.test.mjs 尝试创建文件符号链接的 EPERM 及其父测试。保留保护断言。见 node-windows-r1.tap、node-files-r1.txt。对同一清单再独立进行 Linux 验证。
- pnpm typecheck 通过。新增和调整的外壳、文件、登录、暖居场景、访客反馈、备份和相应测试 ESLint 0 错误 1 张 img 警告，详见 type-v7c.log、auth-lint4.log。React effect 跨窗口回退改为读取当前导航，反馈仅在外部页面水合后出现，关闭清除审阅链接。

### 22:38–22:39 · Linux 和 Vercel 本机构建

- WSL Ubuntu-22.04 Node v22.14.0 和 workerd 2026-05-15。运行 `wsl.exe -d Ubuntu-22.04 -- bash work/v7/linux-verify.sh --run` 读取前述同一份 135 文件清单。985/985 通过，跳过 0、取消 0。含 Windows 遇到权限错误的资产链接隔离。个人存储测试在独立目录原样复本上运行。输出 outputs/v7/node-linux-r1.log 和 work/v7/linux-RY9keXRa/full.tap。
- pnpm build:vercel 退出 0，Next.js 16.3.4 webpack，见 vercel-r1.log。以 WORKSPACE_TARGET=vercel 启动本机生产模式 3287。匿名 GET /api/hub/session 返回 200、私有不缓存、authenticated=false、x-workspace-login: owner。verify-access-v7.py --cases public 8/8，在 320 与 1440 四主题中从文件与存档到站主登录，无成员按钮。见 access-next-public.log。本次未提交任何凭据。

### 22:39–22:41 · 构建产物联测

- pnpm build 退出 0（sites-r1.log）。vinext 提示部分客户端包超过 500 kB，部分路由不能静态分类。未执行 Sites 远程发布。
- Chrome 指向本机 Next 生产模式 3287。verify-portfolio-v7.py --check-card 48/48 上下文通过，复看 390 宽的经典、夜航、轨道、暖居。verify-theme-layouts.py 20/20 布局、8/8 取消。verify-tools-v7.py --role guest --width 390 六个模块完成访客制作、下载和返回。verify-daybook.py --area flow 完成批量、手动及修改。verify-access-v7.py --cases guest files 的合成身份测试 16/16。证据分别在 outputs/v7/{works,themes,tools,calendar,member}-next.log。
- verify-hometown-v7.py --base http://127.0.0.1:3287 使用 touch、desktop、narrow、loader、storage、flat、wide 以及四个 tour 尺寸共 11 组，均通过。含原路、客态纪念册、实下明信片，四尺寸带纹样号 38604 去万花琴，八音、返回后进度 1/4。模型载入、渲染丢失、模拟账号冲突等见 home-next.log。
- 本机 Next 纯 HTTP 对照 31/33。两个登录 URL 均由 app/auth/workspace/route.ts 返回预定的未配置界面 503，正文为“登录服务正在配置”。本地没有注入 Supabase 登录环境，未强行写入。线上仍要求 200，不降低要求。Chrome 8 次检查仅涵盖版式和路径没有验证凭据。见 next-http.log。

### 22:43–22:50 · 第一轮正式发布

1. GitHub main 由 70a01c2 非强制同步到 87a509c0ab8b70c80843aec11382aff0b7323f16。Vercel get_deployment 和 production 列表均报告 dpl_FzwJreV7vpHFQVgadczv9q5LoTKG 对应这一 SHA、production、READY，主域 dingkang.vercel.app。Supabase 原项目 dingkang-workspace 返回 ACTIVE_HEALTHY。管理网页由独立 Chrome 打开，分别跳转 Vercel /login、Supabase /dashboard/sign-in，状态由授权连接器取得。未更改项目、表、密钥或注册账号。
2. 正式站首次 HTTP 33/34，潮汐剧场一次未取得回包，单独复查 200 后再跑 34/34。包括 3 空间、4 个体验、5 款公开游戏、4 关联历史游戏、访客权限和 13 件静态资源字节。两个登录入口 200；工作台显示站主登录，真实 ChatGPT 成员登录未开放。verify-access-v7.py --cases public 验证 8/8 版式与站主入口。
3. verify-portfolio-v7.py --cases gallery launch --widths 390 1440 --check-card 验证分享 16/16。verify-hometown-v7.py --cases tour touch 的飞览、四章、明信片与跨作品演奏通过。verify-theme-layouts.py 在 night-harbor 375 第一次等琴面超过 5 秒，进入 T50 性能排查。首轮生产核对详见输出目录 RELEASE.md。

## 2026-12-19 22:59 北京时间 · T50 本地开发验证

- `node scripts/prepare-portfolio-thumbs.mjs` 四幅 320px WebP 分别为 10102、14238、7098、4758 B，共 36196 B，馆方试听原件 119317 B，与下载内容 SHA-256 一致。原始高清镜面与所有导出逻辑保留。
- `node --experimental-strip-types --test tests/portfolio.test.mjs tests/hub-spaces-v5.test.mjs` 12/12，含作品/主题分享路径、切走清除 beacon、CSP 和危险文本。上述变更 lint 无错误，村镇原有两幅场景预览 img 有 Next 性能建议。
- `scripts/verify-portfolio-v7.py --cases recovery` 开发服务 5173 下的 Chrome，四主题 × 320、390、812、1440 共 16/16。阻断首图后试音、重新载入、保留音符与焦点通过，入口未请求作品高清图。首轮独立下载扫码中，OpenCV 默认检测器漏检 classic 下 agent 一张有效码，保留原输出。改用同版本的 ArUco 检测器并增加隔离离线 jsQR 1.4.0 交叉读回。
- `scripts/verify-portfolio-v7.py --cases gallery --widths 390 1440 --scan --qr-reader [jsQR]` 8/8 上下文，4×2×4 共 32 份独立方案，扫码两套解码值均与当时公开地址逐字相等。离线页无外部请求，模拟恶意标签保持为文字，背景无账号请求。人工核对截图、下载文件见 outputs/v7/portfolio-r2scan。印刷实物和物理扫码待核。

## 23:01 · T51 旧版存档

在 `tests/hometown-fair.test.mjs` 增加第一版无 encounters、无效位、16 种有效组合后，旧实现为 5/8。实现新档默认 0、旧档缺省和整数 0–15 校验后，与人物规则运行 `node --test tests/hometown-fair.test.mjs tests/hometown-encounters.test.mjs` 13/13。output 见 outputs/v7/hometown-fair-r2-{red,green}.tap。这里未覆盖浏览器中的真实写入，另行记录。

### 23:06 · 近景回查

- 第一轮接入后，`scripts/verify-hometown-v7.py --cases touch flat storage` 首次取 iframe 恰逢开发服务器替换文档，改为读取游戏操作栏真正就绪 aria-busy=false 后再取 frame。390 触控、375 轻量、模拟账号冲突与离开复测通过。输出见 outputs/v7/hometown-person 及 town-person2-touch.log。
- 新 `scripts/verify-hometown-walk.py` 320×568、390×844、812×375、1440×900 近景及 320、812 轻量，6/6 完成四个人、手记 4/4 独立四印 0/4、退出、回访、旧路往返。截图见 outputs/v7/village-{people,small,paper}。人物与主活动按钮互不覆盖，但目视发现 320 竖屏对话标签会挡住人物，且小满、阿青和兰姨用了同一个模型。调整取景和角色后重跑。

### 23:07 · 人物与存档复测

`python scripts/prepare-hometown-models.py work/v7` 从已核对 Git 对象的固定版本取得 27 个 GLB，共 2,673,312 B。脚本仅裁掉未使用的动作。规则、素材校验及人物 Node 13/13。四尺寸 meet 重新来访均完成，三位角色外观已区分。模拟账号 storage 新增取消不写、首次保存、重玩不写、冲突取本地和重载后的位集校验，共 4 次写入，均在内存替身中。窄屏 320 × 640 原四章和下载通过。见 outputs/v7/villagers-r2、town-after-storage.log。320 × 568 竖屏镜位升高后留出面部，但枣园顺叔位于画面右边缘，继续调整。

### 23:08 · 连续路线规则

`node --test tests/hometown-walk.test.mjs` 16/16。三路共用同一中心。对 12 种不同起点、终点按每秒 60 次推进，每步不超过 0.1 游戏单位，经过路口、院门窄道及终点，改道、受限移动、减弱动画和不同帧率检查通过。此时尚未计入真实画面与按钮的验收。

### 23:16 · W3、W4 第一轮集成走访

`scripts/verify-hometown-walk.py --cases walk --widths 390 812 320 1440` 通过，点地面、四处地名、方向键 W、摇杆接管和抬手、切日夜、Esc、结束后直接换景。触摸为 Chrome 模拟，桌面为鼠标键盘。另在 390 与 1440 宽开启动画，`--cases travel` 通过，查看出发到穿过门楼的截图，行进途中停步、文档隐藏后不移动、恢复后改道、模拟丢失 WebGL 回到轻量模式仍可与顺叔对话。四尺寸 meet 与 eslint 通过。见 outputs/v7/walk-{now,live,travel}。检查发现路牌木柱挡到字、摇杆穿过门时小狗会贴近玩家，随后改动重新验证。

### 23:17–23:22 · 第二轮合并前走访

- 修正入口路牌横梁和柱位、跟随小狗的位置。Node 以 `--experimental-strip-types --test` 运行 hometown-fair、xilizhuang-koutou、games-v5、storage-panel、storage-bridge、games-api、hometown-encounters、hometown-walk 共 110/110。见 outputs/v7/hometown-all.tap。
- `scripts/verify-hometown-walk.py` 320×568、390×844、812×375、1440×900 四种视口各完成 walk、meet、paper、travel，共 16/16。手动方向、摇杆、点选、连续行进停步改道及 WebGL 中途丢失可恢复，轻量模式可接着拜访。完成手记 4/4，四印独立为 0/4，重访和旧路可用。见 outputs/v7/walk-{all,motion}。触摸和显卡丢失为浏览器模拟。
- `scripts/verify-hometown-v7.py` 11/11，游客及模拟账号保存、冲突、去重，见 outputs/v7/hometown-r2、hometown-final-touch.log。
- 23:17 `pnpm typecheck` 通过。移除对旧文件的排除后 `node work/v7/lint-delta.mjs` 覆盖 178 个文件，相同检查中的错误由 47 降至 35，另有 31 条新增警告。下轮安排处理，未将其标为全站 lint 通过。

### 23:25–23:27 · 第二轮构建与全量回归

- `pnpm typecheck`、`pnpm build:vercel`、`pnpm build` 全部退出 0。Sites 的大分块与静态路由识别提示保留。使用 rg 核对两份客户端构建均保留二维码 MIT 署名。输出见 outputs/v7/{type-final-r2,build-next-r2,build-sites-r2}.log。
- `node --experimental-strip-types --test --test-concurrency=3` 使用索引中 lib、modules、tests 的测试，共 140 个文件。Windows 1,050/1,052，asset-pack 里的 part file 创建符号链接 EPERM 连带父用例。WSL Ubuntu-22.04 相同清单 `bash work/v7/linux-verify.sh --run` 1,052/1,052，无跳过，未删减断言。见 outputs/v7/{node-files-r2.txt,node-windows-r2.tap,linux-r2.log}。
- 23:27 两个浏览器套件首次在启动命令中取不到预览地址，知证的本地地址保护和灯港的 origin 校验阻止运行，改用显式 http://127.0.0.1:3287 重跑。

### 23:27–23:29 · 第二轮 Next.js 浏览器验收

Chrome 159 正式构建运行于 127.0.0.1:3287。四主题作品集 `scripts/verify-portfolio-v7.py` 48/48（含 --check-card --scan 和 jsQR），主题页 `scripts/verify-theme-layouts.py` 20 种视口组合加 8 个中途取消。`scripts/verify-hometown-walk.py` 手机和桌面三类 6/6。`scripts/verify-agent-traces.py` 1320、390、320，以及错误、保存及离线报告。`scripts/verify-lantern-product.py` 同题、音频、横竖屏、恢复和重试导出 1,080×1,440。输出在 outputs/v7/{portfolio-r2-preview,layout-next,walk-preview,agent-next,lantern-preview-r2}.log。

知证异常用例的全页面 `role=alert` 同时找到 Next 路由播报器和文件错误。保留所有错误内容和关闭校验，限定到本机 PDF 文件选择器所在区域。

23:30 `scripts/verify-evidence-product.py http://127.0.0.1:3287` 全套退出 0。6 个宽度，合成 PDF 阅读、交付、文件换序后重开、失败分支与中断、游客/成员/站主及空权限模拟。仅使用测试数据和接口替身。见 outputs/v7/evidence-preview-r2b.log。
