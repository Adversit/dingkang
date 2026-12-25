# 010 T08C · 个人作品离线展演验收

2026-12-26 北京时间。对应[专项规格](showcase.md)。每轮保留独立的样品摘要、交付清单、断网浏览器证据和用户可见文件。所有输入来自主控指定的通用样品。

## 00:33 来源核对

执行 `.specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks`，识别 010-journey 和 tasks.md。分支基线 66e11f3。检查六份样品，核对行唐 15 项文件摘要、旧版插画说明中的仓库相对引用、两份纸谱的同一 SHA、三章 EPUB 目录和影片尾卡。原视频中尾码为 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=ride`。未访问链接或付费服务。

## 00:44 首版画面复核

初稿在 1440×900、390×844、320×640、812×375 生成临时截图。初次复核 1440 主画面见短片载入图标，390 对应路线说明的末行孤字，纸谱教学语句混淆了单曲与工坊 03 号。改用原生预读媒体信息，缩短手机换行和分开说明。行唐输入经主控修订 CSP 后更新到 0db06b4a8bc6df1f348b992d097baec185673eaccfffdf98c8b2e879b2b8a10e。旧摘要拒绝后重核，不复用旧稿。

## 00:48 H 快照初次打包

试打在 Windows 出现 WinError 5，临时目录无法整体改名。保留新版本独占创建，按顺序复制静态文件、ZIP 和清单，再复检目标目录。命令 `python -B -X utf8 scripts/showcase/build.py --root <repo> --edition 20261226-h --xingtang-sha256 0db06b4a8bc6df1f348b992d097baec185673eaccfffdf98c8b2e879b2b8a10e` 返回 0。产物 30,936,062 字节，ZIP SHA-256 `a479cdf6c2dacff1c2ff94faa54f0a9a14123ec79c433d9f8953d597452a92a0`。组包检查覆盖精确成员和摘要、署名与路网、书页、纸谱、原片和两个二维码。首次打开原页的播放自动验证被页面 CSP 拒绝字符串 eval，在检查脚本内改为原生媒体事件，不改成品策略。

## 00:50 H 第一轮浏览器反馈

Chrome 从 file:// 打开原始链接。MIDI 和 EPUB 弹出保存，其余类型直接打开，包含标有 download 的 MP4、SVG、PNG、JPG、KML、JSON 与 Markdown。第一轮的保存短片断言按预期失败。将作品页上的查看、播放和下载按钮按行为重新命名，补充目录位置。SVG 与 KML 改按原件字节写入 data URI，以显式文件名下载。自动检查保留两个图像、校对单的查看与 SVG、MIDI、EPUB、KML 的实际下载及逐字节比对。第一轮文件保留供复现，不作为交付版本。

## 00:51 H 第二轮 20261226-h2

执行 `python -B -X utf8 scripts/showcase/build.py --root <repo> --edition 20261226-h2 --xingtang-sha256 0db06b4a8bc6df1f348b992d097baec185673eaccfffdf98c8b2e879b2b8a10e`。ZIP 30,962,993 字节，SHA-256 `08b2dfeea2e55b142c8052b66618bf5968eca0e56d9e750870789769c02e3cd7`。42 个成员逐字节复读。检查 3 张 A4、八音 97 拍 MIDI、180 × 41 毫米切割图、三章 EPUB、127 点 KML。原录 H.264 1080×1920、AAC 48 kHz 有信号，18.858367 秒。17.702 秒尾码、主页二维码与游戏内部二维码均解出 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=ride`。

`python -B -X utf8 scripts/showcase/verify.py outputs/v8/showcase/20261226-h2 --browser chrome` 最终返回 0。Chrome 159.0.8154.113 断网解压文件，1440×900 桌面与 390×844 触屏模拟分别从 ASCII Demo 和 丁康作品 · Étude 加载，812×375 与 320×640 补查排版。核对 63 处链接、资源与片段，首页无初始播放，键盘与触屏可播放原片，390 窄屏使用明确的 19 秒播放入口。桌面与手机截图目视复核，首屏看到骑行、八音盒、星屿、样书四件。两组入口点击后骑行均前进 346 米，沙盘读出 302 与 802 个建筑轮廓。星屿推进一回合，分别救出 7 与 9 只，随抽题变化。最初分数断言漏掉了后面的步数，按实际显示的分数前缀复测。

两组均下载 SVG、MIDI、EPUB、KML ，逐字节核对一致。原生样图、教师说明和署名打开正常。对合成音第四拍 C5 降至 A4，重新生成的 MIDI 与随包 MIDI 逐字节相同。工坊生成 5 条，03 号正常模拟图 8 拍全对，错误图在第 3、5、7 拍分别报漏孔、错轨、多孔。各组请求、页面与控制台错误记录为空。证据见同轮次 `evidence/chrome/check.json`。

另用内存构造越级相对路径、重复名、未知项、Windows 与 POSIX 绝对路径、符号链接六种 ZIP，均被拒绝。零摘要被拒。用同一轮次名再次构建返回错误，原包 SHA-256 保持不变。

## 00:54 最终交付复验

清理下载核验中未使用的可选参数后，使用相同 H 第二轮文件重新执行 `python -B -X utf8 scripts/showcase/verify.py outputs/v8/showcase/20261226-h2 --browser chrome` 和 `--browser msedge`。Chrome 159.0.8154.113、Edge 159.0.4402.78 均返回 0。各 20 张截图与完整结果见同目录 `evidence/{chrome,msedge}/check.json`。同样覆盖上述四个尺寸与两条断网路径。实录默认暂停，触发后读到 1080×1920 / 18.858367 秒。两次实操每轮五个下载字节一致，三个二维码地址一致。最后一轮星屿随机局首步，Chrome 救出 8、4 只，Edge 救出 8、10 只。未观察到外部 HTTP 请求、网页异常或控制台错误。

交付文件夹 `outputs/v8/showcase/20261226-h2` 内的 `Dingkang-Showcase.zip` 为 H 正式展演快照，`manifest.json` 为本轮输入和成员清单。可直接打开同名目录中的 index.html。重建说明存于 `outputs/v8/showcase/REBUILD.md`。每次重建重新采集棋盘，ZIP 摘要随版本变化。代码未更改主站、平台工程和原始样品，未上传。主控后续拟添加的 KMZ 和手机沿路走修订未进入 H。电脑浏览器下的触屏模拟无法覆盖手机系统文件预览器。现场机芯试打、真实设备扫码、业务授权、外部资料可用性与用户验收待核。
