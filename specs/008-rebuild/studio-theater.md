# T008 · 潮汐剧场《星鲸越塔》

2026-12-12 · codex/v6-studio · [AC08](spec.md) · [计划](plan.md) · [任务](tasks.md)。沿用 [007 剧场](../007-three-spaces/showcase.md) 的代码动画案例选题、公开地址和录制链路，原创模型、运动和光效由本地程序绘制。Spec Kit 0.10.2 已执行版本和 -Json -RequireTasks -IncludeTasks 前置检查，返回 008-rebuild 及 tasks.md。

## 用户场景与契约

1. **状态**。游客从游戏与 Demo 或分享链接进入。TideStudio 持有 24 小时时间轴、偏航、播放和配乐，整圈 18 秒。相机、鲸体姿态、星轨、海面与声音提示按同一小时采样。导航和分享沿用 HubLaunchpad 回调，不新增存档、导出接口、日志或模型调用。
2. **输入输出**。接收 motion、onBack、onShare。时间滑块与时段跳转暂停定格，画面横拖或角度控件改变 ±65° 偏航，重置归零。重播回到 16:30。用户主动开启配乐才播放本地音乐与合成音。首个 range 保留时间，导出脚本读取同一画布。旧标准镜头保留 MP4、GIF 和 WebP。
3. **联动文件**。components/TideStudio.tsx、TideStudio.module.css、lib/hub/tide-scene.ts、tide-timeline.ts、tests/tide-theater.test.mjs 和本记录。复核 catalog、space-navigation、HubLaunchpad、scripts/verify-spaces.py、scripts/render-tide.py、lantern-score.py。无需改公共注册、素材、服务端或其它模块。
4. **删除项**。移除固定距离轻摆的单一镜头、旧片与实时画面相同的表述、临时动画状态依赖。保留暂停、原四个时段、角度、音源、返回与分享。
5. **验收**。访客进入即可看见跃鲸，落日至夜航掠过塔尖，日出回落至帆船和日间全景。跳转高潮、暂停、重播、拖拽可复现相同构图。减少动态时静帧进入。标准旧片可辨认、下载并解码，新片可用现有脚本重录。
6. **失败分支**。无 WebGL、丢失上下文或加载失败切换标明版本的旧片。提前离开不挂载迟到场景。文档隐藏停帧和静音，卸载释放监听、图形和音频。音频受阻时可重试，媒体不可用时仍提供其它格式。窄屏保持构图和操作可达。

## 检查清单

- [x] CHK001 实现共用时钟、分镜、原创鲸体、星轨与交互声画。
- [x] CHK002 Node 专项验证跨日连续、高潮、可复现采样、拖动边界和声音触发。
- [x] CHK003 检查旧版 GIF、MP4 解码与新版重录途径。
- [ ] CHK004 集成浏览器核对桌面与触摸、降级、隐藏恢复、声音与分享。用户单独验收审美和实机体验。

## 2026-12-12 北京时间验证记录

- 11:34 执行 `node --experimental-strip-types --test tests/tide-theater.test.mjs`，4/4 通过。覆盖 432 帧时间轴、第 63 帧定格 20:00、跨午夜连续、两种宽高比三种角度倒序复现、拖动限幅和六次钟声触发。声音验证到频率调度，听感待验。
- 11:36 使用 `node -` 从内存调用 TypeScript createProgram 与 getPreEmitDiagnostics，strict、noEmit、ES2022、bundler 模式检查 TideStudio.tsx、tide-scene.ts 和 tide-timeline.ts，借用已有类型依赖，0 诊断。对修改的组件、样式和场景执行 `git diff --check` 无输出。独立检查范围不含整站构建。
- 旧片解码、相机投影和录制脚本由协调人维护，见 [集成记录](studio-integration.md)。11:32 旧 MP4、GIF 和 WebP 全量解码分别为 432、180 和 1 帧。启动本地站点后运行 `python scripts/render-tide.py` 重录至 `outputs/v6/film`。新片未采集，旧片未改动。
- 待主控在 `/?space=play&demo=tide` 核对实际着色器与遮挡、手机横拖和滑块、20:00 鲸跃、重播、关闭动效、切后台、静音及恢复、分享、返回和无 WebGL 旧片播放。实机、听感与审美由用户签收。
