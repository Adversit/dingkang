import {preset,project} from './geo-camera.mjs';
import {drawPostmark} from './geo-qr.mjs';

const paper='#fff6dc',ink='#11344a',cinnabar='#ad351e',honey='#efbf70';
const serif='"STKaiti","KaiTi","Kaiti SC","STSong","Songti SC","SimSun",serif';
const sans='system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
const label={
  route:['西李庄村到口头镇','口头镇是行唐大枣的产地之一。','从西李庄出发，顺着山间的路去赶集。'],
  village:['西李庄村','刮好防染浆，入靛缸，再洗去浆料。','在村口的故事里，试印一方行唐蓝布。'],
  town:['口头镇','老一辈唱给孩子，孩子长大了接着唱。','行唐口头镇歌谣入选河北省非遗名录。'],
  lake:['口头水库','郜河流过太行山间，来到口头镇。','镇北的水库蓄起上游来水，灌溉农田。'],
};

function text(c,t,x,y,size,color,font=sans,bold=false){
  c.font=(bold?'bold ':'')+size+'px '+font;
  c.fillStyle=color;c.fillText(t,x,y);
}
function path(c,pts,color,width=0){
  c.beginPath();
  for(const p of pts)c.lineTo(...p);
  c.lineCap='round';c.lineJoin='round';
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  else {c.closePath();c.fillStyle=color;c.fill();}
}
function dot(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function petal(c,x,y,w,h,a,color){
  c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=color;c.fill();
}

// Dye-resist border and stamp. No additional imagery or external typeface downloads.
function blossom(c,x,y,r,color,ground){
  c.save();c.translate(x,y);
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    petal(c,0,r*.59,r*.19,r*.4,0,color);
    petal(c,0,r*.59,r*.054,r*.21,0,ground);
    dot(c,r*.34,r*.82,r*.057,color);
  }
  dot(c,0,0,r*.265,ground);
  dot(c,0,0,r*.164,color);
  c.restore();
}
function post(c){
  c.save();c.translate(1014,154);c.rotate(.11);
  c.strokeStyle=cinnabar;c.lineWidth=5;
  for(const r of [91,83]){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
    c.lineWidth=2;
  }
  c.textAlign='center';
  text(c,'行唐',0,17,63,cinnabar,serif,true);
  blossom(c,0,-47,21,cinnabar,paper);
  for(let i=0;i<3;i++){
    const y=35+i*8;
    c.beginPath();c.moveTo(-45,y);c.bezierCurveTo(-9,y-12,12,y+12,45,y);c.stroke();
  }
  c.restore();
}

function route(c,view,flat,{stops,locate},groundAt){
  const pts=stops.map(p=>project(view,p,groundAt,flat));
  const line=pts.map(({x,y})=>[x,y]);
  for(const [width,color] of [[20,paper],[15,'#793524'],[11,'#f0501d']])path(c,line,color,width);
  for(let i=1;i<=5;i++){
    const p=project(view,locate(i*1000),groundAt,flat);
    dot(c,p.x,p.y,10,ink);dot(c,p.x,p.y,6,paper);
  }
  for(const [p,name,color] of [[pts[0],'西李庄村',ink],[pts.at(-1),'口头镇',cinnabar]]){
    const x=Math.min(1040,Math.max(160,p.x));
    path(c,[[p.x,p.y],[x,p.y-68]],paper,6);
    dot(c,p.x,p.y,18,paper);dot(c,p.x,p.y,13,color);dot(c,p.x,p.y,6,paper);
    c.fillStyle=color;
    c.beginPath();c.roundRect(x-100,p.y-93,200,64,14);c.fill();
    c.lineWidth=3;c.strokeStyle=paper;c.stroke();
    c.textAlign='center';
    text(c,name,x,p.y-48,36,paper,sans,true);
  }
  c.textAlign='left';
}

// Use one real-time renderer. Copy its render buffer before the browser releases it,
// then restore its previous viewport and draw the live frame in the same turn.
function landscape(c,{draw,source,view,flat,place,journey,groundAt,framed}){
  const width=1200,height=1036;
  const overview=place==='route';
  const crop=overview?preset('route',journey.stops,width,height,flat):
    {...view,width,height,mpp:view.mpp*Math.min(view.width/width,view.height/height)};
  if(place==='lake'&&framed)crop.mpp=Math.max(crop.mpp,5.35);
  try{
    draw(crop,true);
    c.drawImage(source,0,0,width,height);
    if(overview)route(c,crop,flat,journey,groundAt);
  }finally{
    draw(view,false);
  }
  const haze=c.createLinearGradient(0,0,0,368);
  haze.addColorStop(0,'#fff7e4');haze.addColorStop(.34,'#fff6ddd9');haze.addColorStop(1,'#fff0cc00');
  c.fillStyle=haze;c.fillRect(0,0,width,380);
}

function ridges(c){
  // Illustrative cut-paper hills at the margin of the print.
  const ridge=(y,k,seed)=>{
    const pts=[];
    for(let x=-20;x<=1230;x+=9){
      const dy=Math.cos(x*.008+seed)+.38*Math.cos(x*.034+seed)+.13*Math.sin(x*.16);
      pts.push([x,y+k*dy]);
    }
    return pts.concat([[1220,1600],[-20,1600]]);
  };
  path(c,ridge(948,34,.7),'#f4e5bdba');
  path(c,ridge(975,34,1.8),'#618278ee');
  path(c,ridge(1007,28,2.5),'#27556a');
  path(c,ridge(1036,26,.5),ink);
  path(c,ridge(1041,26,.5),honey,2);
  for(let i=0;i<=16;i++)blossom(c,65+67*i,1534,23,'#739396',ink);
}
export function jujubeBranch(c,x=35,y=1034,angle=-.31){
  c.save();c.translate(x,y);c.rotate(angle);
  const twig='#203e42';
  path(c,[[-10,0],[53,-64],[108,-86],[148,-136],[211,-157],[268,-184]],twig,9);
  path(c,[[151,-132],[138,-181],[157,-249]],twig,6);
  for(const [x,y,k] of [[63,-66,1],[106,-85,-1],[145,-134,1],[138,-179,-1],[206,-156,1],[253,-179,-1],[157,-237,1]]){
    const dx=k*28;
    petal(c,x+dx,y-21,43,14,-k*.76,twig);
    path(c,[[x,y],[x+dx*2,y-46]],'#95a173',2);
    if(k<0)continue;
    path(c,[[x,y],[x+17,y+23],[x+44,y+25]],twig,4);
    for(let j=0;j<2;j++){
      const a=x+16+j*29,b=y+36+7*j;
      petal(c,a,b,13,20,.25,'#812e22');
      petal(c,a+3,b-2,11,18,.32,'#df5030');
      petal(c,a+6,b-10,3.5,6,.4,'#ffd590');
    }
  }
  c.restore();
}
export function makeCard(frame){
  const canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=1600;
  const c=canvas.getContext('2d',{alpha:false});
  const {place,journey}=frame;
  const [title,first,second]=label[place];
  c.fillStyle=paper;c.fillRect(0,0,1200,1600);
  landscape(c,frame);
  c.textAlign='left';
  text(c,'河 北   ·   石 家 庄   ·   行 唐',75,105,35,ink,serif,true);
  text(c,title,70,213,98,ink,serif,true);
  post(c);
  ridges(c);jujubeBranch(c);
  text(c,'西李庄村',76,1166,53,paper,serif,true);
  path(c,[[311,1148],[381,1148],[367,1134]],honey,4);
  text(c,'口头镇',411,1166,53,paper,serif,true);
  text(c,(journey.length/1000).toFixed(2)+' km',607,1165,40,honey,sans,true);
  text(c,first,76,1255,39,paper,serif);
  text(c,second,76,1312,39,paper,serif);
  text(c,'公开路网推算 · 地形与村落为艺术示意 · 非导航',76,1402,28,'#d1e1d6');
  text(c,'© OpenStreetMap contributors · ODbL 1.0',76,1452,26,'#d1e1d6');
  text(c,'3D-GloBFP · Overture · ESA WorldCover · Copernicus DEM',76,1490,23,'#d1e1d6');
  if(!drawPostmark(c,place,834,1093,300))throw Error('二维码生成失败');
  c.textAlign='center';
  text(c,'扫码游览 · 查资料',984,1446,29,paper,sans,true);
  c.strokeStyle=paper;c.lineWidth=40;c.strokeRect(0,0,1200,1600);
  c.strokeStyle='#b79456';c.lineWidth=2;c.strokeRect(30,30,1140,1540);
  return canvas;
}
