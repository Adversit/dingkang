# 011 · 动态工坊可选 AAC 音轨

2026-12-26 北京时间。11:57 复核 AGENTS.md、[增补 3](next.md)、[工坊](motion.md)、[原静音编码](motion-mp4.md)、MotionStudio.save、media.ts、mp4.ts 及原测试。Spec Kit 0.10.2，`.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 指向 011。对照 [W3C AAC 注册规范](https://www.w3.org/TR/webcodecs-aac-codec-registration/)、[WebCodecs](https://www.w3.org/TR/webcodecs/) 与 [MP4RA](https://mp4ra.org/registered-types/boxes)。本机独立能力检查中，Chrome 能将 48 kHz 单声道 AAC-LC 以 128 kbps 编码为裸样本，给出 AudioSpecificConfig 11 88。

## 方案及契约

1. **唯一状态**。调用方负责 8 秒画面、可选配乐及取消信号。工坊草稿、version 1 文件、编辑器、后台中止、静音与独立音频降级由主控负责。本模块一次调用在浏览器内封装一份 Blob，不写身份、设置、存储或外部接口，无日志、迁移或音频采集。
2. **输入输出**。新增 `canEncodeAac():Promise<boolean>`。现有 `encodeMp4(width,height,draw,signal,progress,pcm?:Float32Array):Promise<Blob>` 前五参不变。传入时须为单声道 48,000 Hz 的 384,000 个有限样本。静音继续输出一条 H.264，配乐版新增一条 mp4a.40.2。均为 1280×720 或 720×1280、30 fps、8 秒。只在成功完成时报进度 1。
3. **文件**。只扩展 `components/motion-studio/mp4.ts`，新增 `tests/v9-mux.test.mjs` 和本文。临时浏览器脚本放 `work/v9/mux`，输出放 `outputs/v9/mux`。不增加依赖。
4. **旧路径**。将原单轨索引扩展为可选双轨的 moov 和 mdat，保留视频配置、画幅、关键帧、偏移与入口协议。音频使用 48,000 时基和每包 1,024 采样点。按编码器的时间戳处理前置样本，按 8 秒时间轴限定还原区间。静音分支不调用 AudioEncoder。无需清理其他录制入口。
5. **验收**。新增测试覆盖能力、PCM 输入、封装、取消及异常，原 20 项保持通过。浏览器用同步色块与测试音，实导横竖屏和静音版。由浏览器读回波形，核对首中末时标音画偏差不超过 1 个视频帧。ffprobe 校验轨道、帧数、格式、起点与时长。检查严格类型、ESLint 和 UTF-8。
6. **失败**。缺 WebCodecs 或 AAC 配置探测被拒返回 false。显式音轨请求无法编码时抛错，不交付无声替代。长度不符、非有限输入、空输出、配置不可读、音轨缺包、顺序或时间错误拒绝导出。取消或失败关闭帧和编码器、移除监听；再次导出重新建立资源。

## 清单

- [x] X0 前置、代码走查、接口约定。
- [x] X1 可选 AAC、保留静音、取消和异常。
- [x] X2 Node 与专项类型、Lint。
- [x] X3 真实浏览器合成与解码、ffprobe、两种画幅与无音轨回归。
- [x] X4 自审、文字回读、交代未验范围。

## 验收记录

- 11:59–12:00 先运行新增用例，遇到新增能力函数未导出。实现后执行 `node --experimental-strip-types --test tests/v9-motion-mp4.test.mjs tests/v9-mux.test.mjs`，保留原 20 项，新增 15 项，合计 35/35 通过。见 `outputs/v9/mux/node.log`。覆盖无编码器、拒绝能力探测、错误 PCM、预填充样本裁切、包索引和偏移、异步与同步异常、空帧、丢帧、错序及取消释放。以 `pnpm exec tsc --target es2017 --module esnext --moduleResolution bundler --lib 'dom,esnext' --skipLibCheck --strict --noEmit components/motion-studio/mp4.ts` 和 `pnpm exec eslint components/motion-studio/mp4.ts tests/v9-mux.test.mjs` 检查，均退出 0。
- 12:01 在 Windows 上使用 Chrome 159.0.8154.113 和 Edge 159.0.4402.78。仓库 TypeScript 将模块转为临时 ES 模块，`python -X utf8 work/v9/mux/check.py` 在隔离的 Playwright 页面内生成 8 份真实 MP4，两个浏览器各自导出横竖、静音与有声四种组合。页面资源由本地测试拦截注入。每次下载前核对视频标签尺寸、时长、首尾帧、五组标记的前后各帧及进度单调到 1。浏览器取消发生在导出前、AudioEncoder.flush 期间、画面第 7 帧，均返回 AbortError。模拟缺 AAC、短 PCM 和回调抛错也均被拒绝，后续成功导出，未捕捉到页面异常。
- 四份带声样片经 AudioContext.decodeAudioData 分别还原 384,000 个单声道采样点。第 6、60、120、180、234 帧起始，各用两帧亮块对应等长加窗短音，频率依次为 396、528、660、792、990 Hz。对照实际寻址的亮块中点与解码后音频能量中心，五处绝对偏差最大为 0.0237 ms。该数值仅表征本合成样片离散采样读回，未量测扬声器或显示器延迟。
- ffprobe 8.0.1 使用本机 `D:/Anaconda3/envs/voicescribe/Library/bin/ffprobe.exe`，逐份下载文件执行 `-count_packets -show_entries`。八份均为 H.264、30/1 fps、240 帧，四份静音恰一轨，四份有声额外一条 AAC-LC 48 kHz 单声道、375 包的音轨。每条轨和容器均从 0 秒持续 8 秒。详见 `outputs/v9/mux/check.log`、`{chrome,msedge}.json`、八份 `*-probe.json` 与同名 MP4。
- 12:02 运行 `python -X utf8 work/v9/mux/compare.py`，通过 ffprobe 读取每个包的偏移、大小、时间、标志并比较下载文件中的原始视频数据。同浏览器同画幅的有声和静音样片，四组各 240/240 个视频包字节与标志一致。全部视频 PTS 与 DTS 每包递增 1,000/30,000 秒，全部音频递增 1,024/48,000 秒，包时长与之相同。见 `packets.log`。
- 已回读本次三份 UTF-8 文件，复核原视频契约及测试未改。未安装包，未操作公共文件、仓库账本、账号、提交或部署。

## 集成交接

主控可按 `await canEncodeAac()` 决定是否提供带声 MP4。启用时传第六参 PCM，缺少支持时可提供原静音 MP4 和单独配乐。编码能力与资源可用性可能变化，调用方须处理拒绝。此处只验证隔离浏览器内模块与落盘文件，包括 720×1280 画幅。两个浏览器均为 Windows 上的 Chromium，未覆盖实体手机、Safari、Firefox、页面 UI、真实原创配乐与系统声音播放。带预填充负时间戳的分支使用模拟编码器检查，现场两种编码器均从 0 开始。上层接线、媒体降级及发布由主控负责。等待用户代码 review。
