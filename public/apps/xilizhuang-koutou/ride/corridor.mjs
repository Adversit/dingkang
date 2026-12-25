// Projection in metres. Camera and painted street widths are local to this ride.
const width = {primary:9,tertiary:6.2,unclassified:4.4,service:3.7};
const cell = 80;
const key = (x,z) => Math.floor(x/cell)+Math.floor(z/cell)*1024;
function cells(x0,z0,x1,z1,callback) {
  for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++){
    for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++)callback(x+1024*z);
  }
}

function bounds(points) {
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity;
  for(const [x,z] of points) {
    west=Math.min(x,west);east=Math.max(x,east);
    north=Math.min(z,north);south=Math.max(z,south);
  }
  return {west,east,north,south};
}

function inside(x,z,ring) {
  let odd=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) odd=!odd;
  }
  return odd;
}

function segment(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az;
  const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  return (x-ax-t*dx)**2+(z-az-t*dz)**2;
}

function nearBuilding(x,z,ring,d) {
  return inside(x,z,ring)||ring.some(([a,b],i)=>{
    const [c,e]=ring[(i+1)%ring.length];
    return segment(x,z,a,b,c,e)<=d*d;
  });
}

function register(table,index,value) {
  if(!table.has(index))table.set(index,[]);
  table.get(index).push(value);
}

function blocks(road,ring) {
  const {a,b,r}=road;
  if(nearBuilding(a.x,a.y,ring,r)||nearBuilding(b.x,b.y,ring,r))return true;
  const dx=b.x-a.x,dz=b.y-a.y;
  for(let i=0;i<ring.length;i++) {
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    if(segment(x,z,a.x,a.y,b.x,b.y)<=r*r)return true;
    const det=dx*(v-z)-dz*(u-x);
    if(det===0)continue;
    const t=((x-a.x)*(v-z)-(z-a.y)*(u-x))/det;
    const s=((x-a.x)*dz-(z-a.y)*dx)/det;
    if(t>=0&&t<=1&&s>=0&&s<=1)return true;
  }
  return false;
}

export function corridor(world,buildings) {
  const ways=new Map(world.data.ways);
  const roads=[],near=new Map(),plots=new Map(),footprints=[];
  for(const {a,b,length,index,way} of world.edges) {
    if(length<.02)continue;
    const street={a,b,length,main:world.routeEdges.has(index),kind:ways.get(way),r:width[ways.get(way)]/2};
    roads.push(street);
    cells(Math.min(a.x,b.x)-14,Math.min(a.y,b.y)-14,Math.max(a.x,b.x)+14,Math.max(a.y,b.y)+14,
      tile=>register(near,tile,street));
  }
  for(const f of buildings) {
    const {west,east,north,south}=bounds(f.points);
    let conflict=!!f.roadOverlap;
    cells(west-6,north-6,east+6,south+6,tile=>{
      if(!conflict)conflict=!!near.get(tile)?.some(edge=>edge.main&&blocks(edge,f.points));
      if(!f.waterOverlap)register(plots,tile,f.points);
    });
    // Use the atlas' existing review-surface representation, without changing the source outline.
    footprints.push(conflict&&!f.roadOverlap?{...f,roadOverlap:true}:f);
  }
  function free(x,z,r) {
    const tile=key(x,z);
    if(near.get(tile)?.some(({a,b,r:w})=>segment(x,z,a.x,a.y,b.x,b.y)<(w+r)**2))return false;
    return !plots.get(tile)?.some(ring=>nearBuilding(x,z,ring,r));
  }
  function roadside(x,z,d) {
    return near.get(key(x,z))?.some(({a,b,main})=>main &&
      segment(x,z,a.x,a.y,b.x,b.y)<d*d);
  }
  const route=[];
  let m=0;
  for(let i=1;i<world.route.length;i++) {
    const a=world.route[i-1],b=world.route[i];
    const {way,length}=a.links.find(e=>e.a===b||e.b===b);
    route.push({a,b,m,length,r:width[ways.get(way)]/2});
    m+=length;
  }
  function radiusAt(metres){
    let lo=0,hi=route.length;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(route[mid].m>metres)hi=mid;else lo=mid;
    }
    return route[lo].r;
  }
  return {footprints,roads,route,free,radiusAt,roadside};
}
