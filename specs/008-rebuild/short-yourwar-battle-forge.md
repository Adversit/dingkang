# T105 · 星格推旗

2026-12-12 · `codex/v6-rounds-a` · [AC06](spec.md) · [计划](plan.md) · [短局接口](short-games.md)。按仓库 spec、plan、tasks、checklist 模板合并记录。

## 用户场景和两轮核查

US1（P1）玩家一指点亮格移动蓝棋，从不同方向把红旗推入金色星格。US2（P1）推错可撤一步，键盘也能走完，重开可换局面。

首轮检查 catalog、app/page.tsx、短局类型与星屿示例，主站持有模块身份和原版切换。第二轮核查原版 index.html、hub-storage.js、storage-panel、state-route、legacy-import、导入测试和 verify-spaces.py 冷启动检查。原版的阵型槽、音频设置和 yourwar-session-v1 沿用旧桥、版本校验与离开检查。

## 六项契约

1. 单局 ShortRound 持有 5×5 布局、棋子、旗、目标、移动记录和结果。宿主持有暂停、音频、重开和导航。无存档、导入、日志和服务调用。
2. 360×420 逻辑画布。点正交相邻格或按方向键，每步可推一格，11 步内旗占星格即胜。最短路线 5 步，允许多绕 3 次往返，最后一步仍可胜利。点撤回或按 Enter 退一步。输出余步、推旗反馈、按旗与目标距离算出的进度分、胜负及原创 16 拍配乐和音效。随机旋转或镜像棋盘。
3. 新增本文、`lib/short-games/yourwar-battle-forge.ts` 和 `tests/short-yourwar-battle-forge.test.mjs`，共享入口由主控接入。
4. 主控取消默认立即载入旧 iframe。此处无旧处理器需删除，原版独立地址、旧档和导出保留。
5. AC1 八种朝向均能通过点击和方向键通关。AC2 回退恢复旗、棋、余步与分数，不能反复刷分。AC3 步数用完失败，最后一步达标优先，结算冻结，新局清零。AC4 减弱动态保留轮廓与落点提示，绘制不改变规则。
6. 仅按下触发，松开、取消、空处、越界、斜向和碰墙不扣步。旗推入死角可撤回。静音、离线可操作。重开无前局引用。

## 任务和验证

- [x] F01 独立运行 `specify --version` 得到 0.10.2，`./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回 008-rebuild 和 tasks.md，核对宪章、模板和两轮路径。
- [x] F02 [US1–2] 实现抽象桌游、手势、键盘、旋律与反馈。固定 random() 为 0 时可按 ↑↑←↑→，或依次点击 (180,300)、(180,236)、(116,236)、(116,172)、(180,172)。
- [x] F03 [US1–2] 2026-12-12 北京时间 11:35 执行 `node --experimental-strip-types --test tests/short-yourwar-battle-forge.test.mjs`，3/3 通过。八种朝向分别通过点击和减弱动态键盘通关，覆盖障碍与边界、取消、撤回、末步胜负、结算冻结和重开。三文件按 UTF-8 读回。
- [ ] F04 主控验证桌面、触屏、失焦暂停、重试、静音、退出和原版存档。实机、听感与用户验收另记。

### 本组复核 · 2026-12-12 北京时间 11:35

专项 3/3。复核首帧、移动和 5 步胜利。通关时剩 6 步，显示 210 分。白字与主色对比度为 8.70∶1。[联合验证记录](short-jlu-campus.md)含本款的定向类型检查、ESLint 和离屏 Canvas 检查。
