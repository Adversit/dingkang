# 灯港 · 分发与返回验证

2026-12-25，北京时间。只读基线与范围见 [规格](lantern-release.md)。服务使用本机 49331。全程新建匿名上下文，旧档为本机合成夹具。未访问开发者账号或线上存档。

## 基线

- 23:34–23:37 git rev-list --all --count 返回 121，完整词命中五次规格改动。查旧版集成规格、入口及名称后无可靠 ID，保留原话待核。
- 23:36 Chrome 390×844 经典主题，先按「静音」，完成双鲸 w0000 并下一题。HTMLMediaElement.play 在该段未成功播放音轨。画布已是 w0001，location.href 仍是 w0000，回原局后 harbor.mp3 成功播放一次。对外写请求 0。证据见 outputs/v8/lantern-release/old-address.jpg、old-return.jpg。
- 23:38 当前抖音和快手 ZIP 的大小分别为 890217 与 889960 字节。两端 game.js 均未包含广告分支或 URL。平台文档和具体待核项记录于规格。
- 23:42 网页首个 harbor.mp3 请求在本地拦截，恢复请求后先关再开，音轨成功次数仍为 0、错误提示仍在。修复前 node --experimental-strip-types --test --test-reporter=spec tests/lantern-game.test.mjs tests/lantern-platform.test.mjs，原用例通过，新增 6 项均如预期失败。模拟端在返回、展示和恢复时重启三次主旋律，换题时重复通知 home，平台替身在暂停已失效音轨时抛错，见 outputs/v8/lantern-release/red.log。
- 23:43 相同 Node 命令在接入后首次复测，48/48 通过。23:44 Chrome 同一 390×844 主线音乐开启夹具，切到 w0001 时地址与页面均为 w0001，回原局后播放成功数组为空、按钮为「声音」。拦截一次音轨再恢复，关掉再开有一次 harbor.mp3 成功，声音错误提示清除。模拟 pagehide 记录一次 pause。参见 new-address.jpg 和 new-return.jpg。

## R1、R2 与 R4

- 23:44 pnpm exec tsc -p work/v8/arcade/tsconfig-lantern.json 通过。以根 tsconfig 检查灯港组件、lib/lantern、lib/hub/share-qr.ts 和 scripts/lantern，关闭写出和增量。pnpm exec eslint components/LanternGame.tsx "lib/lantern/*.ts" "scripts/lantern/*.ts" "tests/lantern-*.test.mjs" 通过。
- 23:45 python scripts/verify-lantern-next.py --base http://localhost:49331 --qr-reader <本地 jsqr@1.4.0 的 jsQR.js> --include-previous 退出 0。原 009、010 验收保留。手机、键盘、窄屏横屏、减动、原档、双声部、回到原局、剪贴板和扫码故障恢复、旧挑战回归，详见 outputs/v8/lantern/browser.json。
- 23:47 python scripts/verify-lantern-release.py --base http://localhost:49331 --qr-reader <同上> 通过。Chrome 390×844、1440×900，换题四次不增加历史项。刷新仍是 w0001，回原局清号，浏览器后退回大厅，前进回 w0001。站内返回后，历史按一次回主线、再一次回大厅，未循环。断网再开成功一次，模拟页面隐藏与恢复、切后台再回来各恢复一次，重复显示无重复播放，静音后保持安静。网页实际下载 1080×1440，OpenCV 4.13.0 和 jsQR 1.4.0 读完整战绩 PNG 得同一 w0001 分享地址。测试使用 localhost，不把调试图放进交付包。详见 outputs/v8/lantern-release/browser.json、forward.png、current.png、muted.png、won.png。
- 23:47 node --experimental-strip-types --test --test-reporter=spec tests/lantern-*.test.mjs 计 66 通过，无跳过，包含主线、日题、10000 双鲸、二维码白名单、无广告、原生音轨回收、离线活动事件和旧的模拟激励测试。原生入口以项目实际构建和 ZIP 解压脚本在 VM 替身上执行，未访问广告服务。
- 同时用 node scripts/build-lantern.mjs、node scripts/build-lantern.mjs --check 构建和只读预检，见 outputs/v8/lantern-release/build.txt、check.txt 与 node.txt。抖音 7 个文件，原始 943958 B、ZIP 890304 B。快手 6 个文件，原始 943664 B、ZIP 890045 B。两份均默认关闭广告。

## R3 · 独立交接包

23:49 node scripts/verify-lantern-release-kit.mjs 对两端原始目录和 ZIP 做只读预检，打包 README.md、SHA256SUMS.txt、check.py、douyin.zip、kuaishou.zip 五项。新建临时空目录，读取外层 ZIP 全部 CRC，先独立运行 python -I -X utf8 check.py，再运行 python -I -X utf8 check.py --extract projects。解压后的全部十三个文件与原始双工程逐字节相同。旧目录带标记文件时拒绝重写，截短 ZIP 被校验清单拒绝，增加普通文件、子目录文件和父目录跳转条目后即使重新计算清单也全部被拒绝，未写入目标。结果见 outputs/v8/lantern-release/handoff-check.json。

- 成品 outputs/v8/lantern-release/Lantern-Mobile.zip，1784452 字节，SHA-256 为 39f75fe31ce030ac13552dac1ccfab90a79742e933c7610af379c54fc9066496。
- 抖音 ZIP 的 SHA-256 为 56e10b9abed0fed9571614f9690993080c55f9adf70539930645f930d7f8ae17。
- 快手 ZIP 的 SHA-256 为 f3fad399e8761d55c8e2b5e490f09a1a0c7f774e853b8af13bb8438961877600。

23:50 核对交付脚本 pnpm exec eslint scripts/verify-lantern-release-kit.mjs、11 文件严格 UTF-8 复读、Python 语法树解析与 git diff --check 通过。未改公共导航、发布渠道、账户、广告位或原始静态音频。未做全站构建和外部部署。真实 SDK、开发者工具、企业主体与资质、设备中断、转发回调、广告位与审核均待对应平台验证。

## 交接复现

在根目录按顺序运行以下命令。Windows 本机用 PowerShell，确保 outputs/lantern 的目标目录仍为原始自动生成包，避免覆盖开发者工具副本。两个 Python 检查均为本地操作，外层和内层解压目录请使用新目录。

```powershell
node scripts/build-lantern.mjs
node scripts/build-lantern.mjs --check
node scripts/verify-lantern-release-kit.mjs
python -m zipfile -e outputs/v8/lantern-release/Lantern-Mobile.zip work/v8/lantern-delivery
python -I -X utf8 work/v8/lantern-delivery/check.py --extract work/v8/lantern-projects
```

check.py 独立使用标准库。游戏端有抖音和快手两个独立工程，若需只拿某一份，可直接取 outputs/lantern/douyin.zip 或 outputs/lantern/kuaishou.zip。
