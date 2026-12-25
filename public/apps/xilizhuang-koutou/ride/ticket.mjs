import {drawPostmark} from '../fair/geo-qr.mjs';
import {surface} from '../fair/prints.mjs';
import {customers,orders,stations} from './journey.mjs';
import {paintGood} from './goods.mjs';

const width=1080, height=1520;
const red='#aa321a',jade='#10453e',gold='#efd494',paper='#fff5d9';
const serif='"STKaiti","KaiTi","Songti SC","SimSun",serif';
const sans='"Microsoft YaHei","PingFang SC",system-ui,sans-serif';

// Read immediately after renderer.render(). No preserveDrawingBuffer required.
export function photograph(canvas) {
  const w=980,h=460;
  const photo=surface(w,h);
  const c=photo.getContext('2d');
  const crop=Math.max(w/canvas.width,h/canvas.height);
  const start=Math.max(0,(canvas.height-h/crop)*.442);
  c.drawImage(canvas,(canvas.width-w/crop)/2,start,w/crop,h/crop,0,0,w,h);
  return photo;
}

function mapInk(c,path,choices) {
  const xs=path.stops.map(p=>p.x),zs=path.stops.map(p=>p.z);
  const x0=Math.min(...xs),z0=Math.min(...zs);
  const sx=647/(Math.max(...xs)-x0);
  const x=p=>82+(p.x-x0)*sx,z=p=>679+(p.z-z0)*sx;
  c.beginPath();
  for(const stop of path.stops)c.lineTo(x(stop),z(stop));
  c.lineCap='round';c.lineJoin='round';
  c.lineWidth=13;c.strokeStyle=jade;c.stroke();
  c.lineWidth=6;c.strokeStyle=gold;c.stroke();
  const points=[path.stops[0],path.stops.at(-1)];
  for(const point of points){
    c.fillStyle=red;c.beginPath();c.arc(x(point),z(point),11,0,Math.PI*2);c.fill();
  }
  for(const [i,at] of stations.entries()){
    const p=path.locate(at);
    const dx=x(p),dy=z(p)-(i===0?38:0);
    c.fillStyle=paper;c.strokeStyle=jade;c.lineWidth=2;
    c.beginPath();c.arc(dx,dy,19,0,Math.PI*2);c.fill();c.stroke();
    paintGood(c,choices[i],dx,dy,36);
  }
}

export function rideTicket(play,path,photo) {
  const page=surface(width,height), c=page.getContext('2d');
  const text=(t,x,y,size,color=jade,family=sans,align='left')=>{
    c.textAlign=align;c.textBaseline='middle';
    c.font='bold '+size+'px '+family;
    c.fillStyle=color;c.fillText(t,x,y);
  };
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
  rect(jade,0,0,width,height);
  rect(paper,22,22,width-44,height-44);
  c.strokeStyle=gold;c.lineWidth=3;
  c.strokeRect(10,10,width-20,height-20);
  text('西李庄到口头集',54,101,83,jade,serif);
  rect(red,808,59,212,78);
  text('赶 集 票',914,101,44,paper,serif,'center');
  c.drawImage(photo,50,172);
  mapInk(c,path,play.picks);
  text('西李庄村',62,922,32);
  text('口头镇',777,699,32);
  text('行唐 · '+(path.length/1000).toFixed(2)+' 公里',1014,827,31,red,sans,'right');
  text(play.score+' 分',1014,903,60,jade,sans,'right');
  c.setLineDash([10,11]);c.lineWidth=3;c.strokeStyle='#b5905b';
  c.beginPath();c.moveTo(50,970);c.lineTo(1030,970);c.stroke();
  c.setLineDash([]);
  play.gifts.forEach(({items,kind,score},k)=>{
    const y=1035+k*97;
    if(k%2===0)rect('#f4e5bf',49,y-45,630,89);
    text(customers[k].name,72,y,38);
    for(const [j,id] of items.entries())paintGood(c,id,229+j*84,y,77);
    text(orders[kind],469,y,34,red);
    text('+'+score,653,y,32,jade,sans,'right');
  });
  drawPostmark(c,'ride',727,994,288);
  text('扫码骑车赶集',872,1322,34,jade,sans,'center');
  text('河北 · 行唐　公开路网推算，沿途摊位与故事为游戏创作。',54,1401,29);
  text('© OpenStreetMap contributors · ODbL 1.0',54,1450,25);
  text('完整署名见游戏内「资料」',1024,1450,24,red,sans,'right');
  return page;
}
