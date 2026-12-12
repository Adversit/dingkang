# 给小羽的西李庄路线核对图

用免费的 Tiled 打开 [field-review.tmj](field-review.tmj)，另存为带日期的副本。左侧或右侧的“对象”面板可以按名称找到“西李庄村”“口头镇”。村名点在编辑器坐标 (936, 5446)，镇名点在 (4826.2, 4199.7)。地图北朝上，1 像素代表 1 米，向右为东、向下为南。[Tiled 下载](https://www.mapeditor.org/) · [对象编辑操作](https://doc.mapeditor.org/en/stable/manual/objects/)

本稿已由官方 Tiled 1.12.2 实际读取并导出，七个图层、73 个对象和全部坐标均保留。[导出核对记录](verification/tiled-roundtrip.json)

| 图层 | 里面有什么 | 核对时可做什么 |
| --- | --- | --- |
| 候选公共路网 | 44 条 OSM 道路，合计 891 段 | 点选道路，查看 `osm_way_id`、完整节点串、道路分类和 OSM 来源。请标出地图漏绘、位置有误或现场不能通行的公共街段。 |
| 村镇候选主线 | 127 个节点、9 个 OSM way，5,322 米 | 沿线核对从村口前往口头镇的岔路和通行情况。 |
| 公开地名点 | 西李庄村、口头镇两个地名点 | 可查各自的 OSM 和 GeoNames ID。 |
| 公开建筑轮廓、公开水域 | 22 个建筑轮廓、口头水库的一个外环 | 确认位置或轮廓；地图未收录的建筑和水体也可补记。 |
| 三处原创委托 | 村巷取景、辨认进镇方向、赶一场口头集 | 红枣、纸包和摊主属于游戏创作。可另标建议取景点，并说明它在当地的实际用途。 |
| 现场补记 | 初始为空的可编辑对象层 | 新增点记录地标、折线记录道路，或用多边形圈出需要核对的范围。 |

选中“现场补记”，在地图上画好对象，再在“属性”面板填写对象名称和四个自定义字符串属性。

| 属性 | 填写示例 |
| --- | --- |
| `status` | 待核、现场可通行、现场未通、位置有误 |
| `source` | 现场观察、当地人指认、公开地址 |
| `date` | 实际观察日期 |
| `note` | 哪两个路口之间，哪里与图不一致；能确认的道路可写明步行条件 |

把带日期的 `.tmj` 副本和材料出处交回项目评审；尚有分歧的地方保留在补记层。编辑者按图上 OSM ID 或地理位置核对来源，确认后更新[底图生成器](../../scripts/build-xilizhuang-map.py)及对应来源，再复算主线与通关测试。游戏地理数据以 [roads.json](../../public/apps/xilizhuang-koutou/data/roads.json) 为准，故事锚点来自 [world.mjs](../../public/apps/xilizhuang-koutou/world.mjs)。地图文件不进入游戏运行包。

底图使用 2026-12-01 河北公开快照。村名点 600 米内有六条候选 way，整村的公共街巷数量与实地通行仍待核对。OSM 衍生底图遵循 ODbL 1.0，地名交叉来源 GeoNames 遵循 CC BY 4.0。[来源与许可](../../public/apps/xilizhuang-koutou/data/SOURCES.txt)

维护者在项目根目录运行 `node scripts/build-xilizhuang-review-map.mjs` 可从当前游戏数据离线生成。也可在命令末尾指定新输出文件；生成器遇到含现场标注的输出文件会提示换路径。`node --test tests/xilizhuang-koutou.test.mjs` 逐点比较道路、主线、建筑、水域、地名和游戏锚点。该核对稿采用 Tiled 正交 JSON 对象地图，自包含七个对象图层。[生成器](../../scripts/build-xilizhuang-review-map.mjs) · [官方文件格式](https://doc.mapeditor.org/en/stable/reference/json-map-format/)
