# 007 扩展 · 代码影像实验「潮汐剧场」

## 方向与验收

从 [GPT-6.3 Astra 发布案例](https://openai.com/index/introducing-gpt-6-3-astra/)、[Hacker News 对可控镜头的讨论](https://news.ycombinator.com/item?id=50858936)及 [Reddit 关于代码短片的讨论](https://www.reddit.com/r/singularity/comments/1yikrv2/gpt63_astra_created_its_own_launch_video_through/)选取一个可以现场验证的能力。HN 引用的 [X 原帖](https://x.com/Dimillian/status/2131468152685121921)直连受限，参照论坛文字。复用的是代码编排时间与镜头的思路。本站围绕夜航港湾另做一个可控制的海岛灯塔微缩场景。不把案例来源当作本站调用了某个模型的证明。

- 访客从游戏与 Demo 或分享链接进入，拖动时间，改变日照与镜头，看到船、塔灯、波浪和星空随时间变化。能暂停、回放并保存动图或短片。
- 浏览器使用 Three.js 实时计算，时间轴是唯一时间源。输出使用本站同一场景渲染的循环片段。保留静态替代与可下载文件。隐藏页面暂停，离开释放资源，关闭动效后手动操作仍有效。
- 此演示作为游戏与 Demo 内嵌作品，独立地址 /?space=play&demo=tide，不计入游戏数和云存档白名单。

## 计划与清单

- [x] 在 lib/hub/catalog.ts 及导航中登记展示入口，移除游戏大厅的重复目录请求。
- [x] 在 components 和 lib/hub 实现懒加载场景、播放控制、分享与导出，静态预览在 public/assets/hub。
- [x] 浏览器验证桌面与触屏尺寸、暂停和回拖，抽帧检查实际导出，记录静态替代与模型调用边界。

## 复现

在项目根目录启动 `pnpm dev --host 127.0.0.1 --port 5173`。在已安装 Chrome、Python、Playwright、numpy 和 imageio-ffmpeg 的开发环境执行 `python scripts/lantern-score.py`，再执行 `python scripts/render-tide.py`。脚本通过网页标准时间轴采样 432 帧，输出 1280×720、24 fps 的 H.264/AAC 视频及 384×216、10 fps 的 GIF。预览为第 26 号图像。截图中间文件留在忽略目录 `outputs/v5/film`。浏览器和光栅化环境不同会带来像素差异。

2026-12-12 使用 Chrome 在两种本地构建流程验证暂停、时间、调角度、分享和降级播放。FFmpeg 完整解码 MP4 和 GIF，无错误，时长均为 18.00 秒。见 [007 测试记录](TEST-RECORD.md)。
