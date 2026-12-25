import * as T from 'three';
import {makeCloth, makeBoard} from '../fair/prints.mjs';
import {paintedPlane} from '../fair/houses.mjs';
import {villager} from '../fair/people.mjs';
import {lampRow} from './lamplight.mjs';
import {clay} from './model.mjs';

const red=0xcd341c, amber=0xffaf29, saffron=0xffd46c, cedar=0x702d1c;
const brown=0x9e3824,slate=0x1c3941,jade=0x17706a;

function lantern(b,x,y,z,r) {
  b.tube(0x53262d,[x,y,z],[x,y+1.8*r,z],.018);
  b.egg(0xf02d17,x,y,z,r,r*1.15,r);
  for(const d of [-1,1])b.tube(saffron,[x,y+d*r*.87,z],[x,y+d*r*1.14,z],r*.54);
  b.tube(amber,[x,y-r,z],[x,y-1.85*r,z],r*.092,r*.169);
  b.egg(0xff7d26,x-r*.17,y+.25*r,z+r*.93,r*.22,r*.36,r*.067);
}

function roof(b,w,y) {
  for(const s of [-1,1]) {
    b.box(slate,0,y+.156,s*.42,2*w,.102,1.04,.40*s);
    for(let k=0;k<2*w/.164;k++){
      const x=k*.164-w+.064;
      b.tube(k%3?0x32515b:0x3d5a60,[x,y+.425,0],[x,y+.01,.923*s],.054,.062,6);
    }
    b.tube(slate,[w*s-.04*s,y+.432,0],[(w+.25)*s,y+.648,0],.11,.069);
    b.box(jade,0,y-.058,.887*s,2*w,.069,.064);
    b.box(amber,0,y-.098,.887*s,2*w,.026,.048);
  }
  b.box(0x28434b,0,y+.428,0,2*w+.20,.18,.24);
}

function arch(name,r,mat,lights) {
  const root=new T.Group(), b=clay();
  for(const s of [-1,1]) {
    const x=s*r;
    b.tube(brown,[x,-.91,0],[x,4.84,0],.18,.164,12);
    b.box(0x786854,x,.23,0,.643,1.21,.66);
    b.box(0xb4aa89,x,.85,0,.718,.14,.716);
    for(const y of [1,1.16,3.31,3.43])b.tube(amber,[x,y,0],[x,y+.049,0],.185,.19);
    b.tube(red,[x,2.88,0],[x-s*.94,3.69,0],.108,.13);
    b.box(cedar,x,4.51,0,.91,.14,1.25);
    b.box(saffron,x,4.61,0,1.21,.083,1.34);
    b.box(slate,x,4.77,0,1.31,.22,1.47);
    b.box(red,x,4.283,0,.52,.29,.65);
    lantern(b,x-s*.55,3.126,.41,.304);
    lights.push([root,x-s*.55,3.126,.41,.304]);
  }
  b.box(cedar,0,3.843,0,2*r+.92,.505,.39);
  b.box(amber,0,3.582,0,2*r+1.03,.071,.46);
  b.box(jade,0,4.377,0,2*r+.29,.26,.395);
  for(let i=0;i<20;i++)b.box(saffron,(i/19-.5)*2*r,3.865,.212,.103,.103,.04,0,0,Math.PI/4);
  roof(b,r+.745,4.89);
  root.add(b.mesh('彩楼',mat));
  const sign=paintedPlane(makeBoard(name,'#143f3e','#ffe896'),3.48,1.13,true);
  sign.position.set(0,4.17,.341);
  root.add(sign);
  return root;
}

function lanternString(w,mat,palette) {
  const bulbs=[];
  const b=clay();
  for(const s of [-1,1]) {
    b.tube(cedar,[w*s,-.88,0],[w*s,4.85,0],.086,.067);
    b.tube(saffron,[w*s,4.53,0],[w*s,4.76,0],.082);
  }
  const step=2*w/16;
  const sag=(x)=>3.51+1.14*(x/w)**2;
  for(let i=0;i<16;i++) {
    const x=-w+step*i,mid=x+.5*step;
    b.tube(cedar,[x,sag(x),0],[x+step,sag(x+step),0],.018);
    if(i%3===1){
      const y=sag(mid)-.31;
      lantern(b,mid,y,0,.182);
      bulbs.push([mid,y,0,.182]);
    }
    else {
      const tone=palette[i%palette.length];
      b.box(tone,mid,sag(mid)-.238,0,step*.79,.50,.023,.12,0,.19*mid/w);
      b.box(saffron,mid,sag(mid)-.38,.018,step*.80,.024,.027,.12,0,.19*mid/w);
    }
  }
  return {row:b.mesh('灯彩',mat),bulbs};
}

function yard(mat,print) {
  const root=new T.Group(),b=clay();
  for(const s of [-1,1]) {
    b.box(0xc2a980,3.28*s,.61,0,3.69,2.71,.32);
    b.box(0x85694a,3.28*s,.41,.185,3.72,.16,.16);
    b.box(slate,3.28*s,2.04,0,3.72,.17,.57);
    b.box(cedar,s*1.415,1.16,.1,.22,3.45,.38);
    lantern(b,s*1.762,2.155,.71,.23);
    b.box(0x902f1d,s*.663,1.15,.1,1.303,3,.18);
    b.box(0xe74816,s*1.209,1.37,.226,.159,2.49,.023);
    b.egg(amber,s*.169,1.33,.25,.068,.069,.077);
    b.box(cedar,s*4.75,1.2,.06,.15,3.73,.15);
    const textile=paintedPlane(makeCloth(print),1.44,1.75);
    textile.position.set(3.43*s,1.51,.289);
    textile.rotation.z=.043*s;
    root.add(textile);
  }
  b.box(cedar,0,2.579,.084,3.77,.434,.53);
  b.box(amber,0,2.732,.11,3.86,.052,.641);
  roof(b,1.96,2.91);
  root.add(b.mesh('晒花布的小院',mat));
  const plaque=paintedPlane(makeBoard('蓝印花布','#49201b','#ffca6d'),1.72,.459,true);
  plaque.position.set(0,2.53,.359);
  root.add(plaque);
  return root;
}

function fruitCrate(mat,id) {
  const b=clay();
  b.box(0xad5c28,0,.317,0,1.28,1.06,.686);
  for(const x of [-.57,0,.57])b.box(0xedb66a,x,.496,.347,.071,.78,.037);
  b.box(0xd8853f,0,.80,.015,1.40,.213,.77);
  for(let i=0;i<20;i++){
    const x=i%5*.226-.464,z=(i%4)*.156-.21;
    const y=.932+Math.sin(i*3)*.026;
    b.egg([0xea441a,0xe68423,0xe9ce49,0x83ab44][id],x,y,z,.119,.133,.113,6);
    b.egg(0x347031,x+.036,y+.121,z,.072,.022,.062,6);
    b.tube(cedar,[x,y+.09,z],[x-.02,y+.173,z],.014);
  }
  return b.mesh('赶集果摊',mat);
}

// A travelling fair is temporary scenery. Keep it outside the road and out of the map data.
function booth(mat,lights,crates,accent,fruit){
  const root=new T.Group(),b=clay();
  for(const s of [-1,1]){
    b.tube(cedar,[s*1.25,-.56,0],[s*1.25,2.45,0],.063);
    b.box(accent,s*1.30,1.23,-.15,.05,2.35,1.36);
    b.box(amber,s*1.28,1.23,.55,.041,2.35,.042);
    lantern(b,s*1.07,1.81,.83,.146);
    lights.push([root,s*1.07,1.81,.83,.146]);
    const basket=crates[s<0?fruit:3-fruit].clone();
    basket.position.set(.61*s,.034,.58);
    basket.scale.x=.86;
    root.add(basket);
  }
  b.box(cedar,0,1.19,-.79,2.58,2.51,.1);
  b.box(amber,0,1.81,-.724,2.52,.062,.074);
  b.box(accent,0,.407,.176,2.5,1.27,.506);
  for(let i=-4;i<=4;i++){
    const x=i*.33,tone=(i%2?0xffdf9d:accent);
    b.box(tone,x,2.385,.09,.334,.054,1.95,.226);
    b.box(tone,x,2.066,1.045,.334,.229,.061);
    b.box(amber,x,1.954,1.045,.334,.039,.071);
    b.tube(0xffc98c,[x,2.28,-.37],[x,2.13,-.37],.011);
    b.egg(i%3?0xffb521:0xe94812,x,2.036,-.37,.086,.138,.086);
  }
  b.box(amber,0,2.194,1.074,3.04,.073,.074);
  root.add(b.mesh('果子棚',mat));
  return root;
}

function paperKite(tone,mat) {
  const b=clay();
  const points=[[0,.71,0],[-.58,.08,.035],[0,-.88,0],[.58,.08,.035]];
  for(let j=0;j<4;j++){
    const a=points[j],c=points[(j+1)%4];
    const wing=new T.BufferGeometry().setFromPoints([new T.Vector3(...a),new T.Vector3(...c),new T.Vector3(0,0,.17)]);
    wing.computeVertexNormals();
    b.put(wing,j%2?tone:0xffc962,0,0,0);
    b.tube(0xffd87f,a,c,.016);
    b.tube(cedar,a,[0,0,.18],.01);
  }
  b.egg(0xffdda4,0,.025,.176,.21,.21,.035);
  b.egg(0xf44126,0,.025,.201,.127,.127,.02);
  let prev=points[2];
  for(let i=0;i<8;i++){
    const next=[.13*Math.sin(i*.73),-.98-i*.143,.123*i];
    b.tube(i%2?tone:amber,prev,next,.025);
    if(i%2)for(const s of [-1,1])
      b.tube(i===3?amber:tone,next,[next[0]+.14*s,next[1]-.061,next[2]],.017,.082,4);
    prev=next;
  }
  return b.mesh('纸鸢',mat);
}

function closingFair(set,end,r,mat,lights,crates){
  for(const s of [-1,1]){
    set(booth(mat,lights,crates,s<0?jade:red,0),end,s*1.56,-s*.089,10.08);
    for(let j=0;j<3;j++)
      set(booth(mat,lights,crates,j===1?jade:red,j),end,s*(r+1.47),-s*1.16,4.48-j*3.52);
  }
  const paper=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const kites=[0xff5929,0x25a9ae,0xf25614,0x3994bb].map((tone,i)=>{
    const group=new T.Group();
    const kite=paperKite(tone,paper);
    group.add(kite);
    set(group,end,[-2.68,2.59,-.69,1.41][i],0,6.9+3.25*i);
    kite.scale.setScalar(.78+.19*(i%3));
    return kite;
  });
  return (m,time)=>{
    if(end-m>156)return;
    const rise=T.MathUtils.smoothstep(m,end-26,end);
    for(const [i,k] of kites.entries()){
      const beat=time*.93+i*2.41;
      k.rotation.set(.20+.17*Math.sin(beat),.25*Math.sin(beat),.31*Math.cos(beat));
      k.position.set(.43*Math.sin(beat*.72),6.42+i*1.16+rise*1.67+.247*Math.cos(beat),.2*Math.cos(beat));
    }
  };
}

export function festival(scene,path,ground,groundAt,stalls,print,lit) {
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const objects=[],people=[],lights=[];
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lit=lit;
    shader.fragmentShader='uniform float lit;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
        float fire=smoothstep(.82,.87,vColor.r)*step(vColor.g,.034)*step(vColor.b,.036);
        totalEmissiveRadiance+=lit*(vec3(.89,.052,.007)*fire+vColor.rgb*.133);
      `);
  };
  function set(object,m,across=0,turn=0,shift=0) {
    const {x,z,heading}=path.locate(m);
    const dx=Math.sin(heading),dz=Math.cos(heading);
    const px=x-across*dz+dx*shift,pz=z+across*dx+dz*shift;
    object.position.set(px,groundAt(px,pz),pz);
    object.rotation.y=heading+Math.PI+turn;
    scene.add(object);
    objects.push({object,m});
  }
  function local(role,m,across,angle,shift) {
    const npc=villager(scene,role,0,0,1.686);
    set(npc.body,m,across,angle,shift);
    npc.play('emote-yes');
    people.push({npc,m});
    return npc;
  }
  set(arch('西李庄村',ground.radiusAt(13)+.97,mat,lights),13);
  set(arch('口头集',ground.radiusAt(path.length)+1.09,mat,lights),path.length,0,0,7.6);
  const palette=[red,saffron,0x166692,0xe96225,jade];
  const banners=new Map();
  const crates=[0,1,2,3].map(i=>fruitCrate(mat,i));
  let courtyard;
  for(const at of [31,61,89,145,463,507,837,2416,2662,2703,4522,4863,5090,5120,5165,5198,5237,5266,5304]){
    const w=ground.radiusAt(at)+.86;
    if(!banners.has(w))banners.set(w,lanternString(w,mat,palette));
    const {row,bulbs}=banners.get(w);
    const copy=row.clone();
    set(copy,at);
    for(const bulb of bulbs)lights.push([copy,...bulb]);
  }
  for(const [m,s] of [[18,-1],[68,1],[259,-1],[797,1],[2392,1],[2825,-1],[4680,1],[5133,-1]]) {
    const {x,z,heading}=path.locate(m);
    const across=s*(ground.radiusAt(m)+3.92);
    if(ground.free(x-Math.cos(heading)*across,z+Math.sin(heading)*across,2.12)){
      courtyard??=yard(mat,print);
      set(courtyard.clone(),m,across,-s*Math.PI/2);
    }
  }
  for(const [i,p] of stalls.entries()) {
    const where=path.locate(p.m);
    const side=(p.x-where.x)*Math.cos(where.heading)-(p.z-where.z)*Math.sin(where.heading)>0?-1:1;
    const across=side*(ground.radiusAt(p.m)+1.05);
    set(crates[i%4].clone(),p.m,across,-side*Math.PI/2);
    if(i%2===1)local(i%3?'vendor':'man',p.m+1.09,across,.4*-side);
  }
  local('lan',9,-ground.radiusAt(9)-.32,.33);
  local('shun',54,ground.radiusAt(54)+.39,-.5);
  local('qing',409,ground.radiusAt(409)+.5,-.37);
  local('singer',4981,-ground.radiusAt(4981)-.34,.59);
  local('man',path.length-6,ground.radiusAt(path.length)+.47,-.43);
  local('shun',path.length,-1.61,.07,10.01);
  local('lan',path.length,1.56,-.12,10.03);
  local('vendor',path.length,-ground.radiusAt(path.length)-1.55,1.23,1.13);
  local('qing',path.length,ground.radiusAt(path.length)+1.45,-1.06,4.45);
  local('singer',path.length,-ground.radiusAt(path.length)-.11,.65,2.67);
  const fly=closingFair(set,path.length,ground.radiusAt(path.length),mat,lights,crates);
  const lamps=lampRow(scene,lights,lit);
  let last=0;
  return (m,time,bearing)=>{
    lamps.visible=lit.value>.001;
    fly(m,time);
    const dt=Math.min(.12,Math.max(0,time-last));last=time;
    for(const {object,m:where} of objects)object.visible=Math.abs(m-where)<156;
    for(const {npc,m:where} of people){
      npc.body.visible=Math.abs(m-where)<68;
      if(npc.body.visible)npc.update(dt,bearing+Math.PI,0,Math.abs(m-where)<28);
    }
  };
}
