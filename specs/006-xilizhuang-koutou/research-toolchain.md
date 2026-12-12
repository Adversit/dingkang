# 西李庄到口头镇的地图、动画与自动化工具

**调研日期为 2026-12-02。** 首版建议用仓库已有的 HTML、JavaScript 与 Canvas 2D 做 2.5D 俯视漫游。创作端用 Tiled 编辑经核实的场景，Krita 或 Piskel 制作可拆帧的图集，Node 校验道路和存档，Playwright 验证浏览器流程。这样三段地图、图集、脚本和声音均可同源交付，玩家运行时无需模型账号。校园漫游已有统一地图变换、空间索引、离屏地图块和导航 Worker，可以分别核对，地区数据、角色与任务独立维护。[006 成品验收](spec.md) · [实施方案](plan.md) · [仓库运行栈](../../package.json) · [校园几何](../../public/apps/jlu-campus/geometry.js) · [校园绘制](../../public/apps/jlu-campus/engine.js) · [导航 Worker](../../public/apps/jlu-campus/navigation-worker.js)

## 本轮实际采用的工具

| 工作 | 本轮产物 |
| --- | --- |
| 整理公开地图 | Geofabrik 河北 OpenStreetMap 快照、GeoNames、Python 与 osmium 用于地名交叉核对和路图提取。供游戏读取的 [roads.json](../../public/apps/xilizhuang-koutou/data/roads.json) 与供现场补注的 [Tiled 核对图](field-review.md) 引用同一批坐标和来源 ID。 |
| 创作与呈现 | 原 Antigravity 会话中的 Gemini 完成分镜与游戏界面初稿；GPT 图像生成并补足村巷、进镇路段和集市场景，压缩为五张同源 WebP。Canvas 绘制八向主角和实时动作，Three.js 绘制可绕行的场景和独立日照。[美术署名](../../public/assets/xilizhuang-koutou/CREDITS.md) · [立体演出](space-time.md) |
| 验证玩法 | Node 测连通性、任务顺序、存档与迁移。Playwright 驱动浏览器实玩、触屏仿真、后台恢复和双端冲突。Chromium CDP 用于三轮冷缓存、CPU 与网络限速实测。[运行记录](TEST-RECORD.md) |

Krita、Piskel、Blender 和本地扩散绘图属于调研中的备选创作工具。本轮的角色、几何和光照由浏览器代码实时生成，生成插画直接压缩进项目。现有八款使用的五套 CC0 资源另见[逐件来源与许可](../005-free-game-refresh/TEST-RECORD.md)。

## 从地理底册到可走地图

| 步骤 | 输入与操作 | 拟交付与通过条件 |
|---|---|---|
| 1. 核实地点与来源 | 先用地方资料及熟悉当地的人确认西李庄、口头镇的行政归属、村界、出村路口和镇区目标。同名聚落分别列出。小羽的材料待识别，登记作者、原出处、日期、地段及允许引用或重绘的范围。用清楚的来源逐段判断公共步行权限，家庭院落和未经确认的近路单列。 | 三张表分别列已确认公共路段、待核段和公开地标；每项有稳定 ID、来源、日期、权限依据、审核状态。没有可靠底册时，界面和验收表都保留“覆盖待核”，不以几条演示路线冒充全村。 |
| 2. 取一次矢量快照 | 地区确认后，用小范围 Overpass 查询读取候选道路的 `way`、节点及 `highway`、`foot`、`access`、`bridge`、`tunnel`、`layer` 等标签。大范围已有合法 PBF 摘取时可用 Osmium 在制作机离线裁剪。保存查询边界、快照日期、节点/道路 ID 和源文件摘要。游戏包使用处理后的矢量数据，地图编辑与游玩不依赖公共瓦片服务。 | 输出逐源几何、路段匹配表与缺失列表。视觉上相交的桥下道路须检查共享节点和高程关系；OSM 未收录和确实不存在分别标记。Overpass 负责取数，位置和通行权仍需核对。[Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) · [Osmium 手册](https://osmcode.org/osmium-tool/manual.html) · [标准瓦片使用政策](https://operations.osmfoundation.org/policies/tiles/) |
| 3. 生成地理骨架 | 把经纬度按一个已记录的局部变换转为游戏平面单位，三个区域沿用同一坐标基准。保留原节点和路段 ID，生成邻接表、可走面、不可走面、跨区接缝及安全出生点；有意压缩路程时记录原长度和游戏长度。通过规则向可装饰区域分配有固定种子的草簇、树影和摊位变体。 | 输出版本化路网和坐标变换、已确认路段覆盖表、三段双向寻路报告。道路底册中每条已确认可走边必须能追溯到地图边；已核的死路仍可走到尽头，独立分量需解释。随机种子只影响装饰，同一个存档恢复到同一个安全节点。[GeoJSON 坐标规范](https://www.rfc-editor.org/info/rfc7946/) · [已有几何回归](../../tests/campus-geometry.test.mjs) |
| 4. 编辑、导出、检查 | 在 Tiled 分开使用地表图层与对象层。对象层放碰撞、遮挡、路口、跨区入口、互动点和镜头触发区；对象的自定义字段引用底册 ID。用 Automapping 生成路肩、墙角或田埂的拼接变化。制作机可用 `tiled --export-map village.tmj village.json` 重复导出。 | 保留可编辑地图（`.tmj`）、规则/图块集和导出数据。构建时检查外部 tileset 引用、图块翻转位、对象坐标、重复 ID 与丢失引用；地图开发工具无须进入浏览器包。有限定相邻关系的装饰可选用 WaveFunctionCollapse 离线试做，失败时回到已审定的固定布置。[Tiled 对象](https://doc.mapeditor.org/en/stable/manual/objects/) · [自动铺图](https://doc.mapeditor.org/en/stable/manual/automapping/) · [导出命令](https://doc.mapeditor.org/en/stable/manual/export/) · [JSON 格式](https://doc.mapeditor.org/en/latest/reference/json-map-format/) · [WFC 作者实现](https://github.com/mxgmn/WaveFunctionCollapse) |

若采用 OSM 数据，在游戏菜单或署名页显示 `© OpenStreetMap contributors`，提供许可说明与链接；对外分发衍生数据库时同时核对 ODbL 的共享及提供方式。保留数据导出和故事、美术的来源边界，方便分发时分别说明。不能从标准 `tile.openstreetmap.org` 批量抓取瓦片制作离线包。[OSM 数据许可](https://www.openstreetmap.org/copyright) · [OSMF 游戏署名指引](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) · [瓦片政策](https://operations.osmfoundation.org/policies/tiles/)

## 素材、角色动作与 AI 分工

| 用途 | 选用资源、操作与产物 | 验收方法 |
|---|---|---|
| 可辨认的地方美术 | 从具备使用条件的资料提炼屋檐、街口形状、树列与市集摊位。Gemini 可根据已核参考和地段编号制作三段分镜、俯视角、人物与门宽比例、统一光向及色板。AI 生成的路口和招牌只作概念候选，具体地方特征回到实景依据。快速占位可用 Kenney 的 Tiny Town，原作者页标注 16×16、CC0，素材台账记下具体文件与替换状态。 | 交付村内岔路、路上转弯和赶集交付三张构图稿，以及一张角色/门/树比例板。逐图圈出来源、原创处理、虚构委托等层次。原型通用素材不能作为当地建筑的证据。[Kenney Tiny Town 原作者页](https://kenney.nl/assets/tiny-town) · [CC0 说明](https://creativecommons.org/publicdomain/zero/1.0/) |
| 行走和交付图集 | 用 Piskel 做低分辨率角色序列，或用 Krita 时间线结合洋葱皮修正运动。角色以脚底为统一锚点，按八个方向绘制站立与步态；先做正、侧、背三向，固定服饰、携物手和光向后再补斜向。赶集动作单列拿起、递出、收下，纪念册单列落印。导出透明 PNG 图集和帧表，登记方向、帧矩形、锚点、每帧时长、触发事件及减弱动态替代帧。 | 键盘、触屏共用同一套动作状态；检查斜向速度归一、停步不滑、人站墙前后遮挡正确、缩放边缘不串帧。交付多按几次不能重复发奖，减弱动态仍有文字与静态结果。Piskel 项目支持导出 sprite sheet，Krita 可输出逐帧序列供编排。[Piskel 官方源码与许可](https://github.com/piskelapp/piskel) · [Krita 动画手册](https://docs.krita.org/en/user_manual/animation.html) |
| 环境动态和声音 | 树影、幡布摆动及摊贩动作按不同相位循环，前景树冠和角色按脚底高度排序。固定障碍与可变装饰分层。图集保留静止帧，隐藏页暂停背景更新。想为落印、翻页加原创短音，可用 jsfxr 合成，在作者工具中调参后单独导出，记入素材表。 | 交付近景和远景循环样片及静态截图，同一机位比较正常、减弱、隐藏再恢复三种状态；音效由交互启动，静音时任务反馈仍完整。[Canvas 绘制优化](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) · [jsfxr 作者仓库](https://github.com/chr15m/jsfxr) |
| 可选的本地 AI 生图与补绘 | 有合适制作机时，ComfyUI 通过节点工作流制作不指认地点的瓦面、泥墙、纸纹候选。可选用具名的 `FLUX.1-schnell` 权重；发布方标注 Apache 2.0。Krita AI Diffusion 可选区局部重绘，人工统一光向、调色、去接缝、裁切透明边缘。保留模型版本、来源、工作流、种子、经同意使用的参考图和定稿编辑记录。下载前核对权重取得条件及硬件需求；其他模型、LoRA、输入图片分别记录许可。 | 输出可编辑源文件、一张平铺接缝检查图、发布版图集及 SHA-256。先用一张图确认显存、耗时与风格；无合适 GPU 时直接手绘或使用已核授权素材。构建、玩家存档和进入游戏均不调用生图服务。[ComfyUI 项目](https://github.com/Comfy-Org/ComfyUI) · [FLUX.1-schnell 发布方模型卡](https://huggingface.co/black-forest-labs/FLUX.1-schnell) · [Krita AI Diffusion](https://github.com/Acly/krita-ai-diffusion) |

**素材台账按发布文件维护。** 每项记录用途、作者和原页面、取得日期、原始许可或单独授权范围、要求的署名、修改内容、最终文件及摘要。工具软件的开源许可、模型权重的许可、素材本身的许可分别保留。CC BY 项目按具体版本署名并标示改动；居民照片、声音及“小羽”参考单列权限。原参考仅获内部使用时，可在私有制作资料中索引，公开包只放具备发布依据的文件。仓库的 YourWar 署名文件展示了如何把原包、作者、具体文件与本地修改串起来。[CC BY 4.0 条件](https://creativecommons.org/licenses/by/4.0/) · [仓库署名示例](../../public/apps/yourwar-battle-forge/assets/ATTRIBUTION.txt) · [大资源分片规则](../../AGENTS.md)

## 浏览器交付与可重复验证

1. **先交付一段可玩的路线。** 使用一条已核村路、一个跨区接缝、一段镇街和一个原创委托，打通出发、移动、碰撞、拿起、交付、落印、返回和续档。建立无 UI 的状态转移函数，游戏存档只持有版本、稳定节点、任务阶段与卡片 ID。浏览器键盘及触屏映射到同一动作。桌面可用编辑器和本地模型均不成为玩家依赖。[实施方案](plan.md) · [统一存储桥](../../public/hub-storage.js)
2. **用 Node 验证地图和进度。** 制作带固定种子的合成地图与纯逻辑夹具，使用项目现有 `node --test <测试文件>`。覆盖三段双向可达、村路全覆盖、桥梁与地面不误连、碰撞禁止穿院、装饰不挡路、安全位置迁移、读档继续、重复交付与回执丢失。固定输入同样得到同一诊断，输出可定位的路段 ID、断点和存档版本。[Node 测试运行器](https://nodejs.org/api/test.html) · [现有地图测试](../../tests/campus-geometry.test.mjs) · [地图缓存回归](../../tests/campus-map-cache.test.mjs) · [存档桥测试](../../tests/storage-bridge.test.mjs)
3. **用 Playwright 操作真实页面。** 在隔离测试账号下分别从工作台与游戏大厅进入，在 iframe 中完成三段任务、读档续玩、切换门户主题、冲突恢复和返回。使用 `390×844`、`844×390`、`1366×768`；键盘、触屏、旋转、减弱动态与页面恢复分别观察。用固定种子、固定动作时刻、受控浏览器/字体生成图像对照；同时断言任务状态、奖章数和人物坐标。留存全过程录像或 trace、三段关键截图、失败时控制台与请求记录。移动模拟与实体手机分开记结果。[Playwright 设备模拟](https://playwright.dev/docs/emulation) · [图像对照](https://playwright.dev/docs/test-snapshots) · [Trace Viewer](https://playwright.dev/docs/trace-viewer)
4. **记录加载与性能。** 在 AC7 定义的冷缓存、Fast 4G、4 倍 CPU 降速下各运行三次，记录首个可操作时刻和连续步行 60 秒的 p95 帧时，附设备、浏览器、DPR、场景和取样区间；目标分别为 5 秒与 33.3 毫秒。另测同源贴图失败、点重试、前后台和真机触控。清单中的大型资源按仓库规范还原、校验与打包。只有实测结果写入测试记录后，才标记对应验收项完成。[AC5–AC7](spec.md) · [资源还原与校验](../../scripts/asset-pack.mjs)

## 助手与费用边界

| 路径 | 适合的工作 | 使用边界与替代 |
|---|---|---|
| 开源工具、本机运行 | Tiled、Krita/Piskel、Node、Playwright 完成编辑与验收；可选 ComfyUI 本地生成素材。相同源码和图集可以重复构建。 | 仍有硬件、磁盘、电力和人工成本；租用 GPU 或采用云端推理是另一项费用。本次只调研，未安装模型、发起推理、租用资源或产生测试截图。 |
| Google Antigravity / Gemini | 若已有产品方案，可提供经过授权的参考素材和分镜短表，要求交付三地构图、统一角色比例、关键帧反馈；将结论按文件和版本留在项目。 | 个人计划的模型可用性、额度及重置取决于账号和当时方案。官方说明合资格付费方案可能使用超额 AI credits，并有控制选项。优先使用现有已授权额度；接近上限可先用人工审阅或等额度恢复。[Google Antigravity 计划、额度与超额说明](https://antigravity.google/docs/plans?hl=en) |
| GPT 图像能力 | 在已有 ChatGPT 图像功能中生成或局部修改通用素材，或在另有 API 预算时通过图像 API 批量比较同一材质的候选。给模型的输入只包括获准送入该服务的草图或参考。AI 工具产出最终仍进署名台账和人工审核。 | ChatGPT 与 API 分别计费，账户中可用的产品额度须各自核对。API 批量前记录模型、数量、尺寸、质量、预算上限与停止条件；实际用量按当时官方价目核算。没有单独 API 预算时，可直接用本地工具完成同一交付。[ChatGPT 图像](https://help.openai.com/en/articles/11084440-images-in-chatgpt) · [图像 API](https://developers.openai.com/api/docs/guides/image-generation) · [官方 API 价目](https://developers.openai.com/api/docs/pricing) · [ChatGPT 与 API 账单](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) |

本工具调研用于选择制作工具和验收方法。同期完成的离线路径实测、Gemini 美术提案与 GPT 概念预览见[开发前验证](TEST-RECORD.md)。游戏图集、通关录像与性能数据在实施阶段交付。
