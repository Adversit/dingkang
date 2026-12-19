# 潮汐剧场开场制作台 · 验证记录

2026-12-19，北京时间。依据 [专项规格](tide-product.md)。在本地 5173 工作台进行浏览器专项检查。

- 准备阶段已检查现有场景时间、同源视频和动图、配乐、降级路径、入口参数、原始验证脚本和测试。T1–T5 待本轮实现后验证。
- 22:04，`node --experimental-strip-types --test tests/tide-product.test.mjs tests/tide-theater.test.mjs tests/tide-scene.test.mjs` 9/9。新增用例核对三档时长的六个锚点、插值中点和跨日连续、片名时窗、项目恢复、字符及大小边界、非法字段和场记 HTML 转义。原场景投影与资源释放用例替换了 GPU，实际浏览器画面另测。
- 22:09，修正 DOM 元素插入的类型冲突后，`pnpm typecheck`、`pnpm exec eslint components/TideStudio.tsx lib/hub/tide-timeline.ts lib/hub/tide-project.ts lib/hub/tide-media.ts tests/tide-product.test.mjs` 均返回 0。Chrome 159.0.8154.112 的 5173 工作台使用 WebGL，经典 1410×920 查看初始启幕和鲸跃，夜航 390×844 查看鲸跃。16:9 画面分别为 630×355 和 344×194，无文档横向溢出。
- 22:10–22:11，Kinetic 1366×768 装入测试用片名、副题、鲸跃显字、30 秒、极光、偏角 +1°、亮度 99% 和中文场记。浏览器下载项目 622 字节、演出单 3802 字节和 1920×1080 片名 PNG 124292 字节。进入原生全屏及 Escape 退出均生效。查看 320×640、1024×768、1120×758、812×375，发现窄屏调亮度看不到预览、横屏画面高于可见区、放映起始带控制条。列入下一轮复测。
- 22:13，在 320×640 经典与 390×844 夜航下选「环岛」，滚动调整亮度时预览顶边均为 108px，位于固定导航下方。812×375 暖居编辑区改为双栏，画面 428×241。三个尺寸的放映从无控制条的画面开始，Escape 后均退出原生全屏及模态层。类型和 ESLint 仍为 0，增加镜头路径不覆盖场记与亮度的单测后，三份 Node 共 10/10。
- 22:15–22:17，运行 `python -X utf8 scripts/verify-tide-product.py --case` 的 desktop、files、touch、fallback。桌面组与降级组通过。首次注入 PNG 失败测试时，Playwright 把赋值后的函数当作返回函数执行，改用函数体包裹。第一轮 320×640 上连续滑动和轻触复位，偏角仍为 26°。Chrome 事件记录显示快划后立即点击有指针事件、无 click，慢划正常。增加仅在单指横向运镜时阻止浏览器惯性动作的监听。保留 5 次无等待采样和原始立即轻触断言，复跑 files、touch 均通过。
- 文件组下载并回读示例 JSON 613 字节、演出单 3847 字节及透明 PNG 107421 字节。1920×1080 像素中 32400 个非全透明，墨迹边界 x=767–1145、y=741–990。新访客窗口导入原文件，逐项比对重新保存结果，并验证撤销、超限、错版、格式错误、文件类型、图层空值及 PNG 故障下仍能保存 JSON。场记测试文本含 HTML 标记，显示为文字，无外发请求和脚本元素。
- 22:17–22:19，390×844 比较竖向轻扫，实测页面滚动 120px、镜头偏角仍为 0°，加入脚本回归。30 尺寸的无 WebGL 窗口检查还发现 568×320 至 667×375 视频与导航合计高于视口，编辑器的两个负边距造成内部宽度多出 6px。调整短横屏双栏范围、移除负边距。将浏览器首次探测所得 WebGL 2 上下文直接传入 Three.js，缺失时切换至标准视频。后续检查以这些变更后的工作树为准。

## 定稿验证

- 22:20–22:22，`node --experimental-strip-types --test tests/tide-product.test.mjs tests/tide-scene.test.mjs tests/tide-theater.test.mjs` 10/10。浏览器发现 18 个 W 的标题起点为 -7.3，已改用实际字形宽度把标题、副题缩到安全区。新回归覆盖 18/36 字的宽拉丁字母和中文。通过浏览器真实下载检查 PNG 使用与播映相同的 SVG 题字。
- 22:21–22:22，完整执行 `python -X utf8 scripts/verify-tide-product.py`，Chrome 159.0.8154.112，`http://127.0.0.1:5173`，退出 0。desktop 组覆盖开播、暂停、配乐、钟声、模拟可见性变化、拖拽、六段切换、重播、原生全屏、退出、四主题留存、分享和标准素材 HTTP HEAD。files 组覆盖跨访客重开、撤销、文件边界、HTML 注入文本、印刷预览、透明 PNG、导出故障。touch 组在 320×640 经典、390×844 夜航、812×375 暖居、1024×768 轨道模拟触控，快速滑动后立即复位、换路径、点按退出放映均通过。layout 组重查 320×568 至 1920×1080 共 30 种尺寸的控制区、横溢和导航加画面高度，通过。
- fallback 组强制禁用 WebGL、拒绝音频和原生全屏、阻断标准视频再恢复，并通过 WebGL 扩展主动丢失运行中的真实上下文。保留片名及编辑过的镜位，可改字、使用网页放映、重试视频或导出。首次截图早于视频寻帧完成，22:22 补充等待视频解码就绪与真实片中时点断言，单跑 `--case fallback` 返回 0。鲸跃对应原片 2.625 秒，日出为 10.125 秒，复看画面相符。
- 22:22，`pnpm exec eslint components/TideStudio.tsx lib/hub/tide-timeline.ts lib/hub/tide-project.ts lib/hub/tide-media.ts lib/hub/tide-scene.ts tests/tide-product.test.mjs tests/tide-scene.test.mjs` 返回 0。按根 tsconfig 用 TypeScript 编译器 API 检查上述 TS / TSX 及 `next-env.d.ts`，`noEmit: true`、`incremental: false`，诊断 0。全仓 `pnpm typecheck` 当时有外部文件 `app/auth/workspace/screen.ts:48` 错误 TS2339，已告知主控。Tide 的 WebGL 2 上下文类型报错已消除。Git 差异空白检查无错误，Windows 有换行提示。
- 证据在 `outputs/v7/tide/127.0.0.1/`，含 `director-classic.png`、`project-kinetic.png`、`touch-390.png`、`touch-812.png`、`run-sheet.png`、`stage.png`、`compact-568.png` 和 `fixed-camera.png`。下载均在临时测试浏览器内操作。未运行录屏、离线逐帧渲染或视频转码，未改动标准视频及 GIF。

以上为本地浏览器和代码验证。实体手机、真实舞台设备、现场听感、用户手动验收及生产部署尚未代验。全仓构建与部署由主控单独记录。
