# T76 双沙盘离线回归

2026-12-20 02:59 北京时间，仓库根目录执行 `node --test tests/hometown-compare.test.mjs` 通过 2/2，`pnpm exec eslint --max-warnings 0 tests/hometown-compare.test.mjs` 退出 0，无诊断。

解压站点 compare/village.bin 与 town.bin，两个 GLB 的 SHA-256 均与本轮经 Khronos 校验的模型原件一致。核对容器长度、内嵌缓冲区、三张内嵌 PNG、公开来源、许可、坐标中心与高度基准。每处 41×41 地形点逐项比对 terrain.bin，误差小于 0.001 米。按 1200 米方形闭区间重新筛选完整轮廓，每个原始顶点按厘米取整后均能在建筑网格定位。

地点 | 完整轮廓 | 估高建模 | 未知高度示意 | 待核平面
---|---:|---:|---:|---:
西李庄村 | 302 | 146 | 142 | 14
口头镇 | 802 | 546 | 202 | 54

候选路线与公开路网分属独立网格，每个方框内的 18 个路线节点均在距线带顶点 6 米内。此项检验几何与分层，浏览器显隐操作、手机体验和现场准确性另验。

## 03:00–03:04 本机交付验证

- 原型的键盘复位最初在下一帧绘制之前取了值。现在逐步等到相机确实转动、变焦、复位再判断。触屏快速拖动结束后立即点俯视，原型捕捉到按钮的 pointerdown/up 和 touchend，未收到 click。沙盘拖动在可取消时阻止原生滑动，按钮保留系统点击。保留相同速率测试。日志在 outputs/v7/compare-{first,second,touch-trace,touch-action,capture}.log。
- 对照页复用站点的 Three.js r186。模型生成使用 scripts/build-hometown-models.py 与 .mjs。本机 Python 3.12.4、Chrome 159、Three.js 0.186.0 全程本地，重建 9,017,284 和 8,150,700 字节，均与 gzip 解压原件一致。直接重压在本机得到 1,683,868 和 1,501,453 字节。不同 gzip 实现的压缩结果可不同，校验目标为 GLB 原件。两件由 Khronos glTF Validator 2.0.0-dev.3.10 本地检查，错误与警告均为零。见 models-r6.log、atlas-model/qa。
- 生产构建 Chrome 上执行 scripts/verify-hometown-compare.py。最初脚本遗漏输出目录的父级创建，改后重新执行。1440、390、320、812 横屏和 768 平板五种布局，可用鼠标与触摸转动、正北对照、隐藏路线、缩放、切换沙盘、下载两件原件、复位、打开资料和键盘操作。各自下载的 GLB 与两个压缩文件解出的字节相同。390 从地图资料弹出，无后台加载模型，关掉返回原镇区。320 的 404 和损坏文件可以重试，WebGL 关闭后仍能下载两件。见 compare6-final.log。实机、Safari、第三方建模工具和当地确认尚缺。
- pnpm typecheck、pnpm build:vercel、pnpm build、四个相关 JS 的 ESLint 零警告模式和家乡 99/99 均通过。全仓 163 份 Node 测试文件，Ubuntu 22.04 的 1,206/1,206 通过。Windows 同一清单 1,204/1,206，创建分片符号链接遇 EPERM，父测试与同一子项报告失败。未跳过、未修改系统权限。对应 type-r6.log、vercel-r6.log、vite-r6.log、lint-r6.log、hometown-r6.log、linux-r6.log 与 node-windows-r6.tap。

- 同一份比较视图与压缩模型另打为 4,886,833 字节的本地单文件 compare.html，浏览器断网打开 5 种窗口和禁用 WebGL 的 390 窗口均通过，视图切换、触控、键盘、导出两个原件与来源均可用。见 compare-final.log。地图主入口 390、桌面与 320 三组完整交互、KML 下载逐字节通过，见 atlas-pre-r6.log。
