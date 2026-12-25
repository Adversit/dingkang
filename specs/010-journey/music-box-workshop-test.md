# 010 T08 · 工坊拼版验收

对应[工坊拼版规格](music-box-workshop.md)，时间为北京时间。使用合成旋律、公开示例、临时浏览器设备和沙盒文件，无真实用户资料。

## 2026-12-25 23:31 · 集成基线

主树已合入 38c522c，在本树运行 `python -B -X utf8 scripts/verify-music-box-check.py http://127.0.0.1:49331 --out G:/AI_projects/1124/outputs/v8/exhibit/check-main --case check`。Chrome 1366 × 850、390 × 844 均通过。经真实工作台打开八音盒打样、校对模拟纸带、导出单据和切割图、比对原谱和孔位、调角、重新导入、退回，保持 URL 和存储不变。该项为拼版开发前的主站回归。

## 23:40 · W1、W2 和初版纸样

- `node --experimental-strip-types --test tests/music-box-workshop.test.mjs` 四项通过。正式与本地来源、同孔异速、两位批号回填、重复与伪造链接、冲突、删除后重加、1/5/6/30/31 条的数量边界。组件预览改成在下一次绘制前刷新并取消过时帧，专项 ESLint 及本树 TypeScript 检查退出 0。
- 49325 独立预览在 1366、390、320、812 四种宽度截图。用 `pdftoppm -png -scale-to 1200 -singlefile` 复核五条纸样。完整裁框、标尺、进纸端、低音 C4 在下、打孔位、右端竖排恢复码、打孔/试音/交付勾选位与来源可辨，首版截图在 outputs/v8/exhibit/workshop-first。初版横屏落入纵向列表，后续将窄高横屏改为并列版式。

## 23:43–23:45 · W3、W4，工坊实操

- 在 49325 Chrome 运行 `scripts/verify-music-box-workshop.py`。1366×850、390×844 的 core 与 limits、320×640、812×375、1024×768 的 layout 均通过，记录在 outputs/v8/exhibit/workshop-review 和补充编号后的 workshop-w2。A4 实际尺寸、每页校准尺、裁框及每条勾检框都按 12 像素/毫米栅格检查。5 条 40 孔、6 条 48 孔、30 条 240 孔的中心和孔径逐一核对，6 条的第 2 页与 1 条重印的剩余格为空，换页无旧孔。模拟第 2 页编码失败后可重试，关闭弹窗不会补发迟到的下载。
- 由五条样张的第 3 条原号下载单页，与整批同条的 RGB 通道平均绝对差为 0.1416/255。输入印在纸上的 03 03201210@68 恢复再重印，与直接重印的条带位图逐像素一致。用取得的第三条 PDF 栅格加八个模拟暗孔，以浏览器旋转和 JPEG 编码交给同号校对器，八拍对齐。再用故障样张复核漏打、错轨、多孔以及对应的校对单和返工 SVG。修订后纸带编号进入弹窗、模拟图、校对单与 SVG 文件名；用户导入的模拟图无下载原图按钮。

## 23:48–23:49 · W1–W5，定稿

- 追加“粘贴列表先有链接、后有同一张带的明确编号”用例。旧实现给 01 号，期望恢复 03 号。先收集纸面编号再分配新编号，保持首速，5 组解析测试重跑通过。与 music-box、music-box-hum、music-box-check、lantern-share-qr、astra-studio、astra-kiosk、porcelain-mesh 一起用 `node --experimental-strip-types --test` 共 54/54。专项 ESLint 与全树 `tsc --noEmit --incremental false --pretty false` 均退出 0。
- `python -B -X utf8 scripts/verify-music-box-workshop.py http://127.0.0.1:49325 --out G:/AI_projects/1124/outputs/v8/exhibit/workshop-final` 七组通过。有效列表后遇错源、HTML、额外身份字段、短码错误、同号异谱、31 条超限，旧清单保留，不请求所贴链接。原始文本留在输入框内供修正。页面不读设备、无新增存储写入、无非 GET 或跨站请求。重新打开打样仍有原批。补测桌面与触屏 `--case core`，关拼版和打样后按键改第一拍，再用 Enter、空格打开拼版加入当前曲，原有两条保持，第三条是新谱。返回后主谱可恢复。结果在 workshop-handoff。
- 同一独立入口下重跑 `scripts/verify-music-box.py` 全部、`scripts/verify-music-box-hum.py --case score` 及 `scripts/verify-music-box-check.py` 全部，输出依次为 workshop-original、workshop-hum 和 workshop-check。原 3D 播控、无 WebGL 与上下文失效、声音重试、低动效、单人 A4、二维码、PDF 重试、SVG、合成哼唱和纸带校对回归通过，原谱实时演奏仍为 144 拍/分时每拍 416.667 毫秒，桌面与手机模拟的整张及裁卡 QR 在 144、300 dpi 均被两种识别器读回。

## 离线教学套件

- 产物 `outputs/v8/exhibit/MusicBox-Workshop-Classroom.zip`，5,851,982 字节，SHA-256 `f90e592e1d2580a86374fd2f2515a5ee5b1f9290c79ddab65b80046461ecb5d3`。同名目录保留。10 个文件平铺，含 index.html、先读我、材料许可、试制纸谱和切割图、五条示范、03 号重印、该号正确和失误模拟图、模拟校对单。先前两个交付包保留。纸面短码 03 03201210@68 可独立找回第三条。
- 夹具 work/v8/exhibit/offline-workshop.cjs 含原导航与工具分支 backLabel 可选签名的等效离线说明入口核对。原站返回逻辑归主控。用 offline-check.py 在断网 Chrome 159.0.8154.113 下打开 file://，3D、合成声音、说明、PDF、SVG 与合成 WAV 通过，再以新脚本跑拼版七组完整用例。pack-classroom.py 比对逐件内容、CRC 与十项文件。解压到 workshop-reopen，Chrome 断网再跑原工作流，Edge 159.0.4402.78 使用 `scripts/verify-music-box-workshop.py file:///…/workshop-reopen/index.html --browser msedge --kit …/workshop-reopen`，复查七组以及补测同设备交接。两张随包模拟图分别得到全对齐和三处异常，主曲没有被换成第三条。输出目录为 proof-MusicBox-Workshop-Classroom、workshop-standalone、proof-workshop-reopen、workshop-edge、workshop-handoff-kit。使用 Poppler 复查最终五条 PDF 中文、版式与校准尺。
- 浏览器为 Windows 桌面与触屏模拟。实机手机、打印机边距、机芯厚度和连击、真实拍照及活动客户签收待验。主站本次拼版合入和部署由主控另记。
