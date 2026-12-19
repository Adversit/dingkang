# T62F · 里程定位、三角网高程与建筑校验

2026-12-20 北京时间。承接 [三维地图 G1](village-atlas.md)、[高程格网](village-terrain.md)、[覆盖图](village-cover.md)和 [建筑数据](village-buildings.md)。结果另记 [检查记录](village-geography-test.md)。

## 方案与审查

1. `world.mjs` 的 `createWorld(data)` 已建立节点与边、主线顺序和原始地图。沿用 `world.route` 的坐标，计算一次累计距离，镜头、进度条和文字里程共用这条折线。原 JSON 的 `routeMetres` 是取整后的路网统计值。精确跟随使用游戏局部坐标累加的实际浮点长度，止于路网末点。
2. 对照 XKT1 格点、场景约定的三角划分、建筑生成脚本、`geo-buildings.mjs` 和已有地表测试。坐标统一为 x 向东、z 向南，海拔向上，单位米。分类图的像素和高程点分别处理。导览状态由主控维护。此模块无网络、绘制、输入事件、位置服务、日志、账号或存储调用，无旧存档迁移和接口清理。
3. 仅新增 `public/apps/xilizhuang-koutou/fair/geo-data.mjs`、`tests/hometown-geography.test.mjs`、本页与检查记录。调用方传入现有 world、二进制或 JSON，不在此模块重复建图。输入异常以明确错误交还调用方，主控负责错误提示和返回路径。

## 接口与决策

- `journey(world)` 返回 `{length, stops, locate}`。按世界节点原序投影为 `{x, z: y, m}`，首点 m = 0，后续累计 Math.hypot(dx, dz)。拒绝少于两个点、非有限坐标、重复点、实际路网中的断边和无效里程。定位以二分找到起点里程不超过请求值的最后一条路段。有限输入夹在首尾，节点处沿出发边，终点沿最后一条边。返回 `{x,z,m,heading}`，朝向为 atan2(Δx, Δz) 弧度。
- `decodeTerrain(buffer, origin)` 检查 ArrayBuffer 长度、XKT1、范围、分辨率、原点与倍率。小端逐项解码为 `elevation: Uint16Array(160801)`，单位分米。`groundAt(x,z)` 拒绝非有限输入，越界按坐标轴夹在网格边界。每格西北 A、东北 B、西南 C、东南 D，局部比例 u 向东、v 向南。u+v ≤ 1 时，按 (1−u−v)A + uB + vC。另一面按 (1−v)B + (1−u)C + (u+v−1)D。结果除以 10 得海拔米。
- `checkBuildings(data, world)` 查验图层的 `origin` 与 `osmBounds` 和 `world.data` 对齐。每个点为有限数值对且位于地理窗口，至少三个不重复顶点，隐式闭合、面积非零。两个高度字段均允许 null，给定值应为正有限米数。补层标明 `source: "supplement"`，其两高度字段保持 null。保留原始数组、审查标志和未知高度，返回 `data.buildings` 本身。复杂几何和去重由已有制图流程完成。

## 验收清单

- [x] F1 真实 127 点和全部 126 条边，首尾、拐点、分段内插、方向、越界、重复及错误坐标。无改动世界节点。
- [x] F2 真实二进制格点、两端与途中高程，人工非共面单元的两三角和公共边，超界钳位、错误头部、数据截断与非数输入。
- [x] F3 真实主层、无高度补层样本、原数组引用、边界、退化多边形和非法高度。真实补层文件就位后联测。
- [x] F4 定向 Node、关联地图回归、ESLint、UTF-8 和差异检查。渲染、设备和实地验收另记。
