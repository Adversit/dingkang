import {bounds,canStand,blocks} from './land.mjs';

export function screenMotion(side,forward,yaw){
  const length=Math.max(1,Math.hypot(side,forward)),s=Math.sin(yaw),c=Math.cos(yaw);
  return {x:(side*c+forward*s)/length,z:(side*s-forward*c)/length};
}

export function move(p,x,z){
  const count=Math.ceil(Math.hypot(x,z)/.115);
  if(!count)return;
  x/=count;z/=count;
  for(let i=0;i<count;i++){
    if(canStand(p.x+x,p.z+z,p.phase)){
      p.x+=x;p.z+=z;
    } else if(x&&canStand(p.x+x,p.z,p.phase))p.x+=x;
    else if(z&&canStand(p.x,p.z+z,p.phase))p.z+=z;
  }
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function segmentClear(a,b,phase){
  if(!canStand(b.x,b.z,phase))return false;
  const dx=b.x-a.x,dz=b.z-a.z;
  const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x);
  const minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z);
  // Intersect the entire segment with each expanded footprint. Sampling at
  // fixed distances let a frame land just inside an otherwise passable corner.
  for(const box of blocks){
    if(maxX<=box.left||minX>=box.right||maxZ<=box.far||minZ>=box.near)continue;
    if(!dx||!dz)return false;
    const inX=((dx>0?box.left:box.right)-a.x)/dx;
    const outX=((dx>0?box.right:box.left)-a.x)/dx;
    const inZ=((dz>0?box.far:box.near)-a.z)/dz;
    const outZ=((dz>0?box.near:box.far)-a.z)/dz;
    if(Math.max(inX,inZ)<=Math.min(outX,outZ))return false;
  }
  return true;
}

// Tiles are 25 cm apart, narrow enough to cover the alleys behind the dye house;
// line-of-sight smoothing restores free angles and the exact destination.
const scale=4,cols=(bounds.right-bounds.left)*scale-1,rows=(bounds.near-bounds.far)*scale-1;
const length=cols*rows;
const grid=new Map();
const point=i=>({x:bounds.left+(1+i%cols)/scale,z:bounds.far+(1+Math.floor(i/cols))/scale});
const cell=(x,z)=>Math.round(scale*(z-bounds.far)-1)*cols+Math.round(scale*(x-bounds.left)-1);
function surface(phase){
  const open=phase>=3;
  if(grid.has(open))return grid.get(open);
  const tiles=Uint8Array.from({length},(_,i)=>{
    const p=point(i);
    return +canStand(p.x,p.z,phase);
  });
  grid.set(open,tiles);
  return tiles;
}

function entry(p,map,phase){
  const base=cell(p.x,p.z);
  let first=-1,limit=1;
  for(const offset of [0,-1,1,-cols,cols,-cols-1,cols-1,-cols+1,cols+1]){
    const i=base+offset;
    if(!map[i])continue;
    const q=point(i),d=distance(p,q);
    if(d<limit&&segmentClear(p,q,phase)){limit=d;first=i;}
  }
  return first;
}

export function track(start,destination,phase){
  if(!canStand(destination.x,destination.z,phase))return [];
  const goal={x:destination.x,z:destination.z};
  if(segmentClear(start,goal,phase))return [goal];
  const map=surface(phase),a=entry(start,map,phase),b=entry(goal,map,phase);
  if(a<0||b<0)return [];
  const queue=new Int32Array(length),parent=new Int32Array(length).fill(-1);
  let head=0,size=1;
  queue[0]=a;parent[a]=a;
  const directions=[1,-1,cols,-cols];
  while(head<size&&parent[b]===-1){
    const current=queue[head++];
    for(const step of directions){
      const i=current+step;
      if(!map[i]||parent[i]!==-1)continue;
      if((step===1&&i%cols===0)||(step===-1&&current%cols===0))continue;
      queue[size++]=i;parent[i]=current;
    }
  }
  if(parent[b]===-1)return [];
  const reverse=[goal];
  for(let i=b;i!==a;i=parent[i])reverse.push(point(i));
  reverse.push(point(a));
  const route=[];
  let from=start,end=reverse.length;
  while(end>0){
    let next=0;
    while(next<end&&!segmentClear(from,reverse[next],phase))next++;
    if(next===end)return [];
    route.push(reverse[next]);
    from=reverse[next];
    end=next;
  }
  return route;
}

export function advanceAlong(p,route,meters){
  while(route.length&&meters>0){
    const to=route[0],length=distance(p,to);
    if(length<=meters){
      p.x=to.x;p.z=to.z;
      meters-=length;route.shift();
    }else{
      const f=meters/length;
      p.x+=(to.x-p.x)*f;p.z+=(to.z-p.z)*f;
      break;
    }
  }
}

// Stop just in front of a find. Short turns in the last metre remain on the
// tested path, so a collectible near a wall never pulls the player through it.
export function stopBefore(start,route,meters){
  while(route.length){
    const to=route.at(-1),from=route.at(-2)??start;
    const length=distance(from,to);
    if(length>meters){
      const fraction=meters/length;
      route[route.length-1]={x:to.x+(from.x-to.x)*fraction,z:to.z+(from.z-to.z)*fraction};
      return;
    }
    meters-=length;
    route.pop();
  }
}
