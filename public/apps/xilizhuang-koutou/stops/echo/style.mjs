export const style=`
.xt-echo{
  position:relative;width:100%;height:100%;isolation:isolate;container-type:size;
  overflow:hidden;background:linear-gradient(#ffd89a,#b76949 37%,#1a3445 57%,#0c1a22);
  --ink:#35271b;--silk:#fff0cc;--gold:#ffcf7c;--jade:#96f7dc;
  --serif:STKaiti,KaiTi,"Kaiti SC","Songti SC","Noto Serif CJK SC",SimSun,serif;
  font:16px/1.4 var(--xk-font-sans,"Microsoft Yahei",sans-serif);
  color:var(--silk);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent
}
.xt-echo *{box-sizing:border-box}
.xt-echo [hidden]{display:none!important}
.xt-echo .spoken{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
.xt-echo[data-art=paper]{
  background:radial-gradient(circle at 72% 25%,#fff1bc 0 6%,transparent 6.2%),linear-gradient(#f5b786,#ffe2af 38%,#95594b 52%,#0f2631 75%)
}
.xt-echo[data-art=paper][data-tune="2"]{
  background:radial-gradient(circle at 72% 25%,#fff1bc 0 6%,transparent 6.2%),linear-gradient(#19214c,#b97683 48%,#102434 74%)
}
.xt-echo[data-art=paper]::before{
  content:'';position:absolute;inset:25% 0 0;background:linear-gradient(#644658,#152c37 30%,#0d1e25);
  clip-path:polygon(0 0,16% 11%,19% 9%,40% 23%,58% 14%,66% 18%,86% 6%,94% 8%,100% 1%,100% 100%,0 100%)
}
.xt-echo button{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;position:relative;
  min-width:44px;min-height:44px;cursor:pointer;touch-action:manipulation;
  font:inherit;color:inherit;white-space:nowrap;background:none;border:0;padding:0;margin:0
}
.xt-echo button:focus-visible{outline:3px solid #fff9bf;outline-offset:3px;box-shadow:0 0 0 5px #403227}
.xt-echo button[aria-disabled=true]{cursor:default}
.xt-echo canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.xt-echo .head{
  position:absolute;inset:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) auto max(14px,env(safe-area-inset-left));
  display:flex;align-items:center;gap:8px;z-index:2
}
.xt-echo .head button,.xt-echo .retryLine,.xt-echo .secondary{
  border-radius:7px;border:1px solid #fae4b28a;background:#172832cf;
  padding-inline:13px;box-shadow:inset 0 0 0 3px #2a34393d,0 2px 7px #36201e30;font-size:16px
}
.xt-echo [data-exit]{margin-right:auto}
.xt-echo .head [data-pause]{padding:0}
.xt-echo .head [aria-pressed=false]{background:#433e37cc}
.xt-echo .title{
  position:absolute;top:9%;left:0;width:100%;pointer-events:none;
  text-align:center;color:#422817;text-shadow:0 2px 14px #fff5d4bb
}
.xt-echo[data-tune="2"] .title{color:var(--silk);text-shadow:0 2px 8px #261f3c}
.xt-echo .title h1{
  display:inline-block;margin:0;padding-left:.12em;position:relative;
  font:700 clamp(32px,min(9cqh,10cqw),82px)/1.2 var(--serif);letter-spacing:.12em
}
.xt-echo .title h1::after{
  content:'';width:.37em;height:.57em;position:absolute;left:100%;top:.19em;transform:rotate(4deg);
  background:linear-gradient(150deg,transparent 43%,#ffeac2 44% 49%,transparent 50%) center/80% 50% no-repeat,#ad3721;
  border:2px solid #ac3821;border-radius:3px;box-shadow:inset 0 0 0 1px #ffdab0
}
.xt-echo .title small:not(:empty){
  display:block;width:fit-content;margin:5px auto 0;padding:1px 25px;
  color:var(--silk);font:600 clamp(16px,2.3cqh,22px)/1.55 var(--serif);text-shadow:0 1px 2px #171421;
  background:linear-gradient(90deg,transparent,#172635e8 14% 86%,transparent)
}
.xt-echo:not([data-phase=setup]) .title h1{font-size:clamp(28px,min(6cqh,9cqw),54px)}
.xt-echo .platform{
  --rack:min(30cqh,40cqw,314px);
  position:absolute;inset:auto 0 max(14px,env(safe-area-inset-bottom),3cqh);display:flex;
  flex-direction:column;align-items:center;gap:clamp(12px,2.2cqh,26px)
}
.xt-echo .panel,.xt-echo .setup,.xt-echo .playing,.xt-echo .end{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  width:100%;gap:clamp(9px,1.65cqh,18px)
}
.xt-echo .panel{
  position:relative;isolation:isolate;width:min(calc(100% - 20px),780px)
}
.xt-echo .panel::before{
  content:'';position:absolute;inset:-32% -35% -36%;z-index:-1;pointer-events:none;
  background:radial-gradient(ellipse,#0c222de0 0%,#112333ad 35%,transparent 70%)
}
.xt-echo .scores,.xt-echo .options,.xt-echo .actions,.xt-echo .feedback,.xt-echo .modes{
  display:flex;align-items:center;justify-content:center;gap:12px
}
.xt-echo .scores{
  width:min(100%,424px);gap:4px;border-block:1px solid #ffda904d;
  padding:3px 0;background:linear-gradient(90deg,transparent,#0f222cca 12% 88%,transparent)
}
.xt-echo .scores button{
  flex:1;border-radius:3px;gap:7px;font:600 clamp(17px,2.55cqh,24px)/1.2 var(--serif);
  text-shadow:0 2px 5px #08232a
}
.xt-echo .scores button[aria-pressed=true]{
  color:#372712;background:linear-gradient(135deg,#ffdda2,#fff0c1 65%,#efb673);
  box-shadow:inset 0 0 0 2px #fbe9b0,inset 0 0 0 3px #9060357d;text-shadow:none
}
.xt-echo .scores button[aria-pressed=true]::after{
  content:'';width:6px;height:6px;background:#ac3b28;transform:rotate(45deg)
}
.xt-echo .setup p,.xt-echo .playing p,.xt-echo .end p{
  font-size:clamp(16px,2.2cqh,20px);line-height:1.5;margin:0;text-align:center;
  text-shadow:0 1px 4px #0e1419,0 0 9px #040d13
}
.xt-echo .modes{gap:8px}
.xt-echo .modes>div{
  display:flex;background:#0e202adb;border:1px solid #fff1bd66;border-radius:7px;padding:2px
}
.xt-echo .modes button{min-width:60px;min-height:44px;padding-inline:10px;border-radius:5px}
.xt-echo .modes button[aria-pressed=true]{background:#f9e6b8;color:#362618;font-weight:600}
.xt-echo .main{
  min-height:52px;padding:0 24px;min-width:170px;
  background:linear-gradient(168deg,#dd5b35,#ae311e 78%);
  border:1px solid #ffcc83;box-shadow:inset 0 0 0 3px #be4025,inset 0 0 0 4px #ffc87b9e,0 4px 0 #6d211b,0 6px 11px #0b1419a1;
  border-radius:7px;color:#fff5da;font:700 20px/1.2 var(--serif);letter-spacing:.05em
}
.xt-echo .main:active{translate:0 2px}
.xt-echo .main svg{fill:#ffedbf}
.xt-echo .end strong,.xt-echo .playing strong{
  font:700 clamp(24px,4cqh,38px)/1.32 var(--serif);color:#fff3cf;text-shadow:0 2px 6px #111820
}
.xt-echo .actions{flex-wrap:wrap;gap:8px}
.xt-echo .end .main{min-width:124px}
.xt-echo .chain{--space:clamp(8px,2.5cqw,28px);display:flex;gap:var(--space);align-items:center;position:relative}
.xt-echo .chain::before{
  content:'';position:absolute;inset:50% 8% auto;height:2px;background:#ffde8c;box-shadow:0 0 6px #ffd88c
}
.xt-echo .token{
  display:grid;place-items:center;position:relative;isolation:isolate;
  width:clamp(42px,min(8cqh,14cqw),66px);aspect-ratio:1;border-radius:50%;
  color:#ffefc5;background:#18313c;border:2px solid #eaac68;
  box-shadow:inset 0 0 0 3px #18313c,inset 0 0 0 4px #ffcc7355,0 2px 9px #051d29aa;
  font:700 clamp(21px,3cqh,28px)/1 var(--serif)
}
.xt-echo .token[data-color=wood]{border-color:#a7e7c6}
.xt-echo .token[data-color=pair]{background:linear-gradient(90deg,#25544d 50%,#803d24 50%);font-size:clamp(16px,2.5cqh,22px)}
.xt-echo .token[data-step=hidden]{border-color:#ffdda276;background:#1c3036;color:#ccb78b}
.xt-echo .token[data-step=here]{box-shadow:0 0 0 4px #fff3b3,0 0 18px 4px #ffcb6c96}
.xt-echo .token[data-step=hit]{background:#137461;color:#efffe5;border-color:#b3efc1;box-shadow:0 0 8px #84eb9e8c}
.xt-echo .token[data-step=hit]::before{
  content:'✓';position:absolute;top:-7px;right:-3px;background:#b1f8c8;color:#113e36;border-radius:50%;
  width:20px;height:20px;font:700 14px/20px sans-serif;text-align:center
}
.xt-echo[data-motion=on] .token[data-pace]::after{
  content:'';position:absolute;left:calc(50% - 5px);top:calc(100% + 4px);width:10px;height:10px;
  border-radius:50%;background:#fffbd0;box-shadow:0 0 10px 4px #ffd257;
  animation:xt-echo-pace var(--interval) linear both
}
@keyframes xt-echo-pace{
  from{left:calc(-50% - var(--space) - 9px)}
  50%{transform:translateY(5px)}
  95%{opacity:1}to{opacity:0}
}
.xt-echo .feedback{min-height:44px;gap:16px}
.xt-echo .feedback p{font-size:16px}
.xt-echo [data-wrong=true] .feedback p{color:#ffd398}
.xt-echo .rack{
  position:relative;width:min(95%,calc(var(--rack)*3.55),940px);height:var(--rack);
  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;padding-inline:3.8%;
  isolation:isolate
}
.xt-echo .rack::before{
  content:'';position:absolute;top:2%;left:1%;width:98%;height:max(10px,7%);border-radius:5px;
  background:linear-gradient(#ffda8d 0 6%,#bf753a 12%,#89441e 30%,#562415 70%,#3a1b13 85%,#bf7839 100%);
  box-shadow:0 3px 6px #0e151dc9,inset 0 0 0 1px #59250d
}
.xt-echo .rack::after{
  content:'';position:absolute;inset:1% 2% auto;height:max(13px,9%);pointer-events:none;
  background:linear-gradient(90deg,#db9646,#ffdc80 1%,#b46527 2%,transparent 2% 49%,#db9646 49%,#ffdc80 50%,#b46527 51%,transparent 51% 98%,#db9646 98%,#ffdc80 99%,#b46527)
}
.xt-echo [data-note]{
  display:flex;align-items:flex-start;justify-content:center;isolation:isolate;
  touch-action:none;border-radius:10px;color:#ffd279;height:100%;min-width:0
}
.xt-echo [data-note="0"],.xt-echo [data-note="1"]{color:var(--jade)}
.xt-echo [data-note]::before{
  content:'';position:absolute;inset:7% -13% 0;z-index:-1;pointer-events:none;opacity:0;
  background:radial-gradient(ellipse,currentColor,transparent 69%)
}
.xt-echo [data-note] .vessel{
  font-family:var(--serif);pointer-events:none;width:100%;height:100%;
  filter:drop-shadow(4px 8px 5px #0008);transform-origin:50% 6%
}
.xt-echo [data-note] kbd{
  display:none;position:absolute;bottom:0;color:var(--silk);padding:1px 8px;
  border:1px solid #f3d29182;background:#10232c;border-radius:5px;
  font:600 16px/1.35 Georgia,serif;box-shadow:0 2px 0 #925e35
}
.xt-echo [data-note][data-cue]::before{opacity:.95}
.xt-echo [data-note][data-cue] .vessel{filter:drop-shadow(0 0 6px currentColor) brightness(1.26)}
.xt-echo [data-note][data-cue] kbd{background:var(--silk);color:#173234}
.xt-echo [data-note][data-sounded=wrong]{color:#ff6b58}
.xt-echo [data-note][data-sounded]::before{opacity:.88}
.xt-echo[data-motion=on] [data-note][data-sounded] .vessel{animation:xt-echo-strike .48s ease-out}
.xt-echo .warning{
  position:absolute;margin:0;top:max(72px,11cqh);right:16px;font-size:14px;
  padding:4px 9px;background:#172832;border-radius:6px;z-index:3
}
@keyframes xt-echo-strike{
  0%{transform:rotate(-6deg);filter:brightness(1.9) drop-shadow(0 0 16px currentColor)}
  42%{transform:rotate(4deg)}76%{transform:rotate(-2deg)}
}
@media(hover:hover){
  .xt-echo button:not([aria-pressed=true]):not([aria-disabled=true]):hover{filter:brightness(1.24)}
  .xt-echo [data-note]:not([aria-disabled=true]):hover::before{opacity:.4}
}
@container (min-width:680px) and (min-height:520px){
  .xt-echo .head{inset:24px 28px auto}
  .xt-echo .rack{padding-inline:2%}
  .xt-echo [data-note] .vessel{height:89%}
  .xt-echo [data-note] kbd{display:block}
}
@container (max-width:679px){
  .xt-echo .options{flex-direction:column;gap:10px}
  .xt-echo .setup .main{width:100%;min-height:48px}
  .xt-echo .modes>div{flex:1}
  .xt-echo .modes button{flex:1;padding:0;min-width:58px}
  .xt-echo .modes,.xt-echo .options{width:min(100%,336px)}
  .xt-echo .title{top:max(62px,9%)}
  .xt-echo .head [data-sound],.xt-echo .head [data-exit]{padding-inline:10px}
  .xt-echo .end .main{min-width:104px;padding-inline:12px;font-size:18px}
  .xt-echo .secondary,.xt-echo .retryLine{padding-inline:9px}
  .xt-echo .feedback{gap:8px}
  .xt-echo .warning{top:max(148px,21cqh);right:50%;transform:translateX(50%);white-space:nowrap}
}
@container (max-height:520px) and (min-width:560px){
  .xt-echo .warning{top:62px;right:10px;transform:none}
  .xt-echo .title{top:10px}
  .xt-echo .title h1{font-size:32px}
  .xt-echo .title small{font-size:16px}
  .xt-echo .platform{flex-direction:row;justify-content:space-evenly;gap:0;bottom:6%}
  .xt-echo .panel{width:48%}
  .xt-echo .rack{width:48%;padding:0 1%;height:min(44cqh,22cqw)}
  .xt-echo .options{flex-direction:column;width:98%;gap:7px}
  .xt-echo .options .main{min-height:44px;width:100%}
  .xt-echo .setup,.xt-echo .end,.xt-echo .playing{gap:6px}
  .xt-echo .modes{width:100%}
  .xt-echo .modes button{min-width:48px;flex:1}
  .xt-echo .modes>div{flex:1}
  .xt-echo .chain{gap:8px}
  .xt-echo .end .main{min-width:100px;padding-inline:10px}
  .xt-echo .end .secondary{padding-inline:8px}
}
`
