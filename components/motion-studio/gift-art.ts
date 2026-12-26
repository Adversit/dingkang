import type {Clip} from './project';
import {ease, giftView} from './gift-motion';

type Ink=CanvasRenderingContext2D;
const tau=Math.PI*2;
const serif='"STKaiti","KaiTi","Noto Serif SC","SimSun",serif';
const stocks:Record<string,[string,string,string]>={
  '#bf4326':['#962824','#471e1b','#f9c983'],
  '#ffc16b':['#85451d','#35251d','#ffdc92'],
  '#47c7ea':['#144b72','#102b43','#ffdfac'],
  '#77e0ab':['#166259','#10362d','#ffe4a0'],
  '#c0a0ff':['#653e63','#291b3a','#ffdab5'],
};

export function stock(data:Clip) {
  const [paper,shade,gold]=stocks[data.accent];
  return {paper,shade,gold};
}

export function surface(w:number,h:number) {
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  const c=el.getContext('2d');
  if(!c)throw Error('这台设备未能打开包装画布。');
  return c;
}

function round(c:Ink,x:number,y:number,r:number,color:string) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}

function leaf(c:Ink,x:number,y:number,tilt:number,size:number,fill:string) {
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);
  c.fillStyle=fill;c.strokeStyle='#eac57c';c.lineWidth=2.8;
  const shape=new Path2D('M0 0Q49 -79 168 -18Q74 49 0 0');
  c.fill(shape);c.stroke(shape);
  c.stroke(new Path2D('M0 0Q58 -14 168 -18M62 -7l47 -25M58 -6l58 12M29 -5l41 -21M29 -3l40 17'));
  c.restore();
}

function date(c:Ink,x:number,y:number,tilt:number,s:number) {
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(s,s);
  const red=c.createLinearGradient(-42,0,50,23);
  red.addColorStop(0,'#9c251f');red.addColorStop(.4,'#d84223');red.addColorStop(1,'#721919');
  c.fillStyle=red;c.strokeStyle='#ffcf82';c.lineWidth=3.8;
  c.beginPath();c.ellipse(0,0,50,70,0,0,tau);c.fill();c.stroke();
  c.lineWidth=3;c.stroke(new Path2D('M-26 -36Q-33 -28 -32 -12M-4 -71l12 0M-9 -62l22 3'));
  c.restore();
}

function medallion(c:Ink,seed:number) {
  const ring=new Path2D();
  ring.arc(0,0,375,0,tau);
  const sky=c.createLinearGradient(0,-370,0,140);
  sky.addColorStop(0,'#db723b');sky.addColorStop(.72,'#ffe5ac');sky.addColorStop(1,'#ffbe67');
  c.save();c.clip(ring);c.fillStyle=sky;c.fillRect(-380,-380,760,760);
  round(c,115,-174,100,'#ffebae');
  c.strokeStyle='#ffe7ad84';c.lineWidth=2;
  for(let r=115;r<340;r+=11) {
    c.beginPath();c.arc(115,-174,r,0,tau);c.stroke();
  }
  const colors=['#ce6435','#a63e2b','#7b302a','#254848','#103136'];
  for(let j=0;j<colors.length;j++) {
    const line=new Path2D();
    for(let x=-408;x<=408;x+=6){
      const y=-47+70*j+43*Math.sin(x*.011+j*3.2)+18*Math.cos(x*.025+j*1.8)+
        8*Math.sin(x*.092+j*2.3)+4*Math.cos(x*.223+seed)-Math.abs(x)*.20;
      if(x===-408)line.moveTo(x,y);else line.lineTo(x,y);
    }
    const mount=new Path2D(line);mount.lineTo(410,420);mount.lineTo(-410,420);mount.closePath();
    c.fillStyle=colors[j];c.fill(mount);c.strokeStyle='#eabe75';c.lineWidth=3.5;c.stroke(line);
    c.strokeStyle='#f9d5976e';c.lineWidth=1.7;
    for(let k=1;k<8;k++) {c.save();c.translate(0,k*9);c.stroke(line);c.restore();}
  }
  c.fillStyle='#ffe4a4';
  c.fill(new Path2D('M-162 376Q-234 309 -114 244T-2 187T55 151Q5 169 42 186T-19 243T7 379Z'));
  c.strokeStyle='#6e3523';c.lineWidth=5;
  for(const [x,y] of [[-94,-176],[-17,-196],[-48,-133]]) {
    c.save();c.translate(x,y);c.stroke(new Path2D('M-24 -8Q-8 -8 0 1Q6 -12 23 -15'));c.restore();
  }
  c.restore();
  c.strokeStyle='#ffe3a0';c.lineWidth=6;c.stroke(ring);
  c.lineWidth=2;c.beginPath();c.arc(0,0,391,0,tau);c.stroke();
  c.strokeStyle='#f9c477';c.lineWidth=8;
  c.stroke(new Path2D('M452 246Q299 129 131 99Q72 91 56 55M322 164Q305 119 344 49M228 127Q167 140 137 190'));
  leaf(c,337,168,-1.12,.94,'#123f40');
  leaf(c,319,159,-2.2,.94,'#215350');
  leaf(c,199,118,-2.91,.84,'#183e40');
  leaf(c,133,115,2.6,.72,'#276155');
  leaf(c,344,56,-.71,.83,'#123f40');
  date(c,145,244,.33,.92);date(c,247,201,-.2,1.02);date(c,350,280,-.61,.91);
}

// The cover is also embedded as a texture in the portable model.
export function coverPrint(c:Ink,data:Clip,image?:HTMLImageElement) {
  const {paper,gold,shade}=stock(data);
  c.save();c.scale(c.canvas.width/1024,c.canvas.height/1024);c.translate(512,512);
  const cloth=c.createLinearGradient(-480,-520,475,512);
  cloth.addColorStop(0,paper);cloth.addColorStop(.61,paper);cloth.addColorStop(1,shade);
  c.fillStyle=cloth;c.fillRect(-512,-512,1024,1024);
  for(let y=-512;y<512;y+=4) {
    c.fillStyle='#fffdcf10';c.fillRect(-512,y,1024,1);
    c.fillStyle='#260a0915';c.fillRect(y,-512,1,1024);
  }
  c.strokeStyle=gold;
  for(const side of [954,936]) {
    c.lineWidth=side===954?4:2;
    c.strokeRect(-side/2,-side/2,side,side);
  }
  if(image) {
    const ratio=Math.min(892/image.naturalWidth,892/image.naturalHeight);
    const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
    c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(-w/2-9,-h/2-9,w+18,h+18);
    c.fillStyle='#fcf1d6';c.fillRect(-w/2,-h/2,w,h);
    c.imageSmoothingQuality='high';
    c.drawImage(image,-w/2,-h/2,w,h);
  } else {
    for(let i=0;i<4;i++) {
      c.save();c.rotate(i*Math.PI/2);c.translate(-443,-443);
      c.lineWidth=3;c.strokeStyle=gold;
      c.stroke(new Path2D('M0 83V0H83M0 57H31V15H15V31H54V0M14 57V105M57 14H105'));
      c.restore();
    }
    medallion(c,data.seed);
  }
  c.restore();
}

export function frontPrint(c:Ink,data:Clip) {
  const {paper,gold}=stock(data);
  const {width:w,height:h}=c.canvas;
  c.fillStyle=paper;c.fillRect(0,0,w,h);
  c.fillStyle=gold;c.textBaseline='middle';c.textAlign='center';
  c.font='bold 66px '+serif;
  c.fillText(data.title,w/2,h*.52,w-94);
  c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);
  for(const x of [31,w-31]) {c.save();c.translate(x,h/2);c.rotate(.785);c.fillRect(-7,-7,14,14);c.restore();}
}

export function spotlight(c:Ink,t:number,clip:Clip) {
  const {width:w,height:h}=c.canvas;
  const view=giftView(t,clip.portrait);
  const s=Math.min(w,h);
  const x=w*view.u,y=h*view.v;
  const {shade,gold}=stock(clip);
  const paper=clip.accent==='#bf4326'?'#16372e':shade;
  const bg=c.createLinearGradient(0,0,w*.42,h);
  bg.addColorStop(0,'#101916');bg.addColorStop(.6,paper);bg.addColorStop(1,'#101718');
  c.fillStyle=bg;c.fillRect(0,0,w,h);

  // Raking light, oriented to the display surface.
  c.save();c.translate(x,y+.17*s);c.scale(1.18,.66);c.rotate(-.31);
  const glow=c.createRadialGradient(0,0,.03*s,0,0,1.03*s);
  glow.addColorStop(0,'#efd49998');glow.addColorStop(.35,'#d2b77a50');glow.addColorStop(1,'#e2cea000');
  c.fillStyle=glow;c.fillRect(-s*2,-s*2,s*4,s*4);
  for(const at of [-.81,-.72,-.29,-.2,.52]) {
    const pane=c.createLinearGradient(0,s*at,0,s*(at+.21));
    pane.addColorStop(0,'#f3ce9000');pane.addColorStop(.4,'#eedbae0b');pane.addColorStop(.72,'#eedbae0f');pane.addColorStop(1,'#f3ce9000');
    c.fillStyle=pane;c.fillRect(-s*2,s*at,s*4,.21*s);
  }
  c.restore();
  const sweep=ease(4.6,5.45,t);
  const light=c.createRadialGradient(x+s*(sweep-.48),y-s*.28,0,x+s*(sweep-.48),y-s*.28,s*.58);
  light.addColorStop(0,gold+Math.round(35+37*Math.sin(Math.PI*sweep)).toString(16));light.addColorStop(1,gold+'00');
  c.fillStyle=light;c.fillRect(0,0,w,h);
  for(let i=1;i<80;i++){
    const phase=i*35.31+clip.seed*57;
    const u=(Math.sin(phase)+1)/2,v=(Math.sin(phase*1.73)+1)/2;
    c.globalAlpha=(.17+.13*Math.sin(i+2*t))*ease(0,2,t);
    round(c,u*w+s*.021*Math.sin(i+t),v*h-s*t*.006,s*(.0007+i%7*.00024),gold);
  }
  c.globalAlpha=1;
  return {x,y,s,view};
}

export function legend(c:Ink,t:number,clip:Clip) {
  const show=ease(5,6.15,t);
  if(!show)return;
  const {width:w,height:h}=c.canvas;
  const {gold}=stock(clip);
  const s=Math.min(w,h);
  const x=w*(clip.portrait?.5:.22), y=h*(clip.portrait?.786:.445);
  c.save();c.translate(x,y+.035*s*(1-show));
  c.globalAlpha=show;
  c.textAlign='center';c.textBaseline='middle';
  function size(text:string,font:number,weight:number) {
    const max=w*(clip.portrait?.86:.36);
    c.font=weight+' '+font+'px '+serif;
    c.font=weight+' '+Math.min(font,font*max/c.measureText(text).width)+'px '+serif;
  }
  const ink=c.createLinearGradient(0,-s*.064,0,s*.064);
  ink.addColorStop(0,'#fffceb');ink.addColorStop(.55,'#fce8c1');ink.addColorStop(1,gold);
  c.fillStyle=ink;
  size(clip.title,s*(clip.portrait?.128:.122),700);
  c.fillText(clip.title,0,0);
  c.translate(0,.106*s);
  c.fillStyle=gold;
  for(const sign of [-1,1]) {
    c.fillRect(sign*.032*s,0,sign*s*.125*show,s*.0015);
    round(c,sign*s*(.046+.125*show),0,s*.003,gold);
  }
  c.save();c.rotate(.785);
  c.fillRect(-s*.009,-s*.009,s*.018,s*.018);
  c.restore();
  const end=ease(5.58,6.65,t);
  c.fillStyle='#fff2cf';c.globalAlpha=end;
  size(clip.signature,s*(clip.portrait?.053:.048),500);
  c.fillText(clip.signature,0,s*(.116-.021*end));
  c.restore();
}
