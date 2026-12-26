# 011 · 访客与独立账号复核

对应 [AC07](spec.md) 和 [实施边界](plan.md)。北京时间 12:12，分支 codex/v7-games，检查起点 4d17bbb。specify 0.10.2，执行 .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks 定位至本目录，识别 research.md、tasks.md。

## 场景与已有覆盖

沿用 [008 身份](../008-rebuild/identity.md)、[009 登录入口](../009-experiences/access.md)、[010 身份切换实测](../010-journey/identity-pass-test.md) 及 [010 匿名生产记录](../010-journey/TEST-RECORD.md)。010 已验证同一标签、跨标签和延迟回执的隔离。tests/workspace-auth.test.mjs 已分别覆盖站主与成员授权、取消、换码、退出。此次补齐同一浏览器从访客点击登录起，依次让甲、乙进入各自的工作空间并退出，再由甲返回。

## 六项契约

1. **单一真相** Vercel 服务端通过 Supabase 验证身份。代理按已验证账户生成用户 ID。访客、甲、乙、站主四类身份互不借用。登录文案由 X-Workspace-Login 控制，不用它确定权限。生产开放情况以新的无凭据公开响应为准。
2. **输入与输出** 只记公开入口状态、是否匿名、入口类型、标题及可见按钮。离线流程使用本机页面、仓库测试环境和虚构用户，外部授权和数据存储由隔离夹具代替。输出测试结果及合成截图，禁止记录会话值、实际账号或真实草稿。
3. **范围** 只写本文、scripts/verify-workspace-logins.py、tests/v9-separate-users.test.mjs，临时资料限定 work/v9/authcheck、outputs/v9/authcheck。复查 app/page.tsx、app/auth/workspace、lib/platform/supabase-auth.ts、proxy.ts、会话接口、身份白名单、日历和既有测试。使用已有 49411 预览，不启动服务或全量构建。
4. **旧逻辑** 产品和配置无改动。沿用 tests/helpers/workspace-auth.mjs、scripts/verify-identity-pass.py。避免另写 OAuth 接口、改变登录策略、迁移账号或清空旧存档。合成链路复用原授权和退出表单及校验逻辑。
5. **验收** A1 确认当前匿名访问是否看到普通成员入口，列出官方准入条件。A2 同一会话完成访客、甲、退出、乙、退出、甲、退出，验证当前账号与日历、返回地址和匿名边界。A3 取消授权、成员开关关闭及旧身份验证失败不赋予站主权限。A4 手机 390×844 触摸与桌面浏览器实际操作，仅本机网络，复跑已有账号与代理测试。把真实授权与合成验证分别记录。
6. **失败处理** 外部未开放、未确认或登录服务不可用均据实记录。生产只允许无凭据 GET 已知的三个公开入口，不跟随外部跳转，不尝试任何登录。测试失败留下对应阶段与原因，不改动产品实现，不隐藏失败。

## 清单

- [x] A1 对照官网、仓库实现和生产匿名响应。
- [x] A2 连接既有认证夹具与浏览器，覆盖同窗完整往返。
- [x] A3 复查禁用、取消及角色与存储隔离。
- [x] A4 双尺寸复跑、证据和 UTF-8 读回，标明真实成功条件。

## A1 · 公开站现状

**站外访客目前无法在该 Vercel 站用自己的 ChatGPT 登录。** 公开入口为站主登录，匿名会话没有账号。响应头 `X-Workspace-Login: owner` 用于选择入口文案，授权以服务端验证结果为准。它不会给访客分配站主账号。

生产证据在 `outputs/v9/authcheck/anonymous.json`。三次独立 HTTPS GET，无凭据、无 Cookie 传递、不跟随重定向，不保存原始正文。按响应 Date 头折算，北京时间 12:13:45 至 12:13:48。三个响应均为 200 和 `private, no-store`。

| 匿名入口 | 观测结果 |
| --- | --- |
| [会话](https://dingkang.vercel.app/api/hub/session) | `authenticated=false`，`userId=null`，`displayName=null`，入口为 `owner` |
| [工作空间登录](https://dingkang.vercel.app/auth/workspace) | 标题“站主登录”，未见 ChatGPT 按钮与成员入口 |
| [旧登录地址](https://dingkang.vercel.app/signin-with-chatgpt) | 同上，路径名不能证明已配置外部登录 |

以上响应能判定公开入口状态。组织准入、生产客户端是否发布、Supabase 提供方配置和环境变量取值均未读取。当前代码允许配置完备的站主专用环境也显示关联按钮，因此仅看到按钮仍需核对成员开关和登录结果。

## 身份路径与开放条件

1. **站点会话** [代理](../../proxy.ts) 移除请求自报的身份。有会话时向 Supabase 核实用户，按已验证身份和接口范围转发。无会话为访客，失效会话按匿名处理，私有数据接口遇验证服务异常返回 503。工作空间身份与存储由 [账号验证](../../lib/platform/supabase-auth.ts)、[服务端](../../lib/hub/server.ts) 和 [会话接口](../../app/api/hub/session/route.ts) 决定。成员可使用个人日历、文件和存档，站主管理及计费接口受限。
2. **登录和退出** [登录处理](../../app/auth/workspace/route.ts) 要求同源表单，密码只供验证后的站主使用。成员需要主动同意关联，工作空间到 Supabase 采用 PKCE。站内返回路径有效期 600 秒，回调单次消费。[回调](../../app/auth/workspace/callback/route.ts) 换码并核实账户后才提交会话。退出使用当前会话范围 `local` 并复核结果。退出工作空间后，外部提供方有可能仍保持原登录状态，换人时需在授权端确认选中了本人账户。
3. **OpenAI 准入** 网站登录目前面向有限商业合作方试用。获得资格后，由 OpenAI Platform 组织所有者或有 OAuth apps 管理权限的人注册客户端。发布前，测试者须属于该 Platform 组织，共享 ChatGPT 工作区不能代替组织成员资格。生产客户端审核通过并进入 Ready to publish 后还要执行 Publish app，发布完成才支持组织外用户。[网站登录](https://developers.openai.com/siwc/website) · [申请与发布流程](https://developers.openai.com/siwc/request-client-id)
4. **两段回调** 现有方案由 Supabase 自定义 OIDC 提供方 `custom:chatgpt` 关联用户。OpenAI 客户端登记该提供方显示的 Callback URL。Supabase 应允许工作空间的精确返回地址 `https://dingkang.vercel.app/auth/workspace/callback`。两者各自匹配，预发布和生产分开。上游还要逐项核实授权码及 PKCE、state、nonce、签名与签发方、受众、过期时间和主体映射。本站至 Supabase 的 PKCE 测试只覆盖第一段。[Supabase 自定义提供方](https://supabase.com/docs/guides/auth/custom-oauth-providers) · [OpenAI 网站流程](https://developers.openai.com/siwc/website)
5. **部署条件** Vercel 走 `WORKSPACE_TARGET=vercel` 或 `VERCEL=1`。代码要求 HTTPS 站点、HTTPS `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY`、`WORKSPACE_OWNER_EMAIL`、有效 UUID `WORKSPACE_OWNER_ID`、与当前站点完全匹配的 `WORKSPACE_CHATGPT_CALLBACK_URL`，并且 `WORKSPACE_CHATGPT_MEMBERS=true`。这里列出代码条件，未修改配置。
6. **现实限制** 按签发方、客户端和 `sub` 识别用户。Supabase 会进行同邮箱身份关联，需在隔离环境验证新用户、原有账户和站主保留邮箱的归属。成员须有单一 `custom:chatgpt` 身份，绑定正确用户，邮箱与已确认账户一致，`email_verified` 为布尔真，且避开站主 ID、站主与反馈管理员保留邮箱。OpenAI 的 email 权限不能保证返回已验证邮箱，缺失或未验证会被本站拒绝。身份登录不授予本站调用模型或使用用户 ChatGPT 套餐的权限。[OpenAI 身份范围](https://developers.openai.com/siwc/website) · [Supabase 身份关联](https://supabase.com/docs/guides/auth/auth-identity-linking)

## A2–A4 · 验收方法和复跑

[Node 夹具](../../tests/v9-separate-users.test.mjs) 沿用 tests/helpers/workspace-auth.mjs，使用仓库 Supabase SSR 客户端和项目的登录、授权回调、代理及会话处理器。一次运行始终使用同一个内存 Cookie 容器，只有模拟提供方改变签入人。两位合成成员有相同的个人资料名称、不同的用户 ID。[浏览器脚本](../../scripts/verify-workspace-logins.py) 复用 010 的 Workspace 数据夹具，按返回 ID 选择独立日历。每个尺寸用同一标签页完成整轮。仅访问本机预览，授权处理器用本机子进程的标准输入输出连接，不开服务。

浏览器真实点击站点表单。脚本按 303 目标发起下一次本地导航，外部授权由合成回调替代。身份提供方、托管换码和浏览器跨域 Cookie 传输未联测。合成会话值只在 Node 夹具内存中处理。日历和地图验收属于只读场景，持久化读写另由既有 SQLite 和笔记专项验证。

在项目根目录使用仓库依赖、支持内置 SQLite 的 Node、Python Playwright、Chrome 及现有本地预览，按以下顺序执行。

```powershell
node --experimental-strip-types --test --test-reporter=spec tests/v9-separate-users.test.mjs tests/workspace-auth.test.mjs tests/hub-session-proxy.test.mjs tests/identity-isolation.test.mjs tests/storage-bridge.test.mjs
node_modules/.bin/eslint.cmd --max-warnings 0 tests/v9-separate-users.test.mjs
python -X utf8 -B -u scripts/verify-workspace-logins.py --base http://127.0.0.1:49411 --out outputs/v9/authcheck/calendar-final
python -X utf8 -B -u scripts/verify-workspace-logins.py --base http://127.0.0.1:49411 --widths 390 --map sandbox --out outputs/v9/authcheck/sandbox-final
python -X utf8 -B -u scripts/verify-workspace-logins.py --base http://127.0.0.1:49411 --widths 1440 --map flight --out outputs/v9/authcheck/flight-final
```

## 实测记录

证据目录 `outputs/v9/authcheck/`，浏览器为无头 Chrome 159.0.8154.113，时区 Asia/Shanghai，减少动态效果。390×844 使用触摸和移动视口，1440×844 使用鼠标。以下均在本机隔离环境复跑。

| 项目 | 结果 | 依据 |
| --- | --- | --- |
| 登录、权限、代理、持久化、存储桥 | 65/65 通过，0 跳过。含新增四项及原有的合成站主与两名成员在内存 SQLite 的写入、导出和错账号拒绝 | node-final.log |
| 同窗交接 | 合成站主主动退出后，会话和偏好读取均无身份。成员乙登录后仅为乙，站主服务返回 403。取消授权和重复回调返回 400，随后乙能正常登录。站主入口与别名均保留匿名 | node-final.log |
| 日历登录 | 两个尺寸各一轮。每轮依次为访客 → 甲 → 访客 → 乙 → 访客 → 甲 → 访客。甲看到采访计划，乙看到读书会，访客看不到两项，退出后登录按钮重新出现。每轮六次返回原路径，存档写入 0 次 | calendar-final.log、calendar-final/ |
| 游戏直达登录 | 390 沙盘、1440 沿路飞览各一轮。从 `/?app=xilizhuang-koutou&map=…` 进入同名 iframe，访客可试玩，账号存档拒绝匿名访问且 ID 为空。经工作台菜单登录后，原地图模式和地址保留，存档桥取得甲的 ID。继续日历交接，各六次返回、0 次写入 | sandbox-final.log、flight-final.log 和同名目录 |
| 旧脚本复测 | 010 原命令 `python -X utf8 -B -u scripts/verify-identity-pass.py http://127.0.0.1:49411 --area lab --out outputs/v9/authcheck/lab` 在 1280 首次填写笔记超时。011 首屏改为能力对照，笔记位于模拟推演。临时夹具只在 lab() 内四处填写前，输入框隐藏时点击 `#tr-teach`，保留全部断言。1280 和 390 均通过，覆盖断网、切号、冲突恢复和访客笔记不上传 | lab.log、lab-view.log、lab-view/ |
| 静态检查 | 新增 Node 测试 ESLint 退出码 0，无警告 | lint-final.log |
| 文件复核 | 北京时间 12:24，三份交付文件和两份本机夹具严格 UTF-8 读回。Python 语法树解析、文内本地链接、行尾空白和异常字符检查通过。逐一核对四轮共 28 份 PNG 文件签名、匿名响应摘要与最终日志 | 证据目录同上 |

旧脚本保持原状。本机可用 `python -X utf8 -B -u work/v9/authcheck/lab-check.py http://127.0.0.1:49411 --area lab --out outputs/v9/authcheck/lab-view` 复跑入口调整后的补充场景。临时夹具不参与上面五条主验收命令。

校准时，首版 Node 空请求头与 Next 转发头夹具不匹配，补入常规 Accept 后复测。地图最初误用了通用 guest 标志，[该游戏](../../public/apps/xilizhuang-koutou/game.mjs) 会在存档桥拒绝匿名读取且 ID 为空时自行提供临时试玩。现分别检查这个条件与登录后成功就绪，再等待 iframe 和主站两处加载结束才截图。已在最终截图中核对手机登录、退出、甲乙日历，以及两种地图返回画面。

## 真实成功条件与未验证项

在获准联调的独立环境先验证注册组织内流程。生产客户端正式发布且站点确认开放成员后，再由两名获授权的组织外测试者分别用自己的 ChatGPT 完成授权。要求每人得到不同且稳定的站点账号，均与站主无关。在真实浏览器复核退出后会话为空，换人不会沿用上个授权人，甲回访恢复本人测试记录，乙和访客读不到甲的日历、文件和存档。还应验证取消、过期、验证服务暂时失败和成员访问站主功能被拒，确认站主原有数据归属未改变。记录结果时排除个人资料、授权码和会话值。

本轮未读取凭据、操作实际用户、尝试生产登录、调用付费服务或更改产品和配置。未执行真实设备、托管 OAuth 往返、全量构建、部署和用户手动验收。当前交付为本地专项复核，等待用户代码 review。

## 22:49 主控集成修订

把临时实验室交互更新纳入 scripts/verify-identity-pass.py。本地脚本从不同使用者的工作台进入模拟推演再填写学习笔记。维持原存档、离线、冲突、同页切换外观与换号隔离断言，不做真实登录，不修改产品鉴权。复核运输层超时改动后缓存与回执路径，不能把等待核对的状态当成写入成功。

22:51–22:53　主站合入超时和未确认回执保护后，`python -B -X utf8 scripts/verify-identity-pass.py http://127.0.0.1:49411 --out outputs/v9/identity-A` 七类场景分别以 1280 和 390 共 14 组通过，涵盖 iframe、直达笔记和四主题菜单导出，原断言均保留。旧 010 临时入口替换不再需要。公开生产登录状态另见发布记录。
