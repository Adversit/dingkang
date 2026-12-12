# 007 增补 · 潮汐灯港

## 产品目标

独立竖屏益智游戏，一指旋转岛屿，让来自海面左侧的光流通过水道，点亮所有灯岛和右岸的灯塔。前几关引导单步操作，再逐步引入支路、固定岛和联动。无强制倒计时、广告或登录，首页一触可玩。普通关、每日题、步数星级、成绩和中途续玩支持碎片时间。全部使用原创绘制、原创音乐与规则编排，保留素材来源记录。商业上线前核对平台资质和权利。

## 输入与输出

- lib/lantern/rules.ts 是规则与关卡真源，见 [关卡设计](lantern-rules.md)。输入关卡、当前格子位掩码、点击索引，输出新棋盘、通光路线、亮灯数量和达成情况。无操作自动消耗。
- 单一 Canvas 竖屏布局，立体岛礁、波纹、水流方向、灯塔与背景层次随关卡变化。运行时接受绘图上下文、可见性、触摸与时钟。浏览器触摸和键盘、小游戏平台触摸通过各自宿主接入，避免 DOM 进入平台包。Web 在游戏与 Demo 置顶，/?space=play&demo=lantern 可直达，独立于原九款游戏的账号同步。
- 本机保存版本、解锁、关卡星级、可继续的棋盘和时长记录、声音开关，按版本校验，损坏或无持久化提示用户；不读写个人账号数据，时长只统计游戏可见且可操作的时间。
- 提示、撤销、重新开始和下一关可直接使用。广告如启用，只提供自选附加奖励，主动触发、完成后一次结算，提前关闭/错误无奖励，前后台切换或播放广告暂停声音与计时。Web 与无广告位包默认隐藏。

## 文件与验收

- [x] 规则与求解由接口线完成，测试初态、任意中间状态、联动、每日题和解法。
- [x] 主控完成 lib/lantern 画面与交互、components、游戏大厅入口及音频；首关到结算、重开、继续、提示、声音与暂停，检查 375 和 390 宽及桌面。
- [x] scripts 和平台适配器共用一套核心，产物按平台分开，排除浏览器路由、私密文件和未配置广告。记录体积与宿主模拟。平台开发者工具、真机登录、真实广告和提交审核分别验收。
- [x] 同步 [抖音行为规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/game-rule)、[抖音激励视频](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/ad/incentive-ads)、[快手回调](https://open.kuaishou.com/miniGameDocs/gameDev/api/ad/rewardAd/rewardVideoAd/RewardedVideoAd.onClose.html)、[快手资质](https://open.kuaishou.com/miniGameDocs/operation/specification/qualifications)。

## 素材与验收记录

`lib/lantern/art.ts` 逐层绘制港湾、岛屿和水道，封面 `public/assets/hub/lantern.webp` 取自每日一题的实机画布。Chrome 以 390×844、设备像素比 2 渲染，在画布左侧 15 处、垂直中线向上 111 处取 357×320 逻辑像素的棋盘，导出 714×640 WebP。音轨和三段提示声由 `scripts/lantern-score.py` 合成。浏览器的可访问按钮直接定位键盘目标，结算后的 380 ms 防重复点按只应用于触摸和指针。

[游戏回归](TEST-RECORD.md) · [平台包、回调与资质](platform.md)。平台图标依其模板使用，实际发布前需核实模板适用范围和提交主体资格。实体手机与真实广告未验证。
