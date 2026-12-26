import {clamp,project} from '../fair/geo-camera.mjs';
import {screenLanes} from './flight.mjs';
import {drawPlan} from './route.mjs';

const TAU=Math.PI*2;
const playerColors=['#137ce2','#f25425'];
function circle(c,x,y,r,fill,stroke,line=1){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
}
function trace(c,points,stroke,weight){
  c.beginPath();
  let fresh=true;
  for(const p of points){
    if(!p){fresh=true;continue;}
    if(fresh)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);
    fresh=false;
  }
  c.strokeStyle=stroke;c.lineWidth=weight;c.stroke();
}
function label(c,s,x,y,where,w,h){
  const bw=c.measureText(s).width+24;
  const left=clamp(x-bw*.5,6,w-bw-6);
  const top=clamp(y+where,4,h-35);
  c.beginPath();c.moveTo(x,y);
  c.lineTo(left+bw*.5,top+15);
  c.lineWidth=1.5;c.strokeStyle='#fff9e0';c.stroke();
  c.fillStyle='#103b40';c.strokeStyle='#ffdd8e';
  c.beginPath();c.roundRect(left,top,bw,30,11);c.fill();c.stroke();
  c.fillStyle='#fff7d4';c.fillText(s,left+bw*.5,top+15);
}
function track(c,road,projectPoint,width,height,air){
  // Sample the road more finely than the underlying graph. This keeps the
  // projected line on the hillside rather than cutting through a ridge.
  const line=road.map(p=>{
    const v=projectPoint(p);
    return !v||v.x< -width||v.x>width*2||v.y< -height||v.y>height*2?null:v;
  });
  c.lineJoin=c.lineCap='round';
  c.globalAlpha=air?.78:.95;
  trace(c,line,'#8a3318',air?5:5.5);
  trace(c,line,air?'#ffc047':'#ff833b',air?3:3.6);
  c.globalAlpha=1;
}
function rings(c,game,w,h,t,flat,clearance){
  const gate=game.gates[game.next];
  const paired=game.players===2||!!gate?.seal;
  const getX=screenLanes(w,h);
  const span=Math.min(w,h*1.72);
  const size=Math.min(span*(paired?.071:.108),h*.098,66);
  const center=h*.594;
  if(gate){
    const u=clamp(1-(gate.m-game.m)/228,0,1);
    const start=Math.max(h*.155,clearance+size*.6);
    const y=start+(center-start)*u;
    const r=size*(.55+.55*u);
    const desired=gate.lanes.map((lane,i)=>getX(lane,i,paired));
    if(gate.seal){
      const [x1,x2]=desired;
      c.save();
      c.strokeStyle='#ffdb58';c.lineWidth=3;
      c.beginPath();c.moveTo(x1,y);c.quadraticCurveTo((x1+x2)/2,y+32,x2,y);c.stroke();
      c.restore();
    }
    for(let i=0;i<(paired?2:1);i++){
      const x=desired[i];
      c.save();
      c.strokeStyle='#fffbea';c.setLineDash([3,9]);c.lineWidth=2.6;
      c.beginPath();c.moveTo(x,y);c.lineTo(x,center+size);c.stroke();c.setLineDash([]);
      c.shadowColor='#512507b3';c.shadowBlur=9;
      const active=game.lanes[i]===gate.lanes[i];
      circle(c,x,y,r,active?'#ffde6347':'#fff2be22','#67360a',8);
      c.shadowBlur=0;
      circle(c,x,y,r,null,active?'#ffe353':'#fffde0',5);
      circle(c,x,y,r*.83,null,'#fffedf',1.3);
      for(let n=0;n<8;n++){
        const a=n/8*TAU+t*.8;
        circle(c,x+Math.cos(a)*r,y+Math.sin(a)*r,3.6,playerColors[i],'#fffbe7',1.2);
      }
      c.restore();
    }
  }
  for(let i=0;i<(paired?2:1);i++){
    const x=getX(game.lanes[i],i,paired);
    if(flat){
      c.beginPath();
      c.moveTo(x,center-size*.85);c.lineTo(x+size*.75,center);
      c.lineTo(x,center+size);c.lineTo(x-size*.75,center);c.closePath();
      c.fillStyle=playerColors[i];c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();
    }
    if(paired)circle(c,x,center-size*1.2,5,playerColors[i],'white',2);
  }
}
export function makeInk(canvas,world,atlas,{path,points}){
  const c=canvas.getContext('2d');
  const road=path.stops.flatMap((p,i)=>{
    if(!i)return [p];
    const prev=path.stops[i-1],n=Math.ceil((p.m-prev.m)/18);
    return Array.from({length:n},(_,k)=>path.locate(prev.m+(p.m-prev.m)*(k+1)/n));
  });
  return function paint(frame,scene){
    const {view,game,progress,airborne,overview,selected,seconds}=frame;
    const {width:w,height:h}=view;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(1960000/(w*h)));
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);
    c.clearRect(0,0,w,h);
    const screen=scene?.project??(p=>project(view,p,()=>0,false));
    if(!scene)drawPlan(c,world,atlas,view);
    c.font='bold 16px "Microsoft YaHei", sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    if(!airborne||!scene)track(c,road,screen,w,h,airborne);
    const pins=points.map(p=>screen(p));
    if(!game){
      const dot=screen(path.locate(progress));
      if(!airborne){
        for(let i=0;i<pins.length;i++){
          const p=pins[i];
          if(!p)continue;
          const edge=i===0||i===pins.length-1;
          const r=edge?7:overview?3.5:5;
          circle(c,p.x,p.y,r,'#ffd05d','#71351d',1.8);
          if(!overview&&i!==selected&&view.mpp<1.3){
            circle(c,p.x,p.y,3,'#fdf8e9');
          }
        }
        if(overview){
          const first=pins[0],last=pins.at(-1);
          if(first)label(c,points[0].name,first.x,first.y,16,w,h);
          if(last)label(c,points.at(-1).name,last.x,last.y,-47,w,h);
        }
      }
      if(!overview&&dot&&(!airborne||!scene)){
        c.save();c.translate(dot.x,dot.y);
        circle(c,0,0,12,'#fffbdfaa','#154340',2);
        circle(c,0,0,7,'#e44821','#fff8db',2);
        if(airborne){
          c.translate(0,-21);c.fillStyle='#113b40';c.strokeStyle='#fff8cc';
          c.beginPath();c.moveTo(0,-12);c.lineTo(9,9);c.lineTo(0,4);c.lineTo(-9,9);c.closePath();c.fill();c.stroke();
        }
        c.restore();
      }
    }else rings(c,game,w,h,seconds,!scene,frame.clearance);
    return pins;
  };
}
