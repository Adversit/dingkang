# 010 T08 · 手摇八音盒

2026-12-25，北京时间。执行 US3 AC05、US5 AC07。基线 ecba199，codex/v7-astra。已按本仓 Spec Kit 的 010-journey 运行 check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks，核对 spec.md、plan.md、tasks.md 与 TEST-RECORD.md。

## 场景与方案

博物馆亲子活动的观众在手机上摇一段音乐，换一个孔试听，当场把同一旋律交给文创店。工坊需要可打孔、可复核、方便二次加工的纸谱。网页呈现黄铜、漆面和纸纤维构成的机械乐器，保留手动摇、拉纸、按键与一键试听。桌面把乐器和编辑谱并置，手机让琴身占上半屏，余下空间点谱改音。单纯增加一个文件下载缺少真实手感，独立重新录曲则会丢失原作，故直接衔接万花琴和音乐瓷现有八拍，也提供无参数的公开入口。

## 两轮核对

1. 现有万花琴支持私人图、公开馆藏、蓝印、录制和单件离线展演。音乐瓷有同一曲谱、器釉、扫码卡、GLB 和 STL。光蝶请柬、潮汐片头、游戏 MIDI 与本任务输出用途不同。主路径为工作台／万花琴／音乐瓷 → 手摇八音盒 → 摇柄、纸带、改音 → 同曲链接、打样页和切割线稿。复用三维框架、本站光源和旋律参数。
2. 检查 app/page.tsx、HubLaunchpad、GameHall、space-navigation、share-qr、现有演奏器及离场管理、确信当前图片、状态写入、登录、上传、日志和存储均无需改变。主题切换不另建曲谱。同站路由、entrySearch 初始镜片、onEdit 对地址的替换与共享二维码白名单由主控对接。新窗口传规范化配方，保留原页未保存内容。封面不含文字。现有公开深链和照片隔离保持原样，无遗留字段或迁移。删除项限于迭代中产生的临时入口和重复计时。

## 机芯依据与素材 · 2026-12-25

- [Darren Embry 的 15 音实测纸带尺寸](https://github.com/dse/music-box-paper#dimensions)给出 41 毫米带宽、15 轨、2 毫米中心距、两边首轨中心距边各 6.5 毫米、2 毫米孔和纵向 8 毫米一拍。原模板为 CC BY-SA 3.0，本作只采用公开测量数字，自行设计排版、图案、代码及工艺标记，未使用其模板或文件。[Grand Illusions 的实体套件](https://www.grand-illusions.com/products/15-note-music-box-set)标称宽 4 厘米，说明机型需要核对，不能按名称假设通用。
- [Music Box Fun 的 15 音指南](https://musicbox.fun/guides/diy-music-box)和[云升 15 音机芯实物记录](https://www.mmdigest.com/gallery/sounds/yunsheng1)给出两组自然音的排列。[Music Box Maniacs 的实操指南](https://musicboxmaniacs.com/news/music_box_guide)说明纸厚、孔尾拨片、同音复位间距和手摇速度差异。这里保留八拍时间比例，统一加宽为 12 毫米一拍，最紧同音也是 12 毫米，留给复位更大余量。实际音高、齿向、进纸、材料厚度和连击必须对照原装试条。量规、试音条与正式曲谱一起交接，标明“打样”。
- 本站 [Studio Small 08](../../public/assets/porcelain/SOURCES.md) 由 Sergej Majboroda 制作，Poly Haven CC0，在站内作环境反射。几何结构、封面、纸带与音色以原创浏览器代码实现，使用现有 Three.js、Web Audio 与受限二维码组件。无外站加载、付费接口、新依赖或本地离线渲染。

## 数据契约与分工

- 唯一曲谱是 lib/astra/instrument.ts 的 Lens。lib/astra/music-box-link.ts 提供 musicBoxPath(lens) 与 readMusicBox(URLSearchParams) → {lens,issue}。公开 /?space=play&demo=music-box&lens=1.0.57.43.92.02354213，缺省用 presets[0]，空、重复、非法值回到示例并提示。输出白名单只含 space、demo、lens，不含图片、掩码、用户身份、器型、设备来源和私有文本。components/MusicBoxStudio.tsx 默认导出，参数 entrySearch、motion、onBack()、onEdit?(path)。改作同步新配方，回到来访版本可撤回。
- 纸带以左侧先进纸，低音 C4 靠下，15 轨到 C6。八拍采用 C4 D4 E4 G4 A4 C5 D5 E5，零基轨号 0、1、2、4、5、7、8、9。180 × 41 毫米正式条，中心 x = 48 + 12 × 拍号，y = 34.5 − 2 × 轨号，原点左上。试听、印刷和 SVG 共用坐标与音高。自动试听沿用 60–144 拍速的数字参考，实物快慢由人控制。摇柄按相对角位移，纸带按直线位移驱动同一个进度。首次手势启动声音，反向回卷静音，正向跨过每个孔发声。自动演奏中接管不抢手，隐藏和离开中止。
- A4 竖版 PDF 按 210 × 297 毫米，标出 100% 实际尺寸、校准尺、方向、同音与音阶试条、八拍孔位和可剪下扫码回听的纪念卡。另给纯矢量毫米 SVG，只有外框和孔，便于工坊导入。纸张以配套空白带或一致的卡纸为准。无扫码许可的环境保留纸谱，不导出非白名单地址。导出在本机主动触发，失败不改曲谱，可重试。
- 本分支负责 components/MusicBox*、lib/astra/music-box*、万花琴与音乐瓷内部入口和必要样式、public/assets/music-box/cover.svg、tests/music-box*.test.mjs、scripts/verify-music-box*.py 及本专项记录。主控负责注册、主路由、共享二维码和总任务。临时浏览器材料在 work/v8/exhibit 和 outputs/v8/exhibit，验证区分自动化、设备和实际打印签收。

### 22:32 · 纸卡识别补充

原 33 毫米二维码在高像素整页出现普通 OpenCV 漏读。改为 37 毫米扫码方框并为手写赠言留白，沿用授权白名单，不录姓名。3 个地址、6 组旋律、6 档分辨率比较后，经主控确认将 lib/hub/share-qr.ts 中音乐盒的纠错级别从 Q 调整到原有 M，音乐瓷保持 Q，网址、校验和其他作品不变。复测整页、裁卡与手机路径。

## 验收清单

- [x] M1 公开链接、缺省与坏参数、编辑和还原、规范地址输出。万花琴个人图与音乐瓷入口只给八拍，分享失败可复制。保留旧功能。
- [x] M2 三维真机芯示意可直接拖手柄和纸带、轻点、用键盘、自动试听、接管、暂停、复位、改拍。实测八拍数字音高、时序与纸带同步，隐藏停声，拒音后可重试。
- [x] M3 手机 390、窄屏、横屏、桌面截图，检查触控大小、低动效、WebGL 缺失或丢失、光源失败与资源释放。
- [x] M4 实际浏览器下载、解析 PDF 与 SVG、检查纸带及孔物理尺寸和同音间距、校准线与扫码内容。核对剪切与音孔互不覆盖、异常导出和重新下载。真实机芯、实体打印与客户验收另记。
- [x] M5 专项 Node、TypeScript、ESLint、关联浏览器回归。主站、双构建和发布由主控记录。[专项测试](music-box-test.md)。
