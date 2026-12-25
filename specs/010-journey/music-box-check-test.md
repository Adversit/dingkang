# 010 T08 · 纸带校对验收

对应[专项规格](music-box-check.md)，北京时间。使用计算夹具、浏览器合成照片与仓库公开授权示例。真实照片、实体打印、机芯与手机待另验。

## 2026-12-25 23:09 · 几何与检错

node --experimental-strip-types --test tests/music-box-check.test.mjs 四组通过。单独推导的梯形投影、倾斜、四分之一圈旋转、倒向、翻面、随机加噪、无印记、低对比、偏孔、漏孔、错轨、多孔、重复同音、两端音轨、空白、截断和交叉四角均有断言。在同一照片上切换目标谱，读数保持不变。首次比较揭示最底音轨可能返回 JavaScript 的负零，改按最近正索引取整，原断言重跑通过。

## 23:11 · 模拟纸面

在 49325 以本地浏览器模块读取 printStrip 生成的 1600 × 728 像素斜置样张，叠加亮度渐变和确定性噪声。三首预置、全 C4 与全 E5 各一次。五张均识别到进纸端，第三拍漏打、第五拍错轨、第七拍多孔，其余拍对齐。从样张像素开始到完成方向与判读，Chrome 桌面此次五次测得 24.6 至 51.9 毫秒，未计生成、读取文件与绘制。夹具在 work/v8/exhibit/demo-check.mjs 和 demo-check.py。

## 23:22 · P1 到 P4，桌面与触摸

- 本树独立 Vite，`python -B -X utf8 scripts/verify-music-box-check.py http://127.0.0.1:49325 --out G:/AI_projects/1124/outputs/v8/exhibit/check-v2`，退出 0。禁用 WebGL 和动效，以 Chrome 无痕临时上下文验证 1366×850 桌面与 390×844 模拟手机，另查 320×640、812×375、1024×768 边界及手动调节版面。截图、原始导出和 all.json 在该输出目录。
- 下载并重新导入 1600×728 倾斜、亮度渐变及噪声的模拟样张，8 拍分别为对齐、对齐、漏孔、对齐、错轨、对齐、多孔、对齐。第 3 拍目标 G4 距进纸端 72 毫米、距下边 14.5 毫米，第 5 拍读到 C5，第 7 拍读到 A4 和 D4。按判读重做，导出的 SVG 为原谱 8 孔。人工看过 390 模拟截图和 1200×1550 校对单，均建议整条重做。单独漏孔给出补打，弱对比优先复查，全对齐的纸带显示八拍对齐。
- 合成声部采集主振荡器设定值，原谱 262、330、392、440、440、392、294、262 Hz，孔位 262、330、440、523、392、440、294、262 Hz，漏孔静音，第 7 拍同时调度两孔。进入手动调节后所有音频上下文关闭。键盘微调、触屏拖角、掉头、翻面、取消、Esc 回打样可用。
- 旋转、上下镜像可识别，无遮标时自动定向，抹除标记后手动确认。裁断、纯白、错比例、坏文件、SVG、超尺寸、超 12 MiB 拒绝，延迟解码时关闭再开不会串图，可重试。校对前不载入扫描模块，校对内未触发媒体设备访问、存储写入、外站请求或非 GET 请求。原配方地址保持。测试图均程序合成，不读相册。
- `node --experimental-strip-types --test` 运行 music-box、music-box-hum、music-box-check、lantern-share-qr、astra-studio、astra-kiosk、porcelain-mesh，49/49。专项 ESLint 和本树 `tsc --noEmit --incremental false --pretty false` 退出 0。

## 23:26–23:27 · P2、P3、P5，格式与原流程回归

- 49325 上的 `scripts/verify-music-box-check.py` 扩展检查已过，证据 check-v4。模拟下载被拒、声音被拒和解码不可用时，校对弹窗分别给出错误，其他功能可继续。90° 竖拍、180° 倒向、翻面与质量系数 0.83 的 JPEG/WebP 均能读出相同的三处异常并保留模拟标记。首拍弱对比改为待查时不发声，试听序列从第二拍 E4 起。标记按样张版式的四个色点推定，裁切、压缩过度、改色或缩放可能需人工辨识。
- `python -B -X utf8 scripts/verify-music-box.py http://127.0.0.1:49325 --out G:/AI_projects/1124/outputs/v8/exhibit/after-check` 退出 0。Chrome 159.0.8154.113 的 1366 与 390 两模式 144 拍/分音间隔均为 416.667 毫秒，标记触发相对 Web Audio 调度误差绝对值上限本轮 21 毫秒。A4 与裁卡 144、300 dpi 双识别器回读，3D/无 WebGL/丢上下文、低动效、无声音和 PDF 重试均过。另跑 `scripts/verify-music-box-hum.py` 的 `--case score`，设备与地址同上，证据 check-hum，哼唱合成示例的原始间隔 470 至 820 毫秒，97 拍/分的校正间隔 618.557 毫秒，SVG 孔位一致。
- 812×375 模拟横屏的调角页初版需要滚动确认。收拢工具栏，竖图在解码后沿长边展开，保持红色标记识别方向。`--case sizes` 在 320、812、1024 三种宽度测试调角弹窗的 scrollHeight ≤ clientHeight + 1，截图 check-angles/812-sizes-edges.png 确认操作与取消同屏可见。

## 23:29 · P1 至 P5，交付复核

- 最终代码在 49325 上重跑 49 个 Node 用例、专项 ESLint、全树 TypeScript 与 `scripts/verify-music-box-check.py` 完整用例，退出 0。Chrome 159.0.8154.113 的核对记录在 outputs/v8/exhibit/check-current/all.json，照片用程序样张，媒体接口在浏览器测试中禁用。
- 工坊交付物为 `outputs/v8/exhibit/MusicBox-Workshop-Inspection.zip` 及同名目录，4,476,795 字节，SHA-256 `ba5a7846e4080de1c4405f4705c7e3c48e653155d4f8dd5a97f797f843f49d17`。保留上一版 MusicBox-Workshop.zip。新包 7 个平铺文件包括独立 index.html、使用说明、来源与许可、试制纸谱 PDF、切割 SVG、带噪声的模拟打孔样张 PNG、模拟校对单 PNG。使用 97 拍/分的 C4 E4 G4 A4 A4 G4 D4 C4。下载数据来自当前应用交互，离线环境用乐谱花纹替换联网二维码，移除工作台与话筒入口。
- work/v8/exhibit 下的 offline.cjs 打包、offline-check.py 断网校验并导出、kit-v2.py 封装，临时脚本不进产品目录。ZIP 的 CRC、平铺文件名及逐件比对通过。Chrome 在原目录与解压到 unpacked-check 后均经 file:// 断网打开，1366、390 两端实操 3D、八拍播音、说明、合成示例、本地合成 WAV、A4 210 × 297 毫米单页与 8 孔切割图。无网页连接、WebSocket、权限和控制台错误，记录在 proof-MusicBox-Workshop-Inspection 与 proof-unpacked-check。
- Chrome 断网完整校对用例在 verify-inspection，Edge 159.0.4402.78 断网复核解压版在 verify-unpacked。后者使用 `scripts/verify-music-box-check.py file:///…/unpacked-check/index.html --browser msedge --sample …/unpacked-check/模拟打孔样张.png` 读入随包样张，拍号、旋律与原谱 SVG 对照通过。两端复查 3 种格式、转向、失效场景、七种浏览器用例，核对角点调整及窄屏截图。保留真实个人照片、工坊纸样、实物机芯、手机硬件和客户体验为待验证项。
