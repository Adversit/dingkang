# 008 · 四主题桌面动态补验

2026-12-12，读取 ui-classic、ui-cozy、ui-kinetic 与 ui-night-harbor 的本地测试记录。既有静态布局脚本默认减少动态，本轮针对无触屏 Chrome 的集成行为，使用 Playwright 与临时截图，不改应用源码。

1. 主题与动效由工作台外观、系统偏好和页面可见性共同决定。以公开 DOM、Canvas 实际调用和截图作为证据。
2. 夜航点击水域后检查三圈涟漪，轨道依次采样静置、拖动和释放后的着色器相位。暖居用键盘进出房间。经典用侧栏和历史回退。
3. 只写本页和 outputs/v6/motion 目录。沿用本地 5173 服务，无真实账号或存档。
4. 不替换旧入口，不重复移动端布局矩阵。
5. 须实际核对鼠标或键盘效果，并切换系统减少动态，检查静态与恢复。
6. 如 HMR 中断则记录重试。软件渲染证据仅覆盖该浏览器环境。

## 桌面实测记录

北京时间 2026-12-12 11:49–11:50，主工作区 5173 热更新开发服务，Chrome 158.0.8127.107 无头模式，允许 SwiftShader，匿名独立上下文。初始视口 1440 × 900，has_touch=False，实读 maxTouchPoints 为 0，系统初始 no-preference，四处外壳 data-motion 均为 on。脚本透传 Canvas 2D 的 ellipse 与 WebGL2 的 uniform1f，保留原始绘制与浏览器事件。临时脚本、样本、日志与截图位于 outputs/v6/motion，复现命令如下。

```powershell
python -X utf8 outputs/v6/motion/check.py night-harbor kinetic cozy classic
python -X utf8 outputs/v6/motion/extra.py
```

| 场景 | 操作与观测 | 本地结论 |
| --- | --- | --- |
| 夜航实验室 | 鼠标点击舞台 46% 宽、76% 高处。night-harbor-rings.jpg 可见三圈涟漪，rings.json 同帧三个横向半径约 102、83、57，单位为原画坐标 | 通过 |
| 灵感轨道 | 鼠标从 x≈801 拖到 1214，松手。kinetic-release.jpg 与 kinetic-coast.jpg 可见环与卫星继续移动。orbit.json 共 279 个相位样本。扣除自身公转，松手后 6、106、213、413、817、1105 毫秒的附加角为 2.687、3.159、3.496、3.856、4.104、4.149 弧度，速度逐步下降 | 通过 |
| 暖居海岛 | WebGL 状态 ready。聚焦第一间后右方向键选中造物工坊，Enter 进入 product，等待过渡结束，Escape 返回 island，工坊仍高亮。见 cozy-room.jpg、cozy-return.jpg | 通过 |
| 经典工作台 | 侧栏个人管理按 Enter 进入日历，鼠标进入技术作品集，浏览器后退返回日历。额外核对 1220 宽快捷区在右列，1219 宽转为横排。1021 宽左栏 208 × 900，1020 宽切换顶栏 | 通过 |
| 系统减少动态 | 四个页面逐个运行时切换 reduce，外壳均 off，夜航 Canvas 移除且月色保留，轨道 Canvas 移除且静态环可见，暖居场景 off。恢复 no-preference 后四个外壳均 on，前两者重新出现 Canvas，暖居场景恢复 on | 通过 |

相位估算依据 `kinetic-orbit.ts` 两条正向轨迹的不同公转速度。每帧前两条相位记作 a、b，可消去共同拖动角得到动画时间 t = (a − b + 3.73) / 0.25，附加角为 a − 0.42 − 0.59t。这里验证松手后的减速运动，未作 GPU 帧率承诺。

check.log 四组均有成功标志，未记录 pageerror、HTTP 5xx 或重试。extra.log 四个断点均通过。此轮不覆盖线上服务、物理触屏、其他浏览器和用户视觉验收。
