import {project,clamp} from './geo-camera.mjs';

const cream='#fff8df',ink='#19394b',red='#bd381c',gold='#ffe084';
const font='system-ui,"PingFang SC","Microsoft YaHei",sans-serif';

function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}

function line(c,points,width,color){
  c.beginPath();
  c.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}

function placeLabel(c,point,title,color,w,h){
  const short=h<=475&&w>h;
  const top=short?55:w<=888?126:83;
  const bottom=h-(short?111:w<=570?158:w<=1190?126:99);
  if(point.x<0||point.x>w||point.y<top||point.y>bottom)return;
  const width=title.length*17+24;
  let x=clamp(point.x,width/2+7,w-width/2-7);
  const y=clamp(point.y<top+62?point.y+46:point.y-46,top+18,bottom-17);
  if(y>h*.49-140&&y<h*.49+140){
    x=Math.min(x,w-width/2-(short?94:73));
    if(short&&w<=708)x=Math.max(x,width/2+86);
  }
  c.save();
  c.shadowColor='#0f332d51';c.shadowBlur=6;c.shadowOffsetY=3;
  line(c,[point,{x,y}],4,cream);
  circle(c,point.x,point.y,6,cream);
  circle(c,point.x,point.y,4,color);
  c.fillStyle=color;
  c.beginPath();c.roundRect(x-width/2,y-16,width,32,10);c.fill();
  c.shadowColor='transparent';c.strokeStyle=cream;c.lineWidth=1.5;c.stroke();
  c.font='bold 16px '+font;c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=cream;c.fillText(title,x,y+1);
  c.restore();
  return {x,y,width};
}

function letter(c,p,heading,clock,scale) {
  c.save();
  c.translate(p.x,p.y);
  c.scale(scale,scale);
  circle(c,0,0,10,'#2a231b41');
  circle(c,0,0,6,ink);
  circle(c,0,0,3,cream);
  const y=-17+Math.sin(clock*4)*1.7;
  c.translate(0,y);
  c.rotate(heading);
  c.beginPath();
  c.moveTo(0,-18);c.lineTo(12,12);c.lineTo(0,6);c.lineTo(-12,12);c.closePath();
  c.shadowColor='#30150966';c.shadowBlur=5;c.shadowOffsetY=3;
  c.fillStyle='#dc4221';c.fill();
  c.shadowColor='transparent';c.strokeStyle='#fffbde';c.lineWidth=3;c.stroke();
  c.beginPath();c.moveTo(0,-12);c.lineTo(0,4);c.lineTo(-9,10);c.closePath();
  c.fillStyle='#ffbb5c';c.fill();
  c.restore();
}

// Clamp the nearest point to each real segment, including both sides of a bend.
export function alongRoad(x,y,points,course,radius){
  let best=radius*radius,result=null;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const dx=b.x-a.x,dy=b.y-a.y;
    if(!dx&&!dy)continue;
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
    const d=(x-a.x-t*dx)**2+(y-a.y-t*dy)**2;
    if(d<best){
      best=d;
      result=course[i-1].m+(course[i].m-course[i-1].m)*t;
    }
  }
  return result;
}

export function routeInk(canvas,world,path,groundAt) {
  const c=canvas.getContext('2d');
  const course=[];
  for(let i=1;i<path.stops.length;i++){
    const a=path.stops[i-1],b=path.stops[i];
    const steps=Math.ceil((b.m-a.m)/7.5);
    for(let j=0;j<steps;j++)course.push({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps,m:a.m+(b.m-a.m)*j/steps});
  }
  course.push(path.stops.at(-1));
  const names=['village','town'].map(id=>{
    const [x,z]=world.data.places[id].xy;
    return {x,z};
  });
  const reservoir={x:2165,z:-3310};
  let lastSize='';
  let ribbon=[],labels=[];
  function draw(view,m,flat,time,tracking,clean,place){
    const {width:w,height:h,mpp}=view;
    const ratio=Math.min(devicePixelRatio,2);
    const sizing=[w,h,ratio].join();
    if(lastSize!==sizing){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
      c.lineCap='round';c.lineJoin='round';
      lastSize=sizing;
    }
    c.clearRect(0,0,w,h);
    labels=[];ribbon=[];
    if(clean)return;
    const proj=p=>project(view,p,groundAt,flat);
    ribbon=course.map(proj);
    const here=proj(path.locate(m));
    const next=course.findIndex(p=>p.m>m);
    const completed=ribbon.slice(0,next<0?course.length:next);
    completed.push(here);
    if(!flat) {
      const wide=clamp(3.84/mpp,4.9,9.5);
      line(c,ribbon,wide+5,'#fffce3bf');
      line(c,ribbon,wide+2.6,'#673624');
      line(c,ribbon,wide,'#ff642f');
    }
    if(m>0) {
      line(c,completed,flat?5:6.5,ink);
      line(c,completed,flat?3:4,gold);
    }
    if(mpp>1.05 && !tracking&&place==='route') {
      for(let i=1;i<=5;i++){
        const p=proj(path.locate(i*1000));
        const short=h<=475&&w>h;
        if(p.x<24||p.x>w-74||p.y<(short?53:w<=888?128:86)||
           p.y>h-(short?132:w<=570?187:w<=1190?168:130))continue;
        if(mpp>7&&i%2===1)continue;
        if([ribbon[0],ribbon.at(-1)].some(end=>Math.hypot(p.x-end.x,p.y-end.y)<70))continue;
        circle(c,p.x,p.y,4.2,ink);circle(c,p.x,p.y,2.8,cream);
        if(mpp<5.8) {
          c.font='700 14px '+font;c.textAlign='center';c.lineWidth=3;
          c.strokeStyle=cream;c.strokeText(i+' km',p.x,p.y+23);
          c.fillStyle=ink;c.fillText(i+' km',p.x,p.y+23);
        }
      }
    }
    const [start,end]=[ribbon[0],ribbon.at(-1)];
    for(const p of [start,end]){
      circle(c,p.x,p.y,7,ink);circle(c,p.x,p.y,5,cream);circle(c,p.x,p.y,3,red);
    }
    const mapPoints=names.map(proj);
    function mark(name,where,title,color){
      const box=placeLabel(c,where,title,color,w,h);
      if(box)labels.push({name,point:where,...box});
    }
    if(place!=='lake'&&(!tracking||m>=160))mark('village',mapPoints[0],'西李庄村','#185045');
    if(place!=='lake'&&(!tracking||m<path.length-124))mark('town',mapPoints[1],'口头镇','#9f361d');
    const water=proj(reservoir);
    if(place==='lake'||(water.y>(w<660?164:101)&&water.y<h-123))mark('lake',water,'口头水库','#156573');
    if(m>0&&m<path.length||tracking) {
      const before=proj(path.locate(m-18)),after=proj(path.locate(m+18));
      letter(c,here,Math.atan2(after.x-before.x,before.y-after.y),time,w<420?.87:1);
    }
  }
  function pick(x,y,radius){
    for(const tag of labels){
      if((Math.abs(x-tag.x)<=tag.width/2+2&&Math.abs(y-tag.y)<=19)||
         Math.hypot(x-tag.point.x,y-tag.point.y)<radius)return tag.name;
    }
    if(ribbon.length){
      if(Math.hypot(x-ribbon[0].x,y-ribbon[0].y)<radius)return 'village';
      if(Math.hypot(x-ribbon.at(-1).x,y-ribbon.at(-1).y)<radius)return 'town';
    }
    return alongRoad(x,y,ribbon,course,radius);
  }
  return {draw,pick};
}
