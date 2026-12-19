# T62/H · 主站地图链接验证记录

见 [主站链接规格](village-links.md)。2026-12-20 北京时间。主站和游戏子文档分开开发，按单向地点消息接入。先验证主站路由、历史、安全消息、分享、搜索和二维码，待游戏接入后再做浏览器联调。

## 00:53–00:58 首轮

- `node --experimental-strip-types --test tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs`。先增加搜索、地址和二维码断言，初跑 30/33，三项分别未识别西里庄、离开模块继续透传 map、合法路线二维码被拒。统一白名单后 33/33。增加主站真实函数提取的行为测试后 36/36，覆盖四风格、当前同源窗口、过期和错误消息、清空位置、分享净化、离开保存失败的回滚、历史和原有偏好写入。测试在 VM 中使用准备好的模拟本地状态，不接云端。
- 首次 `pnpm typecheck` 退出 0。单独 lint 提示首屏 effect 中重复调用 setMapPlace，清除冗余后 8 个关联文件 ESLint 退出 0。现有 app/page.tsx、components/GameHall.tsx 各一个 @next/next/no-img-element 警告。
- 5173 本机服务，隔离 Chrome 访客上下文，拦截一切外部和写请求，用浏览器内替代剪贴板断言实际传给 writeText 的链接，未读写系统剪贴板。首次地图测试脚本误将旧 SVG 中同名 data-stop 识别为地图按钮，定位限定为 button 后复测。1366×850 暖居，直接进入西李庄，顺序切口头镇、水库、全程、口头镇。顶部分享和菜单新窗口 href 指向每次选中的地点。原 history.length 不变，严格比较 iframe.contentDocument 保持同一实例，活动期间仅 1 次子文档请求。错误来源和非法地点没有改变 URL。主站返回大厅移除 map，浏览器后退回到口头镇，前进返回大厅，再次后退返回口头镇。地图「回村」只清除地点，顶部分享回普通游戏。无页面错误、外部或写请求。证据在 work/v7/geo-t62/links 中 direct.png、town.png、hall.png、story.png。

## 00:58–01:00 联调

- 手机 390×844 经典主题测试中，先等待水合完成再断言初始 URL，并在子应用内用 #geo 选择已经可见的地图，避免误选也带 data-view 的隐藏村庄。无地点、无效、重复、重复 app、空值、夹带额外参数和对象原型名共 8 组均进入故事，真实子窗只接收原路径，顶部分享没有多余参数。大厅 URL 带游离 map 会清理，保留原 from 信息。本机档名 hall-390.png 及 story-390.png。
- 大厅 → 故事 → 真实路线 → 口头镇，操作工作台菜单 → 外观与账号，切换暖居、夜港、轨道、经典。每次检查地址、菜单新窗、同一子文档引用与历史长度不变。转到口头水库与返回故事后分别验证分享值。全程没有重新请求 iframe 文档，无页面错误、外部或写请求。手机截图 map-town-390.png、map-lake-390.png 显示原工作台 4.2 秒的底部复制反馈覆盖地图播放条及署名，需改为就地反馈。
- 10 份关联 Node 用例合计 97/97，含导航、主题、检索、二维码、游戏 API、工作区导航、作品集、存储与家乡地理。未做真实登录写入与真机验证。

## 01:01–01:04 H1 至 H5 定稿

- 顶部分享的确认信息放在游戏操作栏，横屏以对勾代替分享图标。位置变更、离开和返回立即清理上次复制反馈。大厅与其他游戏仍沿用普通提示。未改变剪贴板权限和原有手动复制回退。子页只读取首次挂载时的源地址，整个游戏以模块 ID 为键。
- 5173 访客浏览器复测。1366×850 下核对 4 个地点、当前子文档、新窗、分享、保留 from、返回大厅、浏览器后退与前进、重新回到故事。390×844 从大厅进入故事，再点「真实路线」。在口头镇切换全部 4 种风格，历史长度、iframe 启动路径和 contentDocument 一致。切到水库再切回镇上，标题恢复，不复用先前提示。844×390 横屏村庄和 375×812 竖屏镇区分享，确认原底部 .hub-toast 数量为 0，播放条与地图署名完整。复看 lake-share-390.png、town-share-375.png、village-share-wide.png。
- 浏览器通过站点运行时 `drawShareQr` 在本地画布上检查 4 个合法地点均生成，6 个带私有字段、重复、非法或任意坐标的输入均拒绝。带虚拟 user 和 distance 参数的夜港入口转到西李庄，将模拟剪贴板设为拒绝，出现「复制分享链接」提示。URL 只含 space、style、app 和 map，未显示成功提示。未测试相机扫码。
- 轨道风格游戏大厅内依次搜索「西里庄」「西李庄」「口头镇」「口头水库」，每个都只显示 1 张家乡游戏卡。回车进入普通故事，返回恢复最后一次检索。无外部与写请求。临时浏览器证据在 work/v7/geo-t62/links；持续的跨主题地图检查由主控测试线的 `scripts/verify-hometown-atlas.py` 维护。
- 01:03 运行 `pnpm typecheck` 退出 0。运行 `pnpm exec eslint app/page.tsx components/GameHall.tsx lib/hub/theme.ts lib/hub/launchpad.ts lib/hub/share-qr.ts tests/hub-theme.test.mjs tests/hub-launchpad.test.mjs tests/lantern-share-qr.test.mjs` 退出 0，保留两处既有 img 提示。另一工作线随后新增二维码用例，再执行新增文件 ESLint 无诊断。01:04 重跑 `node --experimental-strip-types --test tests/hub-launchpad.test.mjs tests/hub-theme.test.mjs tests/lantern-share-qr.test.mjs tests/hub-spaces-v5.test.mjs tests/module-navigation.test.mjs tests/novel-workspace-navigation.test.mjs tests/portfolio.test.mjs tests/storage-panel.test.mjs tests/games-api.test.mjs tests/hometown-geography.test.mjs`，99/99，0 跳过。10 个本任务相关文件逐个 UTF-8 复读，git diff --check 通过，Git 提示共享的二维码测试文件可能替换行尾，未重写该文件。未修改游戏内部、公共手记或存档，未提交与发布。
- 浏览器验证为本机 Chrome 的模拟视口和匿名用户。浏览器自动化不代表手机实机、账户云端保存、生产环境或本人手动验收。正常切地点只替换同一历史项，跨应用前后退重入时恢复该项，不提供私自构造历史项去控制活动游戏的反向消息。
