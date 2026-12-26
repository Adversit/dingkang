import * as T from 'three';
import {buildingProfile} from '../fair/geo-buildings.mjs';
import {buildingMaterials} from '../fair/geo-buildings-paint.mjs';

const paints=values=>values.map(hex=>new T.Color(hex));
const brick=paints([0xc3bbaa,0xadaea3,0xb1b4ac,0xc6b29a,0xc7bda8,0xd9c6a5,0xb6a492]);
const slate=paints([0x48616b,0x4f6066,0x65767b,0x69716e,0x576e76,0x53636f,0x99533d,0xb56140]);
const stone=paints([0x959b91,0xc4ad8b,0xacaa99,0x969c9c]);
const [fascia,cap,timber,paint,soot,straw,corn,dates,ochre,russet,red,amber]=paints([
  0x453c32,0x838582,0x763d2a,0xfff1dc,0x393b38,0xac804b,0xe6a039,0xb34728,
  0xc78026,0x823720,0xd92b15,0xff8033,
]);

// One indexed buffer for each finish in a spatial cell. Share corners within
// a face, but not across a fold: the ridge and the window reveals stay sharp.
class Batch {
  positions=[];
  indices=[];
  colors=[];
  uv=[];

  face(points,color,uv) {
    const i=this.positions.length/3;
    for(const p of points){
      this.positions.push(...p);
      this.colors.push(Math.round(255*color.r),Math.round(255*color.g),Math.round(255*color.b));
    }
    if(uv)this.uv.push(...uv);
    this.indices.push(i,i+1,i+2);
    if(points.length===4)this.indices.push(i,i+2,i+3);
  }

  mesh(name,material){
    const geo=new T.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(this.colors,3,true));
    if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.matrixAutoUpdate=false;
    return mesh;
  }
}

function length(a,b){return Math.hypot(b.x-a.x,b.z-a.z);}
function at(p,y){return [p.x,y,p.z];}
function shift(a,b,t){return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};}

// Local X points east, Z south. A positive outline has its exterior on the right.
function outward(a,b){
  const span=length(a,b);
  return {x:(b.z-a.z)/span,z:(a.x-b.x)/span};
}

function ground(groundAt,p){
  const h=groundAt(p.x,p.z);
  if(!Number.isFinite(h))throw new RangeError('Village terrain must return a finite height in metres');
  return h;
}

function plan(home,groundAt){
  if(home.source!=='supplement'||home.heightM!=null||home.estimatedHeightM!=null)return;
  const {schematic,frame,ring,seed}=buildingProfile(home);
  if(!schematic)return;
  let area=0,diameter=0;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    if(length(a,b)<.8)return;
    area+=(a.x*b.z-a.z*b.x)/2;
    // A surveyed strip may have several short collinear edges on each side.
    for(let k=0;k<i;k++)diameter=Math.max(diameter,length(a,ring[k]));
  }
  const depth=area/diameter;
  if(area<14||area>510||diameter>48||depth<2.7||diameter>7*depth)return;

  // Mitred 8 cm brick facing clears the always-visible chalk walls. The
  // eaves project another 8 cm. Never scale or translate the survey polygon.
  const outline=frame.outline;
  const edges=outline.map((p,i)=>outward(p,outline[(i+1)%outline.length]));
  const skin=[],roof=[];
  let low=Infinity,high=-Infinity;
  for(let i=0;i<outline.length;i++){
    const p=outline[i],a=edges[(i+edges.length-1)%edges.length],b=edges[i];
    const m=1+a.x*b.x+a.z*b.z;
    if(m<.4)return;
    const offset=d=>({x:p.x+(a.x+b.x)*d/m,z:p.z+(a.z+b.z)*d/m});
    const wall=offset(.08);
    const y=ground(groundAt,wall);
    low=Math.min(low,y);high=Math.max(high,y);
    const front=p.entrance||(frame.rise&&p.v===0&&outline[(i+outline.length-1)%outline.length].entrance);
    skin.push({...wall,floor:y-.32,front});
    roof.push({...offset(.16),u:p.u,v:p.v,flatV:p.flatV});
  }
  if(high-low>3)return;
  // Display dimensions belong only to this mesh. No estimated heights are written.
  const rise=frame.rise?Math.min(2.2,depth*.235):0;
  const eave=high+3.05+(seed%9)*.085;
  // The profile inserts v=0 exactly at the ridge. Keep all eaves level:
  // survey rounding at almost-square corners otherwise creates sliver faces.
  roof.forEach(p=>{p.y=p.v===0?eave+rise:eave;});
  return {ring,seed,skin,roof,eave,rise,door:entrance(ring,seed)};
}

// An open-bottom, oriented box for masonry, stove vents and tiled gate caps.
function beam(batch,center,along,width,depth,base,height,color,top=color){
  const {x,z}=along;
  const point=(u,v)=>({x:center.x+u*x-v*z,z:center.z+u*z+v*x});
  const w=width/2,d=depth/2;
  const corners=[point(-w,-d),point(w,-d),point(w,d),point(-w,d)];
  const upper=corners.map(p=>at(p,base+height));
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    batch.face([at(corners[i],base),upper[i],upper[j],at(corners[j],base)],color);
  }
  batch.face([upper[0],upper[3],upper[2],upper[1]],top);
}

function entrance(ring,seed){
  const side=ring.findIndex(p=>p.entrance);
  const a=ring[side],b=ring[(side+1)%ring.length];
  const span=length(a,b);
  if(span<3.3)return;
  const out=outward(a,b),along={x:-out.z,z:out.x};
  const center=shift(a,b,span>10 ? .35+.15*(seed%3) : .5);
  const width=Math.min(span*.74,2.55+(seed%6)*.15);
  return {out,along,center,width};
}

function walls({wall,trim},{skin,roof,seed,eave,door},groundAt){
  const color=brick[(seed>>>11)%brick.length];
  for(let i=0;i<skin.length;i++){
    const j=(i+1)%skin.length;
    const a=skin[i],b=skin[j],p=roof[i],q=roof[j];
    const span=length(a,b);
    const cuts=[0,span];
    // Reserve blank masonry behind the projecting door, including when the
    // roof ridge splits the entrance wall. Place windows only in whole bays.
    let offset;
    if(a.front&&door){
      offset=(door.center.x-a.x)*door.along.x+(door.center.z-a.z)*door.along.z;
      for(const s of [offset-door.width/2,offset+door.width/2]){
        if(s>.02&&s<span-.02)cuts.splice(cuts.length-1,0,s);
      }
    }
    let left=a;
    for(let n=1;n<cuts.length;n++){
      const from=cuts[n-1],to=cuts[n],width=to-from;
      const plain=width<2.5||(offset!=null&&Math.abs((from+to)/2-offset)<door.width/2);
      const segments=Math.ceil(width/7);
      const start=plain ? .005 : ((seed+i+n)%4)/4;
      const range=plain ? .024 : Math.round(width/3.9)/4;
      for(let k=1;k<=segments;k++){
        const right=to===span&&k===segments?b:shift(a,b,(from+width*k/segments)/span);
        if(right!==b)right.floor=ground(groundAt,right)-.32;
        const u=start+range*(k-1)/segments,v=start+range*k/segments;
        wall.face([at(left,left.floor),at(left,eave),at(right,eave),at(right,right.floor)],
          color,[u,.251,u,.499,v,.499,v,.251]);
        left=right;
      }
    }
    if(p.y>eave)trim.face([at(a,eave),at(a,p.y),at(b,eave)],color);
    if(q.y>eave)trim.face([at(a,eave),at(b,q.y),at(b,eave)],color);
    trim.face([at(p,p.y-.19),at(p,p.y),at(q,q.y),at(q,q.y-.19)],fascia);
  }
}

// A six-sided paper lantern hangs directly from the underside of the lintel.
function lantern(trim,p,y){
  const rim=[];
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    rim.push([p.x+.185*Math.cos(angle),y-.26,p.z+.185*Math.sin(angle)]);
  }
  for(let i=0;i<6;i++){
    const a=rim[i],b=rim[(i+1)%6];
    trim.face([a,at(p,y),b],i%2?red:amber);
    trim.face([a,b,at(p,y-.53)],red);
  }
}

function gate({wall,trim},{door,seed,eave},groundAt){
  if(!door)return false;
  const {out,along,center,width}=door;
  const jamb=s=>({x:center.x+out.x*.15+s*along.x*width/2,z:center.z+out.z*.15+s*along.z*width/2});
  const l=jamb(-1),r=jamb(1);
  const floor=ground(groundAt,center);
  const head=Math.min(eave-.38,floor+2.8);
  wall.face([at(l,ground(groundAt,l)-.15),at(l,head),at(r,head),at(r,ground(groundAt,r)-.15)],
    paint,[.254,.001,.254,.205,.496,.205,.496,.001]);
  const canopy={x:center.x+out.x*.26,z:center.z+out.z*.26};
  beam(trim,canopy,along,width+.32,.72,head-.09,.24,timber,slate[seed%6]);
  if((seed>>>15)%4===0){
    for(const sign of [-1,1]){
      const p=jamb(.85*sign);
      lantern(trim,{x:p.x+out.x*.25,z:p.z+out.z*.25},head-.09);
    }
  }
  return true;
}

function rooftops({tile,trim},{roof,seed,eave,rise}){
  const finish=rise?slate[(seed>>>7)%slate.length]:stone[(seed>>>9)%stone.length];
  const sides=rise?[roof.filter(p=>p.v<=0),roof.filter(p=>p.v>=0)]:[roof];
  // A concave wing may project behind the profile's reference edge.
  const minV=rise?0:Math.min(...roof.map(p=>p.flatV));
  let space=0,pad;
  for(const side of sides){
    const path=side.map(p=>new T.Vector2(p.x,p.z));
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(path,[])){
      const tri=[side[i],side[k],side[j]];
      tile.face(tri.map(p=>at(p,p.y)),finish,tri.flatMap(p=>[
        p.u/5,rise ? .498-.49*Math.abs(p.v) : .513+.473*(p.flatV-minV)/(1-minV),
      ]));
      if(!rise){
        // Fit a drying mat inside one real triangle, even on a notched roof.
        const [a,b,c]=tri;
        const radius=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/
          (3*Math.max(length(a,b),length(a,c),length(b,c)));
        if(radius>space){
          space=radius;
          pad={x:(a.x+b.x+c.x)/3,z:(a.z+b.z+c.z)/3};
        }
      }
    }
  }
  if(rise){
    const [a,b]=roof.filter(p=>p.v===0);
    const span=length(a,b);
    const along={x:(b.x-a.x)/span,z:(b.z-a.z)/span};
    beam(trim,shift(a,b,.5),along,span+.12,.35,eave+rise-.16,.33,fascia,cap);
    if(seed%3===0){
      const vent=shift(a,b,.14+(seed%4)*.03);
      beam(trim,vent,along,.57,.57,eave+rise-.25,.97,brick[seed%brick.length]);
      beam(trim,vent,along,.7,.7,eave+rise+.72,.14,fascia,soot);
    }
  }else if(space>.84&&seed%4){
    const p=roof[0],q=roof[1],span=length(p,q);
    const dir={x:(q.x-p.x)/span,z:(q.z-p.z)/span};
    const size=Math.min(2.1,space*.84);
    beam(trim,pad,dir,size*1.8,size,eave,.09,straw);
    // Separate rows on a bamboo drying tray. Leave room for the woven rim.
    const grain=(u,v)=>[pad.x+size*(dir.x*u-dir.z*v),eave+.115,pad.z+size*(dir.z*u+dir.x*v)];
    for(let i=0;i<5;i++){
      const u=.81-((seed>>>i)%4)*.03,v=.175*i-.42;
      const tint=seed%2?(i%2?corn:ochre):(i%2?russet:dates);
      trim.face([grain(-u,v),grain(-u,v+.14),grain(u,v+.14),grain(u,v)],tint);
    }
  }
}

export function makeVillage(homes,groundAt){
  const group=new T.Group();
  group.name='Flight village';
  const stats=group.userData={count:0,gabled:0,flat:0,gates:0};
  const cells=new Map();
  for(const f of homes){
    const house=plan(f,groundAt);
    if(!house)continue;
    const {x,z}=house.ring[0];
    const key=Math.floor(x/900)+','+Math.floor(z/900);
    if(!cells.has(key))cells.set(key,{wall:new Batch(),tile:new Batch(),trim:new Batch()});
    const batch=cells.get(key);
    walls(batch,house,groundAt);
    rooftops(batch,house);
    if(gate(batch,house,groundAt))stats.gates++;
    stats.count++;
    if(house.rise)stats.gabled++;
    else stats.flat++;
  }
  if(!cells.size)return group;
  const materials=buildingMaterials();
  materials.surface.polygonOffset=false;
  for(const [key,{wall,tile,trim}] of cells){
    group.add(wall.mesh('Brick '+key,materials.wall),tile.mesh('Tile '+key,materials.roof),
      trim.mesh('Joinery '+key,materials.surface));
  }
  return group;
}
