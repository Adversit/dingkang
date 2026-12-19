# T70 · 作品集手势回归

[专项规格](portfolio-touch.md)。日期为北京时间 2026-12-20。开发树 `codex/v7-tools`，快进基线 `12a0963`。本地 Vite 端口 5176。采用 Chrome 159.0.8154.112 的独立匿名环境。脚本由 Playwright 调用触屏事件并观测页面实际滚动、原生 pointercancel、链接、提示和 Web Audio。临时证据在 `G:/AI_projects/1124/outputs/v7/portfolio-touch/`。下文的“振荡器”是已启动的合成声部数量，不等同于旋律拍数。

## 02:03–02:05 · 同条件修复前后

- 原现场在 `outputs/v7/first-visit/fresh-swipes.json`。02:03 新增 Node 事件用例后对原代码执行，触控 5 项失败、鼠标与笔 1 项通过。02:04 运行专项脚本的 swipes 组，原代码三次都改写第五拍。见 `before/swipes.json`。
- 02:05 将单指点按改为抬指确认，横拨确认后即时连续换音。Node 6/6 通过。夜航作品集同一动作重跑 `python -X utf8 scripts/verify-portfolio-touch.py --base http://127.0.0.1:5176 --out G:/AI_projects/1124/outputs/v7/portfolio-touch --groups swipes`。下表三组均滚动成功并收到 pointercancel。修复前三次均为 02352213。修复后三次提示未变，完整 lens 均为 `1.0.57.43.92.02354213`，未生成音频上下文。见 `swipes.json`。

| 手机模拟 | 页面滚动 | 原振荡器 | 新振荡器 |
| --- | ---: | ---: | ---: |
| 320 × 568 | 142 px | 5 | 0 |
| 360 × 640 | 79 px | 10 | 0 |
| 375 × 667 | 58 px | 10 | 0 |

## 02:06–02:14 · 完整手势与关联回归

02:07 扩展实测时发现，若第二根手指落在镜面外的标题，松开主指仍会启动 4 个振荡器。将多指中断绑定在文档捕获阶段，卸载乐器时移除。02:12 更换首屏提示后用以下命令跑完 Chrome 五组、10 个独立环境。

```text
python -X utf8 scripts/verify-portfolio-touch.py --base http://127.0.0.1:5176 --out G:/AI_projects/1124/outputs/v7/portfolio-touch
```

- swipes 重放上表，滚动距离相同，三次都没有发声。play 验证四主题的操作提示、轻点、横拨、抬起去重和携带旋律的链接。四主题的同一段横拨得到 `1.0.87.41.92.04444443`，浏览器 Web Audio 采样峰值 0.120–0.256。见 `play.json`、各主题 `*-played.png`。
- workspace 验证工作台先滚动再快速拨奏，得到 `1.0.92.55.92.03333333`。interruptions 分别检查取消、长按、捕获丢失、模拟切后台、镜内及镜外双指接触。六项都保留原谱且零发声，可再次操作。desktop 检查鼠标按下、拖动、方向键、Enter、空格、辅助点击。见 `workspace.json`、`cancel.json`、`desktop.json`。
- 既有四主题展览与图片失败恢复 16/16 通过，命令为 `python -X utf8 scripts/verify-portfolio-v7.py --base http://127.0.0.1:5176 --out G:/AI_projects/1124/outputs/v7/portfolio-touch/regression --cases gallery recovery --widths 320 1440`，在首屏提示文字调整前执行。未改变原脚本。
- 02:13 重跑 `node --experimental-strip-types --test --test-reporter=spec tests/portfolio-touch.test.mjs tests/portfolio.test.mjs tests/astra-studio.test.mjs tests/astra-kiosk.test.mjs`，29/29 通过。触控笔由 Node 处理器测试覆盖。`pnpm typecheck` 通过。`pnpm exec eslint components/portfolio/WorkPreview.tsx tests/portfolio-touch.test.mjs` 零错误。家乡预览两处原有 img 警告与基线一致。
- 交付检查覆盖五个文件的 UTF-8 复读和 Git 差异。验证范围为本机 Chrome 模拟触摸和浏览器音频图，iOS、Android 真机、扬声器、发布后的生产回归和用户验收待进行。
