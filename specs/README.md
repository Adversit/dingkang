# 丁康工作空间 · SpecKit 索引

| 编号 | 范围 | 工程记录 |
| --- | --- | --- |
| 001 | 工作台 V1–V3、四种主题、游戏大厅、17 个子应用和定向画布 | [规格](001-frontend-workspace-v1/spec.md) · [方案](001-frontend-workspace-v1/plan.md) · [任务](001-frontend-workspace-v1/tasks.md) · [各应用历史交接](../docs/spec-plan-task/README.md) |
| 002 | V4 主题与模块重构、导航、日历和视觉审查 | [规格](002-kinetic-spatial-ux-v4/spec.md) · [方案](002-kinetic-spatial-ux-v4/plan.md) · [任务](002-kinetic-spatial-ux-v4/tasks.md) · [验收记录](002-kinetic-spatial-ux-v4/TEST-RECORD.md) |
| 003 | 截至 `b169cf4` 的全项目既有功能补录 | [规格](003-project-baseline/spec.md) · [方案](003-project-baseline/plan.md) · [任务](003-project-baseline/tasks.md) · [入口清单](003-project-baseline/surfaces.md) · [提交索引](003-project-baseline/research.md) · [核查记录](003-project-baseline/TEST-RECORD.md) |
| 004 | 全量 Node 回归的 66 个历史失败 | [规格](004-regression-recovery/spec.md) · [修复方案](004-regression-recovery/plan.md) · [任务](004-regression-recovery/tasks.md) · [复现记录](004-regression-recovery/TEST-RECORD.md) · [修复后逐项对照](004-regression-recovery/recheck.md) |
| 005 | 八款既有游戏的免费资源和交互升级 | [规格](005-free-game-refresh/spec.md) · [逐款方案](005-free-game-refresh/plan.md) · [任务](005-free-game-refresh/tasks.md) · [八款实测](005-free-game-refresh/TEST-RECORD.md) |
| 006 | 西李庄全村、进镇道路与口头镇漫游游戏 | [规格](006-xilizhuang-koutou/spec.md) · [方案](006-xilizhuang-koutou/plan.md) · [任务](006-xilizhuang-koutou/tasks.md) · [地方资料](006-xilizhuang-koutou/research.md) · [工具调研](006-xilizhuang-koutou/research-toolchain.md) · [通关与性能](006-xilizhuang-koutou/TEST-RECORD.md) · [立体手记](006-xilizhuang-koutou/space-time.md) |
| 007 | V5 三空间、登录、游戏、轻量手游与代码动画 | [规格](007-three-spaces/spec.md) · [方案](007-three-spaces/plan.md) · [十项任务](007-three-spaces/tasks.md) · [接入条件](007-three-spaces/platform.md) · [验收记录](007-three-spaces/TEST-RECORD.md) |
| 008 | V6 四套界面、独立小游戏、多用户身份和十项重构 | [需求](008-rebuild/spec.md) · [接口](008-rebuild/plan.md) · [任务](008-rebuild/tasks.md) · [验收](008-rebuild/TEST-RECORD.md) |
| 009 | V7 子界面、精选游戏、西李庄与口头镇、Astra 动态展厅 | [规格](009-experiences/spec.md) · [方案](009-experiences/plan.md) · [进度](009-experiences/tasks.md) · [验收](009-experiences/TEST-RECORD.md) |
| 010 | V8 行唐实景、地图参照、交互作品与实用工具 | [需求](010-journey/spec.md) · [方案](010-journey/plan.md) · [十项追踪](010-journey/tasks.md) · [验收](010-journey/TEST-RECORD.md) |
| 011 | V9 四套工作台、日历邀请、在线沙盘、纸鸢成曲与产品样册 | [需求](011-workspace-live/spec.md) · [方案](011-workspace-live/plan.md) · [十项追踪](011-workspace-live/tasks.md) · [验收](011-workspace-live/TEST-RECORD.md) |
| 012 | V10 村庄探险、短篇书架、实用工作台、创作工具与短局 | [规格](012-playable-workspace/spec.md) · [方案](012-playable-workspace/plan.md) · [清单](012-playable-workspace/tasks.md) · [验收](012-playable-workspace/TEST-RECORD.md) |

001 和 002 保存各次改造形成的版本材料。003 按已入库源码重建横跨各版本的产品基线。004–006 的实施状态以各自任务表为准。新增功能从[项目宪章](../.specify/memory/constitution.md)和[仓库工作流](../.specify/workflows/speckit/workflow.yml)开始。



## 001–006 历史验证

| 范围 | 结果 |
| --- | --- |
| SpecKit | 001–006 均通过仓库的前置检查，包含可读的 spec、plan、tasks。003 对应既有 17 个入口，006 是新增的第 18 个。 |
| 全量回归 | Linux 87 个文件，687/687 通过；发行时 66 个失败结果逐名全部通过。Windows 685/687，剩同一个文件符号链接夹具及其父项，Linux 原生文件系统已覆盖。[回归对账](004-regression-recovery/recheck.md) |
| 编译与静态分析 | Vercel、Sites 两种本地生产构建和统一类型检查均退出 0。全库 ESLint 报 208 个错误、1,913 个警告。使用同一配置对比本轮改动涉及的 JS/TS 与原提交，未新增报错或警告。[静态差异与测试摘要](004-regression-recovery/verification/full-runs.json) |
| 体验 | 八款既有游戏三种宽度共 24 个实操流程；本机账号重登与真实标签恢复另作独立复核。家乡游戏已完成两端通关、旋转视角与可回拖的时间轴、存档冲突和移动性能实测。地方资料、实体手机及用户手动验收仍待确认。[既有游戏](005-free-game-refresh/TEST-RECORD.md) · [独立重登复核](005-free-game-refresh/account-resume-review.md) · [家乡游戏](006-xilizhuang-koutou/TEST-RECORD.md) |

## 当前工作树的人工验收

1. 在项目根目录运行 `pnpm dev`，按终端显示的本机地址进入。游戏大厅中打开「西李庄到口头集」。用方向键或触屏走到村口，选择取景，按指引辨认东北方向，到集市收下纸包。纪念册应有三个可回看的条目。
2. 从游戏暂停页打开「立体时光手记」，转到摊位背面，回拖递包和落章，单独改变日光，再返回。登录账号后关闭游戏并重新打开，确认上次位置、取景和收藏。若要核实家乡原貌，可在[Tiled 现场核对图](006-xilizhuang-koutou/field-review.md)中标注村内公共巷道和地名，参照[地方资料](006-xilizhuang-koutou/research.md)确认地段与出处。
3. 小说工作台从默认写作页进入「高级创作」，检查自己的常用写作操作与 V4 正文页之间能否往返。既有八款游戏的体验入口、动作与截图按[逐款验收表](005-free-game-refresh/TEST-RECORD.md)核对。

当前流程进入用户代码 review 与手动验收。提交和 GitHub 推送在本轮验收确认后进行。
