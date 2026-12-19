# T68 · 行唐，村与镇之间

承接 [T62 地图](village-atlas.md)、[风过枣林](village-music.md) 与 [旅行邮戳](village-postmark.md)。2026-12-20，北京时间。访客愿意带走的成品是一支能发给亲友、在展会播放的行唐竖屏短片。进入原地图后点相机，在明信片旁点一次录制，结束后自行预览和保存。没有账号、麦克风、摄像头、屏幕权限或上传步骤。

## 两轮方案核对

1. 首轮从主站地点白名单、原生入口 `game.mjs` 的 `showGeography`、`fair/geo.mjs` 的 `openMap`、`geo-panel.mjs` 的明信片弹窗，到 `geo-camera.mjs`、`geo-scene.mjs`、`geo-plan.mjs` 和 `geo-print.mjs`。窗口录屏会包含控件并要求敏感授权，缩放现有 PNG 无法形成屋顶和地形视差。采用同一场景、独立竖屏镜头、实时画布合成，只采集干净画面。重新取景沿用当前渲染器，禁止在后台运行离线视频任务或另造地形。动效只在明确点击后开始。
2. 次轮复核 `world.mjs` 及存档、`geo-data.mjs` 的真实路线和高程、`geo-music.mjs` 的声部、`geo-qr.mjs` 的公开目标、资料许可、模态窗口焦点、用户切换视图、上下文丢失、原图下载和释放断言。浏览里程与相机仍由地图拥有，乡集任务和旧行走存档由原游戏管理。短片会话只持有计时、媒体轨、独立镜头、预览对象 URL 和界面状态。不开第二个 WebGL 上下文，不写入浏览位置、设备信息、账号、URL、历史、存档或后台。地图原有照片、分享、旅行声音开关和取景点保持。

## 编排与输入输出

- 取同一条 127 节点、约 5.32 千米的公开路网推算线。西李庄村近景掠过瓦顶，拉到全程让橘线沿道路展现，口头镇从另一角度转入街巷，最后看镇北的口头水库。水库作为另一个地点，路线仅连接村与镇附近的路网节点。原始地名与地方信息见 `guide.mjs`。成片有行唐地名、清晰的资料提示和公开 route 邮戳，不显示具体用户所在里程。注明艺术示意和来源。片中无外部素材、定位或真实住户信息。
- 音乐来自已有原创《风过枣林》的旋律、声部和铃声，按八小节重排约 18.9 秒。音轨来自 [Web Audio 的媒体流目标](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createMediaStreamDestination)，不触碰设备音量。独立音频资源随录制释放。预览由用户控制播放。音频不可用时说明原因，可主动选择无声成片。
- `#geo [data-geo=photo]` 打开既有 `.geo-post`，保留 1200×1600 PNG。新增 `[data-geo=film]` 打开 `.geo-film`。实时视频目标 9∶16，按设备和实测帧率调节。用 [Canvas captureStream](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream) 与 [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)。优先支持 H.264 的 MP4，其次 VP9/VP8 的 WebM。按实际 MIME 确定扩展名，等待 [最终数据和 stop 事件](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/stop)，实际可解码后给出预览与保存。单纯能力查询不足以通过验收。
- 三维可用时使用同步重绘的 WebGL 画布和地面投影。无 WebGL 或主动选择平面时，用同源平面重绘并保留路线动画。地图数据缺失沿用原有实有图层，明确告知。录制后台不可见、失焦、上下文丢失、失去音频、主动取消和退出均停止录制，清除在途回调及画面引用，恢复原地图。禁止下载空文件，失败可回到原 PNG。用户点击关闭后撤销临时资源。主站 CSP、其他内容、账号和素材包不改。
- 范围限 `public/apps/xilizhuang-koutou/fair/{geo.mjs,geo.css,geo-panel.mjs,geo-film*.mjs,geo-music.mjs,geo-print.mjs,geo-scene.mjs}` 与本专项脚本、测试和两份文档。原有相机、配乐播放器、地图直达、截图、主题和下载链保留。移除明信片底栏仅有单一图片动作的布局限制，避免新增另一个导出入口或复制场景和整首乐谱。

## 交付与资料复核

- `geo-film-shots.mjs` 负责镜位、投影与标题，沿用 `geo-print.mjs` 里的行唐枣枝和 `geo-qr.mjs` 的全程邮戳。第一镜把枣枝作为前景，第二镜按实际路网推进橘线，第三镜移到镇上，第四镜看水库并落款。偏好减弱运动的访客使用四个稳定镜位。尾卡二维码固定到 [公开路线](https://dingkang.vercel.app/?app=xilizhuang-koutou&map=route)。
- `geo-film-record.mjs` 采集实时画布与独立的《风过枣林》短版。旅行音乐开关决定录制时是否外放，成片默认带原创音乐。音频不可用时由访客主动选择无声版。桌面三维使用 1080×1920，触屏、小窗口和平面模式使用 720×1280。手机浏览器自带的播放、另存和相册权限由设备决定。
- `geo-film.mjs` 负责准备、录制、播放检查、预览和失败状态。保存按钮出现的条件包括媒体文件非空、浏览器触发可播放事件、分辨率匹配，以及可读时长处于 12–20 秒之间。保存链接复用预览对象 URL。MP4 无法播放时可转录 WebM。退出时统一释放，页面切到后台后重拍需要重新点按。
- 2026-12-20 复核[河北省文旅厅的第五批非遗项目](https://whly.hebei.gov.cn/c/2019-10-09/558912.html)，行唐口头镇歌谣属于民间文学。短片的原创配乐与名录项目分开署名。水库在镇北的位置依据[石家庄市水利局资料](https://slj.sjz.gov.cn/columns/263212c3-e4c7-4aa9-b273-2e02d2089b4e/202608/04/7648a7d3-1f62-44b1-929a-930b434f6796.html)，郜河上游位置与[市级公开报告第 144 页](https://xzspj.sjz.gov.cn/attachments/1/202602/13/%E8%A1%8C%E5%94%90%E5%8E%BF%E7%9B%8A%E7%94%9F%E7%A7%8D%E7%8C%AA%E7%B9%81%E8%82%B2%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8%E8%A1%8C%E5%94%90%E5%AE%B6%E7%A6%BD%E5%85%BB%E6%AE%96%E5%9C%BA%E6%89%A9%E5%BB%BA%E9%A1%B9%E7%9B%AE20260213152810071.pdf?sid=be8e3472-f1fc-4d26-ba78-a42e2567c0d2#page=144)交叉核实。路网、地名、建筑、地表与高程的具体作者、许可和加工方式沿用 [SOURCES](../../public/apps/xilizhuang-koutou/data/SOURCES.txt)、[FOOTPRINTS](../../public/apps/xilizhuang-koutou/data/FOOTPRINTS.txt)、[COVER](../../public/apps/xilizhuang-koutou/data/COVER.txt) 和 [TERRAIN](../../public/apps/xilizhuang-koutou/data/TERRAIN.txt)。片尾及直达地图提供对应署名与出处。

## 验收清单

- [x] F1 先在浏览器录制小样，核对实际编码和解码，不用离线出片。Node 检查相机连续性、投影、端点、选型和音视频处理。
- [x] F2 桌面、竖屏触控和横屏小窗，主站 iframe 与原生入口。确认四景可辨、带运动、分辨率正确，预览和下载为同一个对象。验证容器、解码帧、声轨和真实时长，检查选取的关键画面及公开邮戳。
- [x] F3 用户取消、Escape、隐藏、失焦、音频拒绝、无编码能力或启动失败、无 WebGL、上下文断开、返回后再录。无假成功，时钟、轨道、上下文和对象 URL 可释放。
- [x] F4 对照录制前后地点、视点、朝向、里程、分享、存档及禁止写入。复跑原图预览、构图、下载、尺寸和扫码，旧音轨与地图核心回归。结果与实机、上线未验证事项写 [验证记录](village-film-test.md)。
