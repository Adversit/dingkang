# US1 × US3　花布上盒

## 计划与取舍

先做一件能给客户看的包装样品，再让它接到游戏胜利页。用户点「山礼开盒」即可看完整样片，能换图、名称、落款、主色与横竖版，在浏览器里出片或交给另一位设计师。蓝印对花通关可直接把当前染色的花布贴上去，回游戏继续换色。日常使用从游戏与 Demo 的动态工坊直接打开，不要求先玩。

比较预渲染的固定视频、另开一个建模工具和沿用工坊。前者不便替换花布，独立编辑器需要重复实现模板、素材隐私、声音、下载和上传。采用工坊第五个场景，靠前的展台四份作品按原顺序保留。独立的三维模型文件放在换图附近，只在礼盒场景出现。标签页默认展示打开的礼盒，用户能点「看盒盖」「看内盒」或直接拖时间。窄屏场景选择分两行，其他工具不折叠、不增加起步步骤。

三维采用可掀离的天地盖和分格枣礼，原型为本站原创包装概念。默认图是带线刻山形和枣枝的纸面插画。近景交代盒面材质，抬升后露出内衬，封面与产品分开放稳，最后构图保留盒面、包装、产品和清晰片名。选图完整等比置入，不裁掉标识。色板控制纸张、烫印与棚景，不给用户图染色。短片配乐按开盖落点原创制作。这里不承诺纸张厚度、公差或印厂打样，不代表某地现有品牌。素材由浏览器按需绘制，复用仓库内的 Three.js。

## 两轮检查与接口

1. app/page.tsx → GameHall、HubLaunchpad → MotionStudio → project、image、soundtrack、media、mp4、gif 负责选择、解码、状态、素材、计时、预览和输出。project.ts 的 samples 是场景唯一清单；给 Scene 增加 gift，不新增用户字段。原 Clip 中 template、title、signature、accent、seed、portrait、image 为单一状态。标准入口 /?space=play&film=gift#motion-studio 只选择模板。无图片 v1、带图片 v2 的 dingkang-film 草稿复用同一检查，只给 gift 和 showcase 接纳现有本机静态 PNG 合同。普通链接、提示词、分享、日志不含图片字节、文件名和私人项目。图片仍走 8 MB 文件、解码、归一化与 6 MB 草稿上限，撤销与旧版本保留。
2. 复查游戏的 index、地图、stops/indigo/{main,view,art,style}、成绩印记、导出和重玩，主站活跃同源 iframe 的 data-trip-film、lib/hub/trip-film.ts 、TripStudio.tsx、地图切换销毁、站外独立访问、Vercel 快启分包及 scripts/build-hometown-kiosk.mjs 的单独展台。仅在明确工作台挂载且玩家完成五个落印时新增「做成礼盒」。当前 1600 × 1600 花布的 PNG Blob 复用 hub:trip-film，增加 kind=cloth。父页验证来源、当前 frame、类型、大小、解码后转 gift。原 photo、card、triptych 继续使用 showcase。动作不传账号、分数和偏好，不改变后端接口、存档版本、兑奖次数、八印计数、服务端读写、作品集或管理员授权。离线版和独立游戏继续能保存原图，在工坊手动打开。重新打包匹配公开源码。
3. 预览直接使用真实三维物件，时间轴与独立模型的开盒轨迹共享。GLB 采用 glTF 2.0，场景树里包括米制模型、动画和内嵌贴图，不含网站界面、外链、私有源文件或真实用户信息。独立读取场景树、动画及图片，重放检查初始、过渡和结束的位置。导出过程中沿用 job 锁、进度、取消、隐藏和卸载清理。静帧、GIF、MP4 或浏览器原有降级依照同一秒数、构图、文案和声音规范。没有 WebGL 时提供可换封面的平面方案并标注，模型导出在浏览器本地完成。场景切换、图像变更和错误释放 GPU 对象、旧图片与监听。仅导出 GLB 才加载相应写出模块。
4. 预计改动 components/motion-studio/{project,MotionStudio,MotionStudio.module.css,TripStudio,soundtrack,gift*}、lib/hub/trip-film.ts、游戏 indigo 的入口、视图、样式及离线包，Node 测试、浏览器测试与验收记录。删除图像编辑仅判断 showcase 的硬编码、四栏假设和花布下载的重复转换，不改既有模板的构图、乐曲、链接、外部授权、CMS、项目 ID 或数据表。无新依赖。若导出失败保留编辑和游戏当前成果。

## 验收

- [x] I1　独立入口、四主题、横屏与窄屏第一眼看到模型、看盒盖与看内盒，播放、换图、恢复、撤销，主站其他场景可来回切换。相同时间/输入图形一致，文字和标识可读，原比例保持。无 3D、低动效、导出取消、坏图、重复点击与离页。
- [x] I2　GLB 独立读取、含嵌入图、能播放且封面和内盒有正确相对位置。保存草稿后另开恢复，旧 v1 / v2 都能读，图片、路径或凭据不出现在提示词、链接和请求。真实静帧、GIF、音轨和视频文件分别解码。
- [x] I3　访客真操作完成蓝印，换染色并直接做成礼盒，返回仍可保存或重玩。无效消息、运行中重启、身份隔离和资源释放。离线包与其他旅行入口保持。
- [ ] I4　Spec Kit、TS、Node、静态检查、双构建、浏览器、GitHub、Vercel、Supabase 和正式域名分别记录。模拟器与真机分开。

## 交付复验

测试索引见 [测试记录](TEST-RECORD.md) I。可复用 `scripts/verify-showcase.py <base> --gift --media --widths 390 --out <dir>`、`scripts/verify-motion-audio.py --base <base> --parts gift --out <dir> --ffprobe <path>`、`scripts/verify-gift-trip.py <base> --video --out <dir>`。复用跨引擎样本时传入 --reuse 指向另一台浏览器保存的四色角 PNG 草稿。测试用手工生成图和本局通关布，下载件均留在本机。交接模型可在支持 glTF 2.0 的编辑器中打开，单位为米，节点 Shanli 下分 Tray、Lid，Unwrap 为 8 秒动画，编辑器可单独替换 Cover_art 和 Nameplate。模型包含包装产品本身。镜头、灯光、署名、字幕和配乐在工坊中制作，成片导出 MP4、静帧和 GIF。
