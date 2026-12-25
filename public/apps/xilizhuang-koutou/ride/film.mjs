import {filmDuration} from '../fair/geo-music.mjs';
import {credits} from '../fair/geo-film-shots.mjs';
import {orders,customers} from './journey.mjs';
import {paintGood} from './goods.mjs';

const ease=x=>x*x*(3-2*x);
const clamp=x=>Math.max(0,Math.min(1,x));
const paper='#fff6d9', jade='#103d38', amber='#ffc461';
const titleFont='"STKaiti","Kaiti SC",KaiTi,"Songti SC",SimSun,serif';
const bodyFont='"Microsoft YaHei","PingFang SC",system-ui,sans-serif';

// Four two-bar takes along the shipped road. Each shot starts on a musical downbeat.
// The second camera tracks beside the rider. The last shot ends at the actual graph node.
export function rideShot(seconds,path,reduced) {
  const at=clamp(seconds/filmDuration)*4;
  const index=Math.min(3,Math.floor(at));
  const p=reduced?.54:at-index, t=ease(p);
  let m,orbit,dusk,lens;
  if(index===0) {
    m=8.74*p+5.18*p*p;
    orbit=.21-.34*t;
    dusk=0;
    lens={reach:6.6-2*t,high:3.18-1.43*t,focus:1.32+.42*t,fov:61+6*t};
  }else if(index===1) {
    m=1582+34*p;
    orbit=1.31+1.44*t;
    dusk=.17+.09*p;
    lens={reach:4.46-.64*t,high:1.42-.52*t,focus:.988-.086*t,fov:47+6*t};
  }else if(index===2) {
    m=3188+63*p;
    orbit=-.5+.77*t;
    dusk=.50+.14*p;
    lens={reach:6.1+24*t,high:3.07+43*t,focus:1.85,fov:56};
  }else {
    m=path.length-30*(1-p)**1.5;
    orbit=-.13+.194*t;
    dusk=1;
    lens={reach:5.94+.26*t,high:2.273-.30*t,focus:1.84+.4*ease(clamp((p-.222)*2.91)),fov:60};
  }
  return {m,index,p,phase:m*.62,time:(index+p)*filmDuration/4,dusk,orbit,lens,quiet:reduced};
}

function type(c,string,x,y,size,color=paper,font=bodyFont){
  c.font='bold '+size+'px '+font;
  c.fillStyle=color;
  c.fillText(string,x,y);
}

function strip(c,gift,index,alpha){
  c.save();
  c.globalAlpha=alpha;
  c.translate(46,1022);
  c.fillStyle='#072b2bef';
  c.beginPath();c.roundRect(0,0,628,130,21);c.fill();
  c.strokeStyle='#e4bb64';c.lineWidth=2;c.stroke();
  type(c,customers[index].name+'的礼篮',24,56,39,paper,titleFont);
  type(c,orders[gift.kind]+'  +'+gift.score+' 分',26,101,28,amber);
  for(const [j,id] of gift.items.entries()){
    c.beginPath();c.arc(317+j*118,65,48,0,Math.PI*2);
    c.fillStyle=paper;c.fill();
    paintGood(c,id,317+j*118,65,84);
  }
  c.restore();
}

function caption(c,shot,film,seconds){
  const {index,p}=shot;
  const {play,path,road}=film;
  const scene=[
    ['骑车赶集','河北 · 石家庄 · 行唐'],
    ['骑向口头镇',road?road.ref+'  ·  '+((road.end-road.start)/1000).toFixed(2)+' 公里':'行唐县 · 乡间公路'],
    ['山前暮色','太行山东麓'],
    ['口头镇','西李庄村出发 · '+(path.length/1000).toFixed(2)+' 公里'],
  ][index];
  const wash=c.createLinearGradient(0,0,0,306);
  wash.addColorStop(0,'#071a28bc');wash.addColorStop(1,'#071a2800');
  c.fillStyle=wash;c.fillRect(0,0,720,306);
  const fade=film.reduced?1:ease(clamp(p*9));
  c.save();
  c.globalAlpha=film.reduced||index>0?fade:1-ease(clamp((p-.35)*5));
  c.translate(42,9*(1-fade));
  c.shadowColor='#12272c99';c.shadowBlur=10;
  type(c,scene[1],6,89,30);
  type(c,scene[0],0,189,91,paper,titleFont);
  c.restore();
  const outro=index===3 ? (film.reduced?(seconds>filmDuration*.86?1:0):ease(clamp((p-.342)*11))) : 0;
  const opacity=index===3&&!film.reduced?1-ease(clamp((p-.26)*13)):1;
  if(outro===0)strip(c,play.gifts[index],index,opacity);
  return outro;
}

export function composeRide(c,film,seconds,score) {
  const shot=rideShot(seconds,film.path,film.reduced);
  const scale=c.canvas.width/720;
  film.draw({...shot,count:shot.index+1,line:film.play.line},
    {width:c.canvas.width,height:c.canvas.height});
  c.save();
  try {
    c.scale(scale,scale);
    c.drawImage(film.source,0,0,720,1280);
    const end=caption(c,shot,film,seconds);
    if(end>0)credits(c,scale,end,score,film.play.score);
    if(film.missing)type(c,'图层不全 · 详见地图',412,89,24);
    c.fillStyle='#051522cc';
    c.fillRect(0,1224,720,56);
    c.font='19px Arial,sans-serif';
    c.fillStyle=paper;
    c.fillText('© OpenStreetMap contributors · Overture Maps Foundation · ODbL 1.0',44,1262);
  }finally{
    c.restore();
  }
}
