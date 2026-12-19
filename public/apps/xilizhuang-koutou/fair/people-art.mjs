// Original 72×88 sprites. Each frame starts with a clear canvas, then articulated
// legs, clothes, head and the item held nearest the camera are inked in depth order.
export const W=72,H=88;
export const SETTLED={village:'lan',orchard:'shun',market:'man',lake:'qing'};
export const people=['guest','lan','shun','man','qing','singer','vendor'];
const colors={
  guest: ['#74311f','#bb5528','#ea9138','#ffc655','#ffeb91','#982e39','#e35040'],
  lan:   ['#252c51','#314778','#356b9b','#639cca','#b4deed','#862e3f','#cc494c'],
  shun:  ['#412e32','#554141','#845344','#ba7962','#e9af81','#173e44','#32817a'],
  man:   ['#8b2d26','#b7452c','#e46a37','#f69646','#ffcf68','#286257','#40977e'],
  qing:  ['#27375a','#285b7f','#378cac','#64c8ce','#c9f2db','#351f40','#a44e70'],
  singer:['#641c36','#902343','#cb364d','#f56855','#ffcc74','#235757','#71c6b5'],
  vendor:['#1d3b36','#276052','#397a5b','#74b481','#bee59c','#945132','#e9b144'],
};
const night='#271e30',leather='#683432',wood='#a05c36',brass='#ecac49',honey='#ffe28b';
const white='#fff7da',skin='#fac088',cream='#ffda9b',rouge='#d07457',rust='#963f38';
const pants=['#252845','#303454','#395378','#578194'];
const black=['#251f32','#35273b','#462d3b','#684044','#985547'];
const silver=['#433443','#554954','#80706a','#b3a390','#e8ccab'];
const palette=new Map();
function rgba(color) {
  let v=palette.get(color);
  if(v===undefined){
    const n=Number.parseInt(color.slice(1),16);
    v=((255<<24)|((n&255)<<16)|(n&65280)|(n>>16))>>>0;
    palette.set(color,v);
  }
  return v;
}

export function pixels(out,role,{dir=0,step=0,walk=false,blink=false,breath=0,gesture=0}={}){
  const ink=new Uint32Array(out.buffer,out.byteOffset,W*H);
  ink.fill(0);
  // dir 0 faces the visitor. Positive bearings point to screen right.
  const a=Math.abs(dir);
  const back=a>=3, side=a===2, half=a===1||a===3;
  const old=role==='shun',boy=role==='vendor',lan=role==='lan',guest=role==='guest';
  const sing=role==='singer',man=role==='man',qing=role==='qing';
  const [border,shadow,mid,bright,sun,trim,accent]=colors[role];
  const [deep,hair,locks,light,shine]=old||lan?silver:black;
  const gait=walk?Math.sin(step):0;
  const bob=walk?-Math.round(2.75*Math.abs(gait)):breath;
  const face=(side?6:half?3:0);
  let ox=36+(walk&&side?1:0),oy=0;
  function block(color,x,y,w,h){
    const l=Math.max(0,ox+x),r=Math.min(W,ox+x+w);
    if(l>=r)return;
    const mark=rgba(color);
    for(let k=Math.max(0,oy+y);k<Math.min(H,oy+y+h);k++) {
      if(dir<0)ink.fill(mark,(k+1)*W-r,(k+1)*W-l);
      else ink.fill(mark,k*W+l,k*W+r);
    }
  }
  function dot(color,x,y){block(color,x,y,1,1);}
  function oval(color,x,y,rx,ry){
    for(let dy=-ry;dy<=ry;dy++){
      const r=Math.floor((rx+.34)*Math.sqrt(1-(dy/(ry+.45))**2));
      block(color,x-r,y+dy,r*2+1,1);
    }
  }
  function line(color,x,y,x1,y1,d=1){
    const count=Math.max(1,Math.abs(x1-x),Math.abs(y1-y));
    for(let i=0;i<=count;i++){
      block(color,Math.round(x+(x1-x)*i/count)-Math.floor(d/2),Math.round(y+(y1-y)*i/count)-Math.floor(d/2),d,d);
    }
  }
  function path(color,...p){
    for(let i=2;i<p.length;i+=2)line(color,p[i-2],p[i-1],p[i],p[i+1]);
  }
  function panel(color,x1,x2,top,b1,b2,bottom){
    for(let y=top;y<=bottom;y++){
      const t=(y-top)/Math.max(1,bottom-top);
      const x=Math.round(x1*(1-t)+b1*t);
      block(color,x,y,Math.round(x2*(1-t)+b2*t)-x+1,1);
    }
  }
  function bud(x,y,col=accent) {
    for(const [dx,dy] of [[0,-2],[-2,0],[2,0],[-1,2],[1,2]])oval(col,x+dx,y+dy,1,1);
    block(honey,x-1,y-1,2,2);dot(white,x-1,y-1);
  }
  function leg(sign) {
    const swing=sign*gait;
    const lift=walk?Math.max(0,Math.round(4.5*Math.cos(step)*sign)):0;
    const root=sign*(side?2:5);
    const foot=root+Math.round((side?10:half?7:1)*swing);
    const heel=83-lift-(half?sign+1:0);
    const knee=root+Math.round((foot-root)/2)+Math.round(lift*(side?.94:half?.51:0));
    const py=70-lift+bob;
    const dark=side&&sign>0;
    const layer=dark?pants[1]:pants[2];
    line(night,root,59+bob,knee,py,10);line(night,knee,py,foot,heel-6,10);
    line(layer,root,59+bob,knee,py,8);line(layer,knee,py,foot,heel-6,8);
    if(!dark)line(pants[3],knee-3,py-2,foot-3,heel-7,2);
    block(pants[1],foot-4,heel-10,8,2);
    block(old?'#c29463':'#d4ced2',foot-4,heel-7,8,3);
    const toe=foot+(side?3:half?2:sign);
    oval(night,toe,heel-2,side?7:6,3);
    oval(guest||man?wood:leather,toe-1,heel-3,side?5:4,2);
    block(guest?brass:'#d89166',toe-3,heel-4,4,1);
    block('#e8b878',toe-5,heel,11,1);
    if(!back&&guest)block(honey,foot-3,heel-5,6,1);
  }
  leg(1);
  leg(-1);

  oy=bob;
  const work=gesture>0;
  const carrying=!guest&&!back&&!side;
  const wide=old||lan?2:0;
  const torso=(side?8:11)+wide;
  const hand=(sign)=>{
    const fast=walk?-Math.round(gait*sign*(side?10:half?6:0)):0;
    const hello=guest&&work&&sign===-1;
    const reach=work&&!guest&&sign===1;
    const elbow=sign*(torso+2)+Math.round(fast*.4);
    const wrist=carrying?sign*11+face:sign*(side?5:torso+2)+fast+(reach?-6:0)-(hello?9:0);
    const h=carrying?56-(reach?gesture:0):hello?32+gesture:reach?50-gesture:60-(walk?Math.round(4*Math.abs(gait)):0);
    const elbowH=hello?45:reach?54:52;
    const end=h+(hello?3:-3);
    line(border,sign*(torso-3),45,elbow,elbowH,10);
    line(border,elbow,elbowH,wrist,end,9);
    const main=sign>0&&!side?shadow:mid;
    line(main,sign*(torso-3),45,elbow,elbowH,8);
    line(main,elbow,elbowH,wrist,end,7);
    line(sign>0&&!side?mid:bright,sign*(torso-1),43,elbow-2,elbowH,3);
    block(sun,elbow-3,elbowH-1,3,1);
    if(carrying)return;
    oval(leather,wrist,h,4,4);
    oval(skin,wrist,h-1,3,3);
    block(cream,wrist-2,h-2,3,2);
    block(white,wrist-4,end-(hello?1:2),8,2);
    block(trim,wrist-4,end-(hello?-1:3),8,1);
  };
  hand(1);
  if(!side)hand(-1);
  // Jacket, side seams, piping, overlap, cuffs, embroidered panels.
  panel(border,-torso+4,torso-4,38,-torso,torso,45);
  panel(border,-torso+1,torso-1,44,-torso-1,torso+1,64);
  panel(shadow,-torso+3,torso-3,41,-torso,torso,63);
  panel(mid,-torso+4,torso-4,41,-torso+1,torso-4,59);
  panel(bright,-torso+5,0,41,-torso+2,0,57);
  block(shadow,-torso+2,54,torso*2-5,3);
  block(trim,-torso,57,torso*2,2);
  block(white,-torso+2,61,torso*2-5,1);
  if(sing||qing){
    panel(border,-9,9,55,-16,16,73);
    panel(mid,-8,8,56,-14,14,71);
    for(let i=-2;i<3;i++){
      line(shadow,i*3,58,i*6,71,3);
      line(bright,i*3-1,59,i*6-2,68,1);
    }
    block(sun,-14,69,29,1);
    block(trim,-14,71,29,2);
  }
  if(!back){
    line(white,face-6,41,face+4,49,3);
    line(trim,face+8,40,face-3,49,4);
    for(let j=0;j<2;j++){
      block(brass,face+2,48+j*5,4,2);
      dot(white,face+2,48+j*5);
    }
    if(lan||man||old||boy){
      const tone=old||boy?leather:trim;
      const panelX=side?6:face;
      panel(tone,panelX-7,panelX+7,53,panelX-9,panelX+9,67);
      panel(old?wood:accent,panelX-6,panelX+6,54,panelX-8,panelX+5,65);
      block(sun,panelX-8,64,16,1);
      if(old||boy){
        block(leather,panelX-3,56,8,6);
        block(brass,panelX-3,56,8,1);
      }else{
        for(let i=-1;i<2;i++){
          block(white,panelX+i*5,57,1,3);
          block(white,panelX+i*5-1,58,3,1);
          dot(honey,panelX+i*5,58);
        }
      }
    }
    if(guest||qing){
      line(leather,face+6,41,-10,58,4);
      line('#d99345',face+5,42,-11,56,2);
      block(leather,-14,54,13,11);block(wood,-13,56,11,7);block(brass,-13,55,11,4);
      block(leather,-9,58,3,4);dot(honey,-8,58);
    }
  }
  if(guest) {
    const red='#b72e2d';
    for(let i=0;i<18;i++) {
      const y=43+Math.round(i*.56+3*Math.sin(i*.32+step));
      block(red,-5-i,y,2,5);
      dot('#ff7541',-5-i,y);
    }
    block(red,-9,39,18,6);
    block('#ff5b36',-9,40,16,3);
    if(back||side) {
      const px=side?-9:0;
      block(leather,px-10,45,20,17);
      block(wood,px-9,46,18,14);
      block('#d08c4f',px-8,52,16,7);
      block(white,px-6,50,2,6);block(white,px+4,50,2,6);
      block(brass,px-8,46,16,5);
      block(honey,px-7,47,10,1);
      block(rust,px-2,49,4,5);
    }
  }
  if(side)hand(-1);

  // Hair, ears and facial features. A walking pose keeps the head steady over the shoulders.
  oy+=walk&&side?-1:0;
  const fall=old?1:sing?-1:0;
  const framed=lan||man||sing||qing;
  const fringe=guest||boy;
  if(lan||sing) {
    oval(deep,-4,10,9,8);
    oval(locks,-5,9,7,6);
    oval(hair,-2,11,5,4);
    path(shine,-10,8,-6,5,-3,5);
    block(accent,-12,12,14,2);
    line(brass,-16,16,7,8,2);oval(honey,7,8,2,2);
  }
  if(qing||man){
    for(const s of [-1,1]){
      const braid=s*(side?7:13)-(side?8:0);
      if(!back&&side&&s===1)continue;
      for(let j=0;j<6;j++){
        const x=braid+(j%2?1:-1)+Math.round(j*.45*gait)-Math.round(j*(side?1.08:0));
        oval(deep,x,28+j*3,3,4);oval(locks,x-1,27+j*3,2,2);
        block(shine,x-1,27+j*3,2,1);
        if(j===5){block(accent,x-3,42,7,3);dot(honey,x,42);}
      }
    }
  }
  oy+=fall;
  const r=framed?15:16;
  oval(deep,0,24,r+1,16);
  oval(locks,-1,22,r,14);
  oval(hair,1,25,r-1,14);
  for(let i=0;i<5;i++){
    const x=-12+i*5;
    if(back){
      line(locks,x,17,x-2,32,3);
      line(light,x-1,18,x-3,28,1);
      oval(deep,x,35,3,4);
    }else if(!side){
      oval(deep,x,34,2,3);
    }
  }
  if(a===3){
    oval(rouge,13,31,3,4);oval(skin,13,30,2,3);
    block(rouge,13,30,2,2);
    path(shine,5,14,8,18,11,25);
    if(guest)line('#ff6439',14,43,16,53,3);
  }
  if(!back){
    const cx=face;
    const f=side?11:13;
    for(const s of [-1,1]){
      if(s===1&&side)continue;
      const ear=side?-6:s*13;
      oval(rouge,ear,31,3,4);oval(skin,ear,30,2,3);
      block(rouge,ear-1,30,2,2);
      if(lan||sing||qing){
        oval(brass,ear,35,1,2);
        dot(white,ear,35);
      }
    }
    oval(rouge,cx,29,f,12);
    oval(skin,cx,28,f,12);
    oval(cream,cx-1,29,f-2,10);
    block(skin,cx-7,38,14,2);
    for(const s of [-1,1]){
      if(s===1&&side)continue;
      const x=cx+(side?5:6*s)-(s===1&&half?1:0);
      const outer=half&&s===1;
      const eye=old?30:29;
      oval('#f4996a',x+(side?-3:s*2),34,outer?2:3,1);
      dot('#e8795c',x-1,34);
      dot('#ffe2ad',x+(side?-3:s*2),33);
      line(locks,x-2,eye-5,x+2,eye-5,1);
      block(old?light:hair,x-1,eye-6,3,1);
      if(blink||((old||lan)&&work&&gesture>1)){
        path(deep,x-2,eye+1,x-1,eye,x+1,eye,x+2,eye+1);
        block(deep,x-1,eye+1,3,1);
      }else{
        oval('#fff2cf',x,eye+1,outer?1:2,3);
        block(deep,x-1,eye-1,outer?3:4,5);
        block(night,x-2,eye-2,5,2);
        if(!old&&!guest&&!boy)dot(night,x+s*3,eye-3);
        block('#94422d',x,eye+2,2,2);
        block(white,x-1,eye-1,2,2);
        dot(honey,x+1,eye+3);
      }
    }
    const nx=cx+(side?10:half?2:0);
    oval('#ef9361',nx,33,1,1);
    dot('#ffc284',nx,32);
    if(old){
      line(locks,nx,35,nx-7,37,3);
      if(!side)line(locks,nx+1,35,nx+6,37,3);
      block(hair,nx-5,36,5,2);
      line(shine,nx-1,35,nx-6,36);
      oval(hair,cx,40,5,2);
      dot(shine,cx-1,40);
    }else{
      const grin=work&&gesture===2;
      const l=nx-(side?4:2);
      block(rust,l,37,4,grin?2:1);
      dot(rust,l-1,36);dot(rust,l+4,36);
      if(grin)block('#ff8d73',l+1,38,2,1);
      else block('#ffe8b2',l+1,38,2,1);
    }
    if(!old) {
      // Fringe lit from upper left.
      const x=face;
      for(let d=-12;d<=12;d++){
        const edge=21+Math.floor(d*d*.025)+(fringe?Math.round(Math.sin(d*.84)*2):d<0?2:0);
        const top=Math.round(15+d*d*.021);
        if(side&&d>8)continue;
        block(locks,x+d,top,1,Math.max(1,edge-top));
        block(hair,x+d,edge-2,1,3);
      }
      if(fringe){
        for(const [i,y] of [[-10,29],[-4,25],[2,23],[10,27]]){
          const x0=side?i-3:i;
          panel(locks,x0-3,x0+3,16,x0-1,x0,y);
          line(light,x0-2,17,x0,22);
        }
        panel(deep,-15,-11,16,-17,-15,26);
        if(!side)panel(hair,12,16,16,14,15,27);
      } else{
        for(const s of [-1,1])if(s<0||!side) {
          const hairX=side?-5:13*s;
          line(hair,x,15,hairX,23,5);
          line(locks,x-2,15,hairX-2,22,3);
          line(light,x-4,15,hairX-1,19,1);
          line(hair,hairX,22,hairX,29,3);
        }
      }
      if(side){
        oval(locks,-9,21,7,8);
        line(hair,-7,23,-4,30,4);
        line(light,-12,17,-7,23,2);
      }
    }
  }
  if(!old) {
    const top=guest?8:9;
    oval(locks,0,top+6,13,6);
    oval(light,-4,top+4,8,4);
    oval(locks,0,top+7,10,4);
    path(shine,-12,15,-8,12,-4,12,-3,13);
    block(shine,-12,16,2,1);block(shine,-6,11,3,2);
    if(fringe){
      line(locks,-6,12,-1,6,3);
      line(light,-5,11,-2,8);
      block(locks,-13,11,6,2);
      block(locks,11,15,6,3);
    }
  }
  if(old||man){
    // Straw hat and the contrasting knotted band.
    oval(leather,0,17,old?24:21,6);
    oval(brass,0,16,old?23:20,5);
    oval(honey,-1,15,old?22:18,4);
    panel(wood,-8,8,5,-15,15,15);
    panel('#d88535',-7,6,5,-14,8,15);
    panel('#ffc254',-6,0,5,-12,0,14);
    oval(honey,-1,5,8,2);
    for(let j=0;j<4;j++)line(wood,-2+j*3,8,-4+j*4,12);
    block(trim,-12,12,25,3);block(accent,-13,13,20,2);
    block(wood,-10,20,20,1);
    if(man)bud(-13,12,'#ed483c');
  }
  if(lan||sing) {
    bud(-11,15,sing?'#fff5c0':'#c52f38');
    bud(-15,19,sing?'#ec5354':'#f97b42');
    if(sing){
      bud(12,15,'#f85843');
      path(brass,-13,18,-9,21,-1,19,8,21,14,17);
      oval(honey,0,20,1,3);
    }else{
      path(shine,-12,24,-9,21,-5,19);
      line(white,-14,21,-13,26);
    }
  }
  if(qing) {
    oval(border,-1,13,17,7);oval(mid,-2,12,16,6);oval(bright,-6,10,10,4);
    block(border,-14,15,30,4);block(sun,-10,16,13,1);
    bud(-10,16,'#fff3c4');
  }
  if(guest){
    block('#b32f28',-16,18,32,3);block('#ee4b2c',-14,18,25,2);
    if(!back){
      block(wood,-14,15,11,7);block(wood,1,15,11,7);
      for(const x of [-9,6]){
        oval(brass,x,18,5,4);oval(night,x,18,4,3);
        oval('#497e97',x,18,3,2);line('#fff3b4',x-2,18,x,16);
      }
    }
  }
  oy-=fall;

  if(carrying){
    // The same object seen on the work table is already in the character's hands.
    const hop=gesture;
    const at=face-6;
    if(lan) {
      const x=at+5,y=55-hop;
      block(wood,x-14,y,28,3);block(brass,x-14,y,28,1);
      for(const offset of [-6,6]){
        panel('#fff7de',x+offset-4,x+offset+4,y-5,x+offset-2,x+offset+2,y-1);
        block('#306391',x+offset-3,y-3,7,1);
        oval('#843921',x+offset,y-5,4,1);
        block(honey,x+offset-3,y-5,3,1);
      }
      if(work){
        path(white,x-6,y-8,x-4,y-10,x-6,y-12);
        path(white,x+6,y-7,x+4,y-9,x+5,y-10);
      }
    }else if(old){
      line(leather,-17,54,18,55-hop*2,5);
      line('#d89248',-17,53,18,54-hop*2,3);
      line(honey,-16,52,18,53-hop*2);
      line(wood,-10,52,12,53-hop*2,6);
      line('#d89248',-10,51,12,52-hop*2,4);
      line('#ffdb82',-9,50,11,51-hop*2);
    }else if(man||boy){
      const y=59-hop;
      const x=face+3;
      for(let i=0;i<5;i++){
        const base=y-9-(i%2)*3;
        oval(i%2?'#a63836':'#80344a',x-7+i*4,base,3,4);
        line('#fc8964',x-8+i*4,base-1,x-7+i*4,base-2);
      }
      panel(leather,x-12,x+12,y-8,x-9,x+9,y+2);
      panel(wood,x-11,x+11,y-7,x-8,x+8,y);
      for(let i=-2;i<=2;i++)line(brass,x+4*i,y-8,x+3*i,y);
      for(let j=0;j<=2;j++)block(honey,x-10,y-8+j*3,21,1);
    }else if(qing) {
      block(wood,-12,48,19,16);
      block(white,-11,49,17,13);
      oval('#f0aa57',0,53,2,2);
      path('#268985',-11,59,-7,56,-2,58,0,56,5,58);
      block('#65a7b8',-11,59,17,2);
      line(leather,5,59,14-hop*3,44,2);
      block(honey,5,56,2,2);
    }else if(sing) {
      const x=-15,y=47-hop;
      line(wood,x,y+14,x,y,2);oval(brass,x,y,8,8);oval('#fbf2cd',x,y,7,7);
      bud(x,y,accent);
    }
    for(const s of [-1,1]){
      const x=s*(qing?10:12)+(man||boy?2:0), y=56-(s===1?hop:0);
      oval(rouge,x,y,3,3);oval(skin,x,y-1,3,2);
      block(cream,x-2,y-2,3,1);
    }
  }
  // One-pixel outline after compositing prevents dark seams at joints.
  const edge=rgba('#352032');
  for(let i=W;i<ink.length-W;i++){
    const v=ink[i];
    if(!v||v===edge)continue;
    for(const j of [i-1,i+1,i-W,i+W])if(!ink[j])ink[j]=edge;
  }
  return out;
}

export function frameCanvas(id,options) {
  const canvas=document.createElement('canvas');
  canvas.width=W;
  canvas.height=H;
  const context=canvas.getContext('2d');
  const data=context.createImageData(W,H);
  pixels(data.data,id,options);
  context.putImageData(data,0,0);
  return canvas;
}
