# 潮汐灯港 · 手机试玩包

两份独立的竖屏小游戏工程。按接收平台选择 **douyin.zip** 或 **kuaishou.zip**。本版无广告、无付费和账号连接。开发者工具导入、真实设备试听与平台审核由对应项目负责人完成。

## 打开工程

1. 在电脑上解压外层 Lantern-Mobile.zip。保留原件，开发时使用副本。SHA256SUMS.txt 记录包内文件校验值，外层 ZIP 的校验值请与交付者另行提供的记录核对。
2. 推荐在解压目录运行 `python -I -X utf8 check.py --extract projects`，需要 Python 3.9 或更新版本。程序先离线检查两个游戏包，再创建 projects/douyin 和 projects/kuaishou，已有目录会被保留并停止解压。只做检查可执行 `python -I -X utf8 check.py`。没有 Python 时，直接分别解压两份游戏 ZIP 到独立空目录。
3. 在对应小游戏开发者工具中选中直接包含 game.js、game.json 和 audio 的那一层。抖音目录另有 project.config.json。选择自己的小游戏项目与 AppID，按工具要求补齐工程配置。请勿把外层交接目录作为游戏上传，也不要把两份工程混合。

## 一分钟试玩

- 点首关指示的小岛，让光路接上右岸。结算时进入「跳潮双鲸」，先转动中间一行最左侧的岛，再转动同一行最右侧的岛。看到三颗星后选「下一张海图」。试转可以先看路线，再点同一座岛确认。
- 点「声音」开启海港音乐。静音后回原局，播放器应继续保持安静。试试来电、切后台、锁屏再返回，观察声音和计时。结算后进「水路弹奏」，点亮着的岛屿可以接着弹。
- 挑战不修改主线存档。支持平台分享时，玩家可主动选「分享同题」，传递题号。好友入口与分享回调需要各自平台实际授权。请先在测试环境确认好友可进入同一关。

## 准备提审

核实主体、名称、版权与素材许可、备案、适龄和审核要求。用两台真机分别检查安全区、首次进入、声音中断、旧存档、冷启动与热启动。通过对应工具生成测试版本，经验收后再走提审流程。离线检查不含账号验证、广告投放与平台审核。

[抖音小游戏工程](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game) · [抖音资质](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/credential-norms-for-mini-game) · [快手代码包](https://open.kuaishou.com/miniGameDocs/gameDev/framework/code-package) · [快手资质](https://open.kuaishou.com/miniGameDocs/operation/specification/qualifications)

如需商业化，请单独完成广告位权限、库存、官方标识、主动选择和奖励兑付验证。保留无广告通关路径。[抖音运营规范](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/norms) · [快手广告规范](https://open.kuaishou.com/miniGameDocs/operation/specification/ad-auth.html)
