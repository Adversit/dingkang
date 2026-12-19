# G6　风过枣林 · 验证记录

对应 [专项规格](village-music.md)。测试范围为原创配乐及其控制器，使用隔离上下文和免费 Web Audio。实际设备、外壳与上线另列。

## 首轮，2026-12-20 01:15 北京时间

`python -X utf8 scripts/verify-hometown-music.py --sample work/v7/geo-t62/music-flight.wav` 对 5173 的模块使用 Chrome 159.0.8154.112 原生 OfflineAudioContext。24 kHz 双声道 1,358,901 帧，峰值 0.4843、削波 0、RMS −19.8 dBFS。500 次暂停拖动无额外音源，后半段对齐误差为 0。FFmpeg ebur128 复测 −17.4 LUFS、LRA 4.5 LU、真峰值 −6.3 dBTP。首轮合成 376.2 ms，心跳最长间隔 108.7 ms，需降低单帧占用。抽听开场、铜铃和飞鸟、进镇及尾奏，竹管偏亮，延音有优化余地。

## 迭代，01:17

同一 Chrome 脚本复测。拨弦、弓弦、竹管直接写入双声道，竹管高音收柔。每两小节让出主线程，使用后台优先级任务，缺少该能力时使用短定时器。单次 195.3 ms，最长心跳间隔 17.8 ms，RMS −20.0 dBFS，峰值 0.4721，无削波。FFmpeg −17.6 LUFS、LRA 4.4 LU、真峰值 −6.4 dBTP。抽听 7.15–15.6、25.8–33.25、38.5–45.2 秒，岔路处呼吸后有低声部接答。心跳为 5 ms 采样计时器观察到的相邻回调间隔，数值包含系统调度波动。

## 控制器，01:21

`node --test tests/hometown-music.test.mjs` 共 8 项通过。读取真实路网及故事数据，六个拾物锚点误差均小于 1 厘米（对照项目里程）。模拟 Web Audio 权限拒绝、浏览器晚授权、准备中取消或退出、悬挂恢复、暂停拖动、重播及后台。连续 480 次正常帧更新共用首个音源，连续 50 次大幅跳播最多保留两个相连音源，反复开关复用同一乐谱。播放中断后以新里程恢复。

## 定稿，2026-12-20 01:22 北京时间

在 `G:/AI_projects/1124` 运行。Chrome 159.0.8154.112 读取现有本地 5173 静态模块，页面请求限定游戏路径下的模块。脚本以原生离线音频节点替代实时设备，使用两次独立访问分别检查整曲和拖动。每次访问创建一份 24 kHz 双声道乐谱，占 10,871,208 字节，复用至退出。未请求设备权限或更改系统音量，临时试听 WAV 留在忽略目录 `work/v7/geo-t62/music-flight.wav`，无大文件随站点发布。

```text
node --test tests/hometown*.test.mjs
pnpm exec eslint public/apps/xilizhuang-koutou/fair/geo-music.mjs tests/hometown-music.test.mjs
python -X utf8 scripts/verify-hometown-music.py --sample work/v7/geo-t62/music-flight.wav
python -X utf8 scripts/verify-hometown-music.py --rate 44100
python -X utf8 scripts/verify-hometown-music.py --rate 48000
python -X utf8 scripts/verify-hometown-music.py --rate 48000 --cpu 4
```

- Node 84/84 通过，包含配乐 8/8。专项 ESLint 退出码 0。UTF-8 复读未发现替换字符及连续问号。
- 全曲约 56.621 秒。分小节让出主线程，反射声分段合成。以下为相同代码每组一次观察，实际准备时长随设备、页面负载变化。

| Chrome 输出 | 帧数 | 峰值 | RMS dBFS | 跳播波形误差 | 准备 ms | 最长心跳间隔 ms |
|---|---:|---:|---:|---:|---:|---:|
| 24 kHz | 1,358,901 | 0.4836 | −19.9 | 0 | 171.4 | 10.1 |
| 44.1 kHz | 2,496,980 | 0.4825 | −20.0 | 0.00142 | 169.5 | 14.3 |
| 48 kHz | 2,717,801 | 0.4836 | −20.0 | 0 | 168.5 | 10.4 |
| 48 kHz，CPU 降速 4 倍 | 2,717,801 | 0.4836 | −20.0 | 0 | 778.0 | 44.4 |

- 四种配置削波均为 0。44.1 kHz、48 kHz 由浏览器对乐谱重采样。跳播误差为跳转半程后第 2,400–12,199 个输出采样与一次连续播放对应区间的归一化波形均方根差。0.5 秒暂停，拖动 500 次，1 秒从半程重启，1.63 秒到站，停止区间输出为零。两次访问共 3 个音源，暂停拖动未分配音源。
- 24 kHz 取六个里程后 35 毫秒起 180 毫秒的左右声道合成值投影到各自音高，幅度依次为 0.066、0.069、0.072、0.053、0.044、0.061。各小节左声道前 2.3 秒 RMS 为 −23.4 至 −17.9 dBFS。使用 `imageio_ffmpeg.get_ffmpeg_exe()` 所在 FFmpeg 的 `-filter_complex ebur128=peak=true -f null -` 检查试听 WAV，整曲 −17.6 LUFS、响度范围 4.7 LU、真峰值 −6.3 dBTP。
- 对照抽听段落后选用略带气息的竹管、转句倚音与入镇三音弹拨答句。音色为合成器创作。脚本使用隔离页面和浏览器 CPU 降速，真机扬声器、机型功耗、用户试听、外壳按钮联测及线上版本由整体项目分别验收。
