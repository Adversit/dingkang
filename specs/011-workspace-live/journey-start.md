# 从分享链接直达可操作的全程地图

## 计划与选择

先记录正式站及同机限速样本，再将全程沙盘、飞览、纸鸢这三个链接一次会用的脚本和数据从 HTML 并发请求，最后按相同链接、相同网络复测。保持普通村镇、骑行及小游戏入口各自的加载策略。备选的几十个独立 modulepreload 会放大网络排队，完整离线展台又包含所有模型和玩法。选用生产构建从已有入口派生一份网页，按实际静态依赖分包并保留延迟导入。

## 两轮检查与契约

1. 分享参数经 app/page.tsx、lib/hub/catalog.ts、模块 iframe 到 index.html?map=…，game.mjs 在 HubStorage.ready 与 roads.json、scene.mjs 到齐后调用 openCorridor，随后 loadAtlas 与 sculpt 并发。挂载、退出、冲突、重试、存档和相机状态仍由现有模块管理。
2. 核对 /hub-storage.js 与 data-module 顺序、files.mjs、fair/geo*.mjs、corridor/route 和 main、ride/early、图片与源说明、worker、展台和照片分享链接。路由与主站来路不变。所有 URL 与模型路径取原文档相对位置。保持账户服务、统一状态版本、存储格式、作品二维码、导出和离线包。网络记录统计冷启动资源耗时与体积，不写账号、存档及 URL 查询。

## 文件与旧路径

- scripts/build-hometown-live.mjs 从已还原的 index.html、game.mjs、样式和现有 Three.js 生成同目录的 live.html 与 live/ 下带内容哈希的 ES 模块。单一入口构建，读取动态导入和依赖图，地图三种模式所需首批模块及地形、建筑、净空资源提早请求。原始入口为唯一源码，派生页移除零散样式、旧预载、骑行预载和 importmap，无第二份游戏逻辑。
- scripts/build-vercel.mjs 接入，next.config.ts 针对三种 map 内部改写，.gitignore 排除构建物。原生 Vite、静态访问、所有其他链接不改。tests/v9-journey-start.test.mjs、scripts/verify-journey-start.py、scripts/verify-viewfinder.py 与测试记录一起更新。核查慢网和加载取消时匹配原始与散列模块。
- 旧构建物只在专用输出目录按上次构建管理。生成失败直接中断构建。回退时撤销改写和构建接入即可继续读取已有原生模块。

## 验收清单

- [x] AC1 构建产物保留唯一存储桥、正确次序、地图数据和相同可见界面。寻影、骑行、七个小游戏与 GLB 按需载入，禁止早期加载。核查脚本缺失或意外引入时的构建错误。
- [x] AC2 Chrome 390×844 冷上下文禁缓存，从主站入口开始，到游戏根节点有 2846 栋房屋、15685 株树、加载层消失再过两帧。以本地同一 Next 生产启动、140ms 延迟和 2 MB/s 取三次飞览中位数，目标缩短 20% 且游戏请求至多 25。记录线上实测，分开网络波动和受控数据。
- [ ] AC3 三条新路径、普通村镇、单独小游戏、未知参数、游客、手机、桌面，缺 WebGL、资源损坏、主动中止和切换标签可回退、恢复或明确报错。二维码、景物、单局与全程纪念照可用。Vercel 正式域名重新确认。
