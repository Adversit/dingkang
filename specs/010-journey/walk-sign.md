# 沿路走 · 可点的村巷路标

关联 010 T07、[离线展台](kiosk.md) 和 [原路网与三项差事](../006-xilizhuang-koutou/spec.md)。北京时间 2026-12-26。

## 目标与计划

让第一次用手机的朋友点眼前的路标就能走过去，再点一次打开故事。继续支持方向键、E 键、右下角操作、桌面点击和低动态。在线版与展台沿用一份实现。

1. 在实际访客页与离线展台验证失效路径，核查地图、交互状态、存档与打包。
2. 对现有第一站做失败复现，按下表补交互验证脚本。局部实现后检查三站可达性、触屏、键盘与非目标操作。
3. 保留新旧图和日志。展台由主控按同一份源码打包，公开包复测单列。

## 两轮调用链检查

1. 在线入口 `?app=xilizhuang-koutou` 由 iframe 加载 `public/apps/xilizhuang-koutou/index.html`。展台从 `kiosk.mjs` 的「逛村子」汇入相同村景。`fair/main.mjs` 的 `road` 动作调用 `game.mjs/showRoad`，`draw` 使用 `scene.mjs/createScene` 的投影画出下一站。当前画布点击只聚焦，手机提示仍要求按 E。390 宽两入口均测得点「取一帧村巷」后仍离目标 56 米。点右下按钮走到 0 米后，再点标牌仍无选择，点右下同名按钮才出现选择。证据见本机 `outputs/v8/kiosk-fair/CHECK.md` 和 `sign/`。
2. `world.mjs` 的 `STOPS[state.pages.length]` 决定当前站，`nearbyStop` 以平面距离不超过 45 米为准。按 E 或点右下角走原 `interact`，优先拾取 100 米内的沿途物，再交互或重温。现有数据的三站与最近小物分别相隔约 299、427、502 米。路标只指向当前站，点路标时有独立明确目标。上方「领路」、地图选点、纪念册找物件、暂停、同步、回村切换继续使用各自分支。`recordStop` 校验顺序与选项，`serialize`、`restore`、桥接保存及离线游客分支保持原样，页面重开不保存操作临时态。`scripts/build-hometown-kiosk.mjs` 内联 HTML、样式和模块。地图、骑行、三维漫步和其他主题无新接口。

## 交互与文件契约

- **唯一位置**。由 `scene.mjs` 现有 `paint` 返回当前站投影的 CSS 像素坐标或空值。删除原来的 `strokeText` 和 `fillText` 目标文字。画布内部 DPR 缩放不进入 DOM 坐标计算。在 `index.html` 的 `.xk-stage` 末尾增加单个原生按钮，保留画布后第一次 Tab 到「回村镇」。`styles.css` 区分路标和普通画面，文字随任务，目标至少 44 × 44 CSS 像素，减少动态时无需过渡。
- **操作**。`game.mjs` 仍持有行程状态。按钮命中范围和显示位置一致。尚远时走 `startGuide`，同目标领路中再次点按不触发停步。到站后用已有 `showStory` 打开这一站，玩家选择前不计章。点击不会直接改 `pages`。键盘 E、Enter、空格和右下按钮保留原义。粗指针提示随可见路标、领路或右下按钮调整，首次不依赖实体键盘。
- **遮挡优先级**。弹窗、顶栏、方向键、提示、右下操作优先。路标靠边时保持整块可见，离屏、受遮挡、全程完成或离开步行页时不给隐藏操作区。可用操作由右下按钮承接。只允许明确点按触发，拖出、取消、次要指针或空白不会领路。弹窗关闭后恢复可见焦点，已完成的站不留下焦点。手机横竖切换重新按画布尺寸投影。
- **边界**。不更改路网、距离、存档字段、账号与迁移、网址、联网策略或现有测试断言。测试脚本 `scripts/verify-hometown-sign.py` 与产物分开，截图和运行记录在 `outputs/v8/walk-sign/`。测试限定本机匿名会话与本地展台，不写生产接口。

## 验收清单

| 项 | 操作 | 预期与证据 |
|---|---|---|
| S1 | 390 × 844 站内触控，村景 → 沿路走 | 有明确移动提示。点路标从 56 米走到第一站，再点开「村巷取景」，选项前仍为 0/3。截图与角色、焦点和距离日志 |
| S2 | 点击空白和按钮外侧，拖过、取消、次指针 | 不启动领路、不打开故事。按钮高度与宽度各 ≥ 44，点击内边缘仍响应。焦点、距离、实际点击记录 |
| S3 | 320 窄屏、横屏、低动态和高 DPR | 首站可见且可达，路标不盖住工具栏、提示、方向键或操作按钮，弹窗阻止误触，换尺寸后坐标准确 |
| S4 | 1440 桌面、键盘 | Tab 仍到回村镇，键盘 E 领路并互动，路标原生按键可用，鼠标点空白只聚焦。关闭故事、回村后焦点可达 |
| S5 | 通过三个任务 | 第一站记录后旧路标消失，离屏时可使用原领路。第二站答错可重试，第三站完成后不再留路标。拾取顺序、回村与存档回归另跑原有用例 |
| S6 | 展台包重建后通过 file:// 复走 | 无网访客可用路标打开第一站，不触发外部请求。独立记录打包版本、真机与公开部署状态 |
| S7 | 首次打开故事，在请求处暂扣村巷插画，再放行和解码 | 两次“收下屋檐的暖光”按钮位置和尺寸偏差小于 1 CSS 像素。等待中可选择。插画占位不压住选项，失败仍可重试 |

首轮站内流程在插画尚未载入时点中第一项，后续图片从 8 像素扩展至 224 像素，按键下移约 108 像素，首项未能选中。见本机 `outputs/v8/walk-sign/before/early-layout.jpg`、`layout-after.jpg`。在原 `styles.css` 中用故事插画的固定版心比例预留空间。保留原有请求、授权、重试和路径。

既有问题复现及脚本验证均按浏览器自动化记录。用户手动验收、手机真机和生产部署由主控单独追踪。

## 验证记录

北京时间 2026-12-26 00:49–00:58。本机 Chrome 159.0.8154.113，站内走 `http://127.0.0.1:49331`，独立测试上下文拦截全部账号调用。默认匿名，旧档用本机自制 v1 测试数据。证据目录为 `outputs/v8/walk-sign/`，最终验证取 `verified/` 中的 JSON 和截图。

- 修复前 `python -u scripts/verify-hometown-sign.py --case mobile --out outputs/v8/walk-sign/before` 因没有可交互标牌失败。`--case route` 暂扣插画时，首项从 y=468.6875 跳至 y=576.6875，记录在 `before/route.json`。调整版心后重跑。
- `node --test tests/xilizhuang-koutou.test.mjs tests/hometown-fair.test.mjs tests/hometown-kiosk.test.mjs tests/hometown-walk.test.mjs tests/hometown-music.test.mjs`，44/44 通过，含原地图、拾珍、宿主、手记和存档迁移。`pnpm exec eslint public/apps/xilizhuang-koutou/game.mjs public/apps/xilizhuang-koutou/scene.mjs` 退出码 0。
- 用 `scripts/build-hometown-kiosk.mjs` 导出的 `kioskFiles()` 读取新内联首页，把单个 `index.html` 写入 `outputs/v8/walk-sign/sample/`。未调用发布打包函数。运行 `python -u scripts/verify-hometown-sign.py --kiosk outputs/v8/walk-sign/sample --out outputs/v8/walk-sign/verified`，5/5 个场景完成，无意外网络调用或页面异常。
- S1、S2、S3。站内 390 × 844 粗指针提示「点路标前往」及「点路标互动」，触碰左侧内缘走完 56 米。空地、区域外、按住滑动、触摸取消和次指针均未领路。暂停、地图和纪念册打开时路标隐藏，退出恢复，回村后焦点回到「沿路走」。320 × 568、844 × 390 与 390 × 844 使用 DPR 2 和减少动态。三站实测 132 × 44、116 × 44、148 × 44 CSS 像素，边缘命中，检查点未覆盖顶部、方向键、底部文字、动作或通知。首站抵达时人物脚下到路标底边相隔 62.8 像素。窄屏右下角操作未断行。见 `mobile.json`、`route.json` 和对应图。
- S4。1440 × 900 的画布后首次 Tab 为「回村镇」，Enter 返回、再进入，点击空处保持画布焦点，E 键领路和互动、鼠标点路标、空格开故事均可用。键盘左行后距原点 34 米，触屏按左后 15 米。合成 v1 旧档缺少 fair 和 keepsakes 字段，沿用 1/3 进度打开第二站「辨认进镇方向」。见 `desktop.json` 和 `legacy.json`。
- S5。390 减少动态全程走到 3/3。第二站答错后仍为 1/3，选东北方向可继续，第三站领取青梨，关闭结算不残留目标。见 `route-won.jpg`。
- S6。实测 file:// 首页样本 SHA-256 为 `5b345b962036079d71efd823a5ab7e752d24c9f2281624b056d0ca2d9f9d72a6`。关网进入村庄，点标牌到站并完成第一章，回村聚焦原入口，见 `kiosk.json`。正式 ZIP 未由本专项生成或复测。
- S7。延迟加载和解码后，首项矩形同为 x=31、y=574.015625、宽 328、高 48，位移为 0。桌面另模拟首次插图返回 HTTP 503，点“插图未加载 · 重试”后图片解码成功，原选项可提交。见 `route-loading.jpg`、`route-story.jpg` 和 `desktop-retry.jpg`。

上述均为浏览器自动化与脚本验证。用户体验、真机、远端生产和公开 ZIP 未在本轮代验。

**正式展台回测**。2026-12-26 01:00 北京，K 版 ZIP 解压到 outputs/v8/kiosk-k 后，`python -X utf8 scripts/verify-hometown-sign.py --case kiosk --kiosk outputs/v8/kiosk-k --out outputs/v8/sign-k` 成功。关网从首站路标至故事和纪念册 1/3，回村路径和焦点符合预期，见 outputs/v8/sign-k/kiosk.json 与 sign-k.log。
