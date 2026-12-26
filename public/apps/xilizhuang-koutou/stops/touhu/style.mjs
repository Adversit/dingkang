export const style=`
.xt-touhu {
  position:relative;isolation:isolate;overflow:hidden;width:100%;height:100%;container:court / size;
  --paper:#fff6d9;--gold:#ffcf73;--ink:#0a1c2d;--line:#f2c07866;
  --song:"STKaiti","KaiTi","Songti SC","SimSun",serif;
  color:var(--paper);background:radial-gradient(ellipse at 50% 25%,#3d456b,#0e2239 57%,#070f22);
  font:16px/1.4 var(--xk-font-sans,system-ui);font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none
}
.xt-touhu [hidden]{display:none!important}
.xt-touhu :is(h1,h2,p){margin:0}
.xt-touhu button {
  display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;font:600 16px/1.3 var(--xk-font-sans,system-ui);
  min-height:44px;min-width:44px;padding:0 11px;border:1px solid transparent;border-radius:30px;
  background:none;color:inherit;white-space:nowrap;touch-action:manipulation;-webkit-tap-highlight-color:transparent
}
.xt-touhu button:disabled{cursor:default}
.xt-touhu button:enabled:active:not(.th-mouth){translate:0 2px}
.xt-touhu :focus-visible{outline:3px solid #fff1b7;outline-offset:3px}
.xt-touhu svg{display:block;flex:none}
.xt-touhu .th-field,.xt-touhu canvas{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.xt-touhu .th-field{overflow:hidden;cursor:crosshair}
.xt-touhu canvas:focus-visible{outline-offset:-4px}
.xt-touhu .th-mouth{
  position:absolute;translate:-50% -50%;padding:0;border:0;touch-action:none;border-radius:50%;
  font-size:14px;letter-spacing:.03em
}
.xt-touhu .th-mouth span {
  display:flex;justify-content:center;align-items:center;gap:2px;
  position:absolute;bottom:calc(50% + var(--rise));min-width:46px;height:26px;padding:0 8px;
  color:#fff5d7;border:1px solid #c49a69aa;border-radius:16px;
  background:#101f30ec;box-shadow:0 2px 8px #02132140;pointer-events:none
}
.xt-touhu .th-mouth:not([data-lit]) svg{display:none}
.xt-touhu .th-mouth[data-lit] span{color:#2c240d;background:#ffdd88;border-color:#fffabd}
.xt-touhu .th-mouth:focus-visible span{outline:2px solid white}
.xt-touhu header,.xt-touhu .th-info,.xt-touhu .th-play,.xt-touhu .th-result{
  position:absolute;z-index:1;pointer-events:none
}
.xt-touhu :is(header,.th-info,.th-play,.th-result) button{pointer-events:auto}
.xt-touhu header {
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;top:0;left:0;right:0;
  padding:max(10px,env(safe-area-inset-top)) max(3cqw,env(safe-area-inset-right)) 20px max(3cqw,env(safe-area-inset-left));
  background:linear-gradient(#030c1ecc,transparent)
}
.xt-touhu header h1{
  font:700 clamp(23px,4.5cqh,38px)/1.3 var(--song);letter-spacing:.09em;color:#ffe3a2;text-shadow:0 3px 8px #04091c
}
.xt-touhu header button{justify-self:start}
.xt-touhu [data-action=sound]{justify-self:end}
.xt-touhu header button,.xt-touhu .th-modes,.xt-touhu .th-state,.xt-touhu .th-buttons button{
  color:#fff5da;background:#08162ad9;border-color:#dcb7756b
}
.xt-touhu .th-info {
  left:max(3cqw,env(safe-area-inset-left));right:max(3cqw,env(safe-area-inset-right));
  top:calc(max(10px,env(safe-area-inset-top)) + 54px);
  display:flex;justify-content:space-between;align-items:flex-start;gap:6px
}
.xt-touhu .th-modes{display:flex;padding:2px;border:1px solid var(--line);border-radius:28px}
.xt-touhu .th-modes button{padding:0 10px}
.xt-touhu .th-modes button[aria-pressed=true]{background:#ffe2a3;color:#322011}
.xt-touhu .th-state{border:1px solid var(--line);border-radius:19px;padding:8px 13px;display:grid;justify-items:center;gap:4px}
.xt-touhu :is(.th-ledger,.th-wind,.th-left,.th-lit,.th-score){display:flex;align-items:center;justify-content:center;gap:6px}
.xt-touhu .th-ledger{width:100%;justify-content:space-evenly;gap:12px;line-height:1.2}
.xt-touhu .th-lit{color:var(--gold)}
.xt-touhu .th-score{gap:10px;white-space:nowrap}
.xt-touhu .th-score:empty{display:none}
.xt-touhu .th-score b{font-weight:500;line-height:1.3}
.xt-touhu .th-score [data-up]{color:#ffe39d;font-weight:750;border-bottom:2px solid}
.xt-touhu .th-wind{font-size:14px;color:#c1e7f4}
.xt-touhu .th-wind[data-west] svg{transform:scaleX(-1)}
.xt-touhu .th-play,.xt-touhu .th-result {
  left:50%;bottom:max(7px,env(safe-area-inset-bottom));translate:-50% 0;
  width:min(calc(100% - 24px),376px);text-align:center
}
.xt-touhu .th-play{display:grid;justify-items:center;gap:9px}
.xt-touhu .th-play output{
  display:flex;align-items:center;justify-content:center;min-height:38px;width:100%;font-size:16px;
  color:#ffebc3;text-shadow:0 1px 4px #031120,0 1px 9px #031120;text-wrap:pretty
}
.xt-touhu .th-buttons {display:grid;width:min(100%,301px);grid-template-columns:52px auto 52px;gap:12px}
.xt-touhu .th-buttons button {min-height:52px;box-shadow:0 4px 12px #04091666}
.xt-touhu .th-buttons [data-action=cast],.xt-touhu button[data-action=again],.xt-touhu [data-action=understood]{
  font-size:19px;font-weight:700;letter-spacing:.08em;
  border:1px solid #fff2a4;color:#351a11;background:linear-gradient(160deg,#fff3b5,#ffca72 64%,#ffaf5e);
  box-shadow:inset 0 0 0 3px #ffdf92,inset 0 0 0 4px #b97331,0 4px 15px #04091666
}
.xt-touhu .th-buttons button:disabled{opacity:.63}
.xt-touhu .th-options {width:min(100%,320px);display:flex;align-items:center;justify-content:space-between}
.xt-touhu .th-options button {font-weight:500;color:#f3ebd5}
.xt-touhu .th-flat {font-size:14px;color:#b9ddeb}
.xt-touhu .th-result,.xt-touhu .th-help {
  border:1px solid #edca84aa;border-radius:22px;background:linear-gradient(165deg,#192d43fb,#0c1b30);
  color:var(--paper);padding:20px;box-shadow:0 18px 54px #02071988;pointer-events:auto
}
.xt-touhu .th-result{bottom:max(3cqh,env(safe-area-inset-bottom))}
.xt-touhu h2{font:700 28px/1.4 var(--song);color:#ffdf91}
.xt-touhu .th-prize{margin:4px 0 12px}
.xt-touhu .th-result button{padding:0 16px;font-size:16px}
.xt-touhu .th-help{width:min(92%,420px);margin:auto;max-height:92%;overscroll-behavior:contain}
.xt-touhu .th-help::backdrop{background:#000918ba}
.xt-touhu .th-help div{display:flex;justify-content:space-between;align-items:center}
.xt-touhu .th-help p{font-size:16px;line-height:1.6;margin:12px 0}
.xt-touhu .th-help b{color:#ffdd8c}
.xt-touhu .th-help .th-history{font-size:14px;color:#cbe0e8;border-top:1px solid #ffffff29;padding-top:12px}
.xt-touhu .th-help [data-action=understood]{display:flex;width:100%;font-size:16px}
@media(hover:none){.xt-touhu .th-key{display:none}}
@media(hover:hover){
  .xt-touhu button:enabled:hover:not(.th-mouth){outline:2px solid #ffe197;outline-offset:1px}
  .xt-touhu .th-mouth:enabled:hover span{color:#382407;background:#ffe197}
}
@container court (max-width:410px){
  .xt-touhu header h1{font-size:clamp(22px,6.5cqw,26px);letter-spacing:.035em}
  .xt-touhu header button{padding:0 7px;gap:4px}
  .xt-touhu .th-state{padding:8px 10px;gap:3px}
  .xt-touhu .th-modes button{padding:0 8px}
  .xt-touhu .th-score{gap:7px}
  .xt-touhu .th-result{padding:14px 9px}
  .xt-touhu .th-result button{padding-inline:10px}
}
@container court (max-width:360px){
  .xt-touhu header button{font-size:14px}
  .xt-touhu .th-modes button{padding:0 4px}
}
@container court (max-aspect-ratio:23/20) and (max-height:720px){
  .xt-touhu .th-info{top:calc(max(7px,env(safe-area-inset-top)) + 49px)}
  .xt-touhu .th-play{gap:0}
  .xt-touhu .th-play output{margin-bottom:4px;min-height:26px}
  .xt-touhu .th-buttons button{min-height:46px}
  .xt-touhu .th-options{height:40px}
  .xt-touhu .th-result{bottom:max(10px,env(safe-area-inset-bottom))}
}
@container court (min-aspect-ratio:23/20){
  .xt-touhu .th-info{
    left:max(3cqw,env(safe-area-inset-left));right:auto;top:auto;bottom:max(4.6cqh,env(safe-area-inset-bottom));
    flex-direction:column-reverse;align-items:center;gap:14px
  }
  .xt-touhu .th-state{padding:14px 16px;gap:10px;width:min(18.8cqw,211px)}
  .xt-touhu .th-modes button{min-width:76px}
  .xt-touhu .th-play,.xt-touhu .th-result{
    left:auto;right:max(3cqw,env(safe-area-inset-right));bottom:max(3cqh,env(safe-area-inset-bottom));
    translate:none;width:min(24cqw,292px)
  }
  .xt-touhu .th-play output{min-height:52px}
  .xt-touhu .th-result{padding:14px}
  .xt-touhu .th-result button{width:100%;margin-top:4px}
  .xt-touhu .th-prize{margin-bottom:8px}
  .xt-touhu .th-buttons{grid-template-columns:48px auto 48px;gap:7px}
  .xt-touhu .th-buttons button{min-height:48px}
}
@container court (min-aspect-ratio:23/20) and (max-width:1000px){
  .xt-touhu .th-modes button{min-width:60px;padding:0 8px}
  .xt-touhu .th-state{width:auto;padding:9px 10px;gap:6px}
  .xt-touhu .th-play,.xt-touhu .th-result{right:max(2cqw,env(safe-area-inset-right));width:max(188px,24cqw)}
  .xt-touhu .th-buttons{grid-template-columns:44px auto 44px;gap:5px}
  .xt-touhu .th-buttons button{padding-inline:6px;min-height:44px}
  .xt-touhu .th-buttons button[data-action=cast]{font-size:17px}
  .xt-touhu .th-options button{font-size:14px;padding:0 6px}
}
@container court (min-aspect-ratio:23/20) and (max-height:520px){
  .xt-touhu header{padding:max(5px,env(safe-area-inset-top)) 2cqw 8px}
  .xt-touhu header h1{font-size:23px}
  .xt-touhu .th-info,.xt-touhu .th-play{bottom:max(7px,env(safe-area-inset-bottom));gap:6px}
  .xt-touhu .th-info{left:max(2cqw,env(safe-area-inset-left))}
  .xt-touhu .th-state{padding:8px 10px;gap:4px}
  .xt-touhu .th-play {gap:2px}
  .xt-touhu .th-play output{min-height:48px}
  .xt-touhu .th-buttons [data-action=cast] svg{display:none}
  .xt-touhu .th-result {padding:10px;bottom:max(6px,env(safe-area-inset-bottom))}
  .xt-touhu .th-result h2{font-size:22px}
  .xt-touhu .th-prize{margin-bottom:1px}
  .xt-touhu .th-score{gap:6px}
  .xt-touhu .th-flat{position:absolute;bottom:100%;margin-bottom:4px;right:8px}
}
.xt-touhu:focus{outline:none}
.xt-touhu .th-play output{text-wrap:balance}
.xt-touhu .th-score b{font-size:16px}
@container court (aspect-ratio < 23/20){
  .xt-touhu .th-state{position:relative;display:flex;border-radius:26px;gap:12px;min-height:48px}
  .xt-touhu .th-state .th-wind{position:absolute;top:calc(100% + 5px);right:0;background:#0a1b30ed;padding:4px 9px;border:1px solid var(--line);border-radius:16px}
  .xt-touhu .th-ledger,.xt-touhu .th-score{width:auto}
  .xt-touhu .th-score{gap:8px}
  .xt-touhu .th-left,.xt-touhu .th-lit{gap:3px}
  .xt-touhu[data-players="2"] .th-state{display:grid;gap:2px;border-radius:18px;padding-block:5px}
  .xt-touhu .th-result{padding:13px}
  .xt-touhu .th-points{display:inline-block;margin-left:12px}
  .xt-touhu .th-result h2{display:inline;font-size:23px}
}
@container court (width <= 430px){
  .xt-touhu .th-info{gap:4px;left:8px;right:8px}
  .xt-touhu .th-ledger,.xt-touhu .th-state{gap:7px}
  .xt-touhu .th-score b{font-size:15px}
  .xt-touhu .th-state{padding-inline:8px}
  .xt-touhu .th-state strong {font-size:15px}
  .xt-touhu .th-state svg{width:17px}
}
@container court (min-aspect-ratio:23/20) and (max-width:749px){
  .xt-touhu .th-info{width:25%;left:1.2%;bottom:3cqh}
  .xt-touhu .th-state{width:100%;padding:9px 3px;gap:6px;border-radius:15px}
  .xt-touhu .th-state :is(.th-ledger,.th-left,.th-lit){gap:3px;white-space:nowrap}
  .xt-touhu .th-ledger svg{width:15px}
  .xt-touhu .th-state strong,.xt-touhu .th-score b{font-size:14px}
  .xt-touhu .th-modes{width:100%}
  .xt-touhu .th-modes button {min-width:44px;width:50%;padding:0}
  .xt-touhu .th-play,.xt-touhu .th-result{right:1.2%;width:max(26%,134px)}
  .xt-touhu .th-buttons{gap:1px}
  .xt-touhu .th-buttons [data-action=cast]{letter-spacing:0}
  .xt-touhu .th-buttons [data-action=cast] span,.xt-touhu .th-buttons [data-action=cast] svg{display:none}
  .xt-touhu .th-buttons [data-action=cast]:after{content:"投"}
  .xt-touhu .th-options button{padding-inline:2px}
  .xt-touhu .th-result{padding:8px 4px;border-radius:14px}
  .xt-touhu .th-result h2{font-size:22px}
  .xt-touhu .th-result p{font-size:14px}
  .xt-touhu .th-result button{padding:0 6px}
  .xt-touhu .th-play output{min-height:48px}
}
`
