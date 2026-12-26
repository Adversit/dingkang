# 工作台到子页 · 返回与落点

依据 journey-audit.md 的三条访客路径修订 AC05–07。工作台调用 launch，再由 navigateTo 记录来处，模块用同一个地址和 iframe。原先按钮把 all 强制映射到作品集，视觉还会残留上一页的复制成功。架构实验室作品示例与实际首屏存在切换。

- 保持 section / catalogReturn 为来源，沿用已有目录恢复、主题、作品与滚动位置。app/page.tsx 让模块按钮和导航共用标题，首页、我的收藏、文件与存档分开，暖居保留返回房间或基地；app/globals.css 收窄小屏状态文字隐藏范围。切换模块清掉上一页的提示；离开失败则保留原地。
- 作品集的架构案例进入该模块时让 iframe 收到固定 #teach，public/apps/agent-architecture-journey/trace-review.js 用原 chooseMode 恢复模拟推演。来自首页的常规打开仍是能力对照，无额外 URL 权限、推演写入、登录、后端或存档迁移。未知片段不触发模式切换。换肤复用当前文档。
- [ ] 从四套作品集复制链接，点「开始推演」即到推演，原提示消失。讲解、会议对照和复盘可继续切换。
- [ ] 从经典首页进入晚灯，菜单显示对应来源和未登录文字，点返回实际回到首页。换肤不影响业务状态。执行 scripts/verify-workspace-visitors.py 的 handoff、spaces 和 Node 测试。
