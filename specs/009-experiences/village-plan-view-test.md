# T62E · 二维旅行地图验证记录

2026-12-20 00:41–00:42，北京时间。对应 [二维图层规格](village-plan-view.md)。本次范围为独立 Canvas 绘图、真实资料、投影与移动缩放。主站入口、三维切换、故事流程、署名控件、实地核验、真机手势、部署和用户验收由主控另记。

## 仓库检查

以下命令按顺序执行，均退出 0。Node 共 30/30 项通过，其中新增 5 项。无跳过。

```powershell
node --check public/apps/xilizhuang-koutou/fair/geo-plan.mjs
node --test --test-reporter=spec tests/hometown-plan.test.mjs tests/hometown-cover.test.mjs tests/hometown-terrain.test.mjs tests/hometown-footprints.test.mjs tests/hometown-footprints-render.test.mjs tests/hometown-geography.test.mjs
pnpm exec eslint public/apps/xilizhuang-koutou/fair/geo-plan.mjs tests/hometown-plan.test.mjs
```

- 记录绘图调用并比对全程 127 个路点、891 条边、水库实有外环、建筑主层 2,963 项和补层 1,120 项。另放一条同编号样本确认两来源可以同时出现。缺少高度的轮廓保持浅灰，压路或临水的复核面降低表现。输入数据保持原值。
- 在两端逐点复算投影，检查方向、线宽、DPR 1、1.25、2、3 与 0.14 至 26 米每 CSS 像素。还覆盖地表六类、坡面受光、水面保持平整、西北边界插值裁切、离开数据范围、零尺寸、重复释放及缺少二维上下文。
- Node 使用调用记录核对几何。浏览器另外检查实际像素和真实数据文件。

## Chrome 独立窗口

运行 `python -X utf8 work/v7/plan/verify.py`，退出 0。Windows，Chrome 159.0.8154.112，Playwright 无头模式。测试页只路由本地仓库的 GET 文件。通过 `createWorld`、`checkBuildings`、`decodeTerrain` 与实际 PNG 红通道读取两层共 4,083 条建筑、路网、地表和高程。手机和桌面均为此电脑的 Chrome 视口。没有页面异常。

| CSS 视口 | DPR → 画布 | 全线尺度 | 逐点橘红像素命中 |
| --- | --- | --- | --- |
| 320 × 568 | 3 → 640 × 1,136 | 26 m/px | 六种装载状态各 127/127 |
| 390 × 740 | 2 → 780 × 1,480 | 13 m/px | 六种装载状态各 127/127 |
| 1,440 × 900 | 1 → 1,440 × 900 | 5.2 m/px | 六种装载状态各 127/127 |

完整、缺全部可选层、单高程、缺高程、缺建筑、重新装载完整数据六种状态均按原始路点采样 `#f2643e`。四个缺层画面均与完整图不同。平移缩放后返回原视点、重建完整图层与该视点原画面逐字节一致。连续两次释放后再绘制，画面未变。会话和本地存储均为空。采样使用独立读回画布，直接在显示画布高频读像素曾观察到同一静止视点色道出现 1–2 级变化。

截图位于本机忽略目录 `work/v7/plan/`。查看 `overview.png` 与 `landscape.png` 可核对 960 × 560 和 844 × 390 的全线走向。`all.png`、`village.png`、`town.png`、`lake.png`、`field.png`、`mountain.png`、`forest.png`、`close.png`、`roof.png` 展示窄屏整体、聚落、水库、田垄、山脊、林带和近景。另有 `wide320.png`、`start390.png` 和 `end1440.png` 等。缩到超过资料边界时显示米色纸面。图内不画交互标注。

## 连续平移和缩放

同一脚本的两个独立窗口。在口头镇附近按 13、5.9、2.4、1.15、0.45、0.14 m/px 连续平移，在林地按 1.4 m/px 平移，最后从 0.14 连续放远到 26。每组剔除 3 帧起步，各采 42 帧，共 672 帧。计时使用 `performance.now()` 衡量 JS 侧 `draw()` 调用和相邻 `requestAnimationFrame` 回调间隔，不含网络加载。6 次实例初始化耗时为 85.2–87.5 毫秒。

| 窗口 | 镇区各组最大 draw P95 | 林带 draw P95 | 连续变焦 draw P95 | 各组最大帧间隔 P95 | 单次最大帧间隔 |
| --- | --- | --- | --- | --- | --- |
| 390 × 740，DPR 2 | 1.1 ms | 1.1 ms | 0.5 ms | 8.3 ms | 8.6 ms |
| 1,440 × 900，DPR 1 | 2.7 ms | 3.4 ms | 2.4 ms | 8.3 ms | 15.0 ms |

前一版在窄屏首次接近 0.45 m/px 时出现约 60 ms 的单帧间隔。通过相同的缩放顺序替换绘图方式，定位到多个缩小的 `CanvasPattern` 重复填充。改成在世界米网格上按可见区域铺绘纹理后，该组实测最大间隔 8.1 ms。上述数据限于这次本地桌面 Chrome 环境。
