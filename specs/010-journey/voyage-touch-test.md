# 010 T06C · 灯塔邮航触摸验证

北京时间 2026-12-26 01:06–01:17。关联 [规格与清单](voyage-touch.md)。本机开发服务 127.0.0.1:49331，Chrome 159.0.8154.113，独立匿名上下文，阻拦外部请求与业务接口，游戏会话以访客响应。证据在本机 `outputs/v8/voyage-touch/`。

## 复现和结果

- C1–C3。修复前首轮在 `outputs/v8/voyage-observe/` 留下首航叠塔和同一落点轻触即扣血的记录。先加入 3 个专项用例，原逻辑 6 通过、3 失败，详见 `before.log`。按压改为起划前保留船心，短划按位移移动，长划平滑追随指尖后，`node --experimental-strip-types --test tests/short-voyage.test.mjs tests/short-mistbound-letters.test.mjs tests/short-host.test.mjs tests/legacy-game-import.test.mjs` 31/31 通过，见 `node.log`。覆盖四港静态重抓、轻颤、取消、不重放出航音、短划和半单位微调、快速穿礁、键盘完整路线、极值、原有旧档导入、静音和金标。
- C4。运行 `python -X utf8 -u scripts/verify-voyage.py --base http://127.0.0.1:49331 --out outputs/v8/voyage-touch/browser`，四组完成。每组都从暮潮湾靠近礁石且金标亮起的 (152,238) 位置，直接轻点 (163,227)，再从同点划到 (157,233)，全船体与金标均保留，续航交信得 160 分。操作前后游戏边界不变，按键不小于 44 CSS 像素，未出现业务写入或页面异常。图见 `browser/{320,390,812,1440}-{still-docked,near-reef,tap,short-stroke}.png`，详细结果见 `browser/results.json`。

| 视口 | 操作 | 本次得分 |
|---|---|---|
| 320 × 568 夜港 | 触屏、触礁提示、断触、沉船、同图重来、静音 | 390、480 |
| 390 × 844 灵感轨道 | 触屏、三维、船号采集、四张 1080 × 1440 纪念卡 | 390、480、480、480 |
| 812 × 375 经典 | 横屏触控、禁用船模、减少动态、平面海图、纪念卡 | 390、480、480、480 |
| 1440 × 900 暖居 | 鼠标、键盘交信和换图 | 390、480、480、480 |

- C5。运行 `pnpm exec eslint lib/short-games/mistbound-letters.ts tests/short-voyage.test.mjs` 退出码 0。首次独立类型命令中的 lib 选项未加引号被 PowerShell 拆分，报 TS6046。采用 `pnpm exec tsc --noEmit --target ES2022 --module esnext --moduleResolution bundler --strict --skipLibCheck --lib "es2022,dom" lib/short-games/mistbound-letters.ts` 后通过。相关文本显式 UTF-8 复读。

## 静态包说明

短局由 `lib/short-games/registry.ts` 导入站点。当前 portable 模式下 `pnpm build` 会通过 `scripts/run-framework.mjs` 先恢复资源并调用家乡展台打包器。Linux 受管构建与 Vercel 入口也有此调用。展台只打包家乡源码及其资源，未引入灯塔短局。本次在共享树执行 `node scripts/build-hometown-kiosk.mjs --check`，17 个文件、6,184,162 字节，生成结果与现存 ZIP 逐字节相符。修改短局前后 `public/downloads/xingtang.zip` 的 SHA-256 同为 `9f3d43824ed0ab242bbbd79a3496727ac8692079feed5bee40b7a04e94bb8f49`。

全站构建交由主控。未代验真实手机、平台 SDK、生产部署或用户体验。
