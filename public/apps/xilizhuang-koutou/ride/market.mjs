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

function lanternString(w,mat,palette,lights) {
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
  const row=b.mesh('灯彩',mat);
  for(const bulb of bulbs)lights.push([row,...bulb]);
  return row;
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

export function festival(scene,path,ground,groundAt,stalls,print,lit) {
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const objects=[],people=[],lights=[];
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lit=lit;
    shader.fragmentShader='uniform float lit;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
        float fire=smoothstep(.61,.84,vColor.r)*step(vColor.g,.062)*step(vColor.b,.036);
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
  function local(role,m,across,angle) {
    const npc=villager(scene,role,0,0,1.686);
    set(npc.body,m,across,angle);
    npc.play('emote-yes');
    people.push({npc,m});
    return npc;
  }
  set(arch('西李庄村',ground.radiusAt(13)+.97,mat,lights),13);
  set(arch('口头集',ground.radiusAt(path.length)+1.09,mat,lights),path.length,0,0,7.6);
  const palette=[red,saffron,0x166692,0xe96225,jade];
  for(const at of [31,61,89,145,463,507,837,2416,2662,2703,4522,4863,5090,5120,5165,5198,5237,5266,5304]){
    set(lanternString(ground.radiusAt(at)+.86,mat,palette,lights),at);
  }
  for(const [m,s] of [[18,-1],[68,1],[259,-1],[797,1],[2392,1],[2825,-1],[4680,1],[5133,-1]]) {
    const {x,z,heading}=path.locate(m);
    const across=s*(ground.radiusAt(m)+3.92);
    if(ground.free(x-Math.cos(heading)*across,z+Math.sin(heading)*across,2.12))
      set(yard(mat,print),m,across,-s*Math.PI/2);
  }
  for(const [i,p] of stalls.entries()) {
    const where=path.locate(p.m);
    const side=(p.x-where.x)*Math.cos(where.heading)-(p.z-where.z)*Math.sin(where.heading)>0?-1:1;
    const across=side*(ground.radiusAt(p.m)+1.05);
    set(fruitCrate(mat,i%4),p.m,across,-side*Math.PI/2);
    if(i%2===1)local(i%3?'vendor':'man',p.m+1.09,across,.4*-side);
  }
  local('lan',9,-ground.radiusAt(9)-.32,.33);
  local('shun',54,ground.radiusAt(54)+.39,-.5);
  local('qing',409,ground.radiusAt(409)+.5,-.37);
  local('singer',4981,-ground.radiusAt(4981)-.34,.59);
  local('man',path.length-6,ground.radiusAt(path.length)+.47,-.43);
  const lamps=lampRow(scene,lights,lit);
  let last=0;
  return (m,time,bearing)=>{
    lamps.visible=lit.value>.001;
    const dt=Math.min(.12,Math.max(0,time-last));last=time;
    for(const {object,m:where} of objects)object.visible=Math.abs(m-where)<156;
    for(const {npc,m:where} of people){
      npc.body.visible=Math.abs(m-where)<68;
      if(npc.body.visible)npc.update(dt,bearing+Math.PI,0,Math.abs(m-where)<28);
    }
  };
}
