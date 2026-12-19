// These three country lanes meet at the same stone in front of the gate.
// x is east, z is south. Coordinates are in game space, not geographic metres.
export const arrivals={
  village:{x:0,z:8.28},
  orchard:{x:-18.1,z:4.51},
  market:{x:18.42,z:3.92},
  lake:{x:0,z:-14.57},
};
export const lanes={
  orchard:[arrivals.village,{x:-8.87,z:8.28},arrivals.orchard],
  market:[arrivals.village,{x:6.16,z:8.21},{x:12.68,z:6.44},arrivals.market],
  lake:[arrivals.village,{x:0,z:6},{x:0,z:2},{x:0,z:-10},arrivals.lake],
};

const segments=Object.entries(lanes).flatMap(([name,points])=>points.slice(1).map((b,i)=>{
  const a=points[i],dx=b.x-a.x,dz=b.z-a.z;
  return {a,dx,dz,squared:dx*dx+dz*dz,name,i};
}));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function project(point){
  let fit,closest=Infinity;
  for(const {a,dx,dz,squared,name,i} of segments){
    const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.z-a.z)*dz)/squared));
    const center={x:a.x+t*dx,z:a.z+t*dz};
    const delta=distance(center,point);
    if(delta>=closest)continue;
    fit={center,name,order:i+t};
    closest=delta;
  }
  return fit;
}

// Let a thumb steer either side of the centre line. Ease into the narrow gate.
export function roadPosition(point){
  const {name,center}=project(point);
  const radius=name==='lake'
    ? .21+Math.min(.67,Math.max(0,Math.abs(center.z-4.14)-1.08)*.48)
    : .72;
  const margin=distance(point,center);
  if(margin<=radius)return point;
  return {
    x:center.x+(point.x-center.x)*radius/margin,
    z:center.z+(point.z-center.z)*radius/margin,
  };
}

function turns(from,to) {
  const start=project(from),end=project(to);
  if(start.name===end.name){
    const straight=lanes[start.name].filter((_,i)=>i>Math.min(start.order,end.order)&&i<Math.max(start.order,end.order));
    if(end.order<start.order)straight.reverse();
    return [...straight,to];
  }
  return [
    ...lanes[start.name].filter((_,i)=>i<start.order).reverse(),
    ...lanes[end.name].filter((_,i)=>i>0&&i<end.order),
    to,
  ];
}

export function stroll(place){
  let point=arrivals[place],path=[],goal;
  function cancel(){path=[];goal=undefined;}
  function aim(target,id){
    goal=id;
    path=turns(point,target);
  }
  function advance(dt,x,z,reduced){
    if(x||z){
      cancel();
      if(!dt)return;
      const stride=4.34*dt/Math.max(1,Math.hypot(x,z));
      point=roadPosition({x:point.x+x*stride,z:point.z+z*stride});
      return;
    }
    let budget=reduced?Infinity:dt*5.65;
    while(path.length){
      const next=path[0],span=distance(point,next);
      if(budget<span){
        point={x:point.x+(next.x-point.x)*budget/span,z:point.z+(next.z-point.z)*budget/span};
        return;
      }
      point=path.shift();
      budget-=span;
    }
    goal=undefined;
  }
  return {
    get point(){return point;},
    get moving(){return path.length>0;},
    get near(){return Object.keys(arrivals).find(stop=>distance(arrivals[stop],point)<2.15);},
    get goal(){return goal;},
    get path(){return path;},
    go(stop){aim(arrivals[stop],stop);},
    aim(target){aim(roadPosition(target));},
    cancel,advance,
  };
}
