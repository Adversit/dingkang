export const style = `
.xt-cards {
  position:absolute; inset:0; overflow:auto; container-type:size;
  color:#ffefc8; font:16px/1.4 var(--xk-font-sans, 'Microsoft YaHei', sans-serif);
  --song:var(--xk-font-serif, SimSun, serif);
  background:
    radial-gradient(ellipse at 43% 24%, #b3eeb91a 0%, transparent 50%, #000c1090 100%),
    repeating-linear-gradient(47deg,#ffe5aa08 0 1px,transparent 1px 4px),
    repeating-linear-gradient(-47deg,#03292625 0 1px,transparent 1px 4px),#14544c;
  box-shadow:inset 0 0 0 6px #704022,inset 0 0 0 9px #be8244,inset 0 0 0 12px #452719,inset 0 0 50px 10px #011b19;
}
.xt-cards *, .xt-cards *:before, .xt-cards *:after { box-sizing:border-box }
.xt-cards button { border:0; margin:0; padding:0; color:inherit; background:none; font:inherit; cursor:pointer; touch-action:manipulation }
.xt-cards button:focus-visible { outline:3px solid #ffcb5a; outline-offset:3px }
.xt-cards button:active { scale:.96 }
.xt-cards .props { position:absolute; inset:24px; border:1px solid #ebcc845c; outline:1px dashed #ebcc8440; outline-offset:5px; pointer-events:none; overflow:hidden }
.xt-cards .props svg { position:absolute; filter:drop-shadow(6px 12px 8px #001c1bb0) }
.xt-cards .props svg:first-child { width:28%; left:-8%; top:15%; transform:rotate(62deg) }
.xt-cards .props svg:last-child { width:20%; right:-4%; bottom:14%; transform:rotate(20deg) }
.xt-cards .desk {
  --w:clamp(48px,min(16.2cqw,15.6cqh),144px);
  --gap:clamp(8px,1.9cqh,24px);
  position:relative; margin:auto; width:min(100%,1000px); min-height:100%;
  padding: max(32px,env(safe-area-inset-top)) 26px max(30px,env(safe-area-inset-bottom));
  display:flex; flex-direction:column; text-align:center;
}
.xt-cards .bar { display:flex; align-items:center; gap:10px }
.xt-cards .bar h1 { flex:1; margin:0 0 0 80px; font:bold clamp(24px,4cqh,40px)/1.3 var(--song); letter-spacing:.14em; text-shadow:0 3px #102f2a }
.xt-cards .bar button { min-height:42px; min-width:72px; padding:0 10px; background:#072c2ba8; border:1px solid #e0bf7478; border-radius:10px }
.xt-cards .bar button:hover { background:#386859 }
.xt-cards .game { flex:1; display:flex; align-items:center; justify-content:space-evenly; gap:var(--gap); flex-direction:column; padding-top:var(--gap) }
.xt-cards .rail { display:flex; gap:clamp(4px,1cqw,14px); position:relative }
.xt-cards .rail:before { content:''; position:absolute; top:48%; width:100%; height:3px; background:#ab8148; box-shadow:0 2px 3px #132a23 }
.xt-cards .rail>div {
  position:relative; display:flex; align-items:center; justify-content:center; width:clamp(54px,16cqw,100px);
  background:#efe0b8; color:#412816; font-weight:bold; border-radius:6px;
  box-shadow:0 3px #a27d51,0 6px 9px #082c29; padding:4px 0;
}
.xt-cards .rail svg { width:44%; max-width:40px }
.xt-cards .rail .past { opacity:.45 }
.xt-cards .rail .current { background:#ffcb64; outline:2px solid #ffda84; outline-offset:3px }
.xt-cards .stage { display:flex; align-items:center; justify-content:center; gap:clamp(10px,6cqw,96px) }
.xt-cards .seat, .xt-cards .prize { display:grid; justify-items:center; gap:9px; font-weight:bold }
.xt-cards .seat { min-width:max(92px,var(--w)); font-size:clamp(16px,2.3cqh,22px) }
.xt-cards .won { position:relative }
.xt-cards .won .paper { outline:2px solid #ffce6a; box-shadow:0 0 28px #ffc95891,0 4px #b0843c,2px 9px 9px #081d1b }
.xt-cards .seal {
  position:absolute; right:-6px; top:19%; transform:rotate(10deg); font:bold 14px/1 var(--song);
  background:#b6361d; color:#fff4cc; border:3px double #ffdf94; border-radius:5px; padding:4px;
  box-shadow:0 2px 4px #6a351883;
}
.xt-cards .seal:after { content:''; position:absolute; inset:-18px; background:repeating-conic-gradient(#ffdc82 0 6deg,transparent 6deg 33deg); mask:radial-gradient(transparent 50%,black 51% 68%,transparent 69%); opacity:0 }
.xt-cards .seat b { color:#ffcf6d }
.xt-cards .seat>span:last-child { font-size:16px }
.xt-cards .slot, .xt-cards .back, .xt-cards .paper {
  display:block; width:var(--w); aspect-ratio: .7; border-radius:calc(var(--w) * .085); position:relative;
}
.xt-cards .slot { border:2px dashed #c2daaa65; box-shadow:inset 0 3px 12px #03272480; background:#05282638 }
.xt-cards .back, .xt-cards .paper { box-shadow:0 2px #dec89a,0 4px #99744d,2px 9px 9px #081d1ba3; overflow:hidden }
.xt-cards .back {
  border:4px solid #fff3ce; outline:1px solid #ebbd76; outline-offset:-9px; display:grid; place-items:center;
  background:repeating-linear-gradient(45deg,#ffb36d40 0 1px,transparent 1px 9px),
    repeating-linear-gradient(-45deg,#ffb36d40 0 1px,transparent 1px 9px),linear-gradient(135deg,#ad4135,#802022);
}
.xt-cards .back i { width:62%; aspect-ratio:1; display:grid; place-items:center; border-radius:50%; border:3px double; background:#952728; font:bold calc(var(--w) * .3) var(--song) }
.xt-cards .sign { width:calc(var(--w) * 1.22); aspect-ratio:1; position:relative; border-radius:50%; display:grid; place-items:center;
  background:radial-gradient(#fff5d6 58%,#ecc989 59% 61%,#8e4e21 62% 63%,#e3ae62 64%);
  box-shadow:0 4px #93532c,0 7px #5c341b,0 14px 15px #072622 }
.xt-cards .sign svg { width:80%; margin-top:-12% }
.xt-cards .sign b { position:absolute; bottom:-2%; color:#fff2ba; background:#a02f22; border:1px solid #ffc374; padding:3px 12%; white-space:nowrap; font:bold clamp(16px,2.5cqh,24px) var(--song); box-shadow:0 3px #581c13; transform:rotate(-4deg) }
.xt-cards .prize { gap:14px; color:#ffdb87 }
.xt-cards .prompt { font-weight:bold; font-size:clamp(16px,2.3cqh,22px) }
.xt-cards .tip { font-size:clamp(14px,1.9cqh,18px); margin-top:5px; color:#ffda83; font-weight:400 }
.xt-cards .hand { display:flex; gap:clamp(4px,1.3cqw,20px); align-items:center; justify-content:center; min-height:calc(var(--w) * 1.43 + 54px); padding-top:10px }
.xt-cards .choice { transform:translateY(var(--drop)) rotate(var(--tilt)); transition:transform .18s; border-radius:8px }
.xt-cards .choice>span:last-child { display:block; margin-top:10px; font-size:clamp(14px,2.1cqh,20px); font-weight:bold; white-space:nowrap }
.xt-cards .bonus { position:relative; color:#ffda77 }
.xt-cards .bonus:before { content:attr(data-bonus); position:absolute; top:-17px; right:0; z-index:1; padding:0 6px; border-radius:7px 7px 0 0; background:#ffbd39; color:#572908; font:bold 14px/19px Georgia,serif }
.xt-cards .bonus .paper { outline:3px solid #ffbd39; box-shadow:0 0 19px #ffb838ba,0 5px #ad672a }
.xt-cards .linked:before { color:#fff7e1; background:#af3422; font-family:inherit; padding:0 4px }
.xt-cards .linked .paper { outline-color:#ff9363 }
.xt-cards .s0 { color:#b3351a }
.xt-cards .s1 { color:#14686c }
.xt-cards .s2 { color:#97500c }
.xt-cards .s3 { color:#1b415b }
.xt-cards .paper { background:linear-gradient(120deg,#fffcdf,#fff8e6 40%,#f5dfb3); border:1px solid #fff8de }
.xt-cards .paper i { position:absolute; inset:6%; border:1px solid currentColor; border-radius:6%; opacity:.42 }
.xt-cards .paper svg { position:absolute; left:7%; width:86%; top:12%; filter:drop-shadow(1px 2px 0 #aa723130) }
.xt-cards .paper b { position:absolute; top:1%; left:3%; font:bold max(14px,calc(var(--w) * .24))/1 Georgia,serif; background:#fffbe3; color:inherit; padding:1px }
.xt-cards .paper b:last-child { inset:auto 3% 1% auto; transform:rotate(180deg); background:#f6e4be }
.xt-cards .paper strong { position:absolute; bottom:15%; left:0; width:100%; font:bold max(14px,calc(var(--w) * .17))/1 var(--song) }
.xt-cards .hand.done, .xt-cards .hand.show { flex-direction:column; gap:18px }
.xt-cards .preview { display:flex; align-items:center; gap:10px; font-size:18px; font-weight:bold }
.xt-cards .preview svg { width:44px; border-radius:50%; background:#ffedc6 }
.xt-cards .result { font:bold clamp(24px,4cqh,42px) var(--song); color:#ffda83 }
.xt-cards .next { padding:12px 38px; border-radius:12px; background:linear-gradient(#ffe3a0,#efb454); color:#542913; font-size:20px; font-weight:bold; box-shadow:0 4px #a36129,0 7px #532f19,0 11px 15px #082621 }
.xt-cards .hint { font-size:14px; color:#d5ddbd }
.xt-cards .actions { display:flex; gap:14px; align-items:center }
.xt-cards .again { padding:12px 18px; border:1px solid #e0bf7478; border-radius:12px }
@keyframes xt-cards-turn { from { transform:perspective(600px) rotateY(90deg) translateY(8%) } }
@keyframes xt-cards-stamp { from { opacity:0; transform:scale(2) rotate(-18deg) } 70% { opacity:1; transform:scale(.85) rotate(13deg) } }
@keyframes xt-cards-flash { from { opacity:1; transform:scale(.6) } to { opacity:0; transform:scale(1.5) } }
.xt-cards:not(.still) .reveal .paper { animation:xt-cards-turn .27s ease-out }
.xt-cards:not(.still) .seal { animation:xt-cards-stamp .26s .17s both }
.xt-cards:not(.still) .seal:after { animation:xt-cards-flash .4s .35s both }
.xt-cards.paused * { animation-play-state:paused!important }
@media (hover:hover) {
  .xt-cards .choice:hover { transform:translateY(-12px) }
  .xt-cards .next:hover { filter:brightness(1.1) }
}
@media (prefers-reduced-motion:reduce) {
  .xt-cards * { animation:none!important; transition:none!important }
}
.xt-cards.still * { transition:none }
@container (max-width:1040px) {
  .xt-cards .props svg { display:none }
}
@container (max-width:760px) {
  .xt-cards .desk { padding: max(21px,env(safe-area-inset-top)) 12px max(24px,env(safe-area-inset-bottom)) }
  .xt-cards .props { inset:14px }
  .xt-cards .bar { gap:4px; padding:0 6px }
  .xt-cards .bar h1 { margin:0; font-size:clamp(18px,5.6cqw,28px); letter-spacing:0 }
  .xt-cards .bar button { min-width:0; padding:0 7px; font-size:14px }
  .xt-cards .stage { gap:3cqw; --w:max(68px,min(22cqw,16cqh)) }
  .xt-cards .seat { min-width:26cqw }
  .xt-cards .choice { width:var(--w) }
  .xt-cards .seat>span:last-child { font-size:14px }
  .xt-cards .choice>span:last-child { font-size:14px }
  .xt-cards .rail>div { font-size:14px }
  .xt-cards .actions .next { padding:12px 16px; font-size:18px }
  .xt-cards .seal { top:21%; right:0; padding:2px }
}
@container (max-width:360px) {
  .xt-cards .hand { gap:3px }
  .xt-cards .choice { transform:translateY(var(--drop)) }
  .xt-cards .rail>div { width:15.5cqw }
  .xt-cards .seat>span:last-child { white-space:nowrap }
}
`
