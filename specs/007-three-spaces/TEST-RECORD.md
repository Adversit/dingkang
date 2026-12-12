# 007 · 三空间和作品集验收

2026-12-12，北京时间。基线 `b169cf4`，保留已有 003–006 的功能与回归成果。此次授权范围包括整合、非强制同步 GitHub main、Vercel 发布和 Supabase 核查。未代表用户完成人工签收。

## 本地检查

| 检查 | 证据和结论 |
| --- | --- |
| SpecKit | `.specify/feature.json` 指向本目录。PowerShell 前置检查 `-Json -RequireTasks -IncludeTasks` 返回本目录和 tasks.md |
| 类型与构建 | `pnpm typecheck` 通过。`pnpm build:vercel` 由 Next.js 16.3.4 完成编译、TypeScript、页面生成及路由收集。`pnpm build` 完成 Vinext 构建，保留其部分动态路由无法静态分类的提示 |
| Windows | Node 22.14.0，95 文件，749/751 通过。两项失败为同一处 `tests/asset-pack.test.mjs` 创建文件符号链接时的 EPERM 和汇总父测试。未跳过测试或更改系统权限 |
| Linux | WSL Ubuntu 22.04，同版 Node 和锁定的原生依赖，95 文件 751/751 通过，包含上述符号链接、身份和新游戏测试。环境、文件集合与 TAP 哈希见[复测记录](portal-review.md) |
| ESLint | `pnpm lint --format json --output-file outputs/v5/all-lint.json` 覆盖 564 文件，197 错误和 1879 警告，退出 1。对比变动脚本与基线，错误 62 → 51，未发现新增错误。新增 4 条静态图片标签提示。主站及本次新增逻辑的专项 ESLint 无错误。详见[增量核查](portal-review.md) |
| 资源 | 本地 FFmpeg 完整解码 432 帧 H.264 + AAC、180 帧循环 GIF，两者时长 18 秒。72 秒音乐和 3 段操作音均可解码。双平台无广告包 CRC 和内容一致，见[平台记录](platform.md) |
| 发布范围 | 比对初始未提交工作树、公开资源、媒体、测试断言、许可和来源。已核对文本 UTF-8、差异空白、凭据模式和导出文件。未纳入用户存档、令牌、迁移回执、数据库、临时目录或平台 ZIP |

Windows 在项目根目录执行以下命令。Linux 与浏览器复现细节见下文链接。

```powershell
$files = Get-ChildItem lib,modules,tests -File -Recurse -Filter '*.test.mjs' | Sort-Object FullName | ForEach-Object { Resolve-Path -Relative $_.FullName }
node --experimental-strip-types --test --test-concurrency=3 @files
```

## AC1–AC5

- `python scripts/verify-spaces.py http://127.0.0.1:5173` 与 `http://127.0.0.1:3287` 两次通过。分别使用 Vinext 开发服务器及本机 Next 生产构建，Chrome 1440×960、375×812 和 390×844。四主题切换、三空间、项目展开、按目的搜索、历史往返及无横溢出通过。暖居和反馈的横屏与独立入口见[门户检查](portal-review.md)。
- 两个环境均实测剧场播放暂停、四个时刻、配乐播放状态、镜头调整复位、剪贴板链接、关闭 WebGL 后视频播放。系统减少动效设置与网页的播放控制均参与展示。主视觉与手机布局见[桌面及手机截图](../../docs/screenshots/v5/)。
- 灯港验证分享、开声、暂停、继续、首关触摸、键盘进入下一关、提示、重开、选关、每日题、刷新和退出。实操发现的快速回车被触屏防连击拦截已区分输入来源并复测。关卡与星级见[关卡记录](lantern-rules.md)，平台包见[宿主模拟与限制](platform.md)。音频测试验证浏览器播放状态和解码，主观听感待体验。
- [八款游戏](games.md)和[口袋游乐场](arcade.md)分别记录开局、触摸、续玩和反馈。验证使用桌面 Chrome 与模拟视口。小游戏开发者工具、真机、实际广告与平台审核未验证。
- [目录与存档](api.md)和[登录回跳](auth.md)包括模拟 Supabase 的 Next 会话、退出、代理与存档冲突检查。真实 ChatGPT OIDC 登录需获批的网站客户端。生产没有部署推荐模型配置，本地意图和传统操作独立可用。模型测试使用隔离响应，未发送个人数据或扣用模型额度。

## AC6 发布

09:23 在 Supabase 网页恢复暂停的生产项目。09:30 管理接口返回 ACTIVE_HEALTHY。10:00 通过只读元数据确认 workspace 下存档、历史版本、文件、反馈四张表存在。未查询用户行，未执行 DDL。本轮无数据库迁移。发布时以 GitHub main 的 SHA、Vercel Production Ready、生产域名和 Supabase 共同比对。

### 应用版生产核验

- 10:09 将 [b1ddb00](https://github.com/Adversit/dingkang/commit/b1ddb00a99d0182e471bdd2b6b15350c4161d687) 从 b169cf4 正常快进推送到 main，远端读回一致。10:12 在 [Vercel 控制台](https://vercel.com/dingzikangs-projects/dingkang/3Qt4tFL7rRuHhiSex8i9tweyyeZD) 和接口核对该 SHA、Production、Ready、dingkang.vercel.app。Supabase 页面初次载入有短暂 Unhealthy，指标加载完成后 [main PRODUCTION](https://supabase.com/dashboard/project/byrvthkuvebtvsedmzdh) 显示 Healthy，接口 ACTIVE_HEALTHY，查询和站点读路径正常。
- 10:12–10:13 正式域名 18 项 HTTP 检查通过。目录返回 3 空间、18 模块和 2 作品，游戏 API 返回 9 项。匿名会话正常，私人文件、偏好、推荐入口均返回 401。标准及旧登录页显示邮箱密码表单，未配置的 ChatGPT 授权按钮隐藏。校园数据库读取成功，短片、GIF、音轨及接力模块与本地文件一致。桌面和手机浏览器回归见 AC1–5，三种视口及视频降级均在正式站通过。
- 10:14–10:16 生产游戏检查时，固定定位界面的 body 高度为 0，月下有两层 iframe，接力弹层保留了原按钮。复核改用实际可见控件、嵌套页面和弹层动作判断。校园能连接 HTTP 同步，390 宽度下左上工作台按钮与校园联机控件重叠，进入[导航调整](plan.md)。口袋游乐场完成第一关种植和暂停的操作检查，见[实测](arcade.md)。

### 导航与手机首屏修订

- 10:18–10:25，Chrome 390×844 下九款游戏均经主站旧 app 直链打开并从新栏返回游戏空间，校园可直接触摸联机按钮。操作栏按竖屏、横屏分别在上方和左侧。接力实测 390×844、812×375、1440×960 和 320×640，顶栏或侧栏与游戏区域无重叠，分享链接只含目标模块、空间和主题。暂停后换肤不替换 iframe，返回时仍可继续本局。脚本 `scripts/verify-spaces.py` 保留这四项尺寸。横屏技能、双层滚动和独立入口见[合集](arcade.md)及[游戏记录](games.md)。
- SpecKit、知流和知证对未登录、无数据和临时错误分别展示可执行操作。知流在会话过期后清除已显示的账号内容。320、375、390 和 1440 宽度以及模拟故障恢复见[入口复核](auth.md)。
- 10:27 使用 `scripts/render-tide.py` 独立采集、编码成功，432 帧与三种媒体均生成。输出位置改为本机忽略目录，保留已发布的标准镜头。
- 10:27–10:28 最终源码两套构建均退出 0，Next 类型检查通过。Windows 749/751，两条仍为创建文件符号链接权限及父测试。Linux 95 文件 751/751，0 跳过、取消、失败，耗时 23.761 秒，TAP SHA-256 为 `d380286bf119d49990bba7075829333f5d1aae1493f7dbfa71fc09ce946f0260`。第二轮全量 ESLint 564 文件、197 个原有错误、1878 个警告。错误按文件、规则及消息与第一轮比较，新增 0 个。
- 发布后用 `python scripts/verify-spaces.py https://dingkang.vercel.app` 复验。代码版本、托管回执和实际线上结果另记在本机任务账本，避免回执反复触发新构建。

### 冷启动与离开检查

- 10:30–10:32 确认 GitHub main 为 `b705d84`，Vercel 生产页面 Ready，Supabase 主库 Healthy。正式域名通过 18 项 HTTP 和主流程检查。补做 390 宽的九个游戏直链首次进入和快速返回，七个成功。YourWar 有时报告存档脚本未就绪，西李庄首次点击可能无响应。10:33 延迟 1.3 秒加载存档脚本，复现并定位到操作栏过早开放，见[修订方案](plan.md)。
- 10:36–10:39 更新后新增三项存档用例，覆盖西李庄保存顺序、独立手记、游客退出、动态加载与冲突。Windows 95 文件 752/754，两项为文件符号链接 EPERM 和所属父测试。WSL Ubuntu 22.04 运行同一集合 754/754，0 跳过或取消，耗时 20.198 秒，TAP SHA-256 为 `ef0b129148cbfb130f6d21bf22ca569dd21b2ffdf214a9ee9f3edae804ee9ff3`。本轮四个 TS、TSX 和测试文件专项 ESLint 退出 0。`pnpm typecheck`、`pnpm build:vercel`、`pnpm build` 均退出 0。
- 10:38–10:39 在 127.0.0.1:3287 的 Next 生产构建上运行 `python scripts/verify-spaces.py http://127.0.0.1:3287`。Chrome 拦住两款游戏的实际存档脚本，确认返回按钮处于禁用状态。放行后按钮就绪，一次触摸均回到游戏空间。四种主题、三档首页宽度、四种游戏视口、暂停换肤、分享、音频和视频降级检查通过。另测九个游戏直链打开与退出，9/9 成功。正式站最终回执记录在本机 `outputs/v5/RELEASE.md`。

## 体验路径

1. 在[技术作品集](https://dingkang.vercel.app/?space=portfolio)展开“项目原理”，输入“我想查论文”后回车打开知证。未登录可查看入口，私有记录按账号授权。
2. 进入[个人管理](https://dingkang.vercel.app/?space=personal)查看日历、晚灯与文件入口。账户实际登录、账号下的日程和文件同步由站主验收。
3. 打开[潮汐灯港](https://dingkang.vercel.app/?space=play&demo=lantern)，点中间的小岛使水道横过来。第二关尝试提示和撤销。从选关进入每日一题。进度留在当前设备。
4. 打开[口袋游乐场](https://dingkang.vercel.app/?space=play&app=pocket-arcade-ten)，从“月灯接力”点“出发”。暂停后从工作台菜单切换外观，回到本局查看暂停状态。
5. 在[潮汐剧场](https://dingkang.vercel.app/?space=play&demo=tide)选择落日，拖动镜头，点播放并开启配乐，可以下载标准镜头的 MP4 或 GIF。
