# 011 · 纸上太行

2026-12-26 北京时间。服从 [motion.md](motion.md) 的八秒画面契约，取 [methods.md A](methods.md) 的材料和接触检查法。独立绘制图形、镜头与分镜。以行唐为意象，非实景地理复原。

## 画面及接口

- 只新增 components/motion-studio/paper.ts。导出 paper(ctx: CanvasRenderingContext2D, seconds: number, data: {title:string; signature:string; accent:string; seed:number}): void。时间 [0,8]、画布像素和四项输入由调用方提供。每帧由绝对时间计算角度与投影，无异步资源、事件、后台渲染、外部请求、账户、日志、存储及迁移。无旧代码待删。恢复画笔状态。输入为空时使用片名和地名，长题字按可用宽度收缩，色值约定 #rrggbb。
- 0–2 秒，斜看打开的线装书，纸页分层、封皮、书脊、琥珀侧光和纹理可读。远山沿书上折线翻起。2–4 秒，日轮和错层断崖展开，层面有厚度和阴影。4–6 秒，田垄、村舍、拱桥和红枣树依次立起。6–8 秒，镜头让出题名区，用户题名和落款显现，稳定收束。横屏铺展山脊，竖屏拉深纸层与留白。
- 采用 Canvas 2D 对书页和各纸片折轴做空间投影。分层绘制，书页与立面共用坐标。用种子控制纸纤维或浮尘细节，主题色进入工艺件。无本地影片编码或付费服务。主控接入页面、交互、录制及发布。

## 验收清单

- [x] P1 独立严格类型检查。1280×720 和 720×1280 在浏览器取首、中、末帧，目检纸层与接触位置，留凭据于 outputs/v9/motion-paper。
- [x] P2 检查长题名、落款、改色及种子。审阅帧间遮挡、画面越界与末段字距。同参数往返取样在读回画布一致，默认画布首帧差异见下。
- [x] P3 记录浏览器和实际耗时口径，区分绘制与编码。临时脚本只放 work/v9/motion-paper，回读 UTF-8，记录未验项目。

## 2026-12-26 北京时间 11:28–11:42 本地检查

本次在 Windows 共享树独立预览。按 011 约定只提供 Canvas 场景。原先横屏日轮压到落款，纸片折叠时遮挡书页，首帧书角超界。调整日轮滑槽、书页倾角、折叠层高和取景，固定纸面预绘后复用。补齐瀑布与河道连接、折页阴影和斜阳。复看两个尺寸的 0、2、4、8 秒及长标题。截图在 outputs/v9/motion-paper/，文件名以画布宽度和秒数或 long 标识。示例片尾使用纸上太行、行唐 · 太行东麓。字形取自浏览器系统字体。

- `node node_modules/typescript/bin/tsc --skipLibCheck --noEmit --strict --target es2017 --module esnext components/motion-studio/paper.ts` 与 `node node_modules/eslint/bin/eslint.js components/motion-studio/paper.ts` 均退出 0。
- 用 TypeScript transpile 生成临时 ES2020 单文件，Playwright 在 Chrome 159.0.8154.113 的空白页挂载。脚本和日志在 work/v9/motion-paper/。执行 `python -X utf8 work/v9/motion-paper/frames.py --final --cpu`。willReadFrequently 开启时，两画幅 0、2、4、8 秒乱序重取 PNG 逐字节一致，末帧另连取三次一致。12 字标题、10 字落款、主题色和种子修改均使结果变化。详见 cpu-final.log。另以 check.py 检查默认画布，两画幅 2、4、8 秒像素完全一致。0 秒首绘与返回时横屏 6 个像素、竖屏 1 个像素相差 1 个色阶，默认画布首帧未达到字节一致。绘制函数不读取时钟。
- `python -X utf8 work/v9/motion-paper/perf.py`。RTX 4070 Laptop、ANGLE D3D11，独立页面沿 8 秒均匀取样 65 帧，逐次使用 requestAnimationFrame，去掉前 5 帧，实际浏览器回调频率见 perf-final.log。默认画布横屏 100.08、竖屏 165.02 次/秒，提交绘制指令的均值分别为 0.88 和 0.60 毫秒。willReadFrequently 模式分别为 24.32、33.60 次/秒。读回模式另做 20 次绘制并同步 getImageData(0,0,1,1)，均值 34.25、31.29 毫秒。主控预览建议使用默认画布，编码帧率需单独测量。
- 未做视频渲染、主站接线、实际录制、真实手机、跨系统字体验证或发布。主控负责后续集成和录制验证。
