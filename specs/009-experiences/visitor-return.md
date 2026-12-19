# T71 · 参观完回到同一件作品

## 现状与边界
生产的工作台和分享版作品集有两条次入口。万花琴的音乐瓷锚点与家乡预览下的飞览锚点新开网页，原页保留，浏览器没有来源状态。当前两条链接都没传外观，目的页的返回会进入游戏目录。见首访记录。在新页保留具体入口，普通直达的二维码与分享保持现有落点。

## 两轮检查与方案
- Portfolio 持有已选作品、shared 与 theme。WorkPreview 继续用真链接和独立标签，目的网址由这两个有限值和有效的 lens 生成。app/page.tsx 接收地址，routeSection / initialArtworkSearch 决定第一帧，在同源页面已存于 navigation refs 的实际地址跟随后退或编辑。HubLaunchpad 与 PorcelainStudio 提供正确的返回去向与读屏名称。URL 是唯一来源；不接受绝对返回地址。
- 地图沿用 space=portfolio、可选 view=show、work=hometown、style 和原 app / map。地图状态更新不改变来源。瓷器保留 space=play、demo=porcelain、lens 和 style，可选 via=show 或 portfolio。只读取一个有效 via，其他值、重复值、无来源返回 play。瓷器编辑或刷新保留有效来源，离开、海报、外发链接和原二维码不带 via。工作台存档、夜航默认主题、iframe 的消息验证与 flush、后端服务、数据库、身份与作品配方不变。
- 涉及 components/portfolio/{Portfolio,WorkPreview}.tsx、lib/hub/{portfolio,space-navigation}.ts、app/page.tsx、components/HubLaunchpad.tsx、components/porcelain/PorcelainStudio.tsx、scripts/verify-portfolio-v7.py、scripts/verify-portfolio-return.py、tests/hub-spaces-v5.test.mjs。替代两条硬编码链接与写死的瓷器返回目标，保持原始可操作地址、二级入口与站内分享。

## 验收
- [x] V1 工作台、公开作品集，夜航、经典、灵感、暖居。进乡路、换地点、返回，原作品和外观一致，切换仍可用。
- [x] V2 从万花琴做瓷器，改器型、刷新、返回。作品与外观上下文正确。原标签八拍保留，独立新标签回到该主题下的万花琴展示。复制、扫码与直接打开同一作品时配方相同、来源干净。
- [x] V3 纯函数检验异常来源和离开时清理。原分享、键盘、移动、触屏、主入口和成品回归。

### 首次点击时机

02:15 在流式页面中看到器型后立即点花口钵，跟踪发现 React 尚未激活，按钮接到浏览器点击后仍停在梅瓶。在 components/use-hydrated.ts 复用作品集原有的客户端就绪判断，瓷器和作品集有相同的交互就绪契约。首帧输出用户配方，激活前控件不响应点击，事件就绪即开放，在三维与音频尚在初始化时也允许操作。验收为首个可操作时点按花口钵、继续编辑和刷新，原先的 HTML 配方检查保持。

本地 8 组及异常参数结果见 [整合记录](TEST-RECORD.md)，实机列入 T43。

## T73 · 我想看村子的布局

- 第一遍从四种工作台的查找框、回车、目录项目和快捷命令检查。HubCommandPalette 和 HubLaunchpad 已共用 matchesPurpose，常规目录基于 catalog 描述查找。当前按「导出信笺」「找原文摘录」「制作离线选编」找不到；问「西里庄村子的布局」只能进故事。第二遍检查 app/page.tsx 的 launch / navigateTo、iframe key、地址栏 map、前进后退、地图状态通知、分享、工作台搜索历史、服务端模块目录和推荐。无数据库和认证变更。
- lib/hub/launchpad.ts 按用户明确要求和地点返回白名单 MapPlace。两个入口只在用户点击或回车时传入本地关键词，不自动打开。地图目的地按四个公开视点带入当前导航，完整搜索词不出现在地址、复制、日志或账户写入。无关模块与原来查看游戏、去赶集、口头集的搜索保持原来的入口。保留多个匹配项可选的行为。目录词条和产品交付对齐。无外部模型要求。
- 影响 lib/hub/{catalog,launchpad}.ts、components/{HubLaunchpad,HubCommandPalette}.tsx、app/page.tsx、tests/hub-spaces-v5.test.mjs、scripts/verify-visitor-search.py。替代不区分玩法与实景诉求的直达，消除菜单与搜索分叉。
- [x] Q1 自然词、地名用字、多个地点和无关关键词由 Node 覆盖。核对快捷命令、文字搜索与按键、目的地、退回、旧故事及切换后的分享；确认没有原句写入地址。
