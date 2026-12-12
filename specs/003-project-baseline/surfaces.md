# 003 · 入口与运行表面

清单按 `git ls-tree -r b169cf4` 和 [应用注册表](../../lib/hub/catalog.ts) 核对。仓库的应用路由、数据库和静态文件分开计数。

## 注册应用与实际入口

| 应用 | 入口 | 原始交接 | 本版契约 |
| --- | --- | --- | --- |
| SpecKit 研发工作台 | [`/m/evopm-workbench`](../../app/m/evopm-workbench/page.tsx) | [evopm-workbench](../../docs/spec-plan-task/modules/evopm-workbench.md) | [工作台与归档](contracts/workbenches.md) |
| AI 小说工坊 | [`/apps/novel-studio/canvas.html`](../../public/apps/novel-studio/canvas.html) | [novel-studio](../../docs/spec-plan-task/modules/novel-studio.md) | [工作台与归档](contracts/workbenches.md) |
| 知流 | [`/m/zhiliu-radar`](../../app/m/zhiliu-radar/page.tsx) | [zhiliu-radar](../../docs/spec-plan-task/modules/zhiliu-radar.md) | [工作台与归档](contracts/workbenches.md) |
| 知证 | [`/m/zhizheng-research`](../../app/m/zhizheng-research/page.tsx) | [zhizheng-research](../../docs/spec-plan-task/modules/zhizheng-research.md) | [工作台与归档](contracts/workbenches.md) |
| Agent 架构实验室 | [`/apps/agent-architecture-journey/index.html`](../../public/apps/agent-architecture-journey/index.html) | [agent-architecture-journey](../../docs/spec-plan-task/modules/agent-architecture-journey.md) | [工作台与归档](contracts/workbenches.md) |
| 晚灯 | [`/m/wandeng-evening`](../../app/m/wandeng-evening/page.tsx) | [wandeng-evening](../../docs/spec-plan-task/modules/wandeng-evening.md) | [工作台与归档](contracts/workbenches.md) |
| 吉大校园漫游 | [`/apps/jlu-campus/index.html`](../../public/apps/jlu-campus/index.html) | [jlu-campus](../../docs/spec-plan-task/modules/jlu-campus.md) | [游戏](contracts/games.md) |
| 逐风奇旅 | [`/apps/cloudrush-runner/index.html`](../../public/apps/cloudrush-runner/index.html) | [cloudrush-runner](../../docs/spec-plan-task/modules/cloudrush-runner.md) | [游戏](contracts/games.md) |
| 星屿同行 | [`/apps/starfall-creature-isles/index.html`](../../public/apps/starfall-creature-isles/index.html) | [starfall-creature-isles](../../docs/spec-plan-task/modules/starfall-creature-isles.md) | [游戏](contracts/games.md) |
| 口袋游乐场 | [`/apps/pocket-arcade-ten/index.html`](../../public/apps/pocket-arcade-ten/index.html) | [pocket-arcade-ten](../../docs/spec-plan-task/modules/pocket-arcade-ten.md) | [游戏](contracts/games.md) |
| YourWar | [`/apps/yourwar-battle-forge/index.html`](../../public/apps/yourwar-battle-forge/index.html) | [yourwar-battle-forge](../../docs/spec-plan-task/modules/yourwar-battle-forge.md) | [游戏](contracts/games.md) |
| 雾海来信 | [`/apps/mistbound-letters/index.html`](../../public/apps/mistbound-letters/index.html) | [mistbound-letters](../../docs/spec-plan-task/modules/mistbound-letters.md) | [游戏](contracts/games.md) |
| 月下问仙录 | [`/m/moonlit-immortal-chronicle`](../../app/m/moonlit-immortal-chronicle/page.tsx) | [moonlit-immortal-chronicle](../../docs/spec-plan-task/modules/moonlit-immortal-chronicle.md) | [游戏](contracts/games.md) |
| 云阙三国 | [`/m/yunque-sanguo`](../../app/m/yunque-sanguo/page.tsx) | [yunque-sanguo](../../docs/spec-plan-task/modules/yunque-sanguo.md) | [游戏](contracts/games.md) |
| 同住（归档） | [`/apps/roommate-housekeeper/index.html`](../../public/apps/roommate-housekeeper/index.html) | [roommate-housekeeper](../../docs/spec-plan-task/modules/roommate-housekeeper.md) | [工作台与归档](contracts/workbenches.md) |
| AI PM Studio（归档） | [`/apps/aipm-studio-dk/index.html`](../../public/apps/aipm-studio-dk/index.html) | [aipm-studio-dk](../../docs/spec-plan-task/modules/aipm-studio-dk.md) | [工作台与归档](contracts/workbenches.md) |
| AI 研发协作（归档） | [`/m/ai-dev-collaboration-workbench`](../../app/m/ai-dev-collaboration-workbench/%5B%5B...path%5D%5D/route.ts) | [ai-dev-collaboration-workbench](../../docs/spec-plan-task/modules/ai-dev-collaboration-workbench.md) | [工作台与归档](contracts/workbenches.md) |

7 项通过 `/m/` 打开，10 项直达静态入口。目录中的校园多人及共享存档分别由不同边界处理。

## 顶层 App Router

9 个页面、48 个 API 文件和 2 个其他处理器。通配符表示由单个路由分发的请求族。方法栏列出显式导出，省略框架自动响应的方法。

| 页面或处理器 | 方法 | 契约 |
| --- | --- | --- |
| [`app/api/campus/[...path]/route.ts`](../../app/api/campus/%5B...path%5D/route.ts) | DELETE、GET、PATCH、POST | [游戏](contracts/games.md) |
| [`app/api/games/[gameId]/state/route.ts`](../../app/api/games/%5BgameId%5D/state/route.ts) | GET、PUT | [游戏](contracts/games.md) |
| [`app/api/games/jlu-campus/[...path]/route.ts`](../../app/api/games/jlu-campus/%5B...path%5D/route.ts) | DELETE、GET、PATCH、POST | [游戏](contracts/games.md) |
| [`app/api/games/route.ts`](../../app/api/games/route.ts) | GET | [游戏](contracts/games.md) |
| [`app/api/hub/admin-import/route.ts`](../../app/api/hub/admin-import/route.ts) | DELETE、GET、HEAD、OPTIONS、PATCH、POST、PUT | [平台](contracts/platform.md) |
| [`app/api/hub/calendar/route.ts`](../../app/api/hub/calendar/route.ts) | PATCH | [平台](contracts/platform.md) |
| [`app/api/hub/export/route.ts`](../../app/api/hub/export/route.ts) | GET | [平台](contracts/platform.md) |
| [`app/api/hub/feedback/[...path]/route.ts`](../../app/api/hub/feedback/%5B...path%5D/route.ts) | DELETE、GET、OPTIONS、PATCH、POST、PUT | [平台](contracts/platform.md) |
| [`app/api/hub/feedback/route.ts`](../../app/api/hub/feedback/route.ts) | DELETE、GET、OPTIONS、PATCH、POST、PUT | [平台](contracts/platform.md) |
| [`app/api/hub/files/[id]/route.ts`](../../app/api/hub/files/%5Bid%5D/route.ts) | DELETE、GET | [平台](contracts/platform.md) |
| [`app/api/hub/files/route.ts`](../../app/api/hub/files/route.ts) | GET、POST | [平台](contracts/platform.md) |
| [`app/api/hub/health/route.ts`](../../app/api/hub/health/route.ts) | GET | [平台](contracts/platform.md) |
| [`app/api/hub/import/route.ts`](../../app/api/hub/import/route.ts) | POST | [平台](contracts/platform.md) |
| [`app/api/hub/session/route.ts`](../../app/api/hub/session/route.ts) | GET | [平台](contracts/platform.md) |
| [`app/api/hub/state/[moduleId]/route.ts`](../../app/api/hub/state/%5BmoduleId%5D/route.ts) | GET、PUT | [平台](contracts/platform.md) |
| [`app/api/m/ai-dev-collaboration-workbench/[...path]/route.ts`](../../app/api/m/ai-dev-collaboration-workbench/%5B...path%5D/route.ts) | DELETE、GET、HEAD、OPTIONS、PATCH、POST、PUT | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/evopm-workbench/workbench/route.ts`](../../app/api/m/evopm-workbench/workbench/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/analyze/route.ts`](../../app/api/m/novel-studio/analyze/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/auto-preview/route.ts`](../../app/api/m/novel-studio/auto-preview/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/auto-run/route.ts`](../../app/api/m/novel-studio/auto-run/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/canon/route.ts`](../../app/api/m/novel-studio/canon/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/context/route.ts`](../../app/api/m/novel-studio/context/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/cover/route.ts`](../../app/api/m/novel-studio/cover/route.ts) | GET、POST、PUT | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/draft/route.ts`](../../app/api/m/novel-studio/draft/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/generate/route.ts`](../../app/api/m/novel-studio/generate/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/guarded-approval/route.ts`](../../app/api/m/novel-studio/guarded-approval/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/guarded-change/route.ts`](../../app/api/m/novel-studio/guarded-change/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/migrate-storage/route.ts`](../../app/api/m/novel-studio/migrate-storage/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/model-connection/route.ts`](../../app/api/m/novel-studio/model-connection/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/model-preference/route.ts`](../../app/api/m/novel-studio/model-preference/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/model-status/route.ts`](../../app/api/m/novel-studio/model-status/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/models/route.ts`](../../app/api/m/novel-studio/models/route.ts) | GET | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/plan-preview/route.ts`](../../app/api/m/novel-studio/plan-preview/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/plan/route.ts`](../../app/api/m/novel-studio/plan/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/restore-copy/route.ts`](../../app/api/m/novel-studio/restore-copy/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/retcon/route.ts`](../../app/api/m/novel-studio/retcon/route.ts) | GET | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/review/route.ts`](../../app/api/m/novel-studio/review/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/novel-studio/temporal/route.ts`](../../app/api/m/novel-studio/temporal/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/roommate-housekeeper/[...path]/route.ts`](../../app/api/m/roommate-housekeeper/%5B...path%5D/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/wandeng-evening/action/route.ts`](../../app/api/m/wandeng-evening/action/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/wandeng-evening/chat/route.ts`](../../app/api/m/wandeng-evening/chat/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/wandeng-evening/state/route.ts`](../../app/api/m/wandeng-evening/state/route.ts) | GET | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhiliu-radar/radar/route.ts`](../../app/api/m/zhiliu-radar/radar/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhiliu-radar/service/route.ts`](../../app/api/m/zhiliu-radar/service/route.ts) | POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhizheng-research/ai/route.ts`](../../app/api/m/zhizheng-research/ai/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhizheng-research/files/route.ts`](../../app/api/m/zhizheng-research/files/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhizheng-research/search/route.ts`](../../app/api/m/zhizheng-research/search/route.ts) | GET | [工作台与归档](contracts/workbenches.md) |
| [`app/api/m/zhizheng-research/workspace/route.ts`](../../app/api/m/zhizheng-research/workspace/route.ts) | GET、POST | [工作台与归档](contracts/workbenches.md) |
| [`app/auth/workspace/route.ts`](../../app/auth/workspace/route.ts) | GET、POST | [平台](contracts/platform.md) |
| [`app/feedback/page.tsx`](../../app/feedback/page.tsx) | 页面 | [平台](contracts/platform.md) |
| [`app/feedback/review/page.tsx`](../../app/feedback/review/page.tsx) | 页面 | [平台](contracts/platform.md) |
| [`app/m/ai-dev-collaboration-workbench/[[...path]]/route.ts`](../../app/m/ai-dev-collaboration-workbench/%5B%5B...path%5D%5D/route.ts) | DELETE、GET、HEAD、OPTIONS、PATCH、POST、PUT | [工作台与归档](contracts/workbenches.md) |
| [`app/m/evopm-workbench/page.tsx`](../../app/m/evopm-workbench/page.tsx) | 页面 | [工作台与归档](contracts/workbenches.md) |
| [`app/m/moonlit-immortal-chronicle/page.tsx`](../../app/m/moonlit-immortal-chronicle/page.tsx) | 页面 | [游戏](contracts/games.md) |
| [`app/m/wandeng-evening/page.tsx`](../../app/m/wandeng-evening/page.tsx) | 页面 | [工作台与归档](contracts/workbenches.md) |
| [`app/m/yunque-sanguo/page.tsx`](../../app/m/yunque-sanguo/page.tsx) | 页面 | [游戏](contracts/games.md) |
| [`app/m/zhiliu-radar/page.tsx`](../../app/m/zhiliu-radar/page.tsx) | 页面 | [工作台与归档](contracts/workbenches.md) |
| [`app/m/zhizheng-research/page.tsx`](../../app/m/zhizheng-research/page.tsx) | 页面 | [工作台与归档](contracts/workbenches.md) |
| [`app/page.tsx`](../../app/page.tsx) | 页面 | [平台](contracts/platform.md) |

[Worker 分发](../../worker/index.ts)、[Next 路由设置](../../next.config.ts)和[请求代理](../../proxy.ts)与上表共同决定部署端入口。教学用 [D1 示例](../../examples/d1/app/api/notes/route.ts) 独立于顶层应用。

## 原生模块、静态程序与数据库

| 所属契约 | 源码目录 |
| --- | --- |
| [工作台与归档](contracts/workbenches.md) | [`modules/ai-dev-collaboration-workbench`](../../modules/ai-dev-collaboration-workbench)、[`modules/evopm-workbench`](../../modules/evopm-workbench)、[`modules/novel-ai`](../../modules/novel-ai)、[`modules/novel-approval`](../../modules/novel-approval)、[`modules/novel-cover`](../../modules/novel-cover)、[`modules/novel-orchestration`](../../modules/novel-orchestration)、[`modules/novel-retcon`](../../modules/novel-retcon)、[`modules/novel-studio`](../../modules/novel-studio)、[`modules/roommate-housekeeper`](../../modules/roommate-housekeeper)、[`modules/wandeng-evening`](../../modules/wandeng-evening)、[`modules/zhiliu-radar`](../../modules/zhiliu-radar)、[`modules/zhizheng-research`](../../modules/zhizheng-research) |
| [游戏](contracts/games.md) | [`modules/mistbound-letters`](../../modules/mistbound-letters)、[`modules/moonlit-immortal-chronicle`](../../modules/moonlit-immortal-chronicle)、[`modules/yourwar-battle-forge`](../../modules/yourwar-battle-forge)、[`modules/yunque-sanguo`](../../modules/yunque-sanguo) |

[静态应用目录](../../public/apps)下 12 个子目录，包含可直接启动的游戏、嵌入的编辑器、课程页面和兼容入口。目录数与注册应用数各自描述不同的入口。

[`public/apps/agent-architecture-journey`](../../public/apps/agent-architecture-journey)、[`public/apps/ai-dev-collaboration-workbench`](../../public/apps/ai-dev-collaboration-workbench)、[`public/apps/aipm-studio-dk`](../../public/apps/aipm-studio-dk)、[`public/apps/cloudrush-runner`](../../public/apps/cloudrush-runner)、[`public/apps/jlu-campus`](../../public/apps/jlu-campus)、[`public/apps/mistbound-letters`](../../public/apps/mistbound-letters)、[`public/apps/moonlit-immortal-chronicle`](../../public/apps/moonlit-immortal-chronicle)、[`public/apps/novel-studio`](../../public/apps/novel-studio)、[`public/apps/pocket-arcade-ten`](../../public/apps/pocket-arcade-ten)、[`public/apps/roommate-housekeeper`](../../public/apps/roommate-housekeeper)、[`public/apps/starfall-creature-isles`](../../public/apps/starfall-creature-isles)、[`public/apps/yourwar-battle-forge`](../../public/apps/yourwar-battle-forge)。

数据库迁移共 9 个 SQL 文件。表的实际访问边界、导入和跨平台迁移见[平台](contracts/platform.md)。

[`drizzle/0000_sad_lucky_pierre.sql`](../../drizzle/0000_sad_lucky_pierre.sql)、[`drizzle/0001_keen_blazing_skull.sql`](../../drizzle/0001_keen_blazing_skull.sql)、[`drizzle/0002_stale_morph.sql`](../../drizzle/0002_stale_morph.sql)、[`drizzle/0003_white_silver_sable.sql`](../../drizzle/0003_white_silver_sable.sql)、[`drizzle/0004_mean_wrecking_crew.sql`](../../drizzle/0004_mean_wrecking_crew.sql)、[`drizzle/0005_useful_salo.sql`](../../drizzle/0005_useful_salo.sql)、[`drizzle/0006_glorious_karen_page.sql`](../../drizzle/0006_glorious_karen_page.sql)、[`drizzle/0007_needy_the_professor.sql`](../../drizzle/0007_needy_the_professor.sql)、[`drizzle/0008_wonderful_wendell_vaughn.sql`](../../drizzle/0008_wonderful_wendell_vaughn.sql)。
