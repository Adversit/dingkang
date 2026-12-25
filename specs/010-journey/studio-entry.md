# T08 · 从游戏大厅到八音盒和回听

2026-12-25。基线 62b0625。目标是在大厅、搜索和纸谱扫码里直达同一个八音盒，旋律跟着当前页面。作品本体、打孔带、声学与纸张尺寸另见展品专项。

## 设计与检查

- 第一遍看 lib/hub/catalog.ts、app/api/hub/catalog/route.ts、space-navigation.ts、app/page.tsx 的入口、切换主题、后退与 onEditPorcelain，及 components/HubLaunchpad.tsx、GameHall.tsx、HubCommandPalette.tsx、lib/hub/launchpad.ts。把新展品藏在万花琴里，接收纸谱的人会找不到。增加一个有独立地址、封面和交付动作的创作入口，沿用四主题的原生呈现，不新开空间。
- 第二遍看 README、theme.ts 的站内容器与参数、分享 QR、原瓷器、曲谱、访客和失效地址、游戏清单 API、Node 回归与 scripts/verify-theme-layouts.py、verify-artwork-entry.py。作品为公开的 showcase，不进入私有模块、收藏、最近模块或原生游戏存档。无数据库、账户写入、缓存或用户资料迁移。
- 公开条目 music-box，名称手摇八音盒。常规地址 /?space=play&demo=music-box，纸谱地址再接 &lens= 加万花琴编码。lib/astra/music-box-link.ts 的 musicBoxPath 和 readMusicBox 共用 lib/astra/instrument.ts，处理连续八个音符，前导零保留。缺省默认，空值、重复和非法值提示并恢复演示。二维码以同源、唯一参数、严格重建后的规范路径为准，不收位置、样式、图片、印花、瓷器字段、其他参数或片段。生产域和开发本地以外沿用拒绝分支。专用二维码在实测尺寸下需可读。图像、音频与实体制作另行验收。
- 编辑仅更新当前历史项；八音盒和音乐瓷共用稳定更新函数，移除只为音乐瓷存在的 onEditPorcelain 和 keepPorcelain 转发。via 仅适用原瓷器。内部换主题保留活动内容及曲谱，返回大厅清除曲谱。搜索支持八音盒、手摇和纸谱；既有主题布局、个人管理、万花琴、摄影、已有二维码不被劫持。按实际打包体积决定懒加载。禁止为专属测试兜底放宽外链。
- 文件范围还包括 lib/hub/share-qr.ts、tests/{lantern-share-qr,hub-launchpad,hub-spaces-v5,games-api}.test.mjs、相关浏览器脚本与作品封面。展品加载时显示可读状态，编辑中不换页面，现有出入锁防止导航期间重写其他地址。

## 清单

- [ ] A 原有有效二维码和新规范配方可读；错源、缺失、乱序、重复和错误音高不能写二维码。读码与纸谱一致。
- [ ] B 公开目录含六件可交互作品，命令与搜索可直达，回大厅、通过深链进入、切换皮肤和后退验证。
- [ ] C 桌面和手机浏览器下实测六件展品入口与焦点；首屏无由新入口引起的越界；未加载的工作室不启动 WebGL 或音频。
