# 009 · 音乐瓷

2026-12-19 23:28，北京时间。T58 属于 AC07、AC11、AC12、AC14。场馆想让一段小小的参观体验变成某个人专属的纪念品。观众以八拍做一件器物，给朋友看、让音乐重响，策展人能把同一件模型交给展厅或合作工坊。现场不需要登录与购买点数。

## 计划与依据

[Princessehof 曾展出声波控制纹理的陶瓷](https://www.princessehof.nl/en/about-the-museum/news/2020/3d-clay-printer-in-the-princessehof)，[Unfold 的虚拟拉坯](https://unfold.be/pages/l-artisan-electronique.html)允许亲手塑形。取「人可以改变作品并带走」的思路。本站原创器形、釉面和谱面，直接在浏览器中演奏。以先体验再选工艺的单屏替代设计表单。固定视频缺少一人一器的能力，上传照片还会让场馆处理私密素材。选择只用公开数字曲谱的实时三维。本作由 AI 辅助编程实现，用户侧以参数算法即时执行。

- 第一遍核对入口到交付。万花琴、作品集、游戏与 Demo、站内搜索及命令菜单进入同一独立舞台。首帧已有完整器形。旋转、俯视、调一拍及播放直接见效。导出区后置规格和尺寸。
- 第二遍核对曲谱分享、刷新、后退、换主题、手机、舞台隐藏、文件格式、模型材质、打包、目录接口、隐私边界、带参入口及失败分支。没有个人数据库、接口写入、访客标识、第三方模型调用、预制视频或用户素材。复用现有同源二维码允许列表和音乐合成器。
- [形体与数字文件](porcelain-mesh.md)由 curation_v7 同步负责。主控负责导航、交互、画面、釉料、验收与发布。展品分支只交付从万花琴按当前谱子出发的链接。

## 契约与变更清单

1. 单一状态为 `{shape, glaze, lens}`，其中 Lens 取自 `lib/astra/instrument.ts`。`/?space=play&demo=porcelain&lens=1.0.57.43.92.02354213&shape=plum&glaze=midnight`。器形 plum、pear、bowl，釉面 midnight、snow、jade。缺项按公开默认值，非法项与重复值给出提示。仅保留谱子、器形和釉面分享。私人图片和名字、站主偏好、手记与文件均不进入模型和链接。x/y 控制绘制，film 决定音色，notes 决定起伏与纹样，tempo 决定速度。舞台相机和播放进度属于临时状态。
2. `lib/porcelain/{vessel,model-export,recipe,glaze,stage,card}.ts` 生产几何、程序绘制的着色与金属粗糙度、灯光、二维轮廓和数字纪念卡，三维与文件共用同一几何。米制 GLB 附纹理，无场景、用户信息与外链。二进制 STL 按毫米和 Z 向上供打样讨论。打印强度、收缩率与材质须由工坊评估。通过 [Poly Haven Studio Small 08](https://polyhaven.com/a/studio_small_08) 的 [CC0](https://polyhaven.com/license) 环境对陶瓷采光，在 public/assets/porcelain 记录来源。资源按需取用，失败后保留定向光和可操作状态。
3. `components/porcelain/` 承接舞台与控制。八拍用触控、鼠标、键盘修改与试听，改变整曲、换器型和釉面、回到来访版本。首次主动操作才启用音频，离开与后台停止。用户禁动效时，拖动、选音和播放仍有静态反馈。导出期间锁定同一版本，失败可重试。无法运行 WebGL 时展示当前几何的轮廓和纹样，仍能演奏和取文件。
4. `app/page.tsx` 与 `lib/hub/{space-navigation,catalog,launchpad,share-qr}.ts`、`components/{HubLaunchpad,HubCommandPalette,GameHall}.tsx` 及大厅样式、作品预览、万花琴入口、`tests/{games-api,hub-launchpad,hub-spaces-v5,lantern-share-qr,porcelain-*}.test.mjs`、`scripts/verify-porcelain.py`。沿用公共展示目录，无新增模块存档或个人 API。清理旧四项写死断言、仅允许万花琴保留 lens 的条件和跨空间残留，二维码拒绝无关参数。原作品直达和旧档保留。规格以最终差异校核。

## 验收

- [x] P1 从大厅、搜索、命令、万花琴和分享直达。作品集可找到该件。浏览器往返、主题和清除参数正确。未指定时立即可用，异常谱面有提示。
- [x] P2 鼠标触控及键盘能改八拍、转动、查看、试听。九组器型与釉面有可辨识差异，320、390、横屏 812、桌面无错位。移动焦点与控制尺寸可用。真实光影、播放中换拍、隐藏与减弱动效均有证据。
- [x] P3 生成和解析下载的 GLB 与毫米 STL，核对纹理、接缝、内外壁、朝向、尺寸与闭合。卡片二维码能复原同件，分享与导出失败可恢复。真实打印或客户接收另计。
- [x] P4 禁用 WebGL、手动丢失图形上下文、环境图故障、禁用声音均可继续操作，图形内存与后台动作可释放。核对 HTTP 访问和个人数据边界。
- [x] P5 两种构建、Node 回归和生产再访。按设备、网站和外部验收口径写入测试记录。

## P6 · 分享作品的首帧

在 Next 的流式输出和浏览器接管之间，以主站当前路由的作品参数为唯一来源。入口 app/page.tsx 从框架参数初始化 routeSearch，仅补入四个作品字段 lens、indigo、shape、glaze，保留空串和重复项。后续沿用原导航和编辑器写入。lib/hub/space-navigation.ts 与 HubLaunchpad 把首次查询原样交给 AstraStudio、PorcelainStudio。删除两个组件用空串代替服务端参数、挂载时自行读地址的逻辑。保留原校验、主题、重置、历史、离线和账号边界，没有新存储或网络协议。

- [x] P6 服务端原始 HTML 与接管后的首个有效组件都指向蓝印、指定釉色与形状，伪造重复键按原错误处理。Node 测查询，浏览器测初次响应、可见区域唯一性以及换主题、返回、修改、下载和失败。verify-astra-kiosk、verify-porcelain 用可访问 region 锚定唯一公开作品。verify-brief-product 的错误分别以应用内提示和原稿输入区为范围，保留提示内容断言。

入口复测见[整合记录](TEST-RECORD.md)与[作品验证](porcelain-browser-test.md)。第三轮 5dcc9b6 的线上首帧和进站已单独核对。
