export const style=`
.xt-ferry{
  --paper:#fff1cc;--ink:#153f41;--red:#a03922;
  position:absolute;inset:0;overflow:hidden;isolation:isolate;
  font:16px/1.35 "Microsoft YaHei",system-ui,sans-serif;color:var(--ink);
  background:linear-gradient(#ffc994,#57a197 40%,#144556);user-select:none;-webkit-user-select:none;
}
.xt-ferry *{box-sizing:border-box}
.xt-ferry [hidden]{display:none!important}
.xt-ferry canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.xt-ferry canvas.fr-river{pointer-events:auto;cursor:crosshair;touch-action:none}
.xt-ferry canvas.fr-river:focus-visible{outline:2px solid #fdea9b;outline-offset:-4px}
.xt-ferry button{
  font-family:inherit;font-size:16px;font-weight:600;line-height:1.2;
  border:1px solid #ffe7a98f;border-radius:24px;color:var(--paper);min-height:44px;min-width:44px;
  background:#123f42ed;cursor:pointer;touch-action:manipulation;padding:0 15px;white-space:nowrap;
  box-shadow:0 3px 8px #09282d29
}
.xt-ferry button:focus-visible,.xt-ferry input:focus-visible{outline:3px solid #ffca5b;outline-offset:2px}
.xt-ferry button:enabled:active{transform:translateY(2px)}
.xt-ferry button:disabled{opacity:.57;cursor:default}
.xt-ferry .fr-top{
  position:absolute;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);
  width:min(96%,1050px);display:flex;align-items:center;justify-content:space-between;gap:6px
}
.xt-ferry .fr-top b{font:bold clamp(21px,4vmin,32px)/1.2 "STKaiti","KaiTi","Songti SC",serif;letter-spacing:.07em;text-shadow:0 1px 9px #ffebc6,0 1px 0 #fff2d6}
.xt-ferry .fr-top button[aria-pressed=true]{color:var(--ink);background:var(--paper)}
.xt-ferry .fr-pier{position:absolute;transform:translate(-50%,-50%);border:1px solid #ffe593;background:#932b16;color:#fff5cd;padding:2px 8px;box-shadow:0 2px 4px #49220ea6;font-weight:700;letter-spacing:.12em;font-size:14px;pointer-events:none}
.xt-ferry .fr-base{
  position:absolute;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));
  width:min(94%,530px);pointer-events:none;display:grid;gap:7px
}
.xt-ferry output{
  justify-self:center;text-align:center;color:#fff7de;background:#0b333aed;
  padding:6px 16px;border-radius:22px;border:1px solid #ffdca352;font-size:16px;line-height:1.4;
  box-shadow:0 2px 10px #082e3660
}
.xt-ferry output[data-danger=true]{background:#812d20f2}
.xt-ferry .fr-panel{
  pointer-events:auto;display:flex;align-items:center;gap:12px;flex-wrap:wrap;
  border:1px solid #fff5d7;border-radius:20px;padding:11px 14px;
  background:linear-gradient(102deg,#fff6d8,#f8dfad);
  box-shadow:0 5px 18px #062c3691,inset 0 0 0 3px #fbedc9,inset 0 0 0 4px #b4854c66
}
.xt-ferry .fr-stats{flex:1;display:grid;gap:3px;text-align:left}
.xt-ferry .fr-stats b{font-size:17px;white-space:nowrap}
.xt-ferry .fr-stats span{font-size:15px;color:#714129;white-space:nowrap}
.xt-ferry [data-action=team]{font-size:16px;padding:0 14px;border-color:#255c5d77;background:transparent;color:var(--ink);box-shadow:none}
.xt-ferry [data-action=team][aria-pressed=true]{color:var(--paper);background:#215856}
.xt-ferry [data-action=row],.xt-ferry [data-action=next]{
  background:linear-gradient(#ca5129,#9a281a);color:#fff3c9;border:1px solid #8d2417;
  box-shadow:0 3px 0 #74271a, inset 0 0 0 2px #dd7641;min-height:49px;
  letter-spacing:.045em;min-width:106px;font-size:19px
}
.xt-ferry .fr-power{display:flex;align-items:center;width:100%;gap:12px;font-weight:600}
.xt-ferry .fr-power input{margin:0;min-width:0;flex:1;accent-color:var(--ink);height:44px;touch-action:none}
.xt-ferry .fr-power span{min-width:45px;text-align:right}
.xt-ferry .fr-finish{pointer-events:auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:center;text-align:center;padding:13px;background:var(--paper);box-shadow:0 5px 18px #062c3691;border:2px solid #dbad6e;border-radius:20px}
.xt-ferry .fr-finish b,.xt-ferry .fr-finish span{flex-basis:100%}
.xt-ferry .fr-finish b{font:bold 24px/1.2 "STKaiti","KaiTi",serif;color:#943721}
.xt-ferry .fr-finish span{font-size:16px}
.xt-ferry .fr-finish button{flex:1}
.xt-ferry .fr-finish small{font-size:14px}
@media(max-width:490px){
  .xt-ferry button{padding:0 11px}
  .xt-ferry .fr-top{width:94%}
  .xt-ferry output{padding:5px 10px}
  .xt-ferry .fr-panel{padding:10px 12px;gap:6px}
  .xt-ferry .fr-stats b{font-size:16px}
  .xt-ferry .fr-stats span{font-size:14px}
  .xt-ferry [data-action=team]{padding:0 10px}
  .xt-ferry [data-action=row]{padding:0 8px;min-width:83px;font-size:18px}
}
@media(max-height:505px){
  .xt-ferry .fr-top{top:5px}
  .xt-ferry .fr-base{bottom:7px;display:flex;align-items:center;justify-content:center;width:97%}
  .xt-ferry output{width:35%;padding:6px 9px}
  .xt-ferry .fr-panel{max-width:440px;gap:6px;padding:7px 12px;flex:1}
  .xt-ferry .fr-stats b{font-size:16px}
  .xt-ferry [data-action=row]{min-width:92px}
  .xt-ferry .fr-finish{max-width:570px}
  .xt-ferry .fr-finish b,.xt-ferry .fr-finish span{flex-basis:45%;font-size:16px}
}
`
