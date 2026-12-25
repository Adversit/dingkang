# 010 · 十项需求跟踪

优先顺序见 [spec.md](spec.md)。T01、T02、T03、T04 对应原主题、动效、空间与共享接口。T05 对应独立账号。T06、T07 对应精选游戏、手机与家乡。T08、T09 对应前沿产品和低操作工具。T10 追踪验收与部署。本次增量与前期结果分开记，用户真实体验和外部审批沿用 [009 T43](../009-experiences/tasks.md)。

- [x] T00 核对 62b0625、三个分支、原会话与约束。先写方案、规格和验收。
- [x] T01 [P] [US4] 四种作品展示分别验证，切换仍保留体验中的作品状态。
- [x] T02 [P] [US1] 实景运镜、人物步态、交互反馈和减少动态效果。
- [x] T03 [US1] 从三个空间的已有入口中找到与分享家乡游戏，返回原有工作位置。
- [x] T04 [US1] 一份路网和地名定义服务游戏、外部地图核对、坐标和交付，核对已有共享接口。
- [x] T05 [US5] 确认登录条件，双身份与私有边界，保留尚未满足的外部条件。
- [x] T06 [P] [US2] 精选休闲玩法实做、旧档与触屏体验。
- [x] T07 [P] [US1] 行唐实景、Google Maps 对照、可玩旅途、乡土交付与来源。
- [x] T08 [P] [US3] 前沿交互实物或数字成品，演示与交付验证。
- [x] T09 [P] [US4] 工具真实输入、离线成果重开和手动修正。
- [x] T10 [US5] 集成、发布、实站验证、体验链接与验收记录。

## 第一批证据

2026-12-26 北京，生产基线 [df4c803](https://github.com/Adversit/dingkang/commit/df4c803800ccbf677abc706d49ccad819ed24807)。勾选表示本批规定的开发和验证职责已有对应记录。外部审核与真实用户体验单列。

| 任务 | 实作和证据 |
| --- | --- |
| T01、T03 | [四套作品集](portfolio-route-test.md)、[命令和大厅](studio-entry.md)、[随身作品](take-portfolio-test.md) |
| T02、T04、T07 | [真实道路和地图](google-maps.md)、[三维骑行](ride.md)、[短片](ride-film.md)、[首站](ride-start.md) |
| T05 | [身份与会员](identity-pass-test.md)，生产 owner，未取得公开的 ChatGPT 合作方 OAuth 配置 |
| T06 | [灯港](lantern-release-test.md)、[双星同行](rescue-next-test.md)，[潮路](voyage-test.md)、[星海三章](bells-test.md) |
| T08 | [八音盒工坊](music-box-workshop-test.md)、[Astra 案例](astra-cases.md) |
| T09 | [日历](daybook-next-test.md)、[知证](return-tools-test.md) |
| T10 | [生产发布和实际测试](TEST-RECORD.md)，见 df4c803 和系统差异 |

## 第二批 · [686cee6](https://github.com/Adversit/dingkang/commit/686cee601fd5711db5903432042a0a6bea4f6f77)

- [x] T03B [会话放慢时先体验五件公开创作，私有入口继续受保护](public-studios-test.md)。
- [x] T06B [双星同行分发](rescue-mobile.md)，复核离线网页及两个小游戏平台工程。
- [x] T07B [家乡首访与离线实景展台](kiosk.md)。
- [x] T07C [沿路走的手机路标触控、键盘与到站提示](walk-sign.md)。
- [x] T07D [村镇图层与 Google Earth 导览](earth-exhibit.md)。
- [x] T08B [八音盒在同一段声音上比较修正前后，带走可编辑的旋律](music-box-sound-test.md)。
- [x] T08C [多件离线作品统一展示和分发，检查本地路径、无网络、二维码和文件来源](showcase-test.md)。
- [x] T09B [晚灯精选手账成书，跨身份清理](evening-book-test.md)。
- [x] T09C [知证区分只读报告和可重开的摘录单，核查四个主题](return-entry-test.md)。
- [x] T10B [合并后复查生产和移交包](TEST-RECORD.md)。

## 第三批

- [x] T06C [灯塔邮航触屏按下与起航分开，避免轻点扣血](voyage-touch-test.md)。
- [x] T06D [灯塔邮航终局航迹和音乐，保留一键再玩](voyage-replay-test.md)。
- [x] T06E [灯塔邮航试播短片与原声同步](voyage-film-test.md)。
- [x] T07E [沿路走的首帧插画、认路依据与网络失败](walk-plates.md)。
- [x] T07F [三维村镇沙盘点选街口，对照 Google Maps](pick-place.md)。
- [x] T08D [八音盒原创短片与声音，供手机分享](music-box-film-test.md)。
- [x] T08E [重组发行用作品集，断网打开新沙盘、路书和录制工坊](showcase-next.md)。
- [x] T09D [作品集带走行唐路书，用同一比例看村镇](route-book-test.md)。
- [x] T09E [按使用场景定制可带走的提案和验收要点](work-proposals-test.md)。
- [x] T10C [集成、离线成品、生产和网页复验](TEST-RECORD.md)，[应用版本 a404c38](https://github.com/Adversit/dingkang/commit/a404c38fb2e9be6a8c7c9cef2a7ab5669c239037)。

## 交付补充

- [x] T08F [八音盒师生分册](score-class.md)。
- [x] T09F [行唐师生分册](field-class.md)。
- [x] T10D [两个可独立带走的主题体验课](classroom.md)。
- [x] T07G [故事村动物骨架与动作一致性](animal-skins.md)，重新生成两件模型，验证关联展台。
- [x] T10E [在相应场景下载两套固定讲义](online-sheets.md)。发布后验收记录随本次 SHA 放在本机 outputs/v8/RELEASE.md 和任务账本。

公开 ChatGPT OAuth 受合作方和账户配置限制。真实手机及平台 SDK、广告准入、实体纸带与机芯、现场道路及用户视觉验收未验证。“颗粒度对齐”尚缺历史 ID 或画面证据，不用其他游戏代签。
