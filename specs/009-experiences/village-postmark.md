# G6 · 旅行纪念图的四枚地点邮戳

2026-12-20 北京时间。承接[西李庄村到口头镇](village-atlas.md) G6。访客拍下眼前的乡景，朋友从纪念图扫码，直接打开同一个公开地点。

## 契约与范围

1. 主站 `app/page.tsx` 从 `lib/hub/theme.ts` 的 `hometownPlace` 读取地点，经同源 iframe 到 `game.mjs` 和 `fair/geo.mjs`。`geo-camera.mjs` 的 `stopNames` 持有地名，`geo.mjs` 持有当前选中地点、镜头及进度。主控负责游客点击拍照时取值、构图、下载和重拍。分享目标与 `lib/hub/share-qr.ts` 已有的四条公开入口一致。
2. 导出二维码固定为 `https://dingkang.vercel.app/?app=xilizhuang-koutou&map=` 加 `route`（全程）、`village`（西李庄村）、`town`（口头镇）或 `lake`（口头水库）。矩阵取自现有 `lib/hub/vendor/qrcodegen.ts` 的 Project Nayuki 实现，代码保留原 MIT 授权。构建时生成四枚静态码，页面不需要加载 TypeScript、调用服务、接收用户 URL 或自行实现编码算法。地图的一般复制链接仍由原逻辑负责。没有新账号、接口、存档、日志和上传行为。
3. 在仓库根目录运行 `node scripts/build-xilizhuang-postmarks.mjs` 生成 `public/apps/xilizhuang-koutou/fair/geo-qr.mjs`，加 `--check` 检测内容漂移。游戏以 `import {drawPostmark} from './geo-qr.mjs'` 使用，`drawPostmark(ctx,place,x,y,side)` 接受 Canvas 2D 上下文、地点和源图像素位置，推荐在 1200 × 1600 原图右下用 300 × 300。以整数模块绘制白底深墨，四边各有至少四格白边。结束恢复上下文并返回 true。非白名单地点、无效尺寸或会被画幅裁掉的码返回 false，保持原图。总图缩放交给展示层。单地点没有任何来访者字段。
4. 选固定矩阵便于核验正式地址与离线复现。没有旧纪念图编码入口需要迁移。保留分享白名单、主站入口和旅行进度逻辑，不引入原图、起点、里程、浏览器位置、账号、私有参数、查询片段和本地预览域名。图中作品和公开里程由主控设计。本站只借用项目已有算法和授权，测试从本机匿名访客运行，无需到生产站发出请求。

## 验收

- [x] G6-P1 · `tests/hometown-postmarks.test.mjs` 与 `--check` 对照既有编码器、地图选项和矩阵内容。验证静区、像素位置、白底、恢复状态、无效参数拒绝、不访问网络或存储。四个固定地点必须互不相同。
- [x] G6-P2 · `scripts/verify-hometown-print.py --base http://127.0.0.1:5173` 打开真实主站地点链接。主站转交 iframe，点击 `#geo [data-geo=photo]` 打开 `.geo-post[open]`，在其中点击 `[data-geo=download]` 取得真实 PNG。核对标题、缩略图、下载名、1200 × 1600 画幅、地点互异和二维码。使用 OpenCV QRCodeDetector 与 QRCodeDetectorAruco 分别解码完整图和缩图，保存本轮图片及扫码证据到 `outputs/v7/hometown-print/`。
- [x] G6-P3 · 桌面、窄屏、无 WebGL 实际操作，核对重拍时画面、地点、比例与控件。合成失败能恢复，返回后仍可正常使用。传入测试用无关查询和片段，检查文件、二维码、网络写入和存档污染。地点链接严格按四个授权值逐字比较，不发送到外部服务。
- [x] G6-P4 · 当前分支实测与未验项分别写入 [专项记录](village-postmark-test.md)。截图与真实下载产物放本机验证目录。运行脚本不发布、不操作账号。手机浏览器模拟与相机、实物印刷、生产站单列。
