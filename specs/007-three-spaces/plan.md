# 实施方案

## 界面与操作

采用顶部常驻的三个空间和按用途组织的内容。相比首页平铺全部应用，这样能把个人记录从展示页分开。保留暖居实景与普通目录两条路径，手机导航直接可见，搜索和快捷键跨入口。
```
丁康的工作空间    个人管理 | 技术作品集 | 游戏与 Demo    搜索  外观  账号
技术作品集        任务搜索 / 按需推荐     精选项目和项目入口
个人管理          今日日程与月历          晚灯 · 收藏 · 文件与存档
游戏与 Demo       继续游玩 / 直接试玩     分类、分享与游戏封面
```

## 数据与边界

1. lib/hub/catalog.ts 负责 HubSpaceId 和模块 space，category 保留为业务分类及海岛房间标识。GET /api/hub/catalog 输出公共 spaces、modules 和 showcases。游戏接口与 GameHall 直接复用 gameCatalog。清除冗余首屏请求、重复映射和状态路由复制。参见 [接口](api.md)。
2. app/page.tsx 统筹 URL、历史、账号和模块离开守卫。space=personal|portfolio|play，app 与 style 沿用旧字段。lib/hub/launchpad.ts、components/HubLaunchpad.tsx、HubCommandPalette.tsx、GameHall.tsx、app/hub-launchpad.css 及对应主题样式共同改造。移除旧四分类主导航和默认展示个人日历的路径。Three.js 沿用已有安装与生命周期。
3. 输入短句，本地查目录，单次主动请求 POST /api/hub/recommend 返回白名单内 moduleId，模型只可推荐。保留空输入、未配置、未授权、限长、超时、无匹配与重新输入路径。账号与文件不进入提示词。现有业务 API 自行管理内容。
4. [口袋游乐场](arcade.md)和[其余游戏](games.md)分组迭代。只对明确允许的游戏开放访客临时模式，登录失败或账号变更时保护原档，保留西李庄独立流程。音乐由用户主动开启，隐藏时暂停。
5. 保留现有账号、原生表与历史导入格式。当前范围无生产 DDL。发布前复核远端分支与未提交清单，保留并发改动，失败时依故障定位并记录，必要时用已有成功版本恢复。

## 验证方式

AC1–3 用 Node 行为测试和本地真实浏览器逐主题核验，含空间深链和返回。AC4 用隔离数据测路由和访客分支。AC5 使用各游戏交互记录。AC6 由主控核验 Git 以及生产平台，记录具体提交和实际受限项。Windows 使用 UTF-8 回读检查，测试夹具权限单独核实。
