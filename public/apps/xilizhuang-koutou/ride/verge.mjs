import * as T from 'three';
import {clay} from './model.mjs';
import {loadVillageModels} from '../fair/models.mjs';

// Licensed models are loaded as one set for the street view. Bake the children's
// rest transforms and colours into one mesh per species, not one draw per tree.
const species=['CommonTree_3','BirchTree_2','Bush_1','Willow_1','Flower_4','Wheat_4','Corn_4',
  'Crate','Bag_Open','Cart','MarketStand_2'];
export const loadProps=()=>loadVillageModels(species);

function modelGroup({mesh,size}) {
  const group=clay();
  mesh.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld);
    g.scale(1/size.y,1/size.y,1/size.y);
    group.put(g,o.material.color,0,0,0);
  });
  return group.geometry();
}

const tau=Math.PI*2;
function rng(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function fruitTree() {
  const r=clay(), next=rng(145);
  r.tube(0x53351f,[0,-.08,0],[.015,.49,.02],.039,.022,7);
  for(let i=0;i<8;i++) {
    const a=i*tau/8+.2, radius=.268+next()*.146;
    const x=Math.sin(a)*radius,y=.52+next()*.27,z=Math.cos(a)*radius;
    const branch=[x,y,z];
    r.tube(0x674025,[0,.22+next()*.24,0],branch,.023,.014,5);
    for(let k=0;k<3;k++){
      const dx=x+next()*.16-.09,dz=z+next()*.12-.06;
      const dy=y+next()*.125;
      const rad=.12+next()*.07;
      const piece=new T.IcosahedronGeometry(rad,0);
      piece.scale(1.13,.84,1);
      r.put(piece,[0x838c21,0x9eac32,0x567428,0x718e28,0xabaf26][(i+k)%5],dx,dy,dz);
      if(k!==1)for(let n=0;n<3;n++){
        r.put(new T.IcosahedronGeometry(.014+next()*.006,0),n===1?0xe4390c:0xaf1c13,
          dx+next()*.18-.09,dy-rad*.82+next()*.03,dz+next()*.16-.08);
      }
    }
  }
  r.put(new T.IcosahedronGeometry(.29,1),0x7f9429,0,.73,0);
  return r.geometry();
}

function wildGrass() {
  const r=clay(),next=rng(864);
  for(let i=0;i<25;i++){
    const a=next()*tau, x=next()*2.2-1.1,z=next()*1.7-.85,h=.48+next()*.72;
    r.put(new T.ConeGeometry(.055,h,3).rotateZ(.15+next()*.47).rotateY(a),
      [0xe1c052,0xd1a248,0x859140,0xa3a42d][i%4],x,h*.38,z);
  }
  return r.geometry();
}

function fence() {
  const piece=clay();
  for(const x of [-1.2,1.2]){
    piece.box(0x754127,x,.38,0,.116,1.25,.116);
    piece.box(0xeac791,x,.97,0,.133,.114,.133);
  }
  for(const y of [.38,.76])piece.box(0xc88747,0,y,.026,2.6,.127,.059);
  return piece.geometry();
}

function bench() {
  const f=clay();
  for(const x of [-.61,.61]) {
    f.box(0x554d43,x,.19,0,.1,.64,.41);
    f.box(0x554d43,x,.53,-.194,.061,.84,.057,-.08);
  }
  for(let i=0;i<3;i++) {
    f.box(0xbe6033,0,.495,-.124+i*.149,1.75,.056,.132);
    f.box(0xc36734,0,.638+i*.118,-.195-i*.014,1.75,.105,.056,-.08);
  }
  return f.geometry();
}

// Stream only the instance matrices in the visible stretch. The original route
// doubles back at several junctions, so instance visibility uses arc length.
function batch(scene,geometry,name,entries,span,shade,material) {
  let capacity=1,start=0;
  for(let i=0;i<entries.length;i++){
    while(entries[i].m-entries[start].m>2*span)start++;
    capacity=Math.max(capacity,i-start+1);
  }
  const objects=new T.InstancedMesh(geometry,material,capacity);
  objects.castShadow=shade;
  objects.receiveShadow=true;
  objects.name=name;
  objects.frustumCulled=false;
  objects.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(objects);
  const mat=new T.Matrix4(),tint=new T.Color(),dummy=new T.Object3D();
  let last=-Infinity;
  return m=>{
    if(Math.abs(last-m)<Math.min(6,span/6))return;
    last=m;
    let count=0;
    for(const p of entries){
      if(p.m>m+span)break;
      if(p.m<m-span)continue;
      dummy.position.set(p.x,p.y,p.z);
      dummy.rotation.set(0,p.yaw,p.rz);
      dummy.scale.set(p.size,p.size*p.tall,p.size);
      mat.compose(dummy.position,dummy.quaternion,dummy.scale);
      objects.setMatrixAt(count,mat);
      objects.setColorAt(count++,tint.set(p.color));
    }
    objects.count=count;
    objects.visible=!!count;
    objects.instanceMatrix.needsUpdate=true;
    if(objects.instanceColor)objects.instanceColor.needsUpdate=true;
  };
}

export function verges(scene,models,path,ground,groundAt,cover) {
  const geometries=new Map([
    ['jujube',fruitTree()],['grass',wildGrass()],['fence',fence()],['bench',bench()],
  ]);
  for(const [name,model] of models)geometries.set(name,modelGroup(model));
  const next=rng(781933),placed=new Map(),previousStall=[-10,-10];
  const mix=(a,b)=>a+(b-a)*next();
  function place(id,m,p,size,angle=0,color=0xffffff,tall=1,rz=0) {
    if(!placed.has(id))placed.set(id,[]);
    placed.get(id).push({m,x:p.x,z:p.z,y:groundAt(p.x,p.z)-.014,yaw:angle,rz,size,color,tall});
  }
  function passes(p,r) {
    return ground.free(p.x,p.z,r);
  }
  const canopies=['CommonTree_3','BirchTree_2','jujube','Willow_1','CommonTree_3'];
  for(let m=0;m<path.length;m+=1.8) {
    const {x,z,heading}=path.locate(m);
    const dx=Math.sin(heading), dz=Math.cos(heading);
    const width=ground.radiusAt(m);
    const built=m<1090||m>4480||(m>2240&&m<3010);
    const market=m>5070;
    for(const side of [-1,1]){
      const point=(across,along=0)=>({x:x+dx*along-dz*across*side,z:z+dz*along+dx*across*side});
      const inward=heading+side*Math.PI/2;
      if(market&&m>path.length-16)continue;
      if(market&&m-previousStall[side>0?1:0]<5.1)continue;
      const gap=width+mix(.65,2.45);
      const brush=point(gap);
      if(!market&&passes(brush,.46)) {
        if(next()<.52)place('grass',m,brush,mix(.21,.55),next()*tau);
        if(next()<.25)place('Bush_1',m,brush,mix(.39,1.08),next()*tau,next()<.4?0xffbf54:0xe1fa96);
        if(next()<.3)place('Flower_4',m,point(gap+.34,.5),mix(.34,.74),next()*tau);
      }
      if(next()<(market ? .03 : .146)) {
        const lot=point(width+mix(1.72,5.75));
        if(passes(lot,1.28)){
          const kind=built&&next()<.4?'jujube':canopies[Math.floor(next()*canopies.length)];
          const scale=kind==='jujube'?mix(4,6.5):mix(5.2,8.8);
          place(kind,m,lot,scale,next()*tau,next()<.45?0xffe292:0xffffff,mix(.93,1.22),mix(-.07,.07));
        }
      }
      if(next()<.52) {
        const outside=point(width+mix(6,39));
        const c=cover[Math.floor((outside.z+8400)/10)*1200+Math.floor((outside.x+3900)/10)];
        if(c!==80 && passes(outside,1.65) && (c===10||next()<(built?.54:.29))) {
          const kind=c===10?'CommonTree_3':canopies[Math.floor(next()*canopies.length)];
          place(kind,m,outside,mix(5,11),next()*tau,next()<.47?0xe3fc8a:0xffdc88,mix(.81,1.38));
        }
      }
      if(!built&&Math.floor((m+side*31)/36)%4===1){
        const garden=point(width+2.72);
        if(passes(garden,1.29))place('fence',m,garden,.81,inward);
        for(let i=0;i<6;i++){
          const crop=point(width+mix(3.63,10),mix(-1,1));
          if(passes(crop,.5))place(i===1?'Corn_4':'Wheat_4',m,crop,i===1?1.52:mix(.61,1.31),next()*tau);
        }
      }
      if(built&&next()<(market?.37:.059)) {
        const street=point(width+2.78);
        if(!passes(street,1.7))continue;
        const order=next();
        if(market&&order<.85){
          previousStall[side>0?1:0]=m;
          place('MarketStand_2',m,street,2.62,inward-Math.PI/2,next()<.5?0xffcf86:0xbadfff);
          place('Crate',m,point(width+1.18),.64,inward+.17);
          place('Bag_Open',m,point(width+1.29,-.76),.71,inward);
        }else if(order<.22)place('Cart',m,street,1.66,heading+.21);
        else place('bench',m,street,1,inward);
      }
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const updates=[];
  for(const [id,list] of placed){
    const near=id==='Flower_4'||id==='Wheat_4'||id==='grass'||id==='Bush_1'||id==='Corn_4';
    const horizon=near?43:canopies.includes(id)?152:105;
    updates.push(batch(scene,geometries.get(id),id,list,horizon,!near,material));
  }
  return {stalls:placed.get('MarketStand_2')||[],move(metres){for(const update of updates)update(metres);}};
}
