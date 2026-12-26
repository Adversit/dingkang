# 011 · T03 / T04 · 四道风门

## 目标和方案

沿村道出发，看见四座有辨识度的彩绘门楼。檐脊在行进中显出弧面与瓦垄，灯笼在檐下微动。启程、山风、枣香、归乡是游戏题名。位置、形制、尺度和装饰为创作，地理底图仍使用现有署名，门楼只进飞览与纸鸢的 3D 画面。沙盘、平面、建筑清单及对外地理数据维持原样。

比较了路旁布景、固定屏幕插画和跨路木构三种方案。选择跨路木构，门洞中能看见前路，屋面与檐底能在经过时依次显露。每帧重用同一套合批几何，各处复用原地图里程、朝向和柱脚处的三角网高程。色块、雕饰、瓦面和文字在浏览器中绘制，使用系统字体。无额外素材、下载或离线渲染。

## 两轮核查与边界

1. 从主树 011 规格的 AC02–AC04，到游戏入口、corridor/main、route、scene。主流程提供场景与镜头。已核对 journey 的东向 x、南向 z、海拔 y、航向 atan2(Δx,Δz)。航向的反向正对来路。候选站位在 5,322 米路线上的 82、1,620、3,380、5,310 米。实算两层建筑轮廓和路网，初选各柱至最近屋边至少约 7 米，至最近道路中心至少 9 米。
2. 对照 flight、ink、wings、relief、fair/geo-data、geo-land、geo-grove 和 loadAtlas。风圈和纸鸢在 WebGL 后叠加。通过前一个风圈后才渐显对应门楼，给下一道风圈留距离。减少动态与暂停沿用 seconds，沙盘或无三维能力不绘制。主控负责飞线和镜头避让、场景调用、游戏创作说明及全场释放。组件不修改路线、分数、相机、存档、身份、网络、地图参数或输入事件。没有旧的门楼入口、字段或迁移项。

## 接口与生命周期

- 新增 `public/apps/xilizhuang-koutou/corridor/landmarks.mjs`，导出只读 `landmarkMetres` 和 `landmarkApproach(m)`。后者给飞览相机 0 到 1 的平滑权重，从门前 310 米开始，到门前 75 米为 1，经过 14 米后逐步回升相机，至经过 135 米为 0。
- `makeLandmarks(T, scene, {path}, groundAt)` 返回 `{frame, dispose}`。场景先调用 `frame({airborne, progress, game, seconds, evening})` 再渲染。progress 为米，game 为可空的飞行状态，seconds 为现有动效时间，返回是否正在显示。只有合适的里程会创建几何。每次拖动按当前位置直接算出唯一画面，首尾跳转无前帧依赖。短路线跳过超界门，隐藏时关闭绘制。所有地标材料与几何由本组件负责，先于全场清理调用 dispose，重复清理应安全。
- 只交付该模块、`tests/v9-gates.test.mjs` 与本记录。临时预览在本工作树忽略目录走本地文件代理，运行主控待合并代码和真实地理数据，公用脚本和地图由主控负责。

## 清单与验收

- [x] G1 用真实路线与地形验证朝向、门洞、贴地高度和四道题名。沿路逐米检查相机插值范围、台阶和短路线。门楼由合批面组成，常态最多六个绘制调用。
- [x] G2 全程拖动、端点、沙盘、纸鸢避让、暂停、减少动态和重复释放。无地图写入和额外帧循环。组件卸载后无遗漏资源。
- [x] G3 真实 Chrome 中查看横屏和手机宽度的全景、近景与穿越，检查纸鸢和风圈可辨、地形不穿帮，记录实际机位、三角形数与限制。自动模拟和用户真机验收分别标注。

## 执行记录

2026-12-26 11:55（北京时间）完成两轮核查与接口分工。模型及正式断言待实现。

12:07 第二轮接入补充。主控已增加傍晚切换和按深度遮挡的引路线。可选 evening 默认为 false，开启时用同一个绘制批次表现两盏风灯的暖色光晕。实景核对发现林中有树遮住石狮，第三处树冠与底座靠近。用当前树木实例中心、树冠半径、航向及屋边距离重选中间两处，最终选择 82、1,954、3,396、5,310 米，前后门位置保持。

12:12 验收记录（北京时间），以 `codex/v7-astra` 独立树为准。

- `node --test tests/v9-gates.test.mjs tests/hometown-geography.test.mjs tests/hometown-terrain.test.mjs tests/hometown-reference.test.mjs tests/hometown-footprints.test.mjs` 通过 26/26，含 6 项门楼专项。路网、地形和房屋取本树正式数据。柱脚到最近屋边实算下界大于 7 米，门洞中央及两侧 4 米处通视。逐米检查镜头缓动、首尾拖动复用、短路径、沙盘不建模、风圈优先、冻结与夜间切换。模型共 20,046 个三角形，日间 5 次绘制，暮色加 1 个双灯光晕批次，释放计数覆盖 13 个独立资源，重复清理无重复释放。几何和释放断言使用仓库 Three.js，Node 以空画笔记录匾文，字形和阴影另由 Chrome 检查。`node --check public/apps/xilizhuang-koutou/corridor/landmarks.mjs` 及 `node node_modules/eslint/bin/eslint.js public/apps/xilizhuang-koutou/corridor/landmarks.mjs tests/v9-gates.test.mjs` 退出 0。
- 用忽略目录内的 `python -B -X utf8 work/v9/gates/preview.py final --final` 与 `python -B -X utf8 work/v9/gates/preview.py controls --app` 运行 Chrome 159.0.8154.113，RTX 4070 Laptop，桌面 1366×660 与触摸模拟 390×690。代理只读主控未提交的 corridor、fair、地图数据及本树门楼，在内存中注入上文约定的场景调用和镜头权重。普通飞览近门高度 43 米，横屏后距 92 米，竖屏 116 米。近门权重传给 airCamera 的末参数，传给门楼的 airborne 在高空关闭。纸鸢维持 96 米和原风圈位置。两组共 62 张截图及统计存 `outputs/v9/gates/final/` 和 `controls/`。逐站输入 0、82、1954、3396、5310、5322 米，桌面点击和手机轻点暮色、高空、低空，回到同一位置。切高空时门楼隐藏，低空恢复，未见柱脚漂浮、镜头穿模、门匾被飞线盖住或风圈被遮挡。飞越时近处屋檐自然出画，部分石狮会受真实房屋和树冠的透视遮挡。首轮随机透明产生的颗粒改为单次透明和深度测试，并将近景淡出推迟到越过门楼 64 米。
- 重点截图为 `controls/1366-1954.png`、`controls/390-evening.png`、`controls/390-high.png`、`final/390-1820-1.png`、`final/390-82-2.png`。此处为本机组件联调，控件实测对照主控当时的代码，整站接线、真实手机、用户人工验收和发布另计。

12:13 追加 `python -B -X utf8 work/v9/gates/preview.py drag --app --drag`，退出 0。桌面鼠标与 Chrome 触屏模拟从接近终点连续拖回起点区段，实测两端的“归乡”与“启程”按当前进度切换，低空门楼恢复可见。截图与坐标存于 `outputs/v9/gates/drag/`。
