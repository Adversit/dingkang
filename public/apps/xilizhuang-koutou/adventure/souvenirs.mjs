import * as T from 'three';
import {clamp,TAU,random} from './forms.mjs';
import {relics,altitude,stage} from './land.mjs';
import {goalFor} from './story.mjs';
import {distance} from './trail.mjs';

function lostItems(scene,kit){
  const {shape:s,beam}=kit;
  const whistle=kit.joint(scene,0,0,0,()=>{
    s('sphere',0xb84921,0,0,0,.52,.336,.381,-.4);
    s('jar',0xf59325,.254,.093,0,.127,.284,.131,0,0,-1.256);
    s('pip',0x69341f,.057,.04,.166,.128,.185,.05);
    s('pip',0xffcb58,-.15,.043,.143,.062);
    beam(0x227363,[-.134,.133,0],[-.344,.25,0],.062);
    beam(0xfacc66,[-.1,.142,0],[-.228,.344,0],.071);
  });
  const block=kit.joint(scene,0,0,0,()=>{
    s('cushion',0xb7612c,0,0,0,.648,.627,.152);
    s('cushion',0x17497c,0,0,.055,.576,.553,.091);
    for(let i=0;i<5;i++){
      const a=TAU*i/5;s('sphere',0xffebbc,Math.cos(a)*.17,Math.sin(a)*.17,.11,.192,.119,.041,0,0,a);
    }
    s('pip',0xe2b75a,0,0,.132,.151,.151,.071);
  });
  const lamp=kit.joint(scene,0,0,0,()=>{
    s('rod',0xffb021,0,0,0,.45,.46,.46);
    for(const y of [-.25,.25])s('rod',0x80211b,0,y,0,.53,.091,.515);
    s('ring',0xd58616,0,.381,0,.269,.269,.262);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      s('box',0xb11921,Math.cos(a)*.228,0,Math.sin(a)*.228,.037,.456,.037);
    }
  });
  return [whistle,block,lamp];
}
function festival(){
  const shape=new T.LatheGeometry([
    [0,-.224],[.086,-.226],[.092,-.196],[.151,-.187],[.152,-.16],[.171,-.137],
    [.192,.034],[.174,.142],[.146,.173],[.142,.203],[.088,.221],[0,.221],
  ].map(([x,y])=>new T.Vector2(x,y)),8);
  const bands=[0xffd362,0xffbe26,0x9e1c19,0xffb72a,0xff5f23,0xffe761,0xff9344,0xf33114,0xfead25,0xaa2525,0x70231d,0xfa8523];
  const points=shape.attributes.position;
  const colors=new T.Float32BufferAttribute(new Float32Array(points.count*3),3);
  for(let i=0;i<points.count;i++){
    const c=new T.Color(bands[i%bands.length]).multiplyScalar(Math.floor(i/bands.length)%2?.79:1);
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  shape.setAttribute('color',colors);
  const lanterns=new T.InstancedMesh(shape,new T.MeshBasicMaterial({vertexColors:true}),56);
  const paper=document.createElement('canvas');paper.width=paper.height=64;
  const c=paper.getContext('2d'),gradient=c.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,173,74,.92)');
  gradient.addColorStop(.33,'rgba(251,124,12,.41)');
  gradient.addColorStop(1,'rgba(244,108,11,0)');
  c.fillStyle=gradient;
  c.fillRect(0,0,64,64);
  const gloss=new T.CanvasTexture(paper);
  gloss.colorSpace=T.SRGBColorSpace;
  const shimmer=new T.InstancedMesh(new T.PlaneGeometry(1.26,1.26),new T.MeshBasicMaterial({
    map:gloss,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  }),lanterns.count);
  return {lanterns,shimmer};
}

export function effects(scene,kit,p){
  const rnd=random(250520),dummy=new T.Object3D();
  const gold=new T.MeshBasicMaterial({color:0xffc83b});
  const pearl=new T.MeshBasicMaterial({color:0xfffcdf});
  const beacon=new T.Group();
  const gem=new T.Mesh(new T.OctahedronGeometry(.174),gold);
  const signal=new T.Mesh(new T.TorusGeometry(.233,.024,7,6),pearl);
  signal.rotation.z=Math.PI/2;
  beacon.add(gem,signal);scene.add(beacon);
  const bits=lostItems(scene,kit);
  const pulse=new T.Mesh(new T.RingGeometry(.943,1,48),new T.MeshBasicMaterial({
    color:0xffdd67,transparent:true,depthWrite:false,side:T.DoubleSide,
  }));
  pulse.rotation.x=-Math.PI/2;scene.add(pulse);
  const trail=new T.InstancedMesh(new T.OctahedronGeometry(.083),pearl,28);
  trail.frustumCulled=false;scene.add(trail);
  const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),92);
  leaves.frustumCulled=false;
  scene.add(leaves);
  const leafColors=[0xfda91c,0xffd737,0xe8721e,0xb7b933,0xfff498];
  const sparks=Array.from({length:leaves.count},(_,i)=>{
    leaves.setColorAt(i,new T.Color(leafColors[i%leafColors.length]));
    return [rnd()*34,rnd()*38,rnd()*7,rnd()*6.28,.033+rnd()*.054];
  });
  const {lanterns:ascent,shimmer}=festival();
  const flare=new T.InstancedMesh(new T.OctahedronGeometry(.098),new T.MeshBasicMaterial(),192);
  const fire=[0xffe679,0xffefba,0x6dfff5,0x71ffec];
  for(let i=0;i<flare.count;i++)flare.setColorAt(i,new T.Color(fire[Math.floor(i/48)]));
  ascent.frustumCulled=shimmer.frustumCulled=flare.frustumCulled=false;
  scene.add(ascent,shimmer,flare);

  function path(nodes,time){
    trail.visible=nodes.length>0;
    if(!trail.visible)return;
    let last=p,index=0,step=.26+.53*(time*2%1);
    for(const end of nodes){
      const d=distance(last,end);
      for(;step<d&&index<28;step+=.53){
        const x=last.x+(end.x-last.x)*step/d,z=last.z+(end.z-last.z)*step/d;
        dummy.position.set(x,altitude(x,z)+.119,z);
        dummy.rotation.set(0,time*2,0);
        dummy.scale.set(.89,.65,.89);
        dummy.updateMatrix();trail.setMatrixAt(index++,dummy.matrix);
      }
      if(index>=28)break;
      step-=d;
      last=end;
    }
    trail.count=index;trail.instanceMatrix.needsUpdate=true;
  }
  function confetti(time,choice,camera){
    for(let i=0;i<ascent.count;i++){
      const a=i*5.258,period=(time*.084+i*.237)%1;
      const side=i%2===0?1:-1;
      const span=1.998+Math.abs(Math.sin(a))*9.27;
      dummy.position.set(side*(span+Math.sin(time+a)*.631),1.71+period*10,-65.01+Math.cos(a)*2.94);
      const scale=Math.sin(Math.PI*period)**.31;
      dummy.scale.setScalar(scale);
      dummy.rotation.set(.17*Math.cos(time+a),time*.34,.132*Math.sin(a+time));
      dummy.updateMatrix();ascent.setMatrixAt(i,dummy.matrix);
      dummy.quaternion.copy(camera.quaternion);
      dummy.updateMatrix();shimmer.setMatrixAt(i,dummy.matrix);
    }
    ascent.instanceMatrix.needsUpdate=shimmer.instanceMatrix.needsUpdate=true;
    if(!flare.visible)return;
    const drums=choice===1;
    for(let i=0;i<flare.count;i++){
      const group=Math.floor(i/48),a=i*TAU/48,scale=i%2===0?1:.686;
      const t=(time*(drums?.661:.41)+group*.294)%1;
      const sign=group%2===0?1:-1;
      const r=(1-(1-t)**3)*scale;
      let amount;
      if(drums){
        // Rising sparks in time with the woodblock.
        dummy.position.set(sign*(group>1?3.01:1.52)+r*Math.cos(a)*.81,
          1.91+(5.07+1.37*Math.sin(a))*t-4.464*t*t,-68.25+r*Math.cos(3*a));
        dummy.rotation.set(0,0,Math.PI/2-.681*Math.cos(a));
        amount=1.24*Math.sin(t*Math.PI)**.65;
      }else{
        // Two pairs of blooming rosettes above the singers.
        const radius=r*(1.008+.43*Math.sin(a*5));
        dummy.position.set(sign*(group>1?2.893:.918)+radius*Math.cos(a),
          (group>1?4.41:4.18)+radius*Math.sin(a)-t*t*.179,-69.96+Math.sin(a*3)*.227);
        dummy.rotation.set(0,0,a);
        amount=(1-t)*1.32;
      }
      dummy.scale.set(amount,amount*.328,amount*.476);
      dummy.updateMatrix();flare.setMatrixAt(i,dummy.matrix);
    }
    flare.instanceMatrix.needsUpdate=true;
  }
  function update({quiet,time,route,ring,performance,sceneTime,choice,treasure},camera){
    const dt=quiet?0:time;
    const stop=treasure??goalFor(p);
    const height=stop.id==='dyer'?2.29:stop.id==='stage'?2.68:2.06;
    const x=stop.id==='dyer'?-2.1:stop.x,z=stop.id==='dyer'?-2.26:stop.z;
    const near=distance(p,stop);
    beacon.visible=near<29&&!performance&&(!!treasure||p.phase!==4)&&near>stop.range*.81;
    beacon.position.set(x,altitude(x,z)+height+Math.sin(dt*3)*.096,z);
    beacon.quaternion.copy(camera.quaternion);
    beacon.scale.setScalar(clamp(near/12,1,1.5));
    gem.rotation.y=dt*2;
    for(const [i,obj] of bits.entries()){
      const item=relics[i];
      obj.visible=!(p.finds&(1<<i))&&distance(item,p)<28;
      const rise=clamp((1.085-distance(item,p))*1.67);
      obj.position.set(item.x,altitude(item.x,item.z)+.907+rise*1.31+Math.sin(dt*2.95+i)*.144,item.z);
      obj.rotation.y=dt*1.26+i;
      obj.scale.setScalar(1+Math.max(0,1-ring)*.67);
    }
    pulse.visible=ring<1;
    if(pulse.visible){
      pulse.position.set(p.x,altitude(p.x,p.z)+.08,p.z);
      pulse.scale.setScalar(quiet?1.39:.52+ring*4.67);
      pulse.material.opacity=1-ring*ring;
    }
    path(route,dt);
    leaves.visible=!quiet;
    if(!quiet){
      for(let i=0;i<sparks.length;i++){
        const [x,z,t,a,w]=sparks[i];
        const u=((x+time*.374-p.x+102)%34)-17+p.x,v=((z-p.z+114)%38)-19+p.z;
        dummy.position.set(u+Math.sin(a+time)*.357,altitude(u,v)+7-(time*.69+t)%7,v);
        dummy.scale.set(w,w*.244,w*.629);
        dummy.rotation.set(a+time*2,-time+z,a+time*.6);
        dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate=true;
    }
    const town=distance(stage,p)<32;
    ascent.visible=shimmer.visible=p.phase===4&&town;
    flare.visible=performance&&!quiet&&town;
    if(ascent.visible)confetti(quiet?1:sceneTime,choice,camera);
  }
  return {beacon,bits,update};
}

// Close-up at the orchard. Project the same five positions into the HUD's
// accessible hit area so fruit and controls stay aligned after a rotation.
export function closeBranch(camera,kit,fruit){
  const group=new T.Group();
  camera.add(group);
  const {shape:s,beam}=kit;
  const twig=kit.joint(group,0,0,0,()=>{
    beam(0x442a23,[-.9,.611,-.056],[-.114,.434,-.026],.091);
    beam(0x733925,[-.193,.445,-.026],[.793,.511,-.143],.066);
    for(let i=0;i<fruit.length;i++){
      const node=fruit[i],x=node.x-.5,y=.5-node.y;
      const side=i%2?-1:1;
      beam(0x65401a,[x*.833,.46,-.067],[x+side*.047,y+.134,-.064],.022);
      beam(0x65401a,[x+side*.047,y+.134,-.064],[x,y+.068,0],.011);
      for(const sign of [-1,1]){
        s('cloud',sign===side?0x547429:0x89b437,x+sign*.063,y+.148,0,.196,.068,.094,.11,.15,.46*sign);
        beam(0xc2c755,[x,y+.124,.025],[x+sign*.126,y+.18,.046],.006);
      }
    }
  });
  twig.receiveShadow=false;
  const clusters=fruit.map(({x,y,ripe})=>{
    const b=kit.joint(group,x-.5,.5-y,0,()=>{
      s('face',ripe?0xc0131d:0x75be31,0,0,0,.155,.198,.159);
      s('pip',ripe?0xffb986:0xf2ffb7,-.032,.035,.068,.027,.051,.009,.16,-.336,-.32);
      s('pip',ripe?0xff8c3b:0xffe946,.024,-.065,.047,.053,.021,.053);
      s('rod',0x65431c,0,.113,0,.012,.04,.012);
    });
    b.receiveShadow=false;
    return b;
  });
  return (crop,time,width,height)=>{
    group.visible=!!crop;
    if(!crop)return;
    const {box,picked}=crop;
    const distance=2;
    const units=distance*2*Math.tan(camera.fov*Math.PI/360)/height;
    group.scale.setScalar(units*box.width);
    group.position.set((box.x+box.width/2-width/2)*units,(height/2-box.y-box.height/2)*units,-distance);
    for(const [i,b] of clusters.entries()){
      b.visible=!(picked&(1<<i));
      b.rotation.z=Math.sin(i*6+time*3)*.103;
    }
  };
}
