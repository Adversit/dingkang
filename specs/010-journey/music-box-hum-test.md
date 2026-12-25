# 010 T08 · 本地哼唱验收

[规格与验收](music-box-hum.md)，北京时间。未授权接触真实录音，全部音频由数学函数生成，无真实麦克风、个人文件或付费模型。

## 2026-12-25 22:47 · 合成音回归

执行 node --experimental-strip-types --test tests/music-box-hum.test.mjs，5 项通过。16 kHz 单声道合成八个音，将二次泛音调得比基音响、加颤音、比纸带低一个八度、间隔 320 至 770 毫秒、末音长度 120 毫秒。识别顺序与八个预期孔位一致，起音与合成时间绝对偏差均小于 35 毫秒，原声与目标音名相差一个八度，等距参考 111 拍/分。连音、同音连击、空拍、单一长音、噪声、静音、时长越界、过多起音、限制至 60–144 拍/分和样例换音标记均通过。以上是合成夹具的断言，实际人声效果待真人自愿验证。

## 22:55 · 试听、选号、录音与打样

以 49325 的独立 Vite、Chrome 159.0.8154.113、Python Playwright 执行 scripts/verify-music-box-hum.py http://127.0.0.1:49325 --out <证据文件夹>，退出码 0。先修复 390 宽下音符按钮被外部样式撑出弹窗，横屏再改双栏。最终证据 outputs/v8/exhibit/hum-v3。

- 桌面 1366 × 850、390 × 844 触摸模拟均可从示例进入，实际读取 Web Audio 原声缓冲区长度 80,000 个样本。逐音读取振荡器排程，原速拨弦的七个间隔为 540、580、470、820、620、600 和 690 毫秒。纸带按 97 拍/分均分，每个间隔约 618.557 毫秒。降第四音，关闭保留初始配方；再次确认和刷新，实测第四音已改 A4。导出 SVG 的八个孔中心距上边依次为 34.5、30.5、26.5、24.5、24.5、26.5、32.5、34.5 毫米。
- 24 kHz 立体声 WAV 缺第四拍，显示缺、无法直接装入，补音后得到 1.2.15.21.120.01204567。损坏、超 4 MiB、13 秒、静音均拒绝且原谱未改。模拟音频设备获权拒绝、许可迟到、后台中断、8 秒自动停止、触摸提前停止均按状态释放媒体轨道。录制源是浏览器合成的八音，不使用真实设备。未录音的流程没有媒体权限请求，未观察到发送文件名、存入录音或写请求。
- 320 × 640、812 × 375 和 1024 × 768 均以减少动效查看合成示例和核谱，无页面与弹窗横溢。检查 desktop 与 390、320、812 截屏。主页面保持此前手动编谱与自动演奏。
- 在此前 40 项上增加 tests/music-box-hum.test.mjs，使用 node --experimental-strip-types --test 共 45 项通过。ESLint 覆盖 MusicBoxStudio、MusicBoxHum、相关入口、音乐盒 TS 文件、共享扫码与新增 Node 用例。TypeScript --noEmit --incremental false --pretty false 与上述检查退出码为 0。

## 22:57 · 追加回归

同样的哼唱脚本以 --browser msedge 对 49325 重跑，Edge 159.0.4402.78 全部九组完成。Chrome 再执行原 scripts/verify-music-box.py 的 all，播放、手势、纸带校准与 16 项扫码、回退、低动效及各尺寸均通过。证据在 outputs/v8/exhibit/hum-edge 和 with-hum。

## 22:59 · 工坊离线样品

- 本地分享包 outputs/v8/exhibit/MusicBox-Workshop.zip，共 2,245,331 字节，SHA-256 为 84c410939702517e7693c34ec35686aa3e378394722e4746d1382c313da2070b。随包 index.html 独立 2,864,499 字节、试制纸谱.pdf 1,141,427 字节、切割图.svg、使用说明和来源许可。模板与对应音乐已从浏览器的下载按钮取得。工坊版使用本机纸卡八瓣花纹，离线按八个音名回填。二维码只在正式站及本机开发页生成，分享包没有测试端口。随包保留 CC0 环境光与代码依赖许可。
- 以项目自带 esbuild 打包同一 React 组件和 Three.js 模型，注入已有光照文件，替换网站导航和网络按钮，关闭麦克风入口，内嵌资源使用 CSP 限制。开发夹具在 work/v8/exhibit/offline.cjs 和 offline-check.py。核对 ZIP 成员与完整性，解压到独立目录，在禁网 Chrome 1366 × 850 与 390 × 844 触控模拟两轮 file:// 实测。无页面错误、HTTP、WebSocket 或媒体权限访问。说明、自动播放、示例修音、本地 WAV 导入、纸谱 PDF 与 SVG 均可用。取八个播放频率，核对随包曲 C4 E4 G4 A4 A4 G4 D4 C4。复量 A4、SVG 孔位，查看纸卡。截图和结果在 outputs/v8/exhibit/proof-MusicBox-Workshop 与 proof-unpacked-kit。
- 以上均为本地试制依据。真实人声、打印、15 音机芯、实体手机、客户签收与发布另验。

## 23:00 · 分享复核

增加分享实测，Chrome 在 49325 的 --case score、--case input 中以隔离的剪贴板函数接收数据。1366 与 390 进入合成示例修音、缺音 WAV 补音两条路径，四次读回的 URL 与当前源及 space=play、demo=music-box、规范 lens 逐字符一致，无文件名。对应记录在 outputs/v8/exhibit/hum-share。

## 23:02 · 主工作台入口

主控合入 f3a6c0f 后，49331 Chrome 使用脚本拦截成临时访客，执行 scripts/verify-music-box-hum.py 的 all 和 scripts/verify-music-box-hub.py。九组转谱与屏幕场景和桌面、390 两次完整交接均通过，无网页报错或账号写入。演奏、原速拨弦、改谱、私人图手工导入、音乐瓷编辑和清理已实测。试音与设备均为内存合成。证据在 outputs/v8/exhibit/hum-integrated 和 with-hum-integrated。
