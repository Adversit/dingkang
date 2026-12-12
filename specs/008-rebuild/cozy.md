# 008 · 暖居小镇 T204

2026-12-12。Spec Kit 0.10.2，已执行前置检查，确认本目录任务。按 [主题方案](themes.md) 实施 AC01 和 AC02。

## 目标与走查

用户由海岛进入建筑，全屏探索房间。选择三个空间后仍可看见房间，在插画中直接点物件打开应用。首轮检查 CozyBaseScene、CozyStage 与 HubLaunchpad 的切换。第二轮核对四房插画、实际热点、房间返回、登录状态、访客、搜索、无障碍控件及 scene 的测试。选择保留原 Three.js 岛屿点击与降级逻辑，在三个空间分别提供插画物件直达。

## 契约

1. 现有主站持有路由、空间、身份与进度。沿用 cozyRoomArt 与模块表。房间内交互由 CozyBaseScene 负责。
2. 接收 HubStageProps，使用 onLaunch 打开匹配的非归档模块，onSection('all') 返回海岛。搜索框只挂载一次。动效停用时取消环境浮层。
3. 文件为 components/hub-scenes/CozyStage.tsx、app/themes/cozy.css、components/CozyBaseScene.tsx 与同名样式模块。保留存档与热点坐标，无新增持久化、日志或接口。
4. 移除暖居目录共用的海岛缩略横幅。新的个人、技术和游戏目录分别使用日常小屋、研习书屋与冒险收藏室插画。热点为键盘按钮，同时保留下方普通列表。
5. 验收首页四个快捷按钮、选房与返回、目录物件、搜索与分享。桌面与移动端三个空间均可达。减少动态模式与失焦停止，不能拦截画布点击。
6. 空记录不展示最近入口。搜索期间减少干扰。低高度保留自然滚动。图片失败后保留按钮文字，切回首页后仍能选择小屋。

## 任务

- [x] 海岛增加飞鸟和浮光，房间内保留微光，动效层不接收点击
- [x] 三空间增加相册式独立界面、物件直达和返回小镇导航
- [x] 记录浏览器与回归结果

## 本地复核

2026-12-12 11:29–11:31 北京时间。开发站 127.0.0.1:5173。

- `node --experimental-strip-types --test tests/cozy-art-scene.test.mjs tests/cozy-audio.test.mjs` 24/24。修正局部变量命名后 `pnpm exec eslint components/CozyBaseScene.tsx components/hub-scenes/CozyStage.tsx` 退出 0。
- `python -X utf8 scripts/verify-theme-layouts.py http://127.0.0.1:5173 cozy` 首轮和最终轮均通过 1440×960、390×844、375×812、320×640 和 812×375 五种视口的首页、三个空间、搜索、展开和可达性检查。截图见本机 outputs/v6/themes。
- 发现 320 宽游戏插画标签重叠，调整相对位置后通过额外检查。临时只读探针 outputs/v6/cozy-rooms.py 在开启动效的 Chrome 触摸环境验证选择研习书屋、退出房间、星屿短局直达、返回和回到小镇。三个空间均在 320、375、390、520、521、920、921、1050 和 1440 宽下通过物件按钮边界与无交叠断言。
- 未验证实体手机、用户个人体验及线上部署。本轮保持公开目录和私有记录边界。
