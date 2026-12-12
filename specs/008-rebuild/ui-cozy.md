# 暖居小镇第二轮 · T205

2026-12-12，北京时间。分支 `codex/v6-ui-cozy`，基线 `dfd6392`。按仓库 spec、plan、tasks 模板落实 [AC01、AC02](spec.md) 与 [主题契约](themes.md)。已运行 `specify --version`（0.10.2）和 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，定位到 008 及 tasks.md。

## 场景与依据

- US1 · P1 首访用户辨认四栋建筑及其用途。对照 4c6ca52 的原图、入口和场景代码，原图下方直接列出四座建筑。首轮 390 宽截图中左右两座只露出边角，找到入口依赖拖动或展开菜单。
- US2 · P1 进入房间后逐件寻找应用。对照场景相机、热点和首轮横屏布局，低处的旅行手册与底部按钮争用空间。悬停物件后移向操作按钮也会丢失悬停状态。
- US3 · P1 从空间导航找回对应房间，研习书屋和造物工坊均可在作品集中探索。核对页面导航、目录、搜索、游戏、归档、主题、音频、存档边界和已有场景测试。首轮证据见 [cozy.md](cozy.md)，本轮单独验证。

## 实施契约

1. **状态**。沿用页面持有的空间、返回房间、偏好和进度。模块与空间归 catalog，图像坐标、灯光归 cozy-world、cozy-room-art。场景持有指向、选中和展开状态。作品集的房间切换属于本地视图。
2. **输入输出**。保留 HubStageProps 和 CozyBaseSceneProps。建筑点选预览，导览按钮直接进屋，室内沿用 highlightModule、onLaunch 和 onRoomChange。三空间导航、搜索、分享及返回走原回调。
3. **联动**。修改 components/CozyBaseScene.tsx、同名 module.css、components/hub-scenes/CozyStage.tsx、app/themes/cozy.css 和暖居专项测试。复用 Three.js、已有插画与音频。无新接口、存储、日志、导出及迁移。
4. **替换**。用可直接辨认的建筑导览取代初始隐藏的纯文字清单。用物件选取与打开取代依赖悬停的操作。移除作品集固定单图、按按钮序号硬调位置和统一的按钮闪光。保留底部四个快捷操作、手势、原生热点及清单。
5. **验收**。AC1 桌面与竖屏可直接选四屋，返回后保留选中，横屏有可展开导览。AC2 手机按前后键可遍历当屋物件并打开，支持方向键、Enter 和 Escape，禁用期间不重复启动。AC3 三空间仍可直达，技术作品集两屋的 5 个在用项目可打开，搜索时隐藏插画。AC4 320、375、390、812 横屏和 1440 宽下操作不相互遮挡，关闭动效仍可操作。用专项 Node、静态检查和主控浏览器分别核对。
6. **异常**。加载中允许使用已就绪的普通入口，切换中锁住重复进屋和启动。WebGL 丢失或纹理失败保留导览、清单与返回。短屏给清单留独立滚动范围。空搜索恢复插画，空最近隐藏入口。减少动态关闭装饰运动，保留原渲染器的离屏和后台控制。

## 任务与验证

- [x] T205a [US1] 建筑导览、空间标识、指向和选中反馈
- [x] T205b [US2] 物件逐项浏览、焦点返回及小屏清单
- [x] T205c [US3] 技术作品双房间、场景灯光、窄屏操作
- [x] T205d 专项回归、编码和变更审查
- [ ] T205e 主控浏览器复核、实体手机及用户验收，分别记录

## 项目专项测试记录

2026-12-12 北京时间 11:38–11:40。本工作树通过主项目 node_modules 只读解析依赖，未安装依赖、创建链接或启动服务。

- Node 22.14.0 执行 `node --experimental-strip-types --import $uri --test --test-reporter=spec tests/cozy-art-scene.test.mjs tests/cozy-audio.test.mjs tests/cozy-stage.test.mjs`，26 项通过，0 失败，0 跳过。$uri 是本地临时 ESM 解析器，将外部包定位到主项目。普通已安装依赖的仓库可去掉 `--import $uri`。原有 24 项覆盖 Three.js 射线命中、拖动、切换、停帧、资源与音频。新增两项以 React 元素和模拟状态核对两房共五项作品、游戏三项、晚灯、搜索与禁用回调。未模拟浏览器布局。
- TypeScript API 读取工作树 tsconfig，以 CozyBaseScene.tsx 和 CozyStage.tsx 为入口，映射主项目类型包，noEmit 诊断 0。PostCSS 8.5.23 解析两份样式成功。使用主项目 ESLint 和 eslint.config.mjs 检查上述两组件，退出 0，React 插件在独立工作树无法自动检测版本，按最新版检查。
- `git diff --check` 无错误，按 UTF-8 读回专属文件。未执行全量构建、线上验证、浏览器和实体手机操作。待主控核验五种尺寸的截图与实际点击，尤其是 320 宽的四屋导览、812 横屏低处物件、390 宽的“选择小屋”和物件清单。另查图内编号及图下同号按钮、键盘返回、无 WebGL、关闭动效与三空间回退。
