# 西李庄到口头集 · 本土依据与制作方法

调研于 2026-12-19。沿用 [006 的资料与地名](../006-xilizhuang-koutou/research.md)，用户口述简称按仓库里的河北省石家庄市行唐县口头镇西李庄村处理。公开资料支持地域与文化事实。房屋、道路相对位置、人物、配色、对话和任务属于原创场景，不能用作实地导航。

## 在游戏里怎样看见行唐

| 来源 | 可复核事实 | 演绎边界 |
| --- | --- | --- |
| [河北省文旅厅第五批省级非遗名录](https://whly.hebei.gov.cn/c/2019-10-09/558912.html)、[石家庄市政府第五批市级名录](https://www.sjz.gov.cn/columns/2af2b761-8a28-42cd-af71-3cb423eb9d8c/201706/06/9af9b6e2-bdaa-4fe1-bae5-ccba9f6e2d1d.html) | 行唐口头镇歌谣属民间文学，市级编号 I-5。 | 口头集的接唱用原创短句与旋律，不借用传承人的声音与曲谱，不标为非遗原曲。 |
| [行唐县第八批名录](https://www.xingtang.gov.cn/columns/a0c4f46c-50c7-4947-a680-1d91813d58ec/202310/19/dff63c5e-6e95-4c13-9004-9bce27d02d30.html)、[行唐历史文化](https://www.xingtang.gov.cn/columns/6f921c90-2516-4dce-8554-7a8dbd074a92/202004/23/e4febc9a-6f0e-4831-a258-2766d4ef698f.html)、[行唐蓝印花制作报道](https://finance.sina.com.cn/wm/2026-07-06/doc-inifwfpu1964823.shtml) | 行唐蓝印花技艺有县级收录与后续市级记录，工序包括刻版、刮浆、入染和去糊等。县级名录另有行唐荆编、石磨香油等。 | 西李庄院中让玩家刻出对称纹样、靛染见白。用压缩步骤表达防染原理，院子是创作布景，不宣称为传承作坊原址。 |
| [石家庄市政府的地理标志公告](https://www.sjz.gov.cn/columns/8e2f0b12-4574-4ced-b339-bcb378d54b2d/202503/11/d0b8073b-2805-48c2-a304-d8218042c4d0.html)、[行唐县大枣介绍](https://www.xingtang.gov.cn/columns/cf21dc99-e4ac-4075-9676-f8cf432b8119/202004/23/4a63a64a-5fef-41e4-8e9b-4cc39a2626e3.html) | 行唐大枣地理标志产区涵盖口头镇。当地有婆枣和箕山植枣传说。 | 游戏按颜色和形状示意采摘，箕山传说按民间故事标注，未查证的栽培起源不作史实。 |
| [石家庄市水利局](https://slj.sjz.gov.cn/columns/263212c3-e4c7-4aa9-b273-2e02d2089b4e/202608/04/7648a7d3-1f62-44b1-929a-930b434f6796.html)、[行唐县简介](https://www.xingtang.gov.cn/columns/51d34441-b679-4297-bda7-f7685038cd67/202004/23/627cf9e0-3849-4e69-a985-5ba24b5d5bd3.html) | 郜河上游有口头水库，位于镇北，主要承担防洪与灌溉。 | 用远眺的水面、风与纸鸢表达季节和水系。避开水工设施操作和入水建议。 |
| [道路和地名数据说明](../../public/apps/xilizhuang-koutou/data/SOURCES.txt) | 2026-12-01 快照，OSM 地名点、路网、建筑轮廓和水体。 | 5.32 公里是候选线，原路线、署名、下载和手记保留。场景压缩空间与地理图在界面中分别命名。 |

## 先学习，再搭建

- [OpenAI Game Studio 基础工作流](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/web-game-foundations/SKILL.md) 要点为先定角色状态和输入边界，渲染层读状态。用 DOM 实现键盘可达操作，GLB 作为场景资产。依据[游玩检查流程](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/game-playtest/SKILL.md)按访客第一次看到的画面、首个动作、完成、重玩、移动布局及故障恢复组织测试。
- [Three.js 游戏手册](https://threejs.org/manual/pages/game.html) 区分场景图与游戏决策。活动状态由纯模块维护，三维与低配置模式共用动作。对象有明确生命周期，隐藏时不运行第二条绘制循环。
- [Windland 制作复盘](https://tympanus.net/codrops/2022/04/25/case-study-windland-an-immersive-three-js-experience/) 的小城层次依靠光影、变化的树群和微交互。采用浏览器实时光照与成组重复物体，按主题位置安排镜头，不在本地做离线烘焙或视频渲染。
- 基础模型来自 [Kenney 的 CC0 模型库](https://github.com/Hidencod/tge-assets/tree/910146fb1a9e598f9eafd3bf0fa6ef8294d5f693) 和 [Quaternius 的 CC0 套件及各套来源](https://github.com/trebeljahr/quaternius-showcase/blob/e47a86cdc6a7c57ea8c8e515602953da2e24c50e/LICENSES.md)。下载时与固定版本公开目录的字节数和 Git 对象校验和核对。只收录成品使用的资源，许可及原文件路径随游戏提供。
