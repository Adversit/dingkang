# 游戏反馈的素材、接入位置与验证计划

**实施范围：G01–G08。** 作者页面于 2026-12-02 核对。下表保留当时的候选和接入计划，实际版本、素材文件和验证见[测试记录](TEST-RECORD.md)。[功能规格](spec.md) · [验收清单](tasks.md)

## 作者来源与拟选素材

| 用途 | 作者发布信息和许可 | 拟选、处理与浏览器用法 |
| --- | --- | --- |
| G01 交互键帽 | Kenney **Input Prompts**，作者说明提供 PNG 和 SVG，有单倍和双倍位图，CC0。[作者使用说明](https://kenney.nl/knowledge-base/game-assets-2d/using-input-prompts) · [素材页](https://kenney.nl/assets/input-prompts) | 取键盘 E 和触屏操作图形各一枚，放在已有 HTML 提示内。图形可用同源图片，旁边保留动作文字。 |
| G02 触地、G08 接触点 | Kenney **Particle Pack**，作者列为 80 个 512 × 512 的二维特效素材，CC0。[作者发布页](https://kenney.nl/assets/particle-pack) | 跑酷选边缘柔和的尘纹；三国选轮廓清楚的一枚亮点。分别缩小导出透明位图。Canvas 用一次图片解码后的 `drawImage`，三国用定位到现有单位框的短暂叠层。 |
| G03 捕捉结果 | Kenney **Emotes Pack**，作者列为 480 个 2D 表情／气泡素材，CC0。[作者发布页](https://kenney.nl/assets/emotes-pack) | 取两枚轮廓不同的图，明确标注已捕捉／未捕捉，配真实去向文字。图片放在现有结果或回合反馈旁。 |
| G04 可倒目标 | Kenney **UI Pack**，作者列有按钮、面板、滑条等 430 个素材，CC0。[作者发布页](https://kenney.nl/assets/ui-pack) | 选一个高对比边框或标志作目标瓶标记。液层几何符号由现有 Canvas 路径生成，图案最多与本关颜色数相同。包中无合适边框时采用原生描边。 |
| G05 布阵预览 | Kenney **Crosshair Pack**，64 × 64，作者列有 200 个素材及矢量版本，CC0。[作者发布页](https://kenney.nl/assets/crosshair-pack) | 选闭合环、带缺口环各一枚，作为原地面指示材质，覆盖合法与禁止状态。透明位图只装载一次。平面半径取兵种原半径，不改变射线或碰撞面。 |
| G05 可单独选择的角色回馈 | Kay Lousberg **KayKit – Character Animations**，作者列有出生、命中、互动等类别，有 Medium／Large 两种骨架和 FBX、glTF，CC0。项目自己的署名表说明当前 Adventurers 四个模型已裁剪到 14 个动作。[动画作者](https://kaylousberg.com/game-assets/character-animations) · [项目已有资产](../../public/apps/yourwar-battle-forge/assets/ATTRIBUTION.txt) | 若用户想强化“成功放下这一人”，先查现有剪辑，再试同骨架的短就位动作。只在一个新单位上播放一次，随时可开战或撤销；预览、无效放置和读档还原均不播。骨架、朝向或武器挂点不合时采用地面落点确认。 |
| G06 航图指南针 | Lorc **Compass**，作者页提供 SVG、PNG 和不同前景／背景版本，CC BY 3.0。[素材与署名](https://game-icons.net/1x1/lorc/compass.html) | 选透明背景图，调为航图现有墨色。SVG 用于目的地按钮，靠岸时只在真实到达位置描一次轮廓。 |
| G07 破境莲花 | Lorc **Lotus**，作者页提供 SVG、PNG，CC BY 3.0。[素材与署名](https://game-icons.net/1x1/lorc/lotus.html) | 用同一花形的静止与短揭示效果表达结果，成功／失败文字始终可见。颜色适配游戏配色，结果页同时提供素材署名入口。 |

上线候选素材须能从游戏内的现有资料页或可达的统一署名页找到。Lorc 的两项应分别记录作品名、作者、原始链接、许可链接，按实际情况标注“已调色／裁切”；适用时保留作者附带声明。Kenney 说明其游戏素材可用于商业项目，署名可选；建议为后续维护保留选取文件、版次、源包校验和及许可副本。这样替换具体图片时可以独立复核。[CC BY 3.0 许可](https://creativecommons.org/licenses/by/3.0/) · [CC0 1.0 声明](https://creativecommons.org/publicdomain/zero/1.0/) · [Kenney 官方许可说明](https://kenney.nl/support)

## 浏览器与 Unity 的适配条件

本仓库八个入口运行在浏览器。Canvas、普通 HTML、Three.js 与 React 各自在游戏内部接线。建议将实际使用的图形导出为同源静态文件，Canvas 先解码再画，DOM 在资源未就绪时直接显示文字。实现可复用各游戏已有时钟和暂停逻辑。用户开启减少动态时显示相同结果，缩短到静态单帧。[八款入口](../003-project-baseline/contracts/games.md) · [Canvas 绘图接口](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/drawImage) · [减少动态媒体查询](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion)

若今后另建 Unity 客户端，G01／03／04／05／06／07 的图形可导出透明 PNG，以 Sprite (2D and UI) 导入，其对应组件可选 UI Image 或 SpriteRenderer。G02／08 可用同样的透明位图配短帧序列或粒子材质。纹理边缘、尺寸、过滤和碰撞对齐需在目标分辨率上检查。G05 骨骼动作另用 FBX；如须跨模型重定向，Unity Humanoid 模型须有正确配置的 Avatar，并核验脚底、根运动和武器挂点。浏览器使用当前 glTF／GLB 加载器和 AnimationMixer，二者需要各自验证。本期成果对应浏览器版本。[Unity 图形资产](https://docs.unity3d.com/cn/6000.0/Manual/best-practice-guides/ui-toolkit-for-advanced-unity-developers/graphic-and-font-assets-preparation.html) · [Sprite 导入设置](https://docs.unity3d.com/cn/2022.3/Manual/sprites-setup.html) · [Unity 人形动画重定向](https://docs.unity.com/en-us/engine/6000.3/manual/animation-section/animation-mecanim/avatar-creationand-setup/retargeting)

## 逐款改动面

下表列出未来需联审的实现文件。规则文件作为契约依据，只有预览与提交需要共用同一项判断时才提取现有函数。

| 项目与所有者 | 输入 → 输出 | 拟修改处、需合并的旧显示和回退 |
| --- | --- | --- |
| G01 校园引擎的当前可交互对象 | 引擎 `onNearby` 的对象、门名称、操作类别和最近使用的输入设备 → 已有 nearby 控件的一组图文。退出范围或对话框取得焦点时收起。 | 在[场景控制](../../public/apps/jlu-campus/app.js)接入[现有 HTML](../../public/apps/jlu-campus/index.html)和[样式](../../public/apps/jlu-campus/styles.css)，复用[引擎](../../public/apps/jlu-campus/engine.js)的可交互判断，保留原键盘与触屏处理。若引擎未给出门名则显示原有建筑／NPC 名。 |
| G02 跑酷引擎的角色与物理步 | 读取角色当前最大跳数、已用次数、是否落地、宽限、飞行、游戏场景，按原 `doJump` 合法条件输出剩余标记。在 `land(y,support)` 一次回调内取本次接触高度。 | [引擎](../../public/apps/cloudrush-runner/engine.js)共享跳跃可用性计算，将落地的旧 `burst` 替换为同次触地纹。飞行模式隐藏跳数，暂停冻结。加载失败时用原 Canvas 弧线，缓冲跳不等纹理结束。核对[输入与暂停](../../public/apps/cloudrush-runner/app.js)。 |
| G03 战斗动作和已提交的回合 | 读当前野战对象、石种、`captureChance`、测试标志、库存及合法操作前后快照 → 机会变化、真实结果和去向。使用面板展示的整数百分比作差，分别缓存两种石，上一次面板被渲染多次只记一次。 | [应用与已有捕捉反馈](../../public/apps/starfall-creature-isles/app.mjs)在提交成功后更新显示，复用[游戏动作](../../public/apps/starfall-creature-isles/game.mjs)，在[样式](../../public/apps/starfall-creature-isles/style.css)与[署名页](../../public/apps/starfall-creature-isles/credits.html)落位。错误分支沿用原提示，战败／离场仍显示原结果。 |
| G04 倒水关卡 | 只读 `tubes, selected, frozen, done`，对其他瓶用已有纯函数 `pour` 获取可行目的地；当前选瓶、可倒集合和液层值 → 单帧轮廓／形状，合法提交仍只产生一份历史。 | 主要改[WaterSort](../../public/apps/pocket-arcade-ten/puzzles.mjs)中的选瓶、撤销、提示及绘制。在选择或瓶内容变化时重新计算。替换冗余的选中高亮，保留现有水流轨迹、主动提示和其他 12 项入口。[合集](../../public/apps/pocket-arcade-ten/app.mjs) |
| G05 部署规则与场景输入 | `groundPoint`、己方阵营、当前选兵、预算及 `placements` → `validPlacement` 的合法性和首条原始原因。拖动、双指、擦除、丢失指针、切入战斗时清理部署预览。 | 改[Three.js 场景控制](../../public/apps/yourwar-battle-forge/game.mjs)的 hoverRing 与原指针处理，复用[部署判断](../../public/apps/yourwar-battle-forge/battle.mjs)。地面材质失败回用几何环与文字。仅用户选了可选动作时核对[素材署名](../../public/apps/yourwar-battle-forge/assets/ATTRIBUTION.txt)及[打包清单](../../asset-pack/manifest.json)。 |
| G06 航行规则与航图 | `location, energy, infinite`、目的地与 `unlocked` → 锁定、原地、精力不足或可航行及实际代价。成功回调中的新旧岛 ID 不同才显示靠岸。 | 从[航行规则](../../public/apps/mistbound-letters/game.js)提取只读航前判断，供原 `act('travel')` 与[航图按钮](../../public/apps/mistbound-letters/app.js)共用。改[本地样式](../../public/apps/mistbound-letters/style.css)。失图时文字仍可触发原始操作；设置、恢复云档和浏览航图不消耗回合。 |
| G07 修仙结算 | 读 `s.xp, s.realm, s.pill, s.energy`、现有 `breakChance()`、所选方式及游戏免费资源分支 → 实际准入、支付前后剩余量，以及该方式相对普通方式的成功率百分点差。达到上限或测试模式可能是零差值。仅据已结算前后状态输出境界或剩余修为。 | 在[游戏脚本](../../public/assets/moonlit-immortal-chronicle/game.js)的 `practice/breakthrough` 共用条件，保留原 `commit` 和随机调用次数，显示写入[样式](../../public/assets/moonlit-immortal-chronicle/style.css)和[游戏文档](../../public/apps/moonlit-immortal-chronicle/index.html)。旧档或直接进入结果页时没有前态则只报当前值。 |
| G08 战斗模拟的回放事件 | 读 `result.events[index], timing.contact, contactedIndex`。伤害、暴击、持续伤害归入扣血，治疗单列，`shield` 表示完全抵挡，逐类按 `uid` 去重计人数，求和时只计真实明细。零治疗、空明细各自处理。 | 在[回放](../../modules/yunque-sanguo/game/BattleView.tsx)已有战况文字附近显示，沿用[时序](../../modules/yunque-sanguo/game/choreography.ts)和[减少动态处理](../../modules/yunque-sanguo/game/useMotion.ts)。兼容与 3D 舞台复用同一 DOM 汇总；选择性合并[已有特效](../../modules/yunque-sanguo/game/effects.tsx)，保护[模拟](../../modules/yunque-sanguo/game/battle.ts)与胜负结算。 |

## 分批实施建议

1. **第一批 G04、G06。** 先记录同一种瓶局和航程的输入与结果，再试图形、数据一致性与移动端。两款均能以固定局面检查预览是否准确。
2. **第二批 G01、G03、G07。** 依次解决输入设备切换、跨回合比较、不同突破方式的实际代价，分别验证当前入口的存档与启动。
3. **第三批 G02、G05、G08。** 记录运动画面对照、诊断鼠标及多指输入、录制同一场战斗在 1／2／3 倍速的回放。G05 骨骼片段可独立取舍。

新增图形按入口按需分发。建议将每款新增二维图片的实际网络传输量控制在 150 KiB 内，G05 候选骨骼片段另行测量。以对照设备同局面三次采样记录帧时间及资源条目；出现可见卡顿或一批资源拖慢入口，先减少图数、像素尺寸或并发特效，再重新测量。上述数值是预算，实测位置见[任务清单](tasks.md)。
