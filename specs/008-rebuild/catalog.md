# 008 / 03 三空间与游戏大厅

## 目标与权威数据

用户能按用途找到模块，能在点击游戏之前知道将玩什么。空间、归档状态、原版路径及收藏 ID 来自 lib/hub/catalog.ts。原版能力读 game-catalog.ts。短局名称、玩法由 lib/short-games/registry.ts 提供。app/page.tsx 持有主题、打开状态、历史和收藏，短局状态留在当前对局。日历、灯港、潮汐剧场走既有空间操作。

## 输入输出

大厅从 game.id 查短局。查看玩法 → 点卡片打开短局 → 可选进入原版。无短局的合集直接打开原入口。搜索和命令面板按需向 matchesPurpose、launchpadEntries 传只读的 ID 到 title、instruction 映射，返回原模块。URL、收藏、分享、服务端目录、版本校验和存档键保持原值。

## 入口核对

逐项检查 18 个入口。/apps 下各项指向 public/apps/<id>/index.html，小说工作室指向 canvas.html。/m 下各项指向 app/m/<id>/page.tsx，归档 AI 研发协作使用 [[...path]]/route.ts。

| 空间 | /m | /apps |
| --- | --- | --- |
| 个人管理 | wandeng-evening | roommate-housekeeper（归档） |
| 技术作品集 | evopm-workbench、zhiliu-radar、zhizheng-research、ai-dev-collaboration-workbench（归档） | novel-studio、agent-architecture-journey、aipm-studio-dk（归档） |
| 游戏与 Demo | moonlit-immortal-chronicle、yunque-sanguo | jlu-campus、xilizhuang-koutou、cloudrush-runner、starfall-creature-isles、pocket-arcade-ten、yourwar-battle-forge、mistbound-letters |

## 影响文件与旧逻辑

- components/GameHall.tsx、GameHall.module.css 去掉固定续玩承诺、按非多人推断云存档和短局上显示原版操作的逻辑。筛选文案标明原版。
- lib/hub/launchpad.ts、components/HubCommandPalette.tsx、components/HubLaunchpad.tsx（主控接线）从短局注册表扩展检索。tests/hub-launchpad.test.mjs 用输入数据验证，避免 Node 加载图形模块。

## 验收清单

- [x] AC1 空查询仍合并大厅，别称「星宇同行」、短局名称和操作能定位对应模块，收藏及空间过滤生效。
- [ ] AC2 各短局卡片显示玩法，可直接打开。分享、收藏、切原版保留。原版多人和云存档各按真实能力筛选，短局不承诺续玩。星屿验证完成，其余短局待合并验证。
- [x] AC3 星屿卡片在桌面、模拟手机上文字和按钮没有裁切，键盘和触屏可以启动。

## 失败分支

空白查询保持原始目录，归档仍在历史入口。未注册短局显示原版信息。空收藏可回到全部。加载期间沿用 disabled。网络和存档冲突沿用原版处理，短局退出会丢失本局进度。

## 验证记录（2026-12-12 北京时间 11:33–11:37）

- Spec Kit 0.10.2，check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 定位到 specs/008-rebuild，发现 tasks.md。按注册表检查 18 个本地文件或路由处理器，均存在。未逐项启动 18 个应用。
- node --experimental-strip-types --test tests/hub-launchpad.test.mjs 首跑新增「我想玩星宇 同行」断言失败，接入检索后 5/5 通过。pnpm exec eslint lib/hub/launchpad.ts components/GameHall.tsx components/HubCommandPalette.tsx tests/hub-launchpad.test.mjs 成功，保留两个既有 img 警告。git diff --check 无空白错误。
- 本地 5173，Playwright 驱动 Chrome。初次在首屏可用前按键筛选未生效，等待启动按钮可用后复测。经典 1280×900 搜「星宇同行」按回车启动，1366×800 通过 Ctrl+K 搜「沿同类」按回车启动。经典 375×812、夜航和暖居 390×844、轨道 360×800 触屏模拟点星屿卡片。上述各场景原版多人 1、原版云存档 8、全部 9，文档未横向溢出，查看截图确认玩法可读，启动后均显示「进入原版」。
- 暖居移动模拟额外验证访客收藏筛选只见星屿，模拟剪贴板收到带 style=cozy 与 app=starfall-creature-isles 的链接，进入原版后显示 /apps/starfall-creature-isles/index.html 的 iframe。未验证真实剪贴板、云端持久化、跨用户多人联机、真机或用户验收。
- 11:37 增量调整让筛选按钮随启动按钮同步禁用。经典 1366×800 键盘及暖居 390×844 触屏模拟复测，筛选按钮可用后原版多人、原版云存档、全部数量依次为 1、8、9，均可启动星屿。GameHall.tsx 的 ESLint 结果保留两项图片警告，无错误。
