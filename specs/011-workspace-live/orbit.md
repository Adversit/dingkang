# 011 · 点亮新作

2026-12-26 北京时间。依据 [增补第 3 项](next.md) 与 [动效契约](motion.md)，补充 US3 AC08–09 的第三个独立画面。先核对 paper、harbor 的导出，MotionStudio、project、media 和 mp4 的输入校验与画布生命周期。

## 画面与边界

1. 八块切削玻璃在黑蓝摄影棚中悬空，开场可见分离状态。0–5 秒分批对准咬合，透视镜头沿弧线移动，窄条灯在倒角上滑行。5 秒中心点亮，沿接缝透出品牌色，镜头让出文字区，片名先到，落款随后。横屏物件在左、字在右，竖屏上下排。片尾停留。
2. 唯一产品文件 components/motion-studio/orbit.ts。导出 orbit(ctx: CanvasRenderingContext2D, seconds: number, data: {title:string;signature:string;accent:string;seed:number})。工坊拥有输入与时钟，场景只向当前画布绘制。位置、亮度和文字由 0–8 秒独立求值。静态缓存不含用户文字或跨帧进度。无订阅、时钟、音频、请求、历史、迁移或旧逻辑待删除。主控另接注册、配方、版本 1 项目、音频与导出。
3. 缺省文字用演示名，长文案按可用宽度排版。改色和种子直接体现在画面。缩放、反向定位与重新进入不继承上一帧。取消、后台、导出不支持与重试由工坊管理。纯浏览器程序绘制，反射和焦散为视觉近似。

## 清单

- [x] O1 检查开场、拼合中、点亮前后、片尾。审看 1280×720、720×1280、432×243 和 243×432 截图。
- [x] O2 随机跳帧与尺寸往返一致，换名、换色、改种子生效，空白、12 字名和 10 字署名可见，画笔状态还原。
- [x] O3 记录单文件类型、lint、Chrome 取样条件和耗时，UTF-8 复读。脚本 work/v9/orbit，证据 outputs/v9/orbit，不录视频。

## 本地核查 · 2026-12-26 12:04 北京时间

Windows、Playwright Python、默认无头 Chrome 159.0.8154.113，空白页加载单文件 TypeScript 转译结果。输入“点亮新作”“未来科技”、#47c7ea、种子 23。每个尺寸截取 0、64、96、149、150、165、182、239 帧以及最长和空文字共 10 张，时间按帧号除以 30 得到。

| 画幅 | 开场 | 拼合 | 亮前 | 点亮 | 片尾 | 长标题 | 中位 / P95 毫秒 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1280×720 | [0](../../outputs/v9/orbit/l0.png) | [96](../../outputs/v9/orbit/l96.png) | [149](../../outputs/v9/orbit/l149.png) | [150](../../outputs/v9/orbit/l150.png) | [239](../../outputs/v9/orbit/l239.png) | [12＋10](../../outputs/v9/orbit/l-long.png) | 20.4 / 26.1 |
| 720×1280 | [0](../../outputs/v9/orbit/p0.png) | [96](../../outputs/v9/orbit/p96.png) | [149](../../outputs/v9/orbit/p149.png) | [150](../../outputs/v9/orbit/p150.png) | [239](../../outputs/v9/orbit/p239.png) | [12＋10](../../outputs/v9/orbit/p-long.png) | 22.9 / 30.2 |
| 432×243 | [0](../../outputs/v9/orbit/sl0.png) | [96](../../outputs/v9/orbit/sl96.png) | [149](../../outputs/v9/orbit/sl149.png) | [150](../../outputs/v9/orbit/sl150.png) | [239](../../outputs/v9/orbit/sl239.png) | [12＋10](../../outputs/v9/orbit/sl-long.png) | 5.0 / 6.1 |
| 243×432 | [0](../../outputs/v9/orbit/sp0.png) | [96](../../outputs/v9/orbit/sp96.png) | [149](../../outputs/v9/orbit/sp149.png) | [150](../../outputs/v9/orbit/sp150.png) | [239](../../outputs/v9/orbit/sp239.png) | [12＋10](../../outputs/v9/orbit/sp-long.png) | 6.0 / 6.9 |

- O1 审图发现首版镜面翻向物件，修正镜像原点。竖屏低位部件曾穿过反射面，拉开地面并重算。对种子 1–100、0–150 帧两种比例，直接取实现中的透视变换计算八块玻璃共 64 个顶点到左右、上边缘及地面的最小距离，按短边 720 计 [横向 8.14、竖向 17.80](../../outputs/v9/orbit/bounds.txt)。这是几何采样，未检查所有种子。最后一块 4.985 秒到位，5 秒点亮，5.38 秒题名淡入，5.82 秒署名出现，7.72 秒定格。
- O2 [四尺寸检查结果](../../outputs/v9/orbit/result.json) 均通过。149→239→149 回看、239 与 240、171 缩半再恢复，PNG 字节一致且解码差异分量为零。第 149 到 150 帧中心附近 5×5 像素 RGB 分量均值从约 41–45 升至 255。改署名不影响第 74 帧，片尾改题名、署名分别生效。更换灯色、种子均改变画面。PNG 解码尺寸、画笔变换、透明度和对齐检查通过。
- O3 [初稿耗时](../../outputs/v9/orbit/before.json) 偏高，试用 [默认加速绘制](../../outputs/v9/orbit/gpu-diagnostic.json) 出现像素差异。最终版使用独立频繁读回画布，复用光斑与摄影棚背景并减少逐面裁剪。每画幅预热后在 60 个动画回调各测一次同步绘制，取 0 至 236 帧、步长 4，排序后取第 30 和第 57 个耗时。不含首帧初始化、编码和浏览器最终合成。
- 下列单文件检查和脚本完成，类型及 ESLint 无诊断，浏览器脚本退出 0。源码及文档以 UTF-8 读回。主站入口、配乐同步、下载和旧项目由主控集成验证，未代表用户验收或真机测试。

```powershell
node_modules/.bin/tsc.cmd --strict --noEmit --skipLibCheck --target ES2017 --moduleResolution bundler --module esnext components/motion-studio/orbit.ts
node_modules/.bin/eslint.cmd components/motion-studio/orbit.ts
node work/v9/orbit/bounds.cjs
python -X utf8 work/v9/orbit/check.py
```
