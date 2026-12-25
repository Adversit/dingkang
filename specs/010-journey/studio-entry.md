# T08 · 从游戏大厅到八音盒和回听

2026-12-25。基线 62b0625。目标是在大厅、搜索和纸谱扫码里直达同一个八音盒，旋律跟着当前页面。作品本体、打孔带、声学与纸张尺寸另见展品专项。

## 设计与检查

- 第一遍看 lib/hub/catalog.ts、app/api/hub/catalog/route.ts、space-navigation.ts、app/page.tsx 的入口、切换主题、后退与 onEditPorcelain，及 components/HubLaunchpad.tsx、GameHall.tsx、HubCommandPalette.tsx、lib/hub/launchpad.ts。把新展品藏在万花琴里，接收纸谱的人会找不到。增加一个有独立地址、封面和交付动作的创作入口，沿用四主题的原生呈现，不新开空间。
- 第二遍看 README、theme.ts 的站内容器与参数、分享 QR、原瓷器、曲谱、访客和失效地址、游戏清单 API、Node 回归与 scripts/verify-theme-layouts.py、verify-artwork-entry.py。作品为公开的 showcase，不进入私有模块、收藏、最近模块或原生游戏存档。无数据库、账户写入、缓存或用户资料迁移。
- 公开条目 music-box，名称手摇八音盒。常规地址 /?space=play&demo=music-box，纸谱地址再接 &lens= 加万花琴编码。lib/astra/music-box-link.ts 的 musicBoxPath 和 readMusicBox 共用 lib/astra/instrument.ts，处理连续八个音符，前导零保留。缺省默认，空值、重复和非法值提示并恢复演示。二维码以同源、唯一参数、严格重建后的规范路径为准，不收位置、样式、图片、印花、瓷器字段、其他参数或片段。生产域和开发本地以外沿用拒绝分支。专用二维码在实测尺寸下需可读。图像、音频与实体制作另行验收。
- 编辑仅更新当前历史项；八音盒和音乐瓷共用稳定更新函数，移除只为音乐瓷存在的 onEditPorcelain 和 keepPorcelain 转发。via 仅适用原瓷器。内部换主题保留活动内容及曲谱，返回大厅清除曲谱。搜索支持八音盒、手摇和纸谱；既有主题布局、个人管理、万花琴、摄影、已有二维码不被劫持。按实际打包体积决定懒加载。禁止为专属测试兜底放宽外链。
- 文件范围还包括 lib/hub/share-qr.ts、tests/{lantern-share-qr,hub-launchpad,hub-spaces-v5,games-api}.test.mjs、相关浏览器脚本与作品封面。展品加载时显示可读状态，编辑中不换页面，现有出入锁防止导航期间重写其他地址。

## 清单

- [x] A 原有有效二维码和新规范配方可读；错源、缺失、乱序、重复和错误音高不能写二维码。读码与纸谱一致。
- [x] B 公开目录含六件可交互作品，命令与搜索可直达，回大厅、通过深链进入、切换皮肤和后退验证。
- [x] C 桌面和手机浏览器下实测六件展品入口与焦点；首屏无由新入口引起的越界；未加载的工作室不启动 WebGL 或音频。

## 二轮 · 返回作品封面与空位

2026-12-25 23:56 北京时间，354970b，`outputs/v8/studios-a.log` 与 `outputs/v8/exhibit/astra-audit/390-hall.png`。390 宽模拟触屏，从六个封面按 Enter 进入时，灯港棋盘获焦，另五个停在 body。按返回后 6 次都回到 body、scrollY=0，八音盒右侧和末排各空半行。手机键盘用户得从页首重新找作品。另见 `outputs/v8/exhibit/astra-audit/CHECK.md`，无显式皮肤的曲谱在来回编辑后多了隐式 style，导致原生产测试的地址精确对比失败。

- 沿用 lib/hub/space-navigation.ts 的 isShowcase、工作台 section、explicitTheme 和统一 URL 拼装。检查点击、命令、搜索、扫码、history pop、作品集返回、按需挂载、inert、灯港棋盘及隐藏入口。组件焦点不落地，不引入路由字段、接口、持久化或计量。
- 采用同一顺序的完整两列网格。对比把八音盒也设为横幅，完整网格在手机少滚一屏，且键盘顺序与视觉一致。八音盒旁放万花琴。撤掉五件作品时代瓷器独占整行的样式，保留图案和各主题交互。调整 components/GameHall.tsx、GameHall.module.css。
- 五件展品的现有标题可通过 ref 在内容就绪时获得程序焦点，读屏可获知位置。复用 components/StudioFocus.ts，涉及 MusicBoxStudio、porcelain/PorcelainStudio、AstraStudio、BloomStudio 和 TideStudio，灯港沿用自身操控。HubLaunchpad 根据上一个 section 让返回大厅的用户直接回到对应封面，兼顾浏览器后退。其他区域不抢焦点，切主题不重置。app/page.tsx 的 keepArtwork 沿用明确指定的 style，去除在编辑时擅自补默认主题的路径。
- [x] D scripts/verify-studio-entry.py 验证桌面与小屏六项可见、封面顺序、标题/棋盘与回程焦点、回退、搜索命令、无隐式皮肤和切换后的曲谱。无加载、返回作品集和跳出时不误抢焦点。复跑原版工坊脚本及四主题。

- 确认命令面板在作品标题聚焦后还会把焦点交回按钮，见 `studios-b.log`。在 components/HubCommandPalette.tsx 缩小关闭时的焦点恢复范围，关闭到原页面继续恢复，切进已经接管键盘的内容时沿用新位置。平板由四列改成三列，六件完整排成两行；经典桌面继续单列。
