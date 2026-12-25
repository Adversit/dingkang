# 案例精选验收 · 2026-12-25 23:06（北京时间）

对应 [T08 分期规格](astra-cases.md)。在 codex/v7-astra 独立 Vite 的 49325 以 Chrome 159.0.8154.113 禁用 WebGL 运行。

- C1 通过。运行 python -B -X utf8 scripts/verify-astra.py http://127.0.0.1:49325 --case desktop 并指定 --out。两期各三篇，后一期开页默认选中，按 19、21、23 日核对开发者社区、Reddit 与 Sulat 的 HTTPS 域名与 rel 属性。首篇新窗打开八音盒、显示「哼成纸谱」，URL 只含 space、demo 和旋律，opener 和 referrer 为空。第二篇试听百鸟，第三篇开始编排、切到快曲并停止。回到前一期，13、14、17 日和原云纹预设正常。Persistent、Skydive 的原理说明、操作和退出沿用原套件。原作者文章的核对记录见规格，未复现外部演示。
- C2 通过。运行同脚本 --case touch，390 × 844、320 × 640、812 × 375、640 × 360 可触摸切换、关闭，检查横竖屏、少动效及弹窗无横溢。--case fallback 覆盖失效配方、镜片缺失与重新加载、剪贴板和音频不可用。增加本地访客会话隔离、非 GET 与非本站请求检查。保留首期断言。最终文案重跑 desktop 与 touch。截图在 outputs/v8/exhibit/gallery-final，降级试验在 gallery。
- 关联 45 项 Node 通过，TypeScript --noEmit --incremental false --pretty false 与专项 ESLint 退出码 0。末次文案改动后重跑 AstraWorks 的 ESLint。未做实际手持设备与生产发布。
