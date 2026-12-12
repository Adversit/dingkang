# T104 · 逐风奇旅 · 飞越云环

2026-12-12，`008-rebuild`，关联 [AC06](spec.md) 与 [短局 US2](short-games.md)。执行者在 `codex/v6-rounds-a` 独立运行 `specify --version` 得到 0.10.2，`./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回本工作树的 008-rebuild 和 tasks.md。按 spec、plan、tasks、checklist 模板组织。

## 用户场景与复核

US1 · P1 手机用户一指控制小飞鸟，在落日前的云海里穿过十个金环中的七个。前两个环熟悉操作，后段改变高度。保持连击追求更高分。

US2 · P1 键盘玩家用上下方向键指定升降或用空格切换。减少动态时保留飞行、环和判定反馈。重开时可挑战新路线。

第一轮核对 `lib/hub/catalog.ts` 的 cloudrush-runner 与 `app/page.tsx` 旧 iframe 入口，对照宿主契约、types.ts、星屿示例。第二轮复查原版 index.html、app.js、data.js、public/hub-storage.js、lib/hub/legacy-import.ts、tests/legacy-game-import.test.mjs 和 storage-bridge 测试，原版读写 cloudrush.save.v1，备份、导入与离开同步均归原路径。

## 六项契约

1. 权威状态。单个 ShortRound 持有飞鸟高度、速度、升降、航线、命中记录、连击和结算。宿主管理时钟、音频、暂停与重开，无网络、持久化、导出和日志。
2. 输入输出。360×420 画布，按住升空，松手滑翔。tick 接受秒数并按过环时刻拆分积分。环心抵达飞鸟横坐标时，高度差不超过 44 像素算命中。每环 100 分，每多连一环加 20 分，漏环清连击。十环后至少七环胜。状态提供目标、剩余和连击。原创日落云岛、护目镜飞鸟与金环，16 拍旋律及穿环、漏环、终局短音均走宿主。
3. 联动文件。只新增 `lib/short-games/cloudrush-runner.ts`、`tests/short-cloudrush-runner.test.mjs` 和本规格。默认导出 ShortDefinition，宿主注册由主控完成。
4. 旧逻辑。短局跳过原跑酷场景、账号、存档和独立音源的初始化。原版入口、旧档、服务端与导入规则均保留，本分项无旧文件删除。
5. 验收。AC1 指针和键盘各通关一次，连击计分可复算。AC2 全程按住会失败，漏环后可恢复，终局冻结，重开分数归零。AC3 取消和越界释放恢复滑翔，低帧率不跳过判定，重绘无副作用，减少动态不改规则。
6. 失败分支。开局前等待有效操作，越界按下及未知键忽略。手势取消立即解除升力，上下边界限高并允许立即回飞。暂停期间宿主冻结时钟。静音或无网络不影响通关，重开不继承方向或连击。

## 任务与验收记录

- [x] T104.1 复核工作树、Spec Kit、两轮链路，确定规则与边界。
- [x] T104.2 实现 US1、US2 的规则与画面。
- [x] T104.3 运行 AC1–3 的 Node 专项和 UTF-8 复读。
- [ ] T104.4 主控联调桌面、触屏、暂停、失焦、静音、重试、退出和旧档，真机听感与用户验收另计。

### 分项实测 · 2026-12-12 北京时间 11:33

Windows，Node v22.14.0，`node --experimental-strip-types --test tests/short-cloudrush-runner.test.mjs` 6/6 通过。输入 10 次按住与松手，每次周期 1.6 秒，依次按住 1020、560、580、1200、1020、350、1080、370、1020、1160 毫秒。在随机值固定为 0、0.5、0.999 的三条航线上均命中 10 环得 1900 分。上下键按 10 毫秒步进、开启减少动态时同样通关。命中 7 环取胜、6 环失败，整局按住 0 环。覆盖空格切换、漏环断连后恢复、取消和越界松手、长帧结算、重开与终局冻结。模拟 Canvas 检查重复绘制不改变状态，视觉与真实音频待主控联调。

使用主工作区已安装的编译器只读执行 `node G:/AI_projects/1124/node_modules/typescript/bin/tsc --noEmit --skipLibCheck --strict --target es2017 --module esnext --moduleResolution bundler lib/short-games/cloudrush-runner.ts`，退出 0。全仓检查、构建、部署与用户验收未在本分项运行。

### 本组复核 · 2026-12-12 北京时间 11:35

专项 6/6。复核首帧和首环穿越，飞鸟位于前后半环之间，命中后环变青并显示 +100。白字与主色对比度为 8.35∶1。[联合验证记录](short-jlu-campus.md)含本款的定向类型检查、ESLint 和离屏 Canvas 检查。
