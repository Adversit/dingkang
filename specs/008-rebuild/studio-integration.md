# 008 · 灯港、剧场和双平台集成

2026-12-12 北京时间，分支 `codex/v6-studio`，基线 `422b2dc`。[规格](spec.md) · [方案](plan.md) · [任务](tasks.md) · [灯港](studio-harbor.md) · [剧场](studio-theater.md) · [平台](studio-platform.md)

## 场景与两轮走查

- P0 玩家的操作由游戏规则解释。浏览器、抖音与快手消费同一套规则、计时和本机进度。复查 `app/page.tsx`、HubLaunchpad、LanternGame、游戏运行时、平台入口、音频、旧档和广告回调。游戏与剧场是独立作品，公开分享链接只带导航信息。
- P1 访客观看实时剧场，禁用 WebGL 时观看旧片。维护者能重录当前镜头并保留原有降级样片。复查 TideStudio、场景、`scripts/verify-spaces.py` 的控件定位、`scripts/render-tide.py` 和旧样片。旧脚本会直接覆盖公开目录的三份文件，需分离录制产物和已发布内容。

## 六项契约

1. 状态来源。主站持有路由，灯港规则与 v1 存档由游戏持有，剧场渲染结果以网页时间滑块驱动的同一画布为准。离线脚本只负责按时刻采样、编码与检查。
2. 输入输出。沿用本地 5173 的 `/?space=play&demo=tide`，16:30 开始，每圈 18 秒。无参数重录输出到忽略的 `outputs/v6/film`。MP4 以每秒 24 帧输出 1280×720 画面并配现有 harbor 音轨，GIF 以每秒 10 帧输出 384×216 画面，WebP 取 20:00。互动合成音留在网页。加 `--check` 只解码公开目录的旧媒体，不启动浏览器。
3. 变更清单。协调人维护本文、`scripts/render-tide.py` 和 `tests/tide-scene.test.mjs`。各执行者的文件、验收与专项结果见对应分项。主站、共享规格、素材、平台 ID、登录、导出和网络接口保持原状。
4. 替换清单。去掉向公开目录编码、写入 V5 中间目录和按第一个滑块猜测时间的路径。保留旧 MP4、GIF、WebP 及原音频。
5. 验收。AC07、AC08、AC10 合并跑专项，验证路由往返、30 关、旧档、声音与计时、镜头采样和模拟宿主。完整解码旧片，核对音轨、帧数、新版采样和产物路径。主控另验浏览器、双构建和真实操作。
6. 失败分支。媒体缺失、解码错误或帧数与约定不符时退出非零。无 WebGL 网站仍可播放旧片，重录时必须拿到实时画布，失败时保留公开文件。Windows 使用 UTF-8 和本机既有依赖，不写项目配置。

## 任务清单

- [x] CHK001 在独立工作树运行 `specify --version` 得 0.10.2，执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回当前规格目录及 tasks.md。读取宪章、模板与分项。
- [x] CHK002 分离录制和发布路径，解码旧媒体并核对新采样。
- [x] CHK003 运行独立专项，复核接口、差异和文件清单。
- [ ] CHK004 主控验浏览器、构建和集成。实机、正式平台工具、资质、真实广告、发布与用户签收分别记录。

## 集成验证计划与证据

- 补充 AC08 镜头验收。使用真实 Three.js 几何、相机和场景执行时间轴，替换 WebGL 输出端以便在 Node 环境观察投影范围和释放。主镜头 20:00 时桌面和窄屏画面内应能看到鲸，夜间与日间动作不同，退出释放所有几何和材质。模拟输出仅检查几何和生命周期。着色器运行、遮挡和最终观感由浏览器另验。
- 11:32 执行 `python scripts/render-tide.py --check`，本机 imageio-ffmpeg 所带 FFmpeg 7.1 成功解码公开旧镜头 MP4 的 432 帧及音轨，GIF 的 180 帧和 WebP 的 1 帧。另以临时 Python runpy 检查编码命令只写入本地目录，第 63 帧对应 20:00，缺失文件与模拟只解码到 430 帧均报错。
- 11:32 执行 `node --experimental-strip-types --test tests/hub-spaces-v5.test.mjs`，5/5，覆盖本工作树入口及公开路径。重录命令为本地服务运行时执行 `python scripts/render-tide.py`，本组未启动浏览器或生成新媒体。
- 11:35–11:36 在独立工作树执行 `node --experimental-strip-types --test --test-concurrency=1 --import $deps tests/hub-spaces-v5.test.mjs tests/lantern-game.test.mjs tests/lantern-rules.test.mjs tests/lantern-platform.test.mjs tests/tide-theater.test.mjs tests/tide-scene.test.mjs`，42/42 通过，无跳过。Node 22.14.0 通过内存 ESM 解析器 `$deps` 只读使用既有依赖。安装仓库依赖的环境可省略 `--import $deps`。入口 5 项、灯港 18 项、模拟宿主与平台文件 14 项、剧场时间轴和几何 5 项。几何专项在 1280×720、345×300 检查默认角度的鲸跃，所有鲸体顶点都在视锥内，卸载后实例、材质和几何均触发释放，画布移除。
- 11:35–11:36 调用 TypeScript 5.9.3 编译器 API，采用仓库严格模式和独立依赖路径，检查 LanternGame、TideStudio、两端入口及其运行时共 12 份 TS/TSX，最终无诊断。早期运行时第三个港口成长参数与绘图接口尚未同步，绘图接口完成后已复查。对本组变更的 TS、TSX、MJS 执行 ESLint，退出 0。隔离目录缺本地 React 安装，插件提示版本自动探测改用最新版本。以上范围不含全仓类型检查、网站构建、真实 GPU 或浏览器。
- 主控联调路径。分别用 1440、390、375 宽度进入 `/?space=play&demo=tide` 和 `/?space=play&demo=lantern`。剧场点鲸跃后看 20:00，横拖再重置，开配乐、重播、切后台、返回、分享。禁用 WebGL 后确认上一版标准镜头可播。灯港在第一关试转中央岛，先取消再确认，下一关试提示和撤销，刷新查进度，切至每日题。用户观感、触感和实机听感单独验收。
