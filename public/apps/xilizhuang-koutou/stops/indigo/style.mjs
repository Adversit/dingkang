export const style = `
.xt-indigo {
  container: indigo / size;
  width:100%;height:100%;position:relative;isolation:isolate;overflow:hidden;
  --ink:#142f56;--text:#344965;--edge:#beae91;--rust:#a44227;--cloth:#14396b;
  --song:"STKaiti","KaiTi","STSong","Songti SC","SimSun",serif;
  font:16px/1.5 "PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);
  background:repeating-linear-gradient(0deg,#83603408 0 1px,transparent 1px 4px),
    repeating-linear-gradient(90deg,#9a663509 0 1px,transparent 1px 3px),
    radial-gradient(ellipse at 55% 18%,#fffef6 8%,#f6efdd 72%,#e6d9bf);
  user-select:none;-webkit-user-select:none;
}
.xt-indigo:focus {outline:none}
.xt-indigo * {box-sizing:border-box}
.xt-indigo [hidden] {display:none!important}
.xt-indigo :is(h1,h2,p) {margin:0}
.xt-indigo :is(button,a) {
  display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:0;
  color:inherit;cursor:pointer;background:transparent;text-decoration:none;border:0;
  font:600 16px/1.35 "PingFang SC","Microsoft YaHei",sans-serif;
  touch-action:manipulation;min-height:44px;white-space:nowrap;
}
.xt-indigo :is(button,a):disabled {cursor:default}
.xt-indigo :focus-visible {outline:3px solid var(--rust);outline-offset:3px}
.xt-indigo svg {display:block;flex-shrink:0}
.xt-indigo .ind-leaves {position:absolute;inset:0;overflow:clip;pointer-events:none;z-index:-1}
.xt-indigo .ind-plant {pointer-events:none;position:absolute;width:clamp(275px,32cqw,600px);right:-5%;top:-3%;mix-blend-mode:multiply;z-index:-1;opacity:.15}
.xt-indigo .ind-plant.bottom {inset:auto auto -9% -5%;transform:rotate(180deg);opacity:.22}
.xt-indigo .ind-space {
  display:grid;grid-template-rows:auto minmax(0,1fr);width:min(100%,1350px);height:100%;margin:auto;
  padding:max(10px,env(safe-area-inset-top)) max(4cqw,env(safe-area-inset-right)) max(22px,env(safe-area-inset-bottom)) max(4cqw,env(safe-area-inset-left))
}
.xt-indigo header {
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;
  min-height:clamp(62px,9cqh,94px);border-bottom:1px solid #a997733f;
}
.xt-indigo h1 {display:flex;align-items:center;gap:12px;font:900 34px/1.2 var(--song);letter-spacing:.09em}
.xt-indigo h1 svg {width:28px;height:28px;transform:rotate(-5deg)}
.xt-indigo [data-action=exit] {justify-self:start;padding-right:6px}
.xt-indigo [data-action=sound] {justify-self:end;padding-left:6px}
.xt-indigo header button:hover {color:var(--rust)}
.xt-indigo .ind-studio {
  min-height:0;display:grid;grid-template-columns:minmax(0,1fr) min(35%,414px);grid-template-rows:minmax(0,1fr);
  gap:clamp(24px,5cqw,86px);align-items:center;padding:clamp(22px,4cqh,44px) 0 clamp(4px,1.6cqh,23px)
}
.xt-indigo .ind-loom {height:100%;width:100%;container-type:size;display:grid;place-items:center}
.xt-indigo .ind-frame {position:relative;width:min(100cqw,100cqh,830px);aspect-ratio:1;box-shadow:0 3px 4px #493a2d42,2px 13px 24px #40352138}
.xt-indigo .ind-frame::before,.xt-indigo .ind-frame::after {
  content:"";position:absolute;pointer-events:none;left:0;right:0;top:100%;height:clamp(5px,1.45cqw,13px);
  background:repeating-linear-gradient(89deg,var(--cloth) 0 1px,transparent 1px 1.8px,var(--cloth) 1.8px 4.2px,transparent 4.2px 5px);
  mask-image:linear-gradient(black,#0006);opacity:.82
}
.xt-indigo .ind-frame::after {top:auto;bottom:100%;transform:rotate(180deg)}
.xt-indigo [data-board] {display:block;width:100%;height:100%;touch-action:none;cursor:grab;-webkit-tap-highlight-color:transparent}
.xt-indigo [data-board]:active {cursor:grabbing}
.xt-indigo [data-done] [data-board] {cursor:default}
.xt-indigo .ind-panel {display:flex;flex-direction:column;gap:clamp(15px,3.6cqh,36px);padding:8px 0}
.xt-indigo .ind-head {display:flex;flex-wrap:wrap;align-items:center;gap:clamp(12px,3.5cqh,36px)}
.xt-indigo .ind-title {display:flex;align-items:center;gap:16px}
.xt-indigo h2 {font:bold clamp(28px,3cqw,42px)/1.24 var(--song);letter-spacing:.03em}
.xt-indigo .ind-count {font-size:18px;color:var(--rust);font-weight:650;font-variant-numeric:tabular-nums}
.xt-indigo .ind-strip {
  display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px;
  background:linear-gradient(var(--edge),var(--edge)) center/100% 1px no-repeat;
}
.xt-indigo .ind-strip i {
  width:clamp(38px,4cqw,56px);aspect-ratio:1;display:grid;place-items:center;
  border:1px solid var(--edge);background:#f6f0df;border-radius:50%;position:relative;
}
.xt-indigo .ind-strip canvas {display:block;width:86%;height:auto;opacity:.55}
.xt-indigo .ind-strip [data-now] {background:#fff7dd;border:2px solid #be542b;outline:1px solid #be542b;outline-offset:2px}
.xt-indigo .ind-strip [data-full] {background:var(--cloth);border-color:var(--cloth)}
.xt-indigo .ind-strip :is([data-full],[data-now]) canvas {opacity:1}
.xt-indigo .ind-instruction {font-size:18px;line-height:1.7;min-height:3.4em;color:var(--text);text-wrap:pretty}
.xt-indigo .ind-actions {container:actions / inline-size;display:flex;gap:10px;align-items:center}
.xt-indigo .ind-actions button {
  min-height:54px;gap:6px;flex:1 1 0;
  border:1px solid #425977;border-radius:10px;background:#fffaf1;box-shadow:0 2px 0 #172b4e25
}
.xt-indigo .ind-actions .ind-main {flex-grow:1.45;background:var(--cloth);color:#fffdf0;border-color:var(--cloth)}
.xt-indigo .ind-actions [data-action=gift] {background:#fff2d7;border-color:#a75426;color:#923919}
@container actions (max-width:350px) {
  .xt-indigo .ind-actions:has([data-action=gift]:not([hidden])) button {flex-grow:1}
  .xt-indigo .ind-actions:has([data-action=gift]:not([hidden])) svg {display:none}
}
.xt-indigo .ind-actions [data-action=hint] {color:#934122;border-color:#b3845f;background:#fff5de}
.xt-indigo .ind-actions small {font-size:14px;font-weight:500}
.xt-indigo .ind-actions:has([data-action=left]:not([hidden])) [data-action=hint]:has(small:not([hidden])) svg {display:none}
.xt-indigo .ind-actions button:hover:enabled {box-shadow:inset 0 0 0 2px #eab169}
.xt-indigo .ind-actions button:active:enabled {transform:translateY(2px);box-shadow:none}
.xt-indigo .ind-actions button:disabled {opacity:.53}
.xt-indigo .ind-tools,.xt-indigo .ind-counts {display:flex;justify-content:space-between;align-items:center;gap:10px}
.xt-indigo .ind-tools {gap:4px;border:1px solid #a58a6755;border-radius:8px;background:#fffbec}
.xt-indigo .ind-tools button,.xt-indigo [data-action=cancel] {
  gap:4px;padding:0 10px;font-size:16px;color:var(--cloth);border-radius:8px
}
.xt-indigo .ind-tools button:first-child,.xt-indigo [data-action=cancel] {color:var(--rust)}
.xt-indigo .ind-tools button+button {background:linear-gradient(var(--edge),var(--edge)) left center / 1px 50% no-repeat}
.xt-indigo .ind-tools button:hover,.xt-indigo [data-action=cancel]:hover {background-color:#f3e6cd}
.xt-indigo [data-editor] [data-board] {cursor:crosshair}
.xt-indigo .ind-counts {gap:5px;border-top:1px solid #ad9a736b;padding-top:6px}
.xt-indigo .ind-counts b {margin-right:5px}
.xt-indigo .ind-counts button {flex-grow:1;color:var(--text);border-radius:7px}
.xt-indigo .ind-counts [aria-pressed=true] {color:var(--cloth);box-shadow:inset 0 0 0 2px var(--cloth);background:#fffaf1}
@container actions (max-width:330px) {
  .xt-indigo [data-editor] .ind-actions svg {display:none}
}
.xt-indigo .ind-wall {
  padding:12px;border:0;border-radius:10px;max-width:96%;max-height:98%;
  background:#f9f3e0;color:var(--ink);margin:auto;box-shadow:0 18px 48px #0a0f1da8
}
.xt-indigo .ind-wall[open] {display:flex;flex-direction:column;gap:10px;align-items:center}
.xt-indigo .ind-wall::backdrop {background:#081324be}
.xt-indigo .ind-wall canvas {width:min(84cqw,45cqh,430px);height:auto;display:block}
.xt-indigo .ind-wall div {display:grid;gap:6px;grid-template-columns:1fr 1fr;width:100%}
.xt-indigo .ind-wall p {font-size:14px;grid-column:1/-1;text-align:center}
.xt-indigo .ind-wall button {min-width:103px;font-size:16px;gap:3px;border-radius:8px}
.xt-indigo [data-action=download] {color:#fffdf4;background:var(--cloth)}
.xt-indigo [data-action=close] {box-shadow:inset 0 0 0 1px var(--cloth)}
@container indigo (max-height:645px) {
  .xt-indigo .ind-wall canvas {width:min(84cqw,41cqh)}
}
@container indigo (min-aspect-ratio:3/2) {
  .xt-indigo .ind-wall[open] {flex-direction:row}
  .xt-indigo .ind-wall canvas {width:min(49cqh,450px)}
  .xt-indigo .ind-wall div {grid-template-columns:1fr;width:180px}
}
.xt-indigo .ind-keys {font-size:14px;color:#565c63;line-height:1.75;margin-top:-10px}
.xt-indigo .ind-swatches {display:flex;justify-content:space-between;align-items:center;border-top:1px solid #ad9a736b;padding-top:16px}
.xt-indigo .ind-swatches button {gap:7px;min-width:59px;font-size:15px;padding:0 4px}
.xt-indigo .ind-swatches span {display:grid;place-items:center;width:26px;aspect-ratio:1;border-radius:53% 47% 42% 58%;color:transparent;background:var(--swatch)}
.xt-indigo .ind-swatches [aria-pressed=true] span {color:#fff;outline:1px solid var(--swatch);outline-offset:2px}
.xt-indigo .ind-error {position:absolute;inset:0;display:grid;place-content:center;gap:18px}
.xt-indigo .ind-error button {background:var(--ink);color:#fff;border-radius:6px}

@container indigo (max-width:1000px) {
  .xt-indigo .ind-studio {grid-template-columns:minmax(0,1fr) min(40%,320px);gap:3.5cqw}
  .xt-indigo .ind-actions {gap:7px}
  .xt-indigo .ind-actions button {min-height:48px;gap:4px}
  .xt-indigo .ind-instruction {font-size:16px}
  .xt-indigo .ind-swatches button {font-size:14px}
}
@container indigo (max-aspect-ratio:11/10) {
  .xt-indigo .ind-space {width:min(100%,640px);padding:env(safe-area-inset-top) max(12px,3.8cqw) max(10px,env(safe-area-inset-bottom))}
  .xt-indigo header {min-height:clamp(55px,8.5cqh,78px)}
  .xt-indigo h1 {font-size:clamp(23px,6cqw,32px);gap:5px;letter-spacing:.05em}
  .xt-indigo h1 svg {width:21px;height:21px}
  .xt-indigo header button {font-size:14px;gap:3px}
  .xt-indigo .ind-plant {opacity:.11;right:-25%}
  .xt-indigo .ind-plant.bottom {left:-30%;opacity:.11}
  .xt-indigo .ind-studio {grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;gap:clamp(17px,3.6cqh,32px);padding:clamp(16px,3.4cqh,30px) 0 0}
  .xt-indigo .ind-loom {max-height:100%}
  .xt-indigo .ind-panel {padding:0;gap:clamp(9px,2cqh,20px)}
  .xt-indigo .ind-head {flex-wrap:nowrap;justify-content:space-between;gap:10px}
  .xt-indigo .ind-title {gap:8px}
  .xt-indigo h2 {font-size:clamp(22px,6cqw,30px)}
  .xt-indigo .ind-count {font-size:16px}
  .xt-indigo .ind-strip {width:min(59%,256px);gap:4px}
  .xt-indigo .ind-strip i {width:clamp(28px,8.5cqw,44px)}
  .xt-indigo .ind-instruction {line-height:1.55;min-height:3.1em}
  .xt-indigo .ind-swatches {padding-top:7px}
  .xt-indigo .ind-keys {display:none}
  .xt-indigo .ind-actions button {min-height:clamp(44px,6.4cqh,58px)}
  .xt-indigo .ind-actions .ind-main {flex-grow:1.35}
  .xt-indigo .ind-swatches span {width:23px}
}
@container indigo (max-height:670px) and (min-aspect-ratio:11/10) {
  .xt-indigo .ind-space {padding:max(4px,env(safe-area-inset-top)) 3cqw max(13px,env(safe-area-inset-bottom))}
  .xt-indigo header {min-height:48px}
  .xt-indigo h1 {font-size:24px;gap:7px}
  .xt-indigo h1 svg {width:22px;height:22px}
  .xt-indigo .ind-keys {display:none}
  .xt-indigo .ind-studio {grid-template-columns:minmax(0,1fr) max(282px,39%);gap:3.5cqw;padding:14px 0 0}
  .xt-indigo .ind-panel {padding:0;gap:clamp(6px,2cqh,12px)}
  .xt-indigo .ind-title {gap:8px}
  .xt-indigo h2 {font-size:22px}
  .xt-indigo .ind-count {font-size:15px}
  .xt-indigo .ind-head {flex-wrap:nowrap;justify-content:space-between;gap:8px}
  .xt-indigo .ind-strip {width:57%;gap:3px}
  .xt-indigo .ind-strip i {width:clamp(28px,4cqw,44px)}
  .xt-indigo .ind-instruction {line-height:1.5;min-height:3em;font-size:16px}
  .xt-indigo .ind-swatches {padding-top:5px}
  .xt-indigo .ind-actions button {min-height:44px}
}
@container indigo (max-width:365px) {
  .xt-indigo header button {padding:0}
  .xt-indigo h1 {font-size:22px}
  .xt-indigo h1 svg {display:none}
  .xt-indigo .ind-panel {gap:10px}
  .xt-indigo .ind-strip {gap:3px}
  .xt-indigo .ind-swatches button {padding:0 3px}
}
@container indigo (max-width:620px) and (min-aspect-ratio:11/10) {
  .xt-indigo .ind-studio {grid-template-columns:minmax(0,1fr) 260px;gap:12px}
  .xt-indigo .ind-actions button {font-size:14px}
}
@container indigo (max-height:590px) and (max-aspect-ratio:11/10) {
  .xt-indigo header {min-height:44px}
  .xt-indigo .ind-studio {gap:13px;padding-top:9px}
  .xt-indigo .ind-panel {gap:6px}
  .xt-indigo .ind-swatches {padding-top:0}
  .xt-indigo .ind-counts {padding-top:0}
  .xt-indigo .ind-instruction {line-height:1.4;min-height:2.8em}
}
@container indigo (max-width:425px) or ((min-aspect-ratio:11/10) and (max-width:890px)) {
  .xt-indigo .ind-tools button {font-size:14px;padding:0 7px;min-width:46px}
  .xt-indigo .ind-tools button svg {display:none}
  .xt-indigo [data-done] h2 {font-size:21px;letter-spacing:0}
  .xt-indigo [data-done] .ind-title {gap:6px}
  .xt-indigo [data-done] .ind-count {font-size:14px}
}
`
