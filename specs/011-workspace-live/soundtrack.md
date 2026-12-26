# 011 · 动态工坊三首原创配乐

2026-12-26 北京时间。接续 [工坊契约](motion.md) 和 [新增要求](next.md) 第 3 项。Spec Kit 0.10.2，执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回 011-workspace-live、research.md 和 tasks.md。按本仓 spec、plan、tasks、checklist 模板在本文合并记录。

## 体验与分镜

US1 · P1 选择作品后可以听到匹配画面节奏的八秒配乐。改片名或画幅不会影响已有配乐，换细节可改变演奏表情。US2 · P1 可带走同一版无损 PCM 的 WAV，单次播放有收束，接回开头无突跳。

|时间|《山风正好》 paper|《一封信入港》 harbor|《点亮新作》 orbit|
|---|---|---|---|
|0–2 秒|翻页气声、D 调五声拨弦，引出山体|夜色中的电钢琴、低弦与水声|低频脉冲、透明短音建立节拍|
|2–5 秒|笛音接过旋律，随山脊和日轮抬升|分解和弦与倒影应答，接近木桩前留白|随蓝紫玻璃组装加密短音，蓄力后停顿|
|5–8 秒|5.72 秒后题字显现，轻落印，余韵消散|5 秒触桩短促木响，灯光铃音在水面延展，6 秒起让出标题|5 秒低频落点、宽阔主和弦与清晰的产品提示旋律，余光衰减|

## 两轮核对与六项契约

1. **唯一来源**。第一轮复核 MotionStudio.tsx、project.ts、paper.ts、harbor.ts。Clip 的 template 和 0–65535 整数 seed 来自编辑器。八秒画面与 PCM 共用绝对秒数，信封位置和灯光在 5 秒接触，题名 6 秒起。orbit 按本轮指定 5 秒发布。合成器只从模板和种子派生音符及纹理，不持有播放器或时间状态。
2. **接口**。`score(template:'paper'|'harbor'|'orbit',seed:number):Float32Array` 每次分配一份 48000 Hz 单声道样本，长度 384000，索引 240000 对应第 5 秒。`wav(samples:Float32Array):Blob` 输出 little-endian 16 位单声道 RIFF/WAVE，媒体类型 audio/wav，保留传入长度与顺序。固定曲式、音符、音效落点，种子改变轻微演奏差异和风浪纹理。所有声音均为本地算法原创，无素材、在线服务、麦克风、DOM 或 AudioContext。
3. **文件边界**。第二轮核对 media.ts、mp4.ts、gif.ts、版本 1 草稿和 v9-motion-* 测试。实现文件仅 `components/motion-studio/soundtrack.ts`，测试 `tests/v9-soundtrack*.test.mjs`，规格及记录为本文。临时脚本和交付试听分别放 `work/v9/soundtrack/` 与 `outputs/v9/soundtrack/`。页面、预览、AAC、合并视频、取消和提示由主控处理。
4. **旧逻辑**。无旧配乐或音频字段待删。保留原无声输出、GIF、静帧、草稿、导入与项目格式。无服务端、存储、日志、第三方依赖或迁移变更。
5. **验收**。AC1 三种模板生成等长、有限、可重复的 PCM，可独立重播，跨种子有细节变化。AC2 样本峰值不超过 0.90，首尾归零，检查平均电平、相邻变化、尾响和第 5 秒对齐。三首节奏音色有别，标题段保留收束。AC3 WAV 头字段、量化、长度与字节顺序正确，整曲总尺寸 768044 字节，独立解码核对。AC4 执行 Node 专项、TypeScript 和 ESLint、UTF-8 及范围核对，记录实测值与试听文件。
6. **失败分支**。草稿由主控校验模板与种子，未提供有效曲目时拒绝生成错误配乐。WAV 对超范围幅度饱和量化，非有限值拒绝编码，零长度输入也输出正确的空数据段。中断、隐藏、编码不支持、重试与无声回退不改变合成器输出，重算无共享可变缓存。

## 清单

- [x] S1 规格、时间轴和两轮接口核对。
- [x] S2 合成三首配乐及点题音效，编码 WAV。
- [x] S3 自动化验证、独立解码、交付试听。
- [x] S4 静态校验、范围和 UTF-8 核查。
- [x] S5 试听与导出、AAC 和静音提示见 [测试记录](TEST-RECORD.md) 的 d-audio-1 和导出解码结果。
- [ ] 实际扬声器听感与用户验收。

## 专项验证记录

2026-12-26 北京时间，`codex/v7-games`。试作阶段先写规格与测试，首次 Node 报 soundtrack.ts 尚未创建，随后实现并复测。样本按画面键命名，paper 与 harbor 采用当前项目预设种子。核对时项目还未登记 orbit，试听选种子 89。标题不参与配乐运算。

|交付文件，均在 outputs/v9/soundtrack/|种子|样本峰值|综合响度 LUFS|真峰值 dBTP|5 秒前后各 80 ms 的 RMS|
|---|---:|---:|---:|---:|---:|
|paper.wav · 山风正好|23|0.64349|−16.42|−3.80|0.10397 → 0.15575|
|harbor.wav · 一封信入港|54|0.68658|−17.27|−3.24|0.02797 → 0.22999|
|orbit.wav · 点亮新作|89|0.69675|−17.27|−3.13|0.05499 → 0.34834|

- 12:04 复核 [玻璃片头](orbit.md) 和 orbit.ts。按每块行程 1.8 秒和 455 毫秒间距，把 8 个玻璃音放到 1.8–4.985 秒。中心 5.000 秒点亮时落低音，5.38 秒起回应片名。对三首的本地试听副本做了两轮听辨，第二版突出玻璃泛音、减少气声，拨弦加入弦振变化和木质敲击，木桩声与灯铃错开。
- 12:06 合成性能。使用正弦表线性插值处理滑音和笛音。相同种子与第二版逐个 16 位样本比较，三首最大偏差均为 1 个量化单位。纸景在本机 Node 22.14.0 同脚本各计算四次，变更前 169/146/117/119 ms，变更后 130/89/71/67 ms。仅记录当次耗时。临时脚本 `work/v9/soundtrack/bench.mjs`。
- 12:07 AC1–AC3。执行 `node --experimental-strip-types --test --test-reporter=spec tests/v9-soundtrack.test.mjs`，9/9 通过，涵盖同种子独立重算、种子变化、三曲差异、5 秒重音前后 5 ms、首尾、有限幅度、RIFF 字段、量化和空值异常。执行 `node --experimental-strip-types work/v9/soundtrack/edges.mjs`，12 种种子各三曲共 36 次，最大峰值 0.70472 以下，相邻样本最大差值 0.17641 以下，5 秒前后各 5 ms 的 RMS 比值在港口和玻璃片头中分别至少为 11.92 和 4.30。
- 12:07 AC2–AC3。`node --experimental-strip-types work/v9/soundtrack/render.mjs` 生成样本，`python -B -X utf8 work/v9/soundtrack/meter.py` 用 Python wave 独立解码，FFmpeg 7.1 loudnorm 读取输入响度，结果见表与 analysis.json。首次计量脚本将 FFmpeg 末尾日志混入 JSON，已修正读取范围后重跑。三首均为 48000 Hz 单声道 16 位，384000 个样本，768044 字节，首尾样本为 0，末 40 ms RMS 均小于 0.0001。
- 12:07 AC3。执行 `python -B -X utf8 work/v9/soundtrack/browser.py`，Chrome 159.0.8154.113 无头独立测试页加载本地模块，三首每首重算两次逐样本一致，浏览器解析时长均为 8 秒，5 个采样点与 Node 写出的 WAV 相符。首次与重算分别约为 paper 95.9/65.6、harbor 46.9/46.8、orbit 37.8/38.0 ms。未触发播放权限、摄像或麦克风。
- 12:07 AC4。运行 `node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target es2017 --lib esnext,dom --module esnext --moduleResolution bundler --isolatedModules components/motion-studio/soundtrack.ts` 及 `node node_modules/eslint/bin/eslint.js components/motion-studio/soundtrack.ts tests/v9-soundtrack.test.mjs` 均为 0 项诊断。
- 12:08 AC4。源码、测试与本文三个文件 UTF-8 严格复读、异常字符及行尾空白扫描通过。工作成果按范围保留在工作区，未暂存或提交。样本和临时脚本在指定目录，Git 状态中未列入。

## 独立开发阶段交接

编辑器按需调用 `const pcm = score(clip.template, clip.seed)`，预览和导出可复用这一份，让 `wav(pcm)` 输出独立无损配乐。等待用户代码 review 和听感验收。尚未验证主控编辑器播放、音画合成后的时序、AAC 兼容与真实设备外放。
