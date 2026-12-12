# 《西李庄到口头集》 · 美术与动作分镜

Antigravity 2.37.0 的 1124 原会话由 Gemini 4 Neon High 提出两种风格和三段动作。Codex 对照[地方资料](research.md)和[浏览器实施方案](plan.md)整理成本版分镜。本文是设计提案，具体时长需在可玩版本上调手感。

## 画面方向

[三镜概念图（1672 × 941）](storyboard.png)由内置 GPT 图像工具生成。左侧看村巷的可行走空间，右上看纸包如何从摊主手里递给玩家，右下看落进纪念册的章。房屋、摊位、路线与人物为原创构图。

<details>
<summary>生成提示词原文</summary>

Create a single landscape visual-development sheet for a small independent browser game, an imaginary journey on foot from a northern Hebei village to a market town. Three cinematic vignettes legible at small scale as one image. Largest frame at left: an overhead three-quarter orthographic, actually playable winding lane with a clear open route, grey lime and red-brick courtyard walls, distant modest foothills, one tiny young walker with indigo jacket and canvas shoulder bag mid-step, tree shadows pointing along route. Upper right: a closer view of the same walker picking up a paper-wrapped parcel from a smiling anonymous vendor under an indigo fabric awning, produce baskets, focus on passing hands. Lower right: an opened off-white travel scrapbook on a market table, original little landscape watercolor postcard, vermilion graphic stamp imprint with pictogram, angled daylight. Hand-painted Chinese watercolor, warm paper texture, distinctly contemporary rural North China, controlled low-poly forms underneath, clean silhouettes, ochre and indigo palette with warm purple-grey shadows, restrained geometry, beautiful playful game art. Slim ivory gutters. Entirely fictional layout and anonymous characters; no real landmarks, no signs, no text, no lettering, no captions, no logos, no watermark, no HUD, no lake in the road vista. This is an art direction storyboard, not a photograph or geographical map.

</details>

| 方向 | 画面与玩法 | 取舍 |
| --- | --- | --- |
| **推荐：暖阳水彩微缩手账** | 3/4 俯视，灰砖、赭红、靛蓝棚布配暖白纸纹。可交互物件用一圈浅粉笔线提示。村里能拐弯，赶集时能从不同方向走近摊位，纪念册沿用纸张和印泥的质感。 | 同一组像素比例和光向贯穿地图、人物、手持道具。3D 素材可预渲染为透明图集，在 Canvas 中分层绘制。 |
| **备选：套色木刻连环画** | 靛蓝、砖红、麦秆黄与排线阴影。适合章节插画、卡片和结页。 | 横卷构图适合讲述固定顺序的故事；完整村巷需要分叉和折返。可把木刻保留在纪念章，主地图沿用俯视。 |

秋日上午、原创摊主与布幡颜色属于创作选择。地标表决定哪些物体可被画成实景。小羽的口述细节须带出处和确认状态。路上是否能看到水库、村口有无石碑或市场入口牌坊均待核实。未定的街景只用通用素材表达氛围。

## 三段可玩分镜

| 镜头 | 玩家动作、画面节拍与结束 | 触控与减弱动态 |
| --- | --- | --- |
| **步行 · 从家乡出发** | 输入方向立即移动。起步约 160ms 身体微倾，挎包滞后约 80ms；按实际位移交替落脚，转弯换朝向。脚步音由路面决定。在已确认的观察点按交互键可停下取景；松手后约 140ms 内收步，再次输入可立即走。 | 八向键盘与虚拟摇杆共用动作。触屏有“观察”“继续赶路”。减弱动态保留位移、朝向和路面提示，移除颠簸、扬尘和镜头推拉。 |
| **赶集 · 递一个纸包** | 靠近摊位，按交互键后摊主前倾招呼；玩家从三样原创物件中选一件，纸包约 360ms 落入挎包；摊主递章，玩家看到袋中物件与“已光顾”状态。确认时一次性结算，返回摊位可重看对话。 | 方向键选物、确认交付，手机点选大号物件卡。可随时离开，不要求踩准节拍。减弱动态显示交付前后两张静帧，给出“已装入布袋”和所得印章。 |
| **纪念册 · 把一路收好** | 在任意可停步处打开纪念册，暂缓地图动作。约 320ms 展开纸页、260ms 翻页、新章约 240ms 显影。左页放原创明信片，右页显示已获印章、简短文字和来源。完成三段后解锁结页；合上时回到原位置，焦点还给按钮。 | 桌面支持 M、方向键、Esc；手机改成单页，有可点的上一页、下一页和合上。减弱动态直接换页显示印章，全部信息和操作保留。 |

树影、摊布、挎包摆动、热气等环境循环分别绑定视野和页面可见性。环境动作从属于玩家的动作结果。同一地标保持清楚轮廓，打开纪念册时暂停底层场景。公共路段碰撞、可走路径和实际可见方向来自地图数据。

## 美术资产与交接

| 来源 | 用途 | 要留的证据 |
| --- | --- | --- |
| 开放素材 | 自然与城市道具、布棚、通用植物、脚步和翻纸声。保留可编辑源信息，按统一尺度、光向与色板烘焙图集。 | 逐包核对下载页、许可证、作者、原文件与本地导出；按需选择，详见[工具调研](research-toolchain.md)。 |
| GPT 补绘 | 砖墙、瓦面与纸纹的平铺材质、布纹、道具细部、原创印章和明信片。地名、按钮和牌面文字用排版工具叠加。 | 记录生成工具、提示词、使用的开放原图、裁切与版本。地点外观须另有已确认的参考。 |
| Codex 与 Gemini | Gemini 负责构图、关键帧和风格审阅；Codex 将动作与输入、任务提交和存档衔接，安排桌面、移动、低动态三套复核。 | 提供同一动作的起始、中间、结束三帧以及真实输入录像，核对动画中断后角色、焦点和奖励的状态。 |
