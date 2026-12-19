# T70 · 上滑看作品时保留万花琴旋律

2026-12-20 北京时间。[作品集](portfolio.md)手势专项。工具树按授权从 `c791791` 快进至 `12a0963`，与线上第三轮源头 `5dcc9b6` 的差集为晚灯 10 文件、知流 9 文件。

## 复现和边界

1. 第一次以匿名访客在生产分享页 `/?space=portfolio&view=show&work=astra&style=night-harbor` 找下一件作品。在 320 × 568、360 × 640、375 × 667 分别从镜面中轴 y=402 上滑到 244。三个独立浏览器都发出 pointerdown 和 pointercancel，页面滚动 142、79、58 px。八拍从 `02354213` 变成 `02352213`。另一次上滑后下载的音乐瓷卡二维码也保留了这次修改。证据为本机 `G:/AI_projects/1124/outputs/v7/first-visit/REVIEW.md`、`fresh-swipes.json` 和 `touch*-after.png`。
2. 核对 `app/page.tsx`、`components/HubLaunchpad.tsx`、四主题共用的 `Portfolio.tsx` 和 `WorkPreview.tsx`。组合页和公开分享页复用同一试听组件。父组件持有唯一 Lens，包含照片索引、镜面位置、速度与八拍。子组件的 pick 同时发声、更新拍数、回调 onTune，更新预览与音乐瓷入口。点开完整万花琴时也带入这组参数。再核对 `WorkPreview.module.css`、`lib/astra/{instrument,music,optics}.ts`、`components/porcelain/PorcelainStudio.tsx`、分享路径、`tests/portfolio.test.mjs`、`scripts/verify-portfolio-v7.py`。问题起于窄屏允许纵滚，触摸按下就提交修改。无需改动门户、四套布局、CSS、全屏万花琴、音乐瓷、分享参数、存档或服务端。

## 实现约定

- 在 `components/portfolio/WorkPreview.tsx` 的 Instrument 内暂存一个未决手势，包含主指 ID、按下位置与时间、是否确认横拨。它不存旋律，不写浏览器。继续使用 `touch-action:pan-y`，不阻止默认滚动。移除触摸按下即写音符及轻微抖动即提交的路径。鼠标左键和笔保留按下发声、拖动连续换音。保留四向键、Enter、空格和辅助技术激活。首次提示写清「轻点或横向拨动镜面试听」，无障碍名称保留方向键提示。
- 单指短按在抬起时提交一次，10 个 CSS 像素内允许手指自然颤动。越过阈值时，水平位移至少为竖直的 1.3 倍才连续拨弦，其他方向放弃该次试音。处理后的坐标归一化、节拍和音高继续走原逻辑。横拨已经发出的音符保留，抬手不重复输入最后一拍。
- 未确认时长按 450 ms、系统取消、丢失捕获、进入后台、菜单和多指接触都要放弃候选。后续抬起不能补弹，下一次正常操作可用。阈值是本次交互取舍，通过触控 Chrome 检验。避免定时器、延迟回放和回滚已写入的旋律。
- 新增 `tests/portfolio-touch.test.mjs`、`scripts/verify-portfolio-touch.py` 和本规格、[实测记录](portfolio-touch-test.md)。原有测试保持原状。复用 5176 本地服务，模拟匿名触摸，不使用真实账号。截图、输入轨迹与音频检查数据写入忽略目录 `G:/AI_projects/1124/outputs/v7/portfolio-touch/`。

## 验收清单

- [x] T1 先重现三次上滑失败，再用同一轨迹复核。页面能滚动，第五拍、完整 lens、拍数提示和发声次数均不变。
- [x] T2 触击只弹一次，横拨改变多拍，可测到实际音频信号。横拨后放手不重复发声，曲谱可带入万花琴与音乐瓷。点按、拖动、重试可继续进行。
- [x] T3 取消、失去捕获、多指、竖向偏移、长按、切后台等异常在未确认时不提交。已弹出的音符在新一次滚动后仍存在。
- [x] T4 键盘和鼠标行为不变，四主题、窄屏与桌面、低动态、正常演奏入口及离线图片恢复回归。类型、ESLint、Node、真实 Chrome 模拟、中文及范围检验分别记录，实机与重新发布单列。
