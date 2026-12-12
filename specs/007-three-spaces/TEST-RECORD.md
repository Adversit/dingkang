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
- 两个环境均实测剧场播放暂停、四个时刻、配乐播放状态、镜头调整复位、剪贴板链接、关闭 WebGL 后视频播放。网页的动效及声音偏好独立于账号存档。主视觉与手机布局见[桌面及手机截图](../../docs/screenshots/v5/)。
- 灯港验证分享、开声、暂停、继续、首关触摸、键盘进入下一关、提示、重开、选关、每日题、刷新和退出。实操发现的快速回车被触屏防连击拦截已区分输入来源并复测。关卡与星级见[关卡记录](lantern-rules.md)，平台包见[宿主模拟与限制](platform.md)。音频测试验证浏览器播放状态和解码，主观听感待体验。
- [八款游戏](games.md)和[口袋游乐场](arcade.md)分别记录开局、触摸、续玩和反馈。验证使用桌面 Chrome 与模拟视口。小游戏开发者工具、真机、实际广告与平台审核未验证。
- [目录与存档](api.md)和[登录回跳](auth.md)包括模拟 Supabase 的 Next 会话、退出、代理与存档冲突检查。真实 ChatGPT OIDC 登录需获批的网站客户端。生产没有部署推荐模型配置，本地意图和传统操作独立可用。模型测试使用隔离响应，未发送个人数据或扣用模型额度。

## AC6 发布

09:23 在 Supabase 网页恢复暂停的生产项目。09:30 管理接口返回 ACTIVE_HEALTHY。10:00 通过只读元数据确认 workspace 下存档、历史版本、文件、反馈四张表存在。未查询用户行，未执行 DDL。本轮无数据库迁移。发布时以 GitHub main 的 SHA、Vercel Production Ready、生产域名和 Supabase 共同比对。
