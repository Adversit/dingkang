# 010 T08 · 万花琴案例精选

2026-12-25 北京时间，基线 f3a6c0f。承接[009 原案例](../009-experiences/astra.md)，不改写当时验收。主控授权更新作品界面、浏览器脚本和专项目录。

## 选择与边界

原入口「本周作品」展示 12 月 13 至 17 日的三篇作品，到了 25 日仍显示原文案。改为「案例精选」，展示明确日期的两期原作者记录，默认展示后一期。左边作者为出处，右边是本站可操作的示例。放在同一弹窗，避免首页多加一层轮播。保留首期三套试听，保留原本的 Persistent、Skydive 演示和出处。新一期从听、看和边做边改三个角度现场体验。外部作品为发布方演示或作者自述，未按统一环境复跑原作品。

## 本次来源复核

- 12 月 19 日，[OpenAI 开发者社区的演示索引](https://community.openai.com/t/gpt-6-3-astra-for-developers-four-demos-with-romain-huet/1442266)记录 Romain Huet [四段演示](https://www.youtube.com/watch?v=rULRmRt6UT0)的 6 分 09 秒段落，给吉他演奏录像叠加乐谱。[官方模型页](https://developers.openai.com/api/docs/models/gpt-6.3-astra)列出音频输入和视频理解。本站提供八音盒本地转谱体验，算法和输入边界见[转谱规格](music-box-hum.md)，不向模型发送声音。
- 12 月 21 日，[u/therewasgirl 的 ASTRA XX](https://www.reddit.com/r/OpenAI/comments/1yqehxf/i_burned_2_weekly_20_plus_limits_89_hours_of/)报告由第 11 版迭代至第 20 版，声景和光影随画面变化。[公开代码仓库](https://github.com/userpx1/astra-11)说明 WebGL 与 Web Audio。本站使用自己的百鸟镜片和八拍，不加载其作品。
- 12 月 23 日，[JP Caparas 的 Kanto Hoops 开发记录](https://news.sulat.com/2026/12/23/kanto-hoops-agent-team/)自述 Astra 在 Persistent 下协调其他模型、试玩与返修。本站用编排八拍模拟中途改目标与核验，不运行后台代理。
- 旧版 [Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra)、[128 Studio](https://news.ycombinator.com/item?id=50884859)、[ASTRA XI](https://www.reddit.com/r/vibecoding/comments/1yn9gr4/built_astra_xi_with_gpt63_interactive_webgl_2/) 原帖与 [Persistent](https://learn.chatgpt.com/docs/long-running-work)、[Skydive](https://openai.com/index/meet-skydive/) 的说明页本次均能读取。只做短评和来源链接，不嵌入视频、第三方脚本或素材。

## 契约和验收

1. 入口和弹窗由 components/AstraStudio.tsx 和 components/AstraWorks.tsx 管理。原 instrument 继续拥有曲谱和播放状态。栏目选择在弹窗内临时保存。新入口复用 musicBoxPath 传当前公开镜片八拍，在无 opener 和 referrer 的新页打开；保留原图。第二项复用预设试听，第三项进入原持续编排后可改速度。无新存档、接口、历史、埋点或登录流。清除现有页面中会过期的「本周」字符串与隐式数组索引映射。
2. 样式限 components/AstraStudio.module.css。回归脚本 scripts/verify-astra.py 保留第一期与原演示断言，增加访客会话隔离、分期、来源、第二期动作和屏幕检查。保留旧分享、下载、个人图、打样与手动控制。
3. [x] C1 两期各三个已注明时间和来源的案例可切换，均可回看，关闭后返回原页。三种本站操作各自可用，分享排除图片、身份和额外参数。
4. [x] C2 桌面、触屏、窄屏、横屏、无 WebGL 可操作。浏览器不自动请求外部文章、媒体设备或账号写入。专项类型、Node 和 ESLint 通过，真实手机与发布另记。

[本地验收记录](astra-cases-test.md)
