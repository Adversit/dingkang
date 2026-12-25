import {clamp,preset,project} from './geo-camera.mjs';
import {filmDuration} from './geo-music.mjs';
import {drawPostmark} from './geo-qr.mjs';
import {jujubeBranch} from './geo-print.mjs';

const W=720,H=1280;
const ink='#102f32',red='#a72f1d',paper='#fff6dd',gold='#ffcf79';
const serif='"STKaiti","KaiTi","Kaiti SC","STSong","Songti SC","SimSun",serif';
const sans='"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const chapters=['village','route','town','lake'];
const ease=t=>t*t*(3-2*t);
const ramp=t=>ease(clamp(t,0,1));

// All positions are in map metres. The reservoir is a separate view to the north of town.
export function filmShot(seconds,path,flat=false,reduced=false){
  const phase=clamp(seconds/filmDuration,0,1)*chapters.length;
  const index=Math.min(3,Math.floor(phase)),p=phase-index;
  const place=chapters[index];
  const t=reduced?.5:p*.45+ease(p)*.55;
  const view=preset(place,path.stops,W,H,flat);
  if(place==='village'){
    Object.assign(view,{x:224+38*t,z:-163+34*t,yaw:-.63+.53*t,
      tilt:.49+.145*t,mpp:(flat?.34:.186)*Math.exp(.93*t)});
  }else if(place==='route'){
    view.yaw+=.096*(t-.5);
    view.tilt+=.084*(t-.5);
    view.mpp*=flat?.86+.045*t:1.134-.09*t;
    if(flat){
      // Leave the southern border of the 12 km ground survey outside the whole crop.
      view.z-=1080;
    }else{
      // Keep both endpoint badges below the title and above the credits.
      const shift=116*view.mpp/Math.sin(view.tilt);
      view.x-=Math.sin(view.yaw)*shift;
      view.z-=Math.cos(view.yaw)*shift;
    }
  }else if(place==='town'){
    Object.assign(view,{x:4002-66*t,z:-1054-72*t,yaw:.49-.55*t,
      tilt:.664-.168*t,mpp:(flat?.47:.435)*Math.exp(-.58*t)});
  }else if(flat){
    Object.assign(view,{x:1950+325*t,z:-3890+240*t,mpp:6.34-.71*t});
  }else{
    view.x+=140-315*t;
    view.z+=385-515*t;
    view.yaw+=.30-.32*t;
    view.tilt-=.09*t;
    view.mpp*=.67+.20*t;
  }
  return {view,place,p};
}

function type(c,value,x,y,size,color,font=serif,bold=true){
  c.font=(bold?'bold ':'')+size+'px '+font;
  c.fillStyle=color;
  c.fillText(value,x,y);
}
function glow(c,x,y,r,color){
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle=color;
  c.fill();
}
function wash(c,y,end,a,b){
  const g=c.createLinearGradient(0,y,0,end);
  g.addColorStop(0,a);g.addColorStop(1,b);
  c.fillStyle=g;c.fillRect(0,y,W,end-y);
}
function track(c,{view,p},{path,groundAt,flat}){
  const projectPoint=point=>project(view,point,groundAt,flat);
  const points=path.stops.map(projectPoint);
  const travelled=ramp((p-.036)/.88)*path.length;
  const marker=projectPoint(path.locate(travelled));
  c.save();
  c.lineJoin='round';c.lineCap='round';
  function line(coords,color,width){
    c.beginPath();
    for(const q of coords)c.lineTo(q.x,q.y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  line(points,paper,16);line(points,ink,11);
  line([...points.filter((_,i)=>path.stops[i].m<=travelled),marker],'#ff6730',8);
  for(const [pt,name,color,offset] of [[points[0],'西李庄村',ink,52],[points.at(-1),'口头镇',red,-54]]){
    const half=name.length===4?76:63;
    const x=clamp(pt.x,half+29,W-half-29),y=pt.y+offset;
    line([pt,{x,y}],paper,4);
    glow(c,pt.x,pt.y,16,paper);glow(c,pt.x,pt.y,11,color);
    c.fillStyle=color;
    c.beginPath();c.roundRect(x-half,y-26,half*2,52,10);c.fill();
    c.textAlign='center';
    type(c,name,x,y+10,29,paper,sans);
  }
  glow(c,marker.x,marker.y,23,'#fff4b94a');
  glow(c,marker.x,marker.y,13,paper);glow(c,marker.x,marker.y,9,red);
  c.restore();
}
function caption(c,shot,path,reduced){
  const {place,p}=shot;
  const [title,sub]={
    village:['西李庄村','太行山东麓，村庄依田而居'],
    route:[(path.length/1000).toFixed(2)+' 公里','西李庄村至口头镇 · 公开路网推算'],
    town:['口头镇','「行唐口头镇歌谣」入选河北省非遗名录'],
    lake:['口头水库','郜河穿过太行，在镇北蓄成一湖'],
  }[place];
  wash(c,0,455,'#fff6ddfd','#fff6dd00');
  wash(c,0,337,'#fff6dde8','#fff6dd00');
  c.save();
  const entrance=reduced||place==='village'?1:ramp(p/.095);
  c.translate(56,73+12*(1-entrance));
  c.fillStyle=red;
  c.beginPath();c.roundRect(0,-1,73,45,6);c.fill();
  type(c,'河北',8,31,28,paper);
  type(c,'石家庄 · 行唐',90,32,27,ink,sans);
  c.globalAlpha=entrance;
  type(c,title,-4,145,89,ink);
  type(c,sub,1,202,29,ink,sans);
  c.restore();
}
export function credits(c,scale,alpha,score,rideScore){
  const ride=rideScore!=null;
  // Keep the data notice and reusable public route code inside the video itself.
  c.save();
  c.globalAlpha=alpha;
  c.fillStyle='#0d3340f8';
  c.beginPath();c.moveTo(0,699);
  c.bezierCurveTo(210,614,440,759,720,661);
  c.lineTo(720,H);c.lineTo(0,H);c.fill();
  c.lineWidth=2;c.strokeStyle=gold;c.stroke();
  type(c,ride?'赶集到站':'再游行唐',45,818,68,paper);
  type(c,'西李庄村  ·  口头镇',48,883,33,gold);
  type(c,ride?rideScore+' 分 · 扫码骑车赶集':'扫码看路线与资料',49,944,26,paper,sans,false);
  type(c,score?'原创配乐《风过枣林》':'行唐县 · 河北省石家庄市',49,987,24,paper,sans,false);
  c.fillStyle='#c5d8dc72';c.fillRect(48,1028,624,1);
  type(c,'公开路网推算 · 地形与村落为艺术示意 · 非导航',48,1072,24,paper,sans);
  const sources=[
    '3D-GloBFP · Che et al. / Shi et al. · GeoNames · CC BY 4.0',
    '© ESA WorldCover project 2021 / Contains modified Copernicus',
    'Sentinel data (2021) processed by ESA WorldCover consortium',
    'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014',
    'and © Airbus Defence and Space GmbH 2014-2018 provided under',
    'COPERNICUS by the European Union and ESA; all rights reserved.',
  ];
  sources.forEach((s,i)=>type(c,s,48,1105+i*23,18,'#deebe9','Arial,sans-serif',false));
  c.restore();
  // The shared stamp resets the canvas transform to keep each module pixel-aligned.
  if(alpha>.92&&!drawPostmark(c,ride?'ride':'route',Math.round(403*scale),Math.round(746*scale),Math.round(266*scale))){
    throw Error('路线邮戳无法绘制');
  }
}

export function composeShot(c,atlas,seconds,score){
  const {path,flat,reduced,draw,source}=atlas;
  const shot=filmShot(seconds,path,flat,reduced);
  const scale=c.canvas.width/W;
  const dpr=clamp(devicePixelRatio||1,flat?1:.25,2);
  // Render the original map at this portrait aspect. No page chrome or user coordinates enter the stream.
  const ratio=scale/dpr;
  const view={...shot.view,width:W*ratio,height:H*ratio,mpp:shot.view.mpp/ratio};
  draw(view,seconds);
  c.save();
  try{
    c.scale(scale,scale);
    c.drawImage(source,0,0,W,H);
    if(shot.place==='village'){
      const wind=reduced?0:Math.sin(seconds*2.6)*.019;
      const drift=reduced?0:ramp(shot.p)*122;
      jujubeBranch(c,-16-drift,1210+drift*.34,-.25+wind);
    }
    if(shot.place==='route')track(c,shot,atlas);
    caption(c,shot,path,reduced);
    wash(c,H-115,H,'#092e3800','#092e38f2');
    if(shot.place==='lake')credits(c,scale,ramp((shot.p-.357)/.092),score);
    if(atlas.missing)type(c,'图层不全 · 详见地图',440,105,24,red,sans);
    type(c,'© OpenStreetMap contributors · Overture Maps Foundation · ODbL 1.0',48,1260,19,paper,'Arial,sans-serif',false);
  }finally{c.restore();}
}
