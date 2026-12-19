# 009 · 共享入口与内容生命周期

## 复查与取舍

1. 入口由 app/page.tsx 中的导航函数和短局注册表决定，选择 HubLaunchpad、ShortGame 或 iframe。专区启动器、命令面板、推荐和 API 读取同一目录。游戏有 9 个历史模块和独立作品。把全部模块改成新键会破坏备份导入与存储所有权。
2. 复核 lib/hub/state-modules.ts、legacy-import、storage-panel、公开 API 和版本测试。归档不影响原生接口。暖居在 Three 场景和 DOM 列表分别取房间物体，命令面板另列归档，正文显示收藏数量。需同时覆盖这些路径，并在旧主题切换、回退和搜索时检查。

## 契约与删除

- lib/hub/catalog.ts 中使用既有 archived 字段，9 个历史游戏里 5 个活跃，4 个由已有分享 URL 或已保存数据访问。保留接口返回的原路径、内部 ID 和版本状态，不删除旧档。game-catalog.ts 的 featuredGames 仅投影活跃作品。潮汐灯港保留单独作品地址。
- 星屿同行、雾海来信、口袋游乐场对外名称分别改为星屿大营救、灯塔邮航、星海三章。保留这些旧名称的搜索别名。下架的逐风奇旅、YourWar、月下问仙录和云阙三国，以及已退役短局从前台选择、随机推荐、命令、游戏收藏和场景热点移除，原始用户收藏键保留。家乡和校园直开主界面。
- app/api/hub/catalog/route.ts 的 showcases 增加 astra。lib/hub/space-navigation.ts 用同一组合法 demo 解析和序列化空间，未知名称退回游戏与 Demo。只有展厅可沿用 lens 配方。HubLaunchpad 懒加载组件，手动、搜索、命令、分享 URL 指向同一个实例，关闭回到 play，切主题不得重建作品。
- 主控修改 app/page.tsx、上述目录、lib/hub/launchpad.ts、cozy-scene.ts、components/HubLaunchpad.tsx、HubCommandPalette.tsx、CozyBaseScene.tsx、涉及的主题样式与测试。保留服务端权限、导入与并发检查、底层 API、用户数据。子任务独立修改 GameHall 和 ShortGame。
- 验证 tests/hub-launchpad.test.mjs、hub-spaces-v5.test.mjs、games-api.test.mjs、共享主题与推荐、直达与键盘浏览。检查未知 URL、归档收藏不虚增、命令搜索旧名、用户取消、Astra 分享和切换、家乡不出现接物关。实际桌面与移动尺寸在合并后复核。
