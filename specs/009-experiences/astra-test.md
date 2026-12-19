# Astra 万花琴 · 检查记录

2026-12-19 北京时间。工作树 `codex/v7-astra`，从 `70a01c2` 和主控 009 规格开始。当前页记录独立展厅，入口集成、托管状态、机型实测和用户签收另记。

## 首轮

- 20:49 左右，在本地 Vite 隔离预览 5175 端口的 Chrome 查看 1440×960、390×844、320×640、812×375 画面，使用模拟站点导航高度。初版手机首屏存在控制按钮被裁和横屏需下滑的情况。
- 20:50，`pnpm typecheck` 与 `pnpm exec eslint components/AstraStudio.tsx components/AstraWorks.tsx components/AstraLens.tsx lib/astra/` 返回 0。此后有修改，最终结果另列。
- 20:52，再次观察四个尺寸与三种操作模式，主操作行均在首屏，部分手机需要滚动查看全部琴键或拍速。加入跟随口令定位目标控件，增加速度分步调整。
- 20:54，Node v22.14.0，`node --experimental-strip-types --test tests/astra-studio.test.mjs`，7/7 通过。覆盖配方白名单、触摸坐标、逐拍修改、持续编排核对、手动抢回控制、口令改向和藏品原图摘要。
- 20:57 至 21:00，`python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175`，Chrome 159.0.8154.112 禁用 WebGL。桌面重新按帧捕捉短暂的第二拍后，鼠标、键盘、1080×1080 PNG、复制地址另页打开、改目标、取消、模拟隐藏和返回的检查通过。输出总线峰值采样 0.082，证明有声音信号，音质未作主观签收。初次手机验收发现辉光层导致内部几何宽度超出，约束视觉层后，390×844 通过。320×640 滑动后立即点播放时 Chrome 偶发发出 pointerup 却未发出 click，已记录并继续核查。独立 `--case fallback` 的无图重试、无剪贴板、无音频和非法参数检查通过。
- 20:57，`python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175 --cover` 捕获 1600×900 的实景封面。未调用离线合成或外部渲染。
- 21:02，Chrome 模拟触屏 `python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175 --case touch`，390×844、320×640、812×375 均通过。按 85 ms 时间间隔发送四个触点后松手，保留首次点击必须启动的断言。检查三种模式的主控制行、缩放、口令控件定位、屏幕旋转及减弱动效。
- 21:08，增加原理说明后复核。Chrome 159.0.8154.112 禁用 WebGL 的 `scripts/verify-astra.py` 四尺寸与失败分支全部通过。独立页加载仓库全局 CSS 和四套主题样式，导航占位配为 74 和 104 像素。另跑 `pnpm typecheck`、上述 ESLint 加 `tests/astra-studio.test.mjs`、Node 7/7，通过。以下展陈扩展单列验证。

## 展陈扩展

- 21:17，Node 增加蓝印、图片头与八拍映射，`node --experimental-strip-types --test tests/astra-studio.test.mjs` 共 10/10 通过。类型检查通过，发现一处 Hook 依赖告警，随后调整依赖，待最终检查。
- 21:20，`python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175 --case exhibit` 在 390×844 通过。采用仓库 CC0 原图作为本地导入测试，不读取私人相册。检查蓝印参数 18911、图案校验、换图和撤销、原图隔离、遮盖文件格式、分享提示、清除位图、无上传请求。
- 21:20，`python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175 --case clip` 在 Chrome 159.0.8154.112 通过。检查主动取消、模拟隐藏、第三次实际采集八拍、解码首批画面和音轨、预览后关闭。此轮 144 拍/分，1080×1080，WebM VP8 + Opus，浏览器内数据 1,378,482 字节，轨道均已停止且预览 URL 已释放。未保存视频文件或调用离线出片工具。预览截图见 `outputs/v7/astra/127.0.0.1/clip-preview.png`。
- 21:21，改为浏览器支持时优先 MP4，再执行同一 `--case clip`。本机 Chrome 采集 H.264 和 AAC，预览中成功解码，浏览器内 3,147,665 字节，关闭后释放。播放器的下载链接和扩展名已检查，无视频落盘。
- 21:25，`node --experimental-strip-types --input-type=module` 只读导入主工作树 `public/apps/xilizhuang-koutou/fair/rules.mjs` 的 `isWhite` 和当前 `lib/astra/instrument.ts` 的 `indigoWhite`。对 mask 1 至 65534、x 和 y 各 0 至 7，比对 4,194,176 个位置，全部一致。
- 21:27–21:28，加入循环展陈、尾音渐弱和最后一拍归位后，`pnpm typecheck`、`pnpm exec eslint "components/Astra*.tsx" lib/astra/ tests/astra-studio.test.mjs`、Node 10/10 和 `python -X utf8 scripts/verify-astra.py http://127.0.0.1:5175` 全部通过。新增展陈按键焦点循环、Esc、静音触屏、调速不重拨、私图重置、延迟读取遇取消或隐藏、静音下避免误录。浏览器演奏输出采样峰值 0.276，此次八拍 MP4 为 3,518,377 字节。查看桌面和手机展陈截图，320 像素宽本周作品标题末字换行，812×375 横屏口令执行时目标可见但上部被导航遮挡，继续调整。
