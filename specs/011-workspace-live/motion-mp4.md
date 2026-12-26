# 011 · 动态工坊的浏览器 MP4 导出

北京时间 2026-12-26。遵循 [动态工坊](motion.md) 的画面与导出契约、仓库 AGENTS.md。11:40 运行 `specify --version` 为 0.10.2，`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 011。入口、预览、可选音频、异常提示、切后台时 abort、保存与原生 MediaRecorder 回退归主控。

## 方案与六项契约

1. **状态归属**。场景和参数只由调用方持有。一次导出使用独立 Canvas、VideoEncoder 和有界的待编码批次。时钟由帧序号唯一确定，耗时和屏幕刷新率不参与计算。所有数据限本次调用内存，无网络、身份、日志、存储、草稿、迁移或 URL 写入。
2. **接口**。`canEncodeMp4(width:number,height:number): Promise<boolean>` 检查尺寸及浏览器 H.264 支持。`encodeMp4(width:number,height:number,draw:(ctx:CanvasRenderingContext2D,seconds:number)=>void,signal:AbortSignal,progress:(ratio:number)=>void): Promise<Blob>` 接受 1280×720 或 720×1280。每帧重置画布和画笔，按 0/30 至 239/30 秒调用同步 draw。成功返回 8 秒、30 fps、240 帧、单 AVC 视频轨的 video/mp4。进度从 0 单调增长，封装成功到 1。
3. **改动边界**。实现 `components/motion-studio/mp4.ts`，测试 `tests/v9-motion-mp4.test.mjs`，验收记录本页。只读查看工坊契约及已有录制路径。临时浏览器校验脚本和样片放在 `work/v9/motion-mp4`、`outputs/v9/motion-mp4`。
4. **旧路径**。无工坊同名实现待删除。现有其他录制器及媒体保存逻辑保持原位。本模块不调用 MediaRecorder、麦克风、外部转码器或平台接口。
5. **验收方法**。WebCodecs 采用 AVC 长度前缀样本、受限基线配置与质量模式，复制编码器给出的 avcC。MP4 前置索引，单视频轨，媒体时基能整除 30。按实际样本记录关键帧和长度。Node 检查轨道与失败路径。真实浏览器生成横竖彩条及逐帧编号，使用视频标签读取容器并定位取色，用 VideoDecoder 从封装样本逐帧解码核对编号。记录浏览器和分支覆盖。
6. **异常及恢复**。不支持时探测返回 false，直接调用编码报错。取消前后均不返回残片，关闭编码器及 VideoFrame，移除监听，释放画布。画图、进度、配置、编码、收尾错误交由上层处理。首帧非关键帧、缺解码配置、跳帧、空样本和乱序不得产出损坏文件。下一次调用重新创建所有资源。

依据 [W3C WebCodecs](https://www.w3.org/TR/webcodecs/)、[AVC 注册说明](https://www.w3.org/TR/webcodecs-avc-codec-registration/) 和 [MP4RA 容器结构](https://mp4ra.org/registered-types/boxes)。计算和封装独立实现。

## 清单

- [x] M0 核对入口和边界、签名、异常与验收。
- [x] M1 静态检查、Node 合成样本核对时序、索引及资源释放。
- [x] M2 浏览器横竖 MP4 各一份，逐帧解码核验帧序、时长、色彩、轨道及视频标签寻址。
- [x] M3 取消、异常后清理和后续导出，核对未验范围、UTF-8 与改动边界。

## 验收记录

- 11:43–11:45 单元测试初次执行修正用例名拼写后，先观察到尚无实现的模块导入失败。实现后 `node --experimental-strip-types --test tests/v9-motion-mp4.test.mjs` 通过 20/20。包含横竖画幅、元数据子视图、关键帧表、样本偏移、前中途取消、配置与回调抛错、编码器异步错误、缺配置、配置变化、缺帧、乱序、空帧及首帧异常。见 `outputs/v9/motion-mp4/node.log`。
- 11:44–11:45 Playwright 在 Windows 隔离访客上下文中用浏览器合成，页面及模块经本地请求拦截注入，无网络调用。场景用六种纯色、八位帧编号、移动圆点和文字，绘制后刻意残留变换、透明度、保存栈与裁剪。Chrome 159.0.8154.113 与 Edge 159.0.4402.78 均成功导出横竖两个 MP4。四个文件的索引均为单一 vide 轨，avc1.42c032、240 帧、30 fps、8 秒，实际关键帧在 0 至 210 之间每 30 帧一张，nclx 为 1/13/1、限幅。使用浏览器实际给出的 AVC 配置。
- 每个文件按样本表取出压缩数据，由 VideoDecoder 逐帧解码，四次合计 960 帧编号和时间戳均符合预期。再用 HTML 视频标签分别跳到 0、1、29、30、119、120、180、237、239、73、2 帧中点，编号完全对应，视频时长和像素宽高匹配。两条读回路径六个色块的单个 RGB 通道与目标值最大绝对差均为 1/255。两种浏览器各先测试取消、非法尺寸、编码期间取消、进度回调取消、绘图和进度异常，再连续导出，未捕捉到页面异常。证据见 `outputs/v9/motion-mp4/{chrome,msedge}.json`、`check.log` 和四个同目录的 `.mp4`。
- 11:46 下载后二次读回。Chrome 加载 Edge 导出的两个文件，Edge 加载 Chrome 的两个文件。用 file input 交给各自的 HTML 视频标签，依次跳到第 239、0、120、58、181、29、30、0 帧。四份均取色和帧号匹配，4 倍速播放抵达 8 秒 ended。播放质量统计含跳转期间的解码，帧数验收以样本表与完整逐帧解码为准。两端临时移除 VideoEncoder 时均探测为 false，直接调用拒绝并返回 NotSupportedError。见 `cross.log`。
- 静态专项 `pnpm exec eslint components/motion-studio/mp4.ts tests/v9-motion-mp4.test.mjs` 与 `pnpm exec tsc --target es2017 --module esnext --moduleResolution bundler --lib 'dom,esnext' --skipLibCheck --strict --noEmit components/motion-studio/mp4.ts` 均退出 0。PowerShell 首次未引用 lib 参数触发 TS6046，按上述命令加引号复核。三份专项文件已做 UTF-8 回读与空白检查。仅新增上述三份文件，浏览器临时脚本与样片均未加入版本控制。
- 浏览器复核使用仓库 TypeScript 的 transpileModule 将此文件转为临时 ES 模块，`python -X utf8 work/v9/motion-mp4/check.py` 和 `python -X utf8 work/v9/motion-mp4/cross.py` 分别调用实机浏览器内的 WebCodecs 与视频标签。临时材料和样片均留在对应专项目录。

## 交接范围

两个导出函数与主控的动态导入签名匹配。现有样片覆盖 Windows 的 Chrome 与 Edge，均基于 Chromium。未验证 Safari、Firefox、手机硬件编码器、独立系统播放器或全部正式场景。软件探测成功后仍可能遇到硬件资源不足或编码器报错，调用方可读取拒绝原因。上层 UI、MediaRecorder 回退、音频、前后台切换及最终下载交互由主控联调。未启动额外服务或执行全仓构建、提交、发布，等待用户代码 review。
