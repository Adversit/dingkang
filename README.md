<div align="center">

# 丁康的工作空间

[个人管理](https://dingkang.vercel.app/?space=personal) · [技术作品集](https://dingkang.vercel.app/?space=portfolio) · [游戏与 Demo](https://dingkang.vercel.app/?space=play)

[经典工作台](https://dingkang.vercel.app/?style=classic) · [夜航实验室](https://dingkang.vercel.app/?style=night-harbor) · [灵感轨道](https://dingkang.vercel.app/?style=kinetic) · [暖居小镇](https://dingkang.vercel.app/?style=cozy)

[部署与访问](#部署与访问) · [应用目录](#应用目录) · [架构](#一处修改四种外观共同生效) · [本地运行](#本地运行) · [开发与验收](specs/011-workspace-live/tasks.md)

</div>

| [行唐飞行](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=kite) | [风过行唐](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=kite) | [枣礼样册](https://dingkang.vercel.app/samples/shanli.html) | [会面邀请](https://dingkang.vercel.app/?space=personal#workspace-calendar) |
|---|---|---|---|
| [![行唐飞行](docs/screenshots/v9/kite.jpg)](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=kite) | [![风过行唐](docs/screenshots/v9/song.jpg)](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=kite) | [![枣礼样册](docs/screenshots/v9/gift.jpg)](https://dingkang.vercel.app/samples/shanli.html) | [![会面邀请](docs/screenshots/v9/meet.jpg)](https://dingkang.vercel.app/?space=personal#workspace-calendar) |
| 单人或两人同屏穿过 20 个风圈。 | 点「先试一曲」，改音高，存下配乐。 | 拖动看四层结构，换纸色，下载离线样册。 | 从日历找空档，给对方一张可选时间的邀请卡。 |

**[看 24 秒的《行唐三景》](https://dingkang.vercel.app/samples/xingtang.html)**，随时切到纸鸢、枣礼或乡路，进入相应的游戏和创作工具。

**从西李庄村到口头镇。** 在[全程三维沙盘](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox)选一站，或跟着[沿路飞览](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=flight)收集三张风景照。玩[蓝印对花](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=indigo)得到的纹样可以印上[立体礼盒](https://dingkang.vercel.app/?space=play&film=gift#motion-studio)，导出模型和短片。飞完纸鸢后点「听这次飞行」，两只纸鸢走过的航道会变成两条旋律。支持视频编码的设备可以直接导出带配乐的 8 秒竖屏 MP4。

**给自己用。** 在工作台输入「我想查论文」并回车，打开知证。用[日历](https://dingkang.vercel.app/?space=personal#workspace-calendar)排跨天值班，用[晚灯](https://dingkang.vercel.app/?app=wandeng-evening)伴读，留一张摘句书签。邀请示例使用虚构时段，选择时间后由收件人自行发送回复。

| [潮汐灯港](https://dingkang.vercel.app/?space=play&demo=lantern) | [潮汐剧场](https://dingkang.vercel.app/?space=play&demo=tide) |
|---|---|
| 单手旋转岛屿，让水道连通灯塔。三片海域、30 关和每日一题，支持撤销、最短解提示和本机续关。 | 用 Three.js 控制灯塔、潮水、帆船和日照。可手动调整时刻、镜头，下载有声短片或循环 GIF。 |
| [小游戏打包和广告条件](specs/007-three-spaces/platform.md) | [案例与渲染方法](specs/007-three-spaces/showcase.md) |

**源码与演示截图公开。** 工作台的个人存档、偏好和附件按登录账号授权访问，真实数据与服务凭据保存在所属部署平台。

## 部署与访问

| 环境 | 发布来源 | 前端 | 后端 |
|---|---|---|---|
| Vercel 生产 | 合并或推送到 `main` 后自动部署到 Production | [正式站](https://dingkang.vercel.app) | [API 健康检查](https://dingkang.vercel.app/api/campus/health) · [生产 Supabase](https://supabase.com/dashboard/project/byrvthkuvebtvsedmzdh) |
| Vercel 测试 | 推送到 `codex/vercel-preview` 或其他功能分支后自动部署到 Preview | [测试分支预览](https://dingkang-git-codex-vercel-preview-dingzikangs-projects.vercel.app)，需要 Vercel 项目访问权限 | [API 健康检查](https://dingkang-git-codex-vercel-preview-dingzikangs-projects.vercel.app/api/campus/health) · [测试 Supabase](https://supabase.com/dashboard/project/fhwqjjeaqwajbipdifrg) |
| ChatGPT Sites | 在项目「丁康的工作空间」执行 [Sites 发布流程](#chatgpt-sites-发布) | [自定义域名](https://www.dingkangopen.xyz) · [平台域名](https://dingkang-hub.dingikang.chatgpt.site) | [API 健康检查](https://www.dingkangopen.xyz/api/campus/health) · Cloudflare Worker、D1 `DB` 和 R2 `BUCKET` |

Vercel 的页面和 Next.js API 使用同一域名，API 路径以 `/api/` 开头。构建状态、提交和构建日志在 [Vercel Deployments](https://vercel.com/dingzikangs-projects/dingkang/deployments) 查看，运行时请求在 [Vercel Logs](https://vercel.com/dingzikangs-projects/dingkang/logs) 查看。数据库、认证和附件到表中对应的 Supabase 项目查看。

Vercel 使用 Supabase 验证账号，已有会话可直接回到原页面。第三方 ChatGPT 登录需先获批网站客户端并配置可信回调，见[账号与回跳说明](specs/007-three-spaces/auth.md)。数据库结构迁移在对应 Supabase 环境单独执行。

ChatGPT Sites 的 Worker 日志和 D1 数据按站点项目查看。Sites 版使用 ChatGPT 登录和该站点的 D1/R2，Vercel 的生产库和测试库各自管理账号、业务数据及附件。

## 四种外观，同一份工作空间

| [经典工作台](https://dingkang.vercel.app/?style=classic) | [夜航实验室](https://dingkang.vercel.app/?style=night-harbor) |
|---|---|
| [![经典工作台桌面版](docs/screenshots/v9/classic.jpg)](https://dingkang.vercel.app/?style=classic) | [![夜航实验室桌面版](docs/screenshots/v9/night-harbor.jpg)](https://dingkang.vercel.app/?style=night-harbor) |
| 从侧栏切换空间，项目列表旁可直接开始 25 分钟专注。 | 在海湾灯塔前进入剧场，沿下方项目卡片查看技术原理。 |

| [灵感轨道](https://dingkang.vercel.app/?style=kinetic) | [暖居小镇](https://dingkang.vercel.app/?style=cozy) |
|---|---|
| [![灵感轨道桌面版](docs/screenshots/v9/kinetic.jpg)](https://dingkang.vercel.app/?style=kinetic) | [![暖居小镇桌面版](docs/screenshots/v9/cozy.jpg)](https://dingkang.vercel.app/?style=cozy) |
| 切换 2D 和 3D。左右拖动转台，点击模型进入工具。 | 点亮海岛，选择建筑，在房间里点物件打开应用。 |

移动端预览（390 × 844）　[经典工作台](docs/screenshots/v9/mobile-classic.jpg) · [夜航实验室](docs/screenshots/v9/mobile-night-harbor.jpg) · [灵感轨道](docs/screenshots/v9/mobile-kinetic.jpg) · [暖居小镇](docs/screenshots/v9/mobile-cozy.jpg)。图片来自正式站未登录窗口，桌面视口为 1440 × 900，手机为浏览器触屏模拟。

在顶栏切换外观，已打开的应用保持挂载。按 **Ctrl/Cmd + K** 或 **/** 可以搜索工具、游戏与历史归档。暖居小镇的海岛采用固定视角美术和 WebGL 局部动态，水面、薄云和灯光会随游览变化。环境音由用户开启，离开场景或切到后台会暂停。无 WebGL 时可用清单打开应用。

## 把应用，安放进房间里

[![冒险收藏室环境美术：墙画、玻璃花园、沙盘与邮船](public/assets/hub/cozy/rooms/games-v2.webp)](https://dingkang.vercel.app/?style=cozy)

上图为游戏中使用的室内环境美术；海岛与四种外观展示使用实际页面截图。选中轮廓、物件标签与动态效果请在站点中体验。

推开研习书屋的门，知流是窗边的星象仪，知证是桌上的研究手稿，Agent 架构实验室藏在墙上的架构图里。造物工坊可以开始研发或写作，日常小屋里有晚灯。进到冒险收藏室，旅行手册通往吉大校园，木箱里装着西李庄的纪念册。窄屏也能通过房间清单打开应用。

所有物件调用同一个应用打开流程，继续使用同一套账号、API 和存档。完整物件对应关系与控制说明见 [暖居小镇的海岛与房间](docs/cozy-base.md)。室内素材使用内置图像生成工具制作，后续美术沿用 [场景美术规范](docs/design/cozy-art-direction.md) 与 [实际生成提示词](docs/design/cozy-room-art-prompts.md)。

## 应用目录

| 分类 | 应用 | 用途 |
|---|---|---|
| 技术作品集 | [知流](https://dingkang.vercel.app/?app=zhiliu-radar) | 个人信息雷达：信源、报道、事件与阅读记录 |
| 技术作品集 | [知证](https://dingkang.vercel.app/?app=zhizheng-research) | 论文研究工作台：阅读、复刻、项目与知识整理 |
| 技术作品集 | [Agent 架构实验室](https://dingkang.vercel.app/?app=agent-architecture-journey) | 学习笔记、示例代码与架构实践 |
| 归档 | [AI PM Studio](https://dingkang.vercel.app/?app=aipm-studio-dk) | 产品构想、问题发现与验证 |
| 技术作品集 | [SpecKit 研发工作台](https://dingkang.vercel.app/?app=evopm-workbench) | 反馈分析、需求决策与产品演进 |
| 技术作品集 | [AI 小说工坊](https://dingkang.vercel.app/?app=novel-studio) | 章节、世界观设定、正文和创作画布 |
| 归档 | [AI 研发协作](https://dingkang.vercel.app/?app=ai-dev-collaboration-workbench) | 需求、执行、交付与验收，承接造物流程 |
| 个人管理 | [晚灯](https://dingkang.vercel.app/?app=wandeng-evening) | 数字陪伴、对话与轻复盘 |
| 归档 | [同住](https://dingkang.vercel.app/?app=roommate-housekeeper) | 合租账单、家务和共同日常；保留原演示家庭模式 |
| 游戏与 Demo | [西李庄到口头集](https://dingkang.vercel.app/?space=play&app=xilizhuang-koutou) | [三维地图](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox)、纸鸢与八款沿途游戏、八印纪念卡、[灯下投壶](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=touhu)和离线展台。地图取自公开地理数据和艺术布景，路线供游戏体验。 |
| 游戏与 Demo | [吉大校园漫游](https://dingkang.vercel.app/?app=jlu-campus) | 校园地图、多人同步与建设 |
| 归档 | [逐风奇旅](https://dingkang.vercel.app/?app=cloudrush-runner) | 跑者、坐骑与浮空岛 |
| 游戏与 Demo | [星屿大营救](https://dingkang.vercel.app/?app=starfall-creature-isles) | 连线和画圈救援 |
| 游戏与 Demo | [星海三章](https://dingkang.vercel.app/?app=pocket-arcade-ten) | 选航线、收星星、奏风铃 |
| 归档 | [YourWar](https://dingkang.vercel.app/?app=yourwar-battle-forge) | 自由布阵的战争沙盘 |
| 游戏与 Demo | [灯塔邮航](https://dingkang.vercel.app/?app=mistbound-letters) | 绕过礁石向灯塔送信 |
| 归档 | [月下问仙录](https://dingkang.vercel.app/?app=moonlit-immortal-chronicle) | 奇遇、宗门与文字修仙 |
| 归档 | [云阙三国](https://dingkang.vercel.app/?app=yunque-sanguo) | 武将招募、阵容与关卡 |

可单独分享的互动作品还有 [光蝶星云](https://dingkang.vercel.app/?space=play&demo=bloom)、[Astra 万花琴](https://dingkang.vercel.app/?space=play&demo=astra)、[音乐瓷](https://dingkang.vercel.app/?space=play&demo=porcelain) 和 [手摇八音盒](https://dingkang.vercel.app/?space=play&demo=music-box)。

应用目录的唯一数据源是 [`lib/hub/catalog.ts`](lib/hub/catalog.ts)。游戏货币、角色、关卡和业务项目保持模块独立，不做跨应用混合。

## 一处修改，四种外观共同生效

主题负责呈现，主站负责导航与操作，模块负责各自业务。新增应用、修复存档或调整导入流程，均在共享实现中完成，四种外观直接复用。

```mermaid
flowchart TB
    Views["经典 · 夜航 · 轨道 · 暖居"] --> Hub["共享主站：目录、账号、导航、偏好"]
    Hub --> Showcases["潮汐灯港 · 潮汐剧场"]
    Hub --> Modules["18 个同源模块（含归档）"]
    Modules --> Bridge["浏览器存档桥"]
    Modules --> Native["原生业务 API"]
    Bridge --> Shared["统一存档与文件 API"]
    Shared --> DB["Supabase PostgreSQL 或 Sites D1"]
    Native --> DB
    Shared --> Files["Supabase Storage 或 Sites R2"]
    Native --> Files
```

| 共享职责 | 代码入口 |
|---|---|
| 应用目录与分类 | [`lib/hub/catalog.ts`](lib/hub/catalog.ts) |
| 主题定义、URL 与场景接口 | [`lib/hub/theme.ts`](lib/hub/theme.ts) |
| 导航、收藏、导入与账号状态 | [`app/page.tsx`](app/page.tsx) |
| 主题场景、动态与统一目录 | [`components/SpatialBackdrop.tsx`](components/SpatialBackdrop.tsx) · [`lib/hub/kinetic-motion.ts`](lib/hub/kinetic-motion.ts) · [`app/hub-launchpad.css`](app/hub-launchpad.css) |
| 暖居场景、房间热点与局部动态 | [`components/`](components/) · [`lib/hub/cozy-scene.ts`](lib/hub/cozy-scene.ts) · [`lib/hub/cozy-room-art.ts`](lib/hub/cozy-room-art.ts) · [`lib/hub/cozy-atmosphere.ts`](lib/hub/cozy-atmosphere.ts) |
| 云存档桥与模块启动等待 | [`public/hub-storage.js`](public/hub-storage.js) · [`components/ModuleStorageGate.tsx`](components/ModuleStorageGate.tsx) |
| 保存状态、冲突与本机恢复副本 | [`components/HubStoragePanel.tsx`](components/HubStoragePanel.tsx) |
| 统一 API 与版本检查 | [`lib/hub/server.ts`](lib/hub/server.ts) · [`app/api/hub/`](app/api/hub/) |
| 模块业务实现与 API | [`modules/`](modules/) · [`app/api/m/`](app/api/m/) |

原生页面走 `/m/<module>`，静态应用走 `/apps/<module>`，业务 API 走 `/api/m/<module>`。主站使用同源 iframe 隔离样式、DOM 和模块实例；它们实际运行在统一站点中。

## 数据如何保存

ChatGPT Sites 版的 Worker 使用 D1 `DB` 和 R2 `BUCKET`。D1 的表前缀和账号字段负责隔离，R2 按用户与模块前缀保存数据中心文件和研究附件。Vercel 版在对应 Supabase 项目中使用 PostgreSQL 和私有 Storage。

- **账号归属**：服务端只接受部署平台验证的身份；浏览器提交的用户 ID 不能决定数据归属。
- **游戏与偏好**：保留原存档键和内容，通过统一桥同步到 `hub_states`。页面等待恢复完成后再启动。
- **写入冲突**：使用版本比较与交换，过期写入返回冲突；最近 20 个历史版本保留在 `hub_state_versions`。
- **离线与恢复**：显示实际保存状态，保留待同步内容。采用云端副本前先保存本机恢复副本；离开模块前等待待提交的存档。
- **业务记录**：研究项目、对话、产品工作区等继续由各模块原生 API 保存。
- **附件**：数据中心支持单文件最大 25 MiB，下载须验证归属；文件不以公开 HTML 页面执行。

数据中心的“导出存档”只包含当前账号的统一存档与偏好，**不包含原生业务数据库、附件或历史版本**。ChatGPT Sites 版的完整备份需要分别处理 D1 与 R2。旧域名浏览器存档需要先导出再导入，不能跨域自动读取；一个游戏通过迁移验收也不代表全部旧设备的存档已迁入。详见 [存储说明](docs/unification.md) 和 [迁移流程](docs/migration-2026-10-23.md)。

## 本地运行

技术栈：**React 19 · TypeScript · Next.js / Supabase · Vinext / Vite · Cloudflare Workers · D1 / Drizzle · R2 · Three.js**。

需要 Node.js **22.13.0 或更高版本**、Git，以及仓库固定的 **pnpm 11.25.0**。使用已提交的 `pnpm-lock.yaml`，不要另起一份依赖锁文件。

```sh
git clone https://github.com/Adversit/dingkang.git
cd dingkang
pnpm install --frozen-lockfile
pnpm run build
```

大体积静态资源随仓库保存在 `asset-pack/`：14 份不同资源还原到 15 个应用路径，共用素材复用同一套分片。`dev` 和 `build` 会离线校验、自动还原，不需要外部下载；也可运行 `pnpm assets:restore`。已有资源如被手动修改，还原会停止并保留修改。确认要更新资源时，运行 `pnpm assets:pack`，将新的 manifest 与分片一并提交；原始大文件保持忽略。`start` 直接使用已构建的 `dist`。

首次本地运行需初始化 D1。构建会生成 `dist/server/wrangler.json`；对全新的本地数据库执行：

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sad_lucky_pierre.sql
pnpm run dev
```

默认开发入口为 `http://localhost:5173`，以终端实际输出为准。干净检出使用 portable 执行配置；在本机回环开发环境，可通过 `/signin-with-chatgpt?return_to=/` 使用本地测试身份。托管环境的身份由平台提供，本地模拟不会进入生产构建。已应用的迁移不要重复执行；新表结构变更通过 `pnpm run db:generate` 生成后审查 SQL。

查看构建后的 Worker：

```sh
pnpm run start
```

该命令只启动本地预览，不会发布。AI 或外部服务功能需要各模块对应的服务端环境配置；仓库不自带密钥，合并站点也不会自动启用这些服务。

## 测试与部署

在项目根目录用 Bash 执行下列检查。Windows PowerShell 和 Chrome 回归步骤见 [V5 验证记录](specs/007-three-spaces/TEST-RECORD.md)。

```sh
pnpm typecheck
node --experimental-strip-types --test --test-concurrency=3 $(find lib modules tests -name '*.test.mjs')
pnpm run build:vercel
pnpm run build
```

共享测试覆盖身份、存档、版本冲突、备份导入、主题导航及房间返回；场景验证还需核对 18 个物件热点与目录的一一对应、资源路径和拾取范围。发布时另行检查四种外观的桌面与 375px 移动布局、建筑选中与进入、物件实际点击、窄屏观察、音效开关，以及应用打开期间切换主题不重载。具体模块保留各自的测试文件；静态数据和几何检查不能替代实际浏览器验收。新版场景的上线结论以部署结果与浏览器验收为准。

### ChatGPT Sites 发布

1. 保留 `.openai/hosting.json` 的现有站点标识、`DB` / `BUCKET` 绑定及站点访问范围。
2. 完成测试，审查数据库迁移，将锁文件、源码、静态资源和迁移文件一并交给发布流程。
3. 在托管环境配置所需服务凭据，不写入源码、截图、日志或提交历史。
4. 发布后等平台报告成功，再检查登录、D1/R2 健康状态和真实模块读写。

`pnpm run build` 只生成部署产物。直接运行一个未配置可信身份入口的 Worker，不等同于完整的 Sites 部署。平台项目 ID 是部署关联标识，应保留；凭据、运行数据库与用户导出文件不得提交。

## 项目目录

| 路径 | 内容 |
|---|---|
| `app/` | 主站、模块页面、认证辅助与 API 路由 |
| `components/` | 四种外观的共享组件、场景与存档面板 |
| `lib/hub/` | 目录、主题、存储、导入转换与迁移控制 |
| `modules/` | 各应用保留的业务源码、结构与模块测试 |
| `public/apps/` | 静态应用及游戏入口 |
| `public/assets/` | 按模块划分的图片、字体、音频与样式 |
| `asset-pack/` | 大资源的离线分片与 SHA-256 校验清单 |
| `db/`、`drizzle/` | 汇总数据库结构与版本化迁移 |
| `tests/` | 存档、备份导入、主题和集成测试 |
| `worker/`、`scripts/` | Worker 入口和开发、构建工具 |
| `docs/` | 架构、迁移、存档说明与实际截图 |

## 维护约定与文档

从[全项目 SpecKit 索引](specs/README.md)可查各版本规格、注册应用、平台契约、历史提交和验证记录。

后续开发以 [Adversit/dingkang](https://github.com/Adversit/dingkang) 为唯一源码仓库。先阅读 [AGENTS.md](AGENTS.md)：应用只登记一次，业务接口和存档格式只维护一套；场景通过回调使用共享操作。切换外观保留模块实例，离开模块先处理未完成的保存。

- [统一站点与存储说明](docs/unification.md)
- [统一存储 API](lib/hub/README.md)
- [暖居小镇、房间与应用物件](docs/cozy-base.md)
- [轨道动态设计与历史验证范围](docs/design/kinetic-motion.md)
- [场景美术规范与提示词模板](docs/design/cozy-art-direction.md) · [室内实际生成提示词](docs/design/cozy-room-art-prompts.md)
- [本轮验证记录与待复核项](docs/verification-2026-10-24.md)
- [存档面板与离开保护](docs/storage-panel.md)
- [迁移流程与验收](docs/migration-2026-10-23.md) · [游戏存档兼容](docs/game-migration.md)
- [研究模块](docs/research-migration.md) · [产品模块](docs/product-migration.md) · [生活与学习模块](docs/personal-migration.md)
- [设计说明](DESIGN.md)

---

<div align="center">

**自己的空间，自己的节奏。**

</div>
# 吉林大学前卫校园漫游

校园模块入口为 `/apps/jlu-campus/index.html`，也可从工作空间的游戏目录打开。建设计划在 `/apps/jlu-campus/plan.html`，研发协作工作台侧栏提供同一入口。南北区地图使用独立取得的 OpenStreetMap 数据，全部数据来源与已知缺项见 `public/apps/jlu-campus/data/`。原始快照与转换脚本在 `docs/campus/map-source/`，不依赖参考网站的程序或美术。

多人状态由独立的 `campus_` D1 表保存；Worker 提供 `/api/campus/` 协议，前端优先尝试 WebSocket，必要时回退到真实 HTTP 同步。实际验收结果与迁移方案见 `docs/campus/`，功能是否通过以该版本的证据为准。
