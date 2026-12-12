# 008 · AC10 潮汐灯港双平台离线预检

2026-12-12，基线 `422b2dc`，分支 `codex/v6-studio`。[总规格](spec.md) · [实施计划](plan.md) · [任务 T010](tasks.md) · [原平台约定](../007-three-spaces/platform.md)

## 用户场景与两轮走查

**US1 · P1** 开发者在导入抖音、快手工具前，确认两份目录和两份 ZIP 都来自当前源码，能发现误放文件、过期脚本、损坏压缩包和广告配置差异。复查不修改待验收产物。

**US2 · P1** 开发者曾在第二个平台目录修改过 IDE 设置。再次构建需在更改任一平台前报出冲突路径，保留两个原工程。

第一轮沿 `scripts/build-lantern.mjs`、`scripts/lantern/{douyin,kuaishou}.ts`、`lib/lantern/{platform,host,game}.ts` 查到两个入口使用同一画布、触摸、声音和本机进度。第二轮核对 `dingkang.lantern.v1`、前后台、抖音侧边栏、广告监听清理、四段 MP3、ZIP 生成、忽略规则及 `tests/lantern-platform.test.mjs`。旧测试比对内存文件，落盘目录及压缩包缺自动复查。原脚本逐平台边检查边写入，第二包冲突时第一包已被重写。无站点存档、账号调用、历史迁移、导出或外发链路。

## 1. 权威状态

当前源码、仓库锁定的 Vite 与 Three.js 所附 fflate、构建参数和四段本地音频决定开发包内容。游戏进度和奖励由游戏核心持有，预检不访问用户存档。输出目录只存生成文件。

## 2. 输入输出

`node scripts/build-lantern.mjs` 生成 `outputs/lantern/{douyin,kuaishou}` 与同名 ZIP。`node scripts/build-lantern.mjs --check` 以相同参数在内存构建并对照，缺失、多余、字节不符时非零退出，保留原件。沿用现有各端独立广告参数，默认关闭。报告文件数、原始字节、ZIP 字节、SHA-256 与广告开关，省略广告位值。ZIP 使用固定本地日历时间保证复现，旧时间戳的包需用新版脚本重新生成。

## 3. 文件与实施顺序

在 `tests/lantern-platform.test.mjs` 用隔离临时目录和模拟宿主复现故障，再改 `scripts/build-lantern.mjs`，先核对双端输出目标，再统一写入和读回，最后将证据写到本文。使用 Node 内置文件和哈希 API，无新依赖。

## 4. 移除项

移除逐平台直接覆盖的命令流程、只汇报内存大小的成功提示和每次随时钟变化的归档时间。保留原工程路径、文件清单、各端配置、独立 IIFE、旧存档和无广告路径。

## 5. 验收与清单

- [x] P01 核对分支、Spec Kit 0.10.2、模板和宪章。运行 `specify --version` 和 `./.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，返回 008-rebuild 及 tasks.md。
- [x] P02 [US1] 双端同输入可复现。实际目录和 ZIP 内容匹配，模拟宿主可启动，无广告可过关，合成广告回调最多结算一次。
- [x] P03 [US1] 缺目录、额外文件、脚本和 ZIP 被修改均可定位。复查不建目录、不覆盖异常内容。
- [x] P04 [US2] 第二端工程冲突时第一端也保留，拒绝通过链接写到输出目录外。Windows 相对路径用平台分隔符。
- [x] P05 分开记录本地专项、集成、官方工具、真机、媒体权利、主体资质和真实广告验证。

## 6. 失败分支

空广告参数按关闭处理。检查失败即停止，开发者先保留手改工程，再决定是否重建。两个目标通过预检后才允许写入，写入中的磁盘故障向调用者报错，可用只读复查定位未完成项。无 SDK、跳过、无填充、迟到和重复回调由模拟宿主检查。官方工具导入、真机和真实投放单独授权与验收。

## 专项验证记录 · 2026-12-12 北京时间

Windows，Node 22.14.0。独立工作树没有安装依赖，以下命令通过 `--import $deps` 注入内存 ESM 解析器，只读加载原项目现有 Vite、Three.js 和 ESLint。正常安装仓库依赖后可省略该参数。临时项目在当前工作树的测试目录下单独生成，结束时清除。模拟宿主和测试使用虚构存档、广告位和回调。

- `node --experimental-strip-types --import $deps --test tests/lantern-platform.test.mjs`。原 11 项通过。加入新用例时缺少 `packageLantern` 导出，Node 退出 1。实现后 14/14 通过，未跳过。临时工程解压两份 ZIP 并逐文件比较，报告摘要与磁盘 ZIP 的 SHA-256 一致。模拟同长度单字节损坏、误放音频目录文件、陈旧脚本、第二端配置冲突、ZIP 硬链接及音频目录联接，均被拒绝，原件保留。
- 两端独立运行打包后的 IIFE。首触前等待 12 秒再隐藏，未写进度。试转 650 毫秒后隐藏，进度仍为零步，未获星。后台 18 秒后回到前台，确认同一岛得到一步、三星、650 毫秒。默认包无广告创建调用。模拟主动点击、连点、跳过、空结果、错误类型完播标记、快手非整数计数、展示同步抛错、无填充、错误回调、晚到回调、完播和再次启动。无效结果均未发奖，完播只发一次，未发奖时可直接下一关。
- `node --import $deps scripts/build-lantern.mjs --check` 在缺少 outputs 目录时退出 1，未创建目录。随后运行 `node --import $deps scripts/build-lantern.mjs`，再独立执行只读预检。两端工程和 ZIP 均能读回。两份产物处于 Git 忽略目录，默认关闭广告。
- `node --import $deps G:/AI_projects/1124/node_modules/eslint/bin/eslint.js scripts/build-lantern.mjs tests/lantern-platform.test.mjs` 退出 0。插件提示独立目录无法自动检测 React 版本。两份脚本的 `git diff --check` 退出 0。

### 新版岛屿与试转整合 · 11:34:59

`git hash-object` 得到 `lib/lantern/art.ts` 为 `2422fde`、`lib/lantern/game.ts` 为 `7101197`。更新美术后对先前开发包运行只读预检，退出 1，准确指出 `douyin/game.js` 过期。按上文命令重跑平台专项 14/14 通过。重新构建，另起 Node 进程执行 `--check`，两次均退出 0。再以 Python `zipfile.ZipFile.testzip()` 检验 CRC 和每项日期，用 `read()` 比较工程目录逐文件内容，用 `hashlib.sha256` 独立计算 ZIP 摘要，与预检报告一致。

| 默认无广告包 | 文件数 | 目录内容字节 | ZIP 字节 | ZIP SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `outputs/lantern/douyin.zip` | 7 | 925609 | 881724 | `c1ea13d18fecde384a463f8f8b0f9c03393e3bff848ae60d23fc715c94859394` |
| `outputs/lantern/kuaishou.zip` | 6 | 925315 | 881456 | `4f0f1e9dd07bb320bc0be8b69bb7b7e76955567370b634e9d0bc54336b061d5d` |

**未验证**。主站构建和浏览器交互由主控另记。平台官方工具导入、手机真机、音质、媒体权利复核、主体资质、真实广告均待验。未联网调用广告、上传、提审、部署或执行用户签收。
