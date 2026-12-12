# T102 · 吉大校园 · 骑行送书

2026-12-12 · [AC06](spec.md) · [主站计划](plan.md) · [FR-02、FR-03](short-games.md)。分支 `codex/v6-rounds-a`。依照仓库 spec、plan、tasks、checklist 模板拆分。

## US1 · P1 打开就能送出三本书

玩家在像素校园里点相邻路口，骑车绕开路障，按书单依次送达日新楼、图书馆和教学楼。三站共用 20 步，余步计入成绩。简化街区用于解谜，不作为实地导航。

## 接口和计划

1. **权威状态**。首轮核查 `lib/hub/catalog.ts`、`app/page.tsx`、`types.ts`、星屿样例。主站选择模块，宿主持有暂停、声音与时钟，单个 ShortRound 保管街区、车位、书单进度、余步和成绩，重开创建新局。
2. **输入输出**。360×420 画布上点正交相邻路口，或按方向键前进一格。随机源决定街区镜像和后两站次序。输出当前目的地、计步、得分、胜负和宿主音符。原创像素自行车、校园楼群、路障及 16 拍旋律。减弱动态取消位移补间。绘制不推进游戏。
3. **文件**。本规格、`lib/short-games/jlu-campus.ts` 和 `tests/short-jlu-campus.test.mjs`。入口接入和原版切换由主控负责。
4. **替换范围**。第二轮核查校园 network.js 的会话恢复、多人路由、state-route.ts、校园联机与备份测试。主控移除进短局自动加载原版的路径。保留原版 iframe、多人 API、会话和存档边界。短局无请求、存储、导入导出或日志，无需迁移。
5. **验收**。AC1 每种布局可用真实点击及方向键逐站送达，顺序正确才计分，最后一步送达优先胜利。AC2 超步失败，结算冻结，重开清零。AC3 路障与越界不扣步，重复绘制不影响状态。AC4 由主控在桌面、手机检查首帧、触摸、失焦、静音、重开、退出与原版联机。
6. **失败分支**。点到斜向、远处或画布外不前进，取消和松手不触发第二次移动。点到路障提示绕行，误入其他站消耗正常路程，不交书。无网、静音可玩。Windows 按 UTF-8 读回。

## 任务与验证记录

- [x] J01 运行 `specify --version` 得到 0.10.2，执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks` 返回 008-rebuild 和 tasks.md，核对宪章、模板、主链与旁路。
- [x] J02 [US1] 实现规则、像素场景和配乐。点相邻路口或道路箭头均可前进。每站得 100 分，三站全部送达后每余一步加 10 分。
- [x] J03 [US1] 运行专项 Node 测试，记录 AC1–3 结果。
- [ ] J04 [US1] 主控集成验证 AC4。真机、用户体验、全仓构建和部署另记。

2026-12-12 11:33 北京时间，`node --experimental-strip-types --test tests/short-jlu-campus.test.mjs` 通过 6/6。两种镜像和两种书单共四种组合，逐一用点按与键盘在 16 步送完，得 340 分。另覆盖第 20 步判胜、误送、超步失败、重开、终局冻结、取消、斜向与远距输入、路障及首帧模拟绘制。审查发现箭头跨格，已扩大当前格内箭头热区，覆盖四向距车心 20、32、44 像素的点击。楼宇在车位上让开，向下指向楼宇的箭头移至门口。模拟 Canvas 检查绘制副作用，浏览器视觉、触摸和听感留待集成。

### 本组复核 · 2026-12-12 北京时间 11:35

送达后签收图标改为像素勾，避免字体缺字。复核车位让开楼宇、箭头和签收后的画面。专项 6/6。白字与主色对比度为 7.96∶1。

四款共用的组内检查于 11:35 在 Windows、Node 22.14.0 下进行。

- `node --experimental-strip-types --test --test-concurrency=1 tests/short-jlu-campus.test.mjs tests/short-xilizhuang-koutou.test.mjs tests/short-cloudrush-runner.test.mjs tests/short-yourwar-battle-forge.test.mjs` 通过 20/20。
- `tsc --noEmit --pretty false --strict --target es2017 --lib dom,dom.iterable,esnext --skipLibCheck --module esnext --moduleResolution bundler --isolatedModules` 指定四个新增 TS，退出 0。通过 ESLint Node API 加载仓库配置检查这四个 TS 及四个测试，0 项错误、0 项警告。React 检测插件另提示独立工作树未安装 React，按最新版本处理。本组只读复用已有 node_modules。
- 临时 Node 进程用 @napi-rs/canvas 1.0.11 离屏绘制 360×420，sans-serif 映射微软雅黑。各款常规及减少动态模式各绘制 17 帧，覆盖混合指针和键盘输入。核对单一默认导出、旋律长度和音高，绘制前后得分、状态、结果、随机序列及发音次数一致。抽帧查看构图。上述检查未覆盖主站浏览器、真实触屏或听感。
