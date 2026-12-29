import * as T from 'three';
import {actor,loadVillageModels} from '../fair/models.mjs';
import {unlocked} from './story.mjs';
import {turn,ease,clamp} from './forms.mjs';
import {traveller} from './actor.mjs';
import {altitude,canStand} from './land.mjs';
import {distance,segmentClear,track,advanceAlong} from './trail.mjs';

function shadows(scene){
  const texture=document.createElement('canvas');
  texture.width=texture.height=96;
  const c=texture.getContext('2d');
  const g=c.createRadialGradient(48,48,0,48,48,47);
  for(const [r,a] of [[0,.93],[.33,.81],[.71,.39],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,96,96);
  const map=new T.CanvasTexture(texture);
  const plane=new T.PlaneGeometry(1,1);
  plane.rotateX(-Math.PI/2);
  function ellipse(w,h,opacity){
    const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({
      map,color:0x50291d,transparent:true,depthWrite:false,opacity,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    }));
    scene.add(mesh);
    mesh.scale.set(w,1,h);
    mesh.rotation.order='ZXY';
    return mesh;
  }
  return (width,length)=>{
    const contact=ellipse(width,length,.73),cast=ellipse(width*.76,length*1.95,.41);
    return (node,h=0)=>{
      const {x,y,z}=node.position;
      const a=(altitude(x,z-.2)-altitude(x,z+.2))/.4;
      const b=(altitude(x+.2,z)-altitude(x-.2,z))/.4;
      contact.visible=cast.visible=node.visible;
      contact.position.set(x,y-h+.035,z);
      contact.rotation.set(a,0,b);
      contact.material.opacity=.69-.44*clamp(h/.8);
      cast.position.set(x+.37*length,y-h+.028+(.37*b+.25*a)*length,z-.25*length);
      cast.rotation.set(a,-.98,b);
    };
  };
}

// Follow a short trail of the player's actual steps. Pets never take a straight
// shortcut across a closed bridge or through a house when the player turns.
function accompany(scene,models,id,p,shadow){
  const dog=id==='ShibaInu';
  const offset=dog?.92:-1.23;
  const start=dog||p.phase>=2?
    [0,Math.PI/2,-Math.PI/2,Math.PI].map(a=>({x:p.x+Math.cos(a+p.yaw)*offset,z:p.z+Math.sin(a+p.yaw)*offset}))
      .find(q=>canStand(q.x,q.z,p.phase)&&segmentClear(p,q,p.phase))??p:
    {x:-11.38,z:-23.41};
  const pet=actor(scene,models,id,start.x,start.z,dog?.736:1.48,dog?-2.15:.78);
  const body=pet.body;
  const trace=shadow(dog?1.08:1.71,dog?1.23:2.06);
  const trail=[];
  let following=dog||p.phase>=2;
  let lastPlace={x:p.x,z:p.z};
  let detour=[];
  const lead=dog?1.01:1.72;
  function update(dt,quiet,heading,moving){
    const pos=body.position;
    body.visible=distance(p,pos)<28;
    if(distance(p,lastPlace)>.23){
      trail.unshift({x:p.x,z:p.z});
      if(trail.length>17)trail.pop();
      lastPlace={x:p.x,z:p.z};
    }
    let speed=0;
    if(p.phase>=2)following=true;
    if(following){
      const other=moving?trail.find(s=>distance(p,s)>=lead)??p:p;
      const side=dog?.91:-1.13;
      const ideal={x:other.x+Math.cos(heading)*side,z:other.z+Math.sin(heading)*side};
      const goal=segmentClear(other,ideal,p.phase)?ideal:other;
      const length=distance(pos,goal);
      if(length>.13){
        const stride=Math.min(length,dt*Math.min(dog?6.5:5.94,length*3.18+.39));
        const wasX=pos.x,wasZ=pos.z;
        if(segmentClear(pos,goal,p.phase)){
          pos.x+=(goal.x-pos.x)*stride/length;
          pos.z+=(goal.z-pos.z)*stride/length;
          detour.length=0;
        }else{
          if(!detour.length||distance(goal,detour.at(-1))>1.2)detour=track(pos,goal,p.phase);
          advanceAlong(pos,detour,stride);
        }
        if(dt)speed=Math.hypot(pos.x-wasX,pos.z-wasZ)/dt;
        if(speed>.1)body.rotation.y+=turn(body.rotation.y,Math.atan2(pos.x-wasX,pos.z-wasZ))*ease(11,dt);
      }else{
        body.rotation.y+=turn(body.rotation.y,Math.atan2(p.x-pos.x,p.z-pos.z))*ease(2.8,dt);
      }
    }
    pos.y=altitude(pos.x,pos.z);
    trace(body);
    if(!body.visible)return;
    pet.play(!following?'eating':speed>.1?'walk':'idle');
    if(!quiet||speed>.1)pet.update(dt*(speed>.1?1.07+speed*.165:.88));
  }
  let offstage;
  function perform(x,beat,accent,quiet,dt){
    if(!offstage){
      offstage={pos:body.position.clone(),rot:body.rotation.clone()};
      body.visible=true;
    }
    const bob=quiet?0:Math.max(0,Math.sin(beat*(dog?2:1)+.28));
    const dance=quiet?0:Math.cos(beat);
    body.position.set(x,1.875+bob*(dog?.167:accent?.103:.043),dog?-67.692:-68.02);
    body.rotation.set((dog?.067:.108)*dance,dog?-.61:.582+.256*dance,(dog?.166:.062)*dance);
    pet.play(dog?'idle':'walk');
    if(!quiet)pet.update(dt*(accent?1.73:.96));
    trace(body,body.position.y-1.875);
  }
  function stepDown(){
    if(!offstage)return;
    body.position.copy(offstage.pos);
    body.rotation.copy(offstage.rot);
    offstage=null;
  }
  return {body,update,perform,stepDown};
}

export async function company(scene,kit,p){
  const shadow=shadows(scene);
  const hero=traveller(scene,kit),trace=shadow(1.11,.91);
  const dyer=traveller(scene,kit,'dyer'),singer=traveller(scene,kit,'singer');
  dyer.root.position.set(-2.1,0,-2.26);
  singer.root.position.set(.93,1.878,-67.57);
  const lanPrint=shadow(1.14,.95),stagePrint=shadow(1.13,.91);
  const models=await loadVillageModels(['ShibaInu','Donkey']);
  const pup=accompany(scene,models,'ShibaInu',p,shadow);
  const mule=accompany(scene,models,'Donkey',p,shadow);
  let onStage=false;
  function concert(frame){
    const {dt,quiet,sceneTime,choice}=frame;
    const beat=quiet?0:sceneTime*Math.PI*4,accent=choice===1;
    dyer.root.visible=false;lanPrint(dyer.root);
    hero.root.position.set(-.17,1.877+(quiet?0:Math.max(0,Math.sin(beat))*(accent?.143:.069)),-67.83);
    hero.pose({angle:Math.PI,time:sceneTime,dt:onStage?dt:0,quiet,lit:unlocked(p),
      wave:!accent||Math.cos(beat*.5)>0?1:0,shake:Math.sin(beat)});
    hero.root.rotation.y=-.17+.22*Math.sin(beat/2);
    trace(hero.root,hero.root.position.y-1.877);
    singer.root.visible=true;
    singer.root.position.set(1.41,1.877,-68.142);
    singer.pose({angle:Math.PI+.295,time:sceneTime,dt:onStage?dt:0,quiet,wave:1,shake:Math.cos(beat)*.74});
    stagePrint(singer.root);
    pup.perform(.684,beat,accent,quiet,dt);
    mule.perform(-1.432,beat,accent,quiet,dt);
    onStage=true;
  }
  function pose(frame){
    const {time,dt,jump,quiet,wave,speed}=frame;
    if(frame.performance)return concert(frame);
    if(onStage){
      onStage=false;
      pup.stepDown();mule.stepDown();
      singer.root.position.set(.93,1.878,-67.57);
      hero.root.rotation.y=Math.PI-p.yaw;
    }
    const y=altitude(p.x,p.z);
    hero.root.position.set(p.x,y+jump,p.z);
    hero.pose({angle:p.yaw,time,dt,speed,jump,wave,quiet,lit:unlocked(p),hasBell:p.phase>0,shake:frame.shake});
    trace(hero.root,jump);
    for(const npc of [dyer,singer]){
      const pos=npc.root.position,distanceToHero=distance(pos,p);
      const active=npc===dyer?p.phase===0:p.phase>=3;
      const angle=Math.PI-clamp(Math.atan2(p.x-pos.x,p.z-pos.z),-1.19,1.19);
      npc.root.visible=distanceToHero<27;
      if(npc.root.visible){
        const greeting=active&&distanceToHero<9&&distanceToHero>3.1&&time%5<2.16;
        npc.pose({angle,time,dt,quiet,wave:greeting?1:0});
      }
    }
    lanPrint(dyer.root);
    stagePrint(singer.root);
    pup.update(dt,quiet,frame.control.yaw,speed>.05);
    mule.update(dt,quiet,frame.control.yaw,speed>.05);
  }
  return {pose,hero,dyer,pup,mule,singer};
}
