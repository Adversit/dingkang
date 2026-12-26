# 011 · 测试与发布记录

记录时间均为北京时间，截图和完整日志在本机 outputs/v9。各专项验证的范围按分支和版本分开。

- 2026-12-26 11:10　开发基线 a971084，pnpm assets:restore 校验 15 项，无需恢复文件。
- 11:16　.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks（SPECIFY_FEATURE=011-workspace-live）识别正确目录和 tasks.md。
- 11:19–11:22　node --experimental-strip-types --test tests/hub-theme.test.mjs tests/hub-spaces-v5.test.mjs tests/lantern-share-qr.test.mjs。先复现搜索、保留地图参数和二维码三个失败（42/45），加入七个目的地后 45/45。见 routes-red.log、routes-green.log。此处范围为主站路由，游戏内交互另测。
- 11:34　work/v9/view.py 以本机 Vite 49411 直接打开游戏，Chrome（SwiftShader）390×844 触屏模拟与 1440×900 鼠标读取到 2846 处轮廓和 15685 棵示意树，进入路口、切换飞览、双人、游戏列表与回村，无脚本异常。截图 outputs/v9/try1。发现全景边缘清成黑底、窄屏下拉截字以及未归因的 404，需复查。此轮未判定玩法通关。
- 11:37　work/v9/view.py 第二次运行，390×844、320×670、844×390 和 1440×900 的沙盘、进站、飞览、纸鸢、列表与回村流程完成，地形外部改为透明，未再遇见 404 和脚本异常。截图 outputs/v9/try2。320 仍有罗盘和路标冲突，继续调整。
- 11:38–11:41　合并 1b6ef3d 工作站和 a142585 个人管理专项。各自的类型、浏览器、Node 和模拟身份记录见 kinetic-test.md、personal-test.md，以下集成验证另记。
- 11:45–11:46　类型检查首跑 media.ts 闭包空类型失败，明确函数范围后 pnpm typecheck 完成。node scripts/build-hometown-kiosk.mjs 构建 17 文件 6,284,705 字节，离线交互待验。
- 11:46　python -X utf8 scripts/verify-motion-studio.py http://127.0.0.1:49411 --out outputs/v9/films。Chrome 在 390 夜航和 1440 轨道两个视口运行，场景切换、横竖屏、文字颜色、草稿、拒绝坏文件、撤销、取消动图和 PNG 导出完成。用浏览器重新解码 720×1280 与 1280×720 两个 MP4，均为 8 秒，三个时间点读回不同画面。Pillow 解码两个 GIF，均为 80 帧、8000ms，分别有 78 和 80 帧内容不同。见 films/checked.json。截屏发现暂停后改稿时计时文本可能仍显示先前数值，需修正。
- 11:48　修改播放时间同步、动图尺寸和焦点指示后，以同一脚本 --widths 390 1440 375 320 四主题复测，四组完成。暂停后编辑回到第八秒的滑杆和读数同步。PNG 及 MP4 分辨率 1280×720、720×1280，GIF 为 432×243、243×432，共 80 帧。见 films2/checked.json。
- 11:52　c1.log 的 9/9 项 Node 用例覆盖路线、19 个路口、建筑轮廓、单人与双人风圈、合印、丢帧、工程重开及异常输入。合入 5765993，灵感轨道专项的双渲染器与命中测试见 kinetic-test.md；游戏大厅的导航与四套主题见 play-test.md。
- 11:54　scripts/verify-corridor.py --out outputs/v9/tour1 --widths 390 1440，从未登录主站深链进入，Chrome 桌面鼠标和触屏模拟两组均完成缩放、旋转、俯视、跳站、地图与三方网址、音频开关、飞览前进暂停到终点重开、纸鸢键盘与双触点、单人换道。全景四标和「沿途游戏」列表各完成一次台球出杆、出牌、跳跃、闪避并返回沙盘和回村，零页面异常。初测只确认各局入口与交互，通关看各自专项。
- 11:54　scripts/verify-corridor.py --out outputs/v9/tour1b --widths 320 844。Chrome 手机竖屏、横屏触摸模拟，启用减少动态。单人和双人各按游戏屏幕目标操作，20 圈、四枚合印、3490 分，重新开始回到 0 分，回村成功。
- 11:57–12:01　无 WebGL 时 320 宽度下的常驻提示拦截罗盘点击（t1-flat.log）。把提示改为临时状态和说明内可操作的重试，t2-flat.log 中 390、320、844 均完成操作。随后 t2-3d.log 发现单人开始后暂读双人旧提示。切局先更新界面、风圈避开顶部面板，进出场销毁独占渲染上下文。t3.log 及 t3/results.json 的 320、844、390、1440 全部通过，窄屏单人与双人达到 3490 分、桌面和触屏首批四局均可返回。
- 12:00–12:01　Linux WSL Ubuntu-22.04，Node 22.14.0、workerd 2026-05-15，214 个 test.mjs 并发 3，1496/1499。两项原站公开作品预加载测试与开发中的 echo 失败，日志 linux-beta.log、work/v9/linux-2pgDul8A/full.tap。后续按集成版本重跑。
- 12:01–12:02　为 tests/public-studios.test.mjs 补齐 React 副作用与挂载模块的桩。发现新增的三处页内跳转在导入、导航锁期间也能启动（anchor-red.log）。GameHall.tsx 同步禁用，保持原公开五入口和原入口锁。node --experimental-strip-types --test tests/public-studios.test.mjs tests/v9-play-workshop.test.mjs，4/4 通过（anchor-green.log）。
- 12:03　搜索、分享与二维码同一组 45 项先加入三款新游戏（42/45），主站标题与白名单合并为 mapWelcome 后重跑 45/45，含「颗粒度对齐」检索。pnpm typecheck 成功。见 more-red.log、more-green.log 与 type2.log。此次为主站路由层。
