# T204 · 灵感轨道

2026-12-12，codex/frontend-workspace-v1。Spec Kit 0.10.2，本机 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 已定位 008-rebuild。

## 首轮场景与复核
用户在任一尺寸应能认出 4e63b1a 的浅色雕塑大环与独立入口，在手机上直接打开作品、日历或游戏。在 V5 的小型深色横幅和旧大环之间选择后者，重建可随手势与光照变化的立体材质，突出三空间。第二轮核查 4c6ca52 的 KineticScene 和导航、HubLaunchpad 的查询与归档、KineticMotion 的挂卸、全局颜色、偏好与存档、浏览器回归。维持现有深链和服务器契约。

1. **状态**。Hub 持有账号、页面、导航及动效偏好。HubLaunchpad 负责搜索和最近使用。雕塑只有临时时钟、指针与可见状态。
2. **输入输出**。按 themes.md 的 HubStageProps 消费共享搜索框和导航回调，首页提供三个入口，内页显示空间名和紧凑场景。换肤不重建原模块或写新存档。
3. **文件**。components/hub-scenes/KineticStage.tsx、专用轨道绘制模块、app/themes/kinetic.css、lib/hub/theme.ts 的 kinetic 色值。
4. **移除**。替换深色小横幅和默认卡片材质，去掉该舞台旧 SpatialBackdrop 调用。保留搜索、菜单和反馈的唯一实例。
5. **验收**。先核对桌面与 390/375/320 和低高度横屏，三空间、项目详情、查论文、历史返回、触摸与键盘均可用。核对正常动效和无 WebGL 静态构图，停止渲染与资源释放。
6. **失败分支**。空最近显示常用入口，搜索时缩小画面，禁用动效时保留静态图。无 WebGL、加载失败和图形上下文丢失保留静态场景，隐藏页面与离屏停帧。无新增数据、日志、导出或迁移。

## 清单
- [x] K01 构图、色板和入口
- [x] K02 立体场景、手势与降级
- [x] K03 本机布局与动效检查，记录未验项

## 本机验证 · 2026-12-12 11:28–11:30 北京时间
- 新增独立入口、灵感轨道材质着色器、卫星轨迹、缓动交互、静态构图与错位作品列表。原始轨道使用 Three.js 运行时渲染，大环与各颗卫星独立旋转。更换模块或关闭动效释放监听与图形资源。
- `node --experimental-strip-types --test tests/kinetic-motion.test.mjs tests/hub-theme.test.mjs tests/hub-launchpad.test.mjs` 31/31。专项目录三文件 ESLint 退出 0。首轮直接执行 tsc 出现四项生成路由声明缺失和一项 canvas append 类型错误，改用 appendChild 后执行 `pnpm typecheck` 完成路由生成和静态类型检查，退出 0。
- `python -X utf8 scripts/verify-theme-layouts.py http://127.0.0.1:5173 kinetic` 最终 1440×960、390×844、375×812、320×640、812×375 五尺寸、首页和三个空间通过。减少动态下分别查论文、展开项目原理、打开日历、进入游戏与后退，未见脚本异常和横向溢出。另复查首页与项目截图。
- 临时脚本 `work/kinetic-v6-check.py` 使用 Chrome 软件 WebGL 检查 1440、390、812 宽三种视口。移动指针前后画布截图内容变化，轨道渲染及键盘回车进入游戏后返回成功，1440 下关动效后画布移除、恢复后仅一个画布。375 宽屏蔽 WebGL 后可从静态构图进日历。最后一轮作品列表 CSS 调整后重跑五尺寸布局。图见本机 `outputs/v6/themes/kinetic-1440-motion.jpg` 与 `kinetic-390-motion.jpg`。实机、线上及用户主观验收待验。
