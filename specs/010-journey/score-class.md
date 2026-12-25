# 010 T08F · 八拍里的星光

2026-12-26 01:55 北京时间，基线 a864601。Spec Kit 前置返回 010-journey 和任务清单。承接八音盒工坊、校对和演奏短片。对象为带领 1 至 5 人小组体验的学校或研学老师。目标是无屏也可合作改写一段八拍旋律，有设备可在原工坊演奏、辨听和分享。

## 两轮核对与方案

1. A4 学生用纸一组一张，保留足够书写空间与完整示例。先沿音高唱，再轮流选拍改写，在听辨和读图中找出差别。教师用纸一人一张，含时间分配、设备准备、示范曲、课堂提问和校对答案。两张可分开印。音符、齿轮和上行星图采用内置矢量图形，以音名、线条和形状保留黑白可辨性。选择独立印刷稿，不往站点增加入口。
2. 复核离线时钟入口、MusicBoxStudio 的音阶与还原动作、打样与 MusicBoxCheck、工坊和短片记录。唯一基准为随包的 97 拍/分八拍 02344310。音名顺序以 music-box-score.ts 为准。照现有模拟样张给出第三拍漏、第五拍错、第七拍多三处读数。须先还原到初始谱再做校对。以音名对照表代替打孔图，不复制正式纸带，不把纸面练习当作实体工具。设备不足时用手指击拍、唱和纸笔记录。

## 契约和验收

- 范围为本页和 scripts/score-class。无状态写入、不访问用户文件，不改路由、应用、历史或旧交付。无需服务器或外部依赖的页面。以同一套内容生成 student.html、teacher.html，用本机 Chrome 文件模式打印为同名 PDF。无二维码、账号、姓名、上传、字体下载或声音采集。出品与适配边界随页保留。
- 交付至 outputs/v8/score-class，证据与命令另列 CHECK.md。若谱面、样张答案、文件字节、页面数量、溢出、字体或文字提取检查失败，终止构建并指出对应页面。A4 以 210 × 297 毫米为目标，容差 0.5 毫米。装置与实体打印待现场确认。
- [x] F1 两张分别 A4 一页，检查整体、页边及写字区，图文与答案清晰可辨。
- [x] F2 对照随包八音、速度、示范修改、模拟样张三处读数与实际操作标签，检查角色和无屏替代。
- [x] F3 断网打开 HTML，PDF 字体内嵌且可读，逐页渲染复看，复核输出清单、脚本和验收记录。


## 验收记录

2026-12-26 02:02 北京时间。以 Python、Playwright、PyMuPDF 和已安装 Chrome 159.0.8154.113 生成并复核。所有动作均使用 file 本地文件，未启动服务。完整记录见 outputs/v8/score-class/CHECK.md。HTML 使用系统字体，固定交付版以嵌入字形的 PDF 为准。

```powershell
python -B -X utf8 scripts/score-class/build.py --out outputs/v8/score-class
python -B -X utf8 scripts/score-class/verify.py --out outputs/v8/score-class --evidence work/v8/exhibit/score-class/evidence --workshop outputs/v8/exhibit/music-film/delivery/MusicBox/index.html
python -B -X utf8 scripts/score-class/verify.py --out outputs/v8/score-class --evidence work/v8/exhibit/score-class/pickup --workshop outputs/v8/exhibit/music-film/pickup/MusicBox/index.html
```

| 验收项 | 对应实现 | 实测 |
| --- | --- | --- |
| F1 | build.py 内置机芯插画、旋律和音名，paper.css 页面与书写区 | 各 1 页，209.89 × 297.01 mm，文字最小 10 pt，最小文本边距 10.24 mm，八格内高 16.47 mm。彩色和灰度复看图文清晰 |
| F2 | verify.py 对照离线八音盒 | 两个实际交付版本均验证 97 拍、A4 上调到 C5、还原和模拟样张，3 漏 G4、5 错至 C5、7 多 A4，其他五拍相同。试听与停播是同一按钮的两种状态，修正早期夹具的按钮定位后双版本均通过 |
| F3 | verify.py 复读页面、打印文件和移动视口 | HTML 320、390 与 1366 宽度无横向溢出，修正手机插画与节奏文字重叠并增加边界检查。无网络、页面错误和隐藏文件。设备实际打印、纸带机芯和学生现场活动待核实 |

交付版本学生 PDF 的 SHA-256 为 875e5e229295199d3a774db7d053e5e46ef8d19aa43a67d541f6ef6e6cbdcac1，教师版为 6997564d7f28b8e44e6438aff9fa77f5b931f9ceaa7dc3e8b494ff505152a14a。再次打印会更新时间元数据。
