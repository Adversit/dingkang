# T10E · 在线领取四份纸样

## 计划和约束

客户在工作台试产品时可直接带走学生练习，不必下载大型成品。下载入口跟随真实场景。把四份原件加到全站首页会挤占常用操作。给每个主题写单独下载逻辑容易让同一个活动得到不同的资料。因此在既有方案预览和纸带打样中放同一组原生文件链接，继承外层配色。

## 两轮核对

- 作品集公开入口 → WorkBrief → proposalFor、work.scenarios 和 productSheet。选择家乡的「研学活动」展示 30 分钟读图课，其他场景保留原方案。备注不进链接或 PDF。保留已生成 HTML 下载和自定义方案，不把试课活动中的控制项写入用户方案。
- 八音盒 HubLaunchpad → MusicBoxStudio → 打样对话框 Proof → 试音、SVG、拼版、模拟校对。15 分钟的八拍共创只在网页打样界面提供，明确固定练习用原曲，不替换用户改谱和纸型。已有离线包从自己的入口读纸。检查独立 HTML 构建不发外部请求。主题配色由现有空白区继承。
- 发布文件 public/assets/lessons/{field,score}/{student,teacher}.pdf 是 scripts/showcase/sheets.json 已审过的同字节原件。核对 PDF 署名、隐私、A4、文件名，保留生成源和上游许可。assets 静态目录排除鉴权代理，原生点击才 GET，无账号 ID、查询参数、存储、后台和迁移变化。组件 components/LessonPapers.tsx 与同名 CSS module 维护下载地址与文件名，两个调用点不再重复文案。无旧下载入口要删除。

## 检查单

- [x] 仅在场景内可见，不默认下载。四主题、手机和桌面，触控和键盘保存，能切换到其他场景并恢复。失去联网时用户仍可保留已有生成流程，资料离线副本由独立包提供。
- [x] PDF 哈希、页面数、署名/作者信息和名称检查。调用已有浏览器流程复验两处界面，无弹窗导航与账号泄露。已做出的文件继续可导出。
- [x] 21a546e 已在正式站复查下载，回执和真机验收边界见测试记录。发现的文件名问题与上线后复验单列。

### 02:07 · 键盘关闭

桌面实测 Esc 关闭打样时浏览器没有把键盘焦点交还「做纸带」。Proof 原来在异步 effect 清理时关闭已经卸载的 dialog。参考 WorkBrief，在 React 布局清理阶段关闭仍挂接的原生窗口，让浏览器按打开时的焦点复位。保留用户谱面、待写清单、重新排版和弹层清理。检查不下载和下载后 Esc、按钮关闭、嵌套校对及拼版返回。

02:10 范围补充。work/v8/focus.py before2 实测「哼成纸谱」、嵌套「校对孔位」「工坊拼版」退出均回 BODY，触发加载时禁用原按钮会让焦点离开。MusicBoxHum、MusicBoxCheck、MusicBoxWorkshop 同样在布局清理阶段关闭原生对话框，加载时用 aria-disabled 保持触发按钮焦点并在 openTool 拒绝再次启动。拼版导出时保持已有锁定。320 宽产品方案抬头单字换行，WorkBrief.module.css 按词组换行。验收重跑相同操作和窄屏下载。

### 02:16 · 正式站纸样命名

真实 Chrome 收取的行唐两份 PDF 字节正确，浏览器文件名却为 student.pdf 和 teacher.pdf。HEAD 复核 /assets/lessons/field/student.pdf 为 Content-Disposition inline，带 filename="student.pdf"。本机无此响应头。用户领取两份课堂材料后无法由文件名区分。

用现有 vercel.json 路径响应头修正这四个文件，沿用路线 KML 的双文件名方案。四个 HTTP 入口各保留一个唯一 ASCII 文件名和一个与组件下载名一致的 UTF-8 文件名，域名、区域、部署框架、PDF MIME、文件原件及非 PDF 路由保持原样。无新脚本下载或网络状态。验收以 tests/lesson-papers.test.mjs、原地理文件响应测试、实际 HTTPS 响应头和 Chrome 下载文件名及内容为准。
