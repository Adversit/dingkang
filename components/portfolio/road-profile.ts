type Network = {
  nodes:[number,number,number][];
  edges:[number,number,number][];
  route:number[];
};

// Coordinates are local metres, east to the right and north up (build-xilizhuang-map.py).
export function roadProfile({nodes,edges,route}:Network){
  if(route.length<2)throw new Error('缺少路线');
  const positions=new Map(nodes.map(([id,x,y])=>[id,{id,x,y}]));
  function point(id:number){
    const p=positions.get(id);
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))throw new Error('缺少路网坐标');
    return p;
  }
  const line=route.map(point);
  let metres=0;
  const stops=line.map((p,i)=>{
    if(i)metres+=Math.hypot(p.x-line[i-1].x,p.y-line[i-1].y);
    return {...p,metres:Math.round(metres)};
  });
  const streets=edges.map(([from,to])=>{
    const a=point(from),b=point(to);
    return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  }).join('');
  const xs=line.map(p=>p.x),ys=line.map(p=>p.y);
  const left=Math.min(...xs)-230,top=Math.min(...ys)-360;
  return {stops,streets,points:line.map(p=>p.x+','+p.y).join(' '),
    viewBox:[left,top,Math.max(...xs)-left+230,Math.max(...ys)-top+360].join(' ')};
}
