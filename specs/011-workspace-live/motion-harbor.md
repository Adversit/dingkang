# 011 · 一封信入港

2026-12-26 北京时间。接续 [动态工坊](motion.md) 和 [本站原创配方 3](methods.md)。AC08、AC09。用户在工坊改题名、落款、灯色后能获得首尾可单独保存、第五秒有明确因果的八秒画面。

## 构图与接口

1. 暮蓝天空、弯月、山脊、砖瓦小镇与灯塔为远景。中景保留一条通往码头的月光，水面切碎倒影。近景中纸信迎着码头灯靠岸。0–2 秒留下两条尾波，2–5 秒转向，5 秒触桩，灯亮并在水面扩出光环。6–8 秒显露标题与落款，末段定格。
2. 唯一产品文件为 components/motion-studio/harbor.ts，导出 harbor(ctx, seconds, data)，遵守 motion.md 的 Canvas 2D 签名与取值。工坊持有草稿和时钟，场景只读 title、signature、accent、seed、秒数与画布尺寸。同一帧可随机访问。远景可按画布、尺寸和种子暂存，不能依赖先前帧内容。水纹取过去 0.6 秒路径。无网络、外接脚本、音频、事件、计时器、历史、存档或后端变更。没有旧绘制器待删。
3. 竖屏留出月亮与题字的高度，横屏拉开镇区与航程。空文本用演示题名和落款。长文本按宽度收排。切换尺寸、反向拖动和重复绘制重建正确状态。录制、取消、重试、后台、低动态、字体输入限制和主页面操作沿用主控契约。

## 执行与验收

- [x] H1 实现独立绘制并审看 720×1280 与 1280×720 的首帧、靠岸、灯亮和片尾。检查文字区、码头遮挡、海面层次。
- [x] H2 零起点 30 fps 的 149、150 帧核对触发时刻。随机顺序重画、修改署名和主题色、切换尺寸、空输入、最长输入、画笔还原和静帧可读回。
- [x] H3 记录浏览器版本、环境、取样口径与耗时，核对 TypeScript、UTF-8 和改动范围。脚本在 work/v9/motion-harbor，证据在 outputs/v9/motion-harbor。主控另验录像与集成，本项不渲染视频。

## 单场景核查记录 · 2026-12-26 11:39 北京时间

Windows、Chrome 159.0.8154.113 无头默认模式，Playwright Python，独立空白页直接调用本次 TypeScript 的转译结果。种子 23，灯色 #ffb03d，题名“一封信入港”，署名“北岸”。不连接业务数据或录制视频。

| 画幅 | 0 秒 | 触发前 149 | 触桩 150 | 5.7 秒 | 末帧 239 | 边界 |
| --- | --- | --- | --- | --- | --- | --- |
| 720×1280 | [首帧](../../outputs/v9/motion-harbor/p0.png) | [留缝](../../outputs/v9/motion-harbor/p149.png) | [响应](../../outputs/v9/motion-harbor/p150.png) | [光环](../../outputs/v9/motion-harbor/p171.png) | [题名](../../outputs/v9/motion-harbor/p239.png) | [最长输入](../../outputs/v9/motion-harbor/p-long.png) |
| 1280×720 | [首帧](../../outputs/v9/motion-harbor/l0.png) | [留缝](../../outputs/v9/motion-harbor/l149.png) | [响应](../../outputs/v9/motion-harbor/l150.png) | [光环](../../outputs/v9/motion-harbor/l171.png) | [题名](../../outputs/v9/motion-harbor/l239.png) | [最长输入](../../outputs/v9/motion-harbor/l-long.png) |

- H1 已逐图审看。初稿的竖屏信封靠左、尾波被截，纸面下沿过早碰桩。调整起点与折面投影，让右上角在第 5 秒落到缆绳左缘，保留后续绕接触点的回摆。灯塔光束与系缆灯分开，接触引起三道波纹和两束沿弧线升起的光点。片尾在 7.65 秒停住。画幅各留 8 个取样时刻、空值和最长文字截图。
- H2 初稿使用宿主画布直接绘制，[缩放差异](../../outputs/v9/motion-harbor/resize-diff.json) 记录回读不一致。禁用 2D 加速的 [诊断](../../outputs/v9/motion-harbor/software.json) 逐帧相同。最终版按宿主上下文弱引用保存两层独立画布，以相同的频繁读回配置绘制，整帧交还宿主。恢复默认 Chrome 复测，[原断言通过](../../outputs/v9/motion-harbor/result.json)。两画幅 149→239→149、239 对 240、171 缩到半宽半高再恢复均为 PNG 字节相同，解码 RGBA 差异分量数为 0。第 149→150 帧触点附近 5×5 像素 RGB 分量均值竖屏 93.04→248，横屏 86.59→248。改变署名不影响第 74 帧且改变片尾，换色、换种子可见变化。核对画笔变换、透明度、文字对齐和 PNG 再解码尺寸。空值和最长输入另留图。
- H3 对每种画幅在预热后分 60 个 requestAnimationFrame 回调调用绘制函数，取第 0、4、…、236 帧，通过 performance.now 计算一次同步调用的耗时，按排序后第 30、57 个样本报告。竖屏中位数 6.1 ms、P95 8.1 ms，横屏 6.9 ms、P95 8.7 ms。细碎波纹随远景缓存，整段倒影分条移动，月光和灯影仍逐帧绘制。这个口径不含首次建景、浏览器合成、影片编码及站内其他任务。
- 执行以下命令，最终三项退出码均为 0。源码和记录以 UTF-8 回读。代码范围限 harbor.ts，未连接主站。正式录制、页面切换、用户手动验收、真机和跨平台字形一致性另验。

```powershell
node_modules/.bin/tsc.cmd --strict --noEmit --skipLibCheck --target ES2017 --moduleResolution bundler --module esnext components/motion-studio/harbor.ts
node_modules/.bin/eslint.cmd components/motion-studio/harbor.ts
python -X utf8 work/v9/motion-harbor/check.py
```
