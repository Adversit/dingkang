# T60 星屿大营救 · 伙伴回家验证记录

分支 `codex/v7-games`。时间均为北京时间。对应 `rescue-product.md`。验收以当次代码为准，后续改动重新验证受影响项目。

## 2026-12-19 23:47–23:54 · 单局、音频与类型

- 首版玩法运行 `node --experimental-strip-types --test tests/short-starfall-creature-isles.test.mjs`，既有 5 项通过。再运行 `node --experimental-strip-types --test tests/short-rescue-product.test.mjs`，新增 8 项通过。固定种子 1 在九手后救下 38 只，失败仍能拜访。种子 0 救回四个族群，四处反应与音序互异。500 种初盘都能通过点按到结算，逐手核对剩余棋子、分数、营救总数与单局记录。
- `node --experimental-strip-types --test --test-reporter=spec tests/short-*.test.mjs tests/game-refresh.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs` 共 110 项通过，0 失败、0 跳过。涉及原有邮航及其他短局、原作导入和存储桥接。此轮未改动历史用例。
- `pnpm exec tsc -p work/v7/rescue/tsconfig.json --pretty false` 与 `pnpm exec eslint components/ShortGame.tsx lib/short-games/audio.ts lib/short-games/card.ts lib/short-games/rescue-island.ts lib/short-games/rescue-song.ts lib/short-games/types.ts lib/short-games/starfall-creature-isles.ts` 无诊断。临时类型配置继承根 tsconfig，范围为 next-env、ShortGame、lib/short-games，禁用输出和增量缓存。未运行全站构建。
- 音乐 Node 检查覆盖顺序、数量、围圈变化、双声道非静音、峰值、WAV 文件头与 PCM 实值、试听的停止和上下文释放。此处使用替身验证音频宿主，实际 Chrome 音频图、触摸、页面审阅、导出下载仍待验证。
## 23:55 · 独立画布检查

Chrome 新建隔离页面，内存路由提供本地 TypeScript 去类型后的玩法与岛景以及本地图集。未启动开发站点。实际画布观察初盘、聚圈、种子 3 辅助胜局和种子 1 未达标岛屿。种子 3 六步达标，570 分，四族依次归家 13、7、8、12 只。截图暂放 `work/v7/rescue/preview.jpg`。此步直接调用单局键盘入口，未覆盖页面按钮、实际触摸和下载。

## 23:58–23:59 · 页面首轮

先用隔离浏览器挂载组件，再在主控提供的 127.0.0.1:5173 运行 `python -X utf8 scripts/verify-rescue-product.py`。Chrome 159.0.8154.112 的夜港 390 × 844、经典 320 × 640、暖居 812 × 375 用真实触摸事件，灵感轨道 1440 × 900 用键盘。首次金框点击取自未固定随机数的访客局，重开后用种子 3 对照六手 40 只 570 分以及种子 1 对照九手 38 只 435 分。专项脚本运行通过，包括截图、拜访、重开、静音和失焦停声、图集及音频缺失、低动态、PNG 与 WAV 本地下载。对截图复核时发现 320 宽的“挑战成功”折为两行，页底原作按钮贴边，需进一步调整并增加几何断言。

## 2026-12-20 00:00–00:01 · 主站交互与旧玩法

- 增补结算标题一行与原作按钮不出屏的几何断言，调整窄屏实际尺寸。再次运行 `python -X utf8 scripts/verify-rescue-product.py`，四主题五种尺寸（含经典 375 × 812 缺图无声）通过。320 × 640 复核结算岛画布 246 × 287，标题一行，原作按钮可见。390 × 844 结算画布 366 × 427，812 × 375 为 282 × 329，1440 × 900 为 559 × 652。
- `python -X utf8 scripts/verify-rounds-b.py starfall-creature-isles` 与增补 `--desktop` 的同一脚本均通过。原脚本只读棋盘像素，用真实拖动闭环和点组通关并重玩。未经固定的初盘里移动触摸四步 52 只 900 分，桌面鼠标七步 43 只 600 分。音频信号可测，重玩后旧上下文已关闭。此处的分数是两局观察值，未作为胜率估计。
- 夜港胜局的双声道 WAV 为 24 kHz、16 位、8.95 秒，离线解码峰值 21690。九手未达标样例 12.283 秒，峰值 21264。浏览器试听输出峰值约 0.039–0.047。点击静音与失焦后停止，声音不可用时仍能导出。模拟首次 toBlob 返回空，提示失败后重新保存成功。浏览器文件留在 `work/v7/rescue/`。

## 00:01–00:04 · 完成范围与边界

- `python -X utf8 scripts/verify-short-rounds.py http://127.0.0.1:5173` 和 `python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 short` 通过。两款短局均经过 390、812、1440 三组布局。完成暂停、切主题保留同一画布和分数、回原作、闭环、音频及结果卡检查。邮航另走 360 宽无船模的降级通关。没有修改两条历史脚本。
- 新增离开短局释放上下文、WAV 下载失败后恢复和音频时钟的检查。最后一次运行 `python -X utf8 scripts/verify-rescue-product.py` 五种场景全部通过，主站 Chrome 实际访问，未发生游戏状态请求、写入请求或运行时异常。保存胜局 PNG 667465 字节，1080 × 1440。WAV 在独立音频工具中也能听到双声道的钟琴声与伴奏。浏览器模拟覆盖触摸、键盘与音频信号，物理设备和扬声器未验证。
- `pnpm exec tsc -p work/v7/rescue/tsconfig.json --pretty false` 及上述范围另加 `tests/short-rescue-product.test.mjs` 的 ESLint 均返回 0。时钟断言初次使用十进制严格相等，实际为 1.5000000000000002。改为按该数的 JavaScript 浮点精度核对位置，以 1.5 个乐句为预期值。重跑 `node --experimental-strip-types --test --test-reporter=spec tests/arcade-*.test.mjs tests/short-*.test.mjs tests/game-refresh.test.mjs tests/storage-bridge.test.mjs tests/legacy-game-import.test.mjs` 后 184 项通过，0 失败、0 跳过。
- 体验复核可访问 [本地星屿大营救](http://127.0.0.1:5173/?space=play&app=starfall-creature-isles)，先点金框，再在头像发光时请伙伴聚圈，点金圈。结局拜访居民后听岛歌、保存两种文件即可。临时截图和下载样本位于 `work/v7/rescue/`。本次未提交、未部署，全站构建与生产检查由主控执行。等待用户代码 review 和手动验收。
