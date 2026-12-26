import {clamp,project} from '../fair/geo-camera.mjs';
import {journey} from '../fair/geo-data.mjs';
import {crossings,verifiedRoad} from '../fair/geo-reference.mjs';

// In the original tabletop model the base is 100 m above the survey datum.
// Leave the scene in the survey's metre coordinates so every layer can use it.
export const block={x:1950,z:-600,halfW:2700,halfD:1350,base:100};

export const games=[
  {id:'pool',label:'村口台球',icon:'cue',hint:'瞄准击球，可双人轮流',load:()=>import('../stops/pool/main.mjs')},
  {id:'ridge',label:'山径闯关',icon:'peak',hint:'跃过山涧，击退山怪',load:()=>import('../stops/ridge/main.mjs')},
  {id:'guardian',label:'石兽守关',icon:'mask',hint:'闪避反击，挑战霜雷',load:()=>import('../stops/guardian/main.mjs')},
  {id:'cards',label:'口头纸牌',icon:'hand',hint:'一人对局或双人轮流',load:()=>import('../stops/cards/main.mjs')},
  {id:'indigo',label:'蓝印对花',icon:'dye',hint:'对齐纹样，印一块花布',load:()=>import('../stops/indigo/main.mjs')},
  {id:'echo',label:'山谷合奏',icon:'song',hint:'跟灯奏曲，可双人合拍',load:()=>import('../stops/echo/main.mjs')},
  {id:'ferry',label:'枣舟过河',icon:'skiff',hint:'迎水摆渡，可双人划桨',load:()=>import('../stops/ferry/main.mjs')},
  {id:'touhu',label:'灯下投壶',icon:'lamp',extra:true,hint:'三壶点灯，单人或双人轮流',load:()=>import('../stops/touhu/main.mjs')},
];

export const stampsInOrder=[['kite','纸鸢同行'],...games.filter(g=>!g.extra).map(g=>[g.id,g.label])];
export function stampProgress(stamps){
  const n=stampsInOrder.filter(([id])=>stamps.has(id)).length;
  return n+' / '+stampsInOrder.length;
}

export function roadbook(world){
  const path=journey(world);
  const road=verifiedRoad(world,path);
  const points=crossings(world,path).map((p,i,all)=>({
    ...p, name:i===0?'西李庄村':i===all.length-1?'口头镇':'路口 '+i,
    highway:p.m>=road.start&&p.m<=road.end,
  }));
  const stops=[0,Math.floor(points.length*.33),Math.floor(points.length*.68),points.length-1];
  return {path,points,stops,road};
}

export function overview(width,height){
  const {x,z,halfW,halfD}=block;
  const portrait=height>width;
  const yaw=portrait?-Math.PI/2:-.115;
  const tilt=portrait?1.04:.83;
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  const spanX=2*(halfW*c+halfD*s),spanY=2*(halfW*s+halfD*c)*Math.sin(tilt)+110;
  const inset=width<820&&portrait?45:0;
  const mpp=Math.max(spanX/width,spanY/Math.max(100,height-inset))*1.08;
  const offset=inset*.5*mpp/Math.sin(tilt);
  return {x:x+Math.sin(yaw)*offset,z:z+Math.cos(yaw)*offset,yaw,tilt,mpp,width,height};
}

export function focus(point,width,height){
  return {x:point.x,z:point.z,width,height,yaw:-.19,tilt:.82,mpp:410/Math.min(width,height)};
}

export function limit(view){
  view.x=clamp(view.x,block.x-block.halfW,block.x+block.halfW);
  view.z=clamp(view.z,block.z-block.halfD,block.z+block.halfD);
  view.mpp=clamp(view.mpp,.1,Math.max(overview(view.width,view.height).mpp*1.28,5));
  return view;
}

export function nearestPin(pins,at,radius){
  let best=-1;
  pins.forEach((p,i)=>{
    if(!p)return;
    const d=Math.hypot(p.x-at.x,p.y-at.y);
    if(d<radius){best=i;radius=d;}
  });
  return best;
}

export function passed(points,m){
  return Math.max(0,points.findLastIndex(p=>p.m<=m+.001));
}

// Average headings over the road ahead, not over the raw bearing angles at ±π.
export function airCamera(path,m,ground,playing,portrait=false,high=false,near=0){
  const p=path.locate(m),left=path.locate(m-150),right=path.locate(m+200);
  const yaw=Math.atan2(left.x-right.x,left.z-right.z);
  const altitude=146+Math.sin(m/410)*29;
  const height=playing?96:high?355:altitude+(43-altitude)*near;
  const setback=playing?102:high?179:115+((portrait?116:92)-115)*near;
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  const y=(ground(p.x,p.z)*2+ground(left.x,left.z)+ground(right.x,right.z))/4;
  const lead=playing?94:high?130:65;
  return {eye:[p.x+setback*dx,y+height,p.z+setback*dz],look:[p.x-dx*lead,y+3,p.z-dz*lead],yaw};
}

export function drawPlan(ctx,world,atlas,view){
  const {width,height}=view;
  const ground=()=>0;
  const uv=(x,z)=>project(view,{x,z},ground,false);
  ctx.clearRect(0,0,width,height);
  ctx.save();
  const {x,z,halfD,halfW}=block;
  ctx.beginPath();
  for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const p=uv(x+dx*halfW,z+dz*halfD);ctx.lineTo(p.x,p.y);
  }
  ctx.closePath();ctx.fillStyle='#dfd7a7';ctx.fill();ctx.clip();
  ctx.lineWidth=Math.max(1,5/view.mpp);
  ctx.beginPath();
  for(const {a,b} of world.edges){
    const p=uv(a.x,a.y),q=uv(b.x,b.y);
    ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
  }
  ctx.strokeStyle='#fffbea';ctx.stroke();ctx.fillStyle='#796b58';
  ctx.beginPath();
  for(const f of atlas.buildings){
    f.points.forEach(([px,pz],i)=>{
      const p=uv(px,pz);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
    });
    ctx.closePath();
  }
  ctx.fill();ctx.restore();
}
