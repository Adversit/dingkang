# 008 · T203 夜航实验室

2026-12-12，分支 `codex/frontend-workspace-v1`，基线 `422b2dc`。11:25 在工作区执行 `specify --version` 得到 0.10.2，执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回 008 与 tasks.md。本页按 Spec Kit 模板记录 P1 用户场景、方案和独立核验。

## 走查与场景

1. 从 `4c6ca52` 的 app/page.tsx 第 368–372 行和原图核对海港夜景与接着上次面板。首访者可以直接找项目、体验作品；回访者从夜景中继续上次活动。旧版三空间之前的分类和宣传语不带回。
2. 核查 `app/page.tsx` 的可见性与动效偏好、`HubLaunchpad` 的搜索框和去归档记录、`components/hub-scenes/types.ts` 的点击回调、主题样式、图片构图与五种视口检查。沿用公共目录、账户、历史、导出、存储和最近记录，海面交互是临时视觉状态。

## 契约与实施清单

- [x] N1 状态归属。主站持有空间、最近和主题动效。局部只持有波纹、光源和可见状态，不写入个人资料。
- [x] N2 输入输出。HubStageProps 传入标题、唯一搜索框、当前栏目、最近列表和开关。点击最近经 onLaunch 进入，空记录提供现有作品入口。首页沿用旧名称，栏目显示当前名称。
- [x] N3 联动文件。修改 NightHarborStage.tsx，独立夜景渲染与 app/themes/night-harbor.css；仅作用在夜航主题。保留各主题共用的导航契约和地址。
- [x] N4 清理。移除夜航共用的窄头图与最近标签，恢复横向导航、湖湾全景和接续面板。小屏独立构图，作品与游戏保持可操作。
- [x] N5 验收。1440、390、375、320、812 横屏检查三空间、导航历史、搜索和内容。普通动效下检查动画、指针反馈、关闭动效、接续和键盘，审视截图。设备和用户签收另记。
- [x] N6 异常。禁用动作跟随主站锁；无 Canvas、减少动效、不可见时保留静态图与操作。动画资源离屏暂停，退出主题释放监听。无外部请求或额外存储。

## 本机实测与未验项

- 11:27–11:29，`python -X utf8 scripts/verify-theme-layouts.py http://127.0.0.1:5173 night-harbor` 两轮通过，最后一轮为调整灯船、背景宽度后的版本。Chrome 减少动态模式下，在 1440×960、390×844、375×812、320×640、812×375 五种窗口访问首页和三个空间，核对键盘搜索筛选、项目原理开关、日历、灯港、历史返回、横向溢出及页面异常。复核 1440 首页、390 首页及个人管理、320 作品、812 游戏截图。
- 另在 1440×900 的 Chrome 开启动效，点击视口 (670,448) 触发涟漪。初次像素采样误用了视口坐标，按画布距顶 60px 纠正后在画布局部 (602,365,136,54) 检出 120 个非透明像素，肉眼复核截图含水波、灯船和倒影。关闭动效移除画布，再次打开重新显示。键盘选择默认浮窗可进潮汐剧场，后退输入「我想查论文」回车打开知证，返回清除搜索后浮窗指向知证，回车可再次进入。截图在本机 outputs/v6/themes/night-harbor-1440-motion.jpg 与同目录各屏宽文件。
- `pnpm exec eslint components/hub-scenes/HarborLights.tsx components/hub-scenes/NightHarborStage.tsx` 退出 0。并行开发期间 `pnpm exec tsc --noEmit --pretty false --incremental false` 退出 1，四个错误来自 .next/types/validator.ts 的路由声明，另有 kinetic-orbit.ts:104 的 Canvas 类型，已通知主控。未检查生产、真机、用户审美签收，未运行全仓构建。
