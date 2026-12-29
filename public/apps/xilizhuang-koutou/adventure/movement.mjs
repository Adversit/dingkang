import {clamp,ease,turn} from './forms.mjs';
import {canStand,river} from './land.mjs';
import {screenMotion,move,advanceAlong,track,stopBefore} from './trail.mjs';

const directions=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','KeyQ','KeyE']);
const keyDrive=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowRight','ArrowLeft','ArrowUp','ArrowDown']);

export function steer(root,p,callbacks){
  const canvas=root.querySelector('canvas'),joystick=root.querySelector('.bell-stick');
  const control={yaw:p.yaw,pitch:.24,zoom:1,moved:false};
  let joyX=0,joyY=0,stickId=null;
  const keys=new Set(),fingers=new Map();
  let route=[],destination,arrival,manualLook=false,walking=false,steps=0,air=0;
  function cancelPath(){
    route=[];destination=arrival=undefined;
  }
  function look(dx,dy){
    arrival=undefined;
    manualLook=true;
    control.moved=true;
    control.yaw-=dx/Math.max(330,Math.min(1000,canvas.clientWidth))*3.87;
    control.pitch=clamp(control.pitch+dy/Math.max(canvas.clientHeight,400)*1.32,.105,1.04);
    callbacks.wake();
  }
  function zoom(scale){
    control.zoom=clamp(control.zoom*scale,.72,1.69);
    control.moved=true;callbacks.wake();
  }
  function recenter(){
    arrival=undefined;
    control.yaw=p.yaw;
    control.moved=true;
    control.pitch=.24;control.zoom=1;
    manualLook=false;
    callbacks.wake();
  }
  function moveTo(goal){
    cancelPath();
    if(!canStand(goal.x,goal.z,p.phase)){
      const ahead=goal.z<=river.z+river.depth*.5+.35&&p.phase<3;
      callbacks.notice(ahead?'先去桥头修好枣木桥':'这里走不过去，试试点路面');
      return false;
    }
    route=track(p,goal,p.phase);
    if(!route.length){
      callbacks.notice('换个方向，点脚下的路再走');
      return false;
    }
    destination=goal;
    if(goal.clue){
      stopBefore(p,route,1.42);
      const last=route.at(-1)??p;
      destination={...goal,heading:Math.atan2(goal.x-last.x,last.z-goal.z)};
    }
    manualLook=false;
    control.moved=true;
    callbacks.wake();
    return true;
  }
  function jump(){
    if(air||!callbacks.active())return;
    air=.64;control.moved=true;
    callbacks.effect('hop');
    callbacks.wake();
  }
  function steerStick(e){
    const box=joystick.getBoundingClientRect(),r=box.width/2;
    const x=(e.clientX-box.left-r)/(r*.68),y=(e.clientY-box.top-r)/(r*.68);
    const size=Math.max(1,Math.hypot(x,y));
    joyX=x/size;joyY=-y/size;
    joystick.style.setProperty('--dx',(joyX*r*.64)+'px');
    joystick.style.setProperty('--dy',(-joyY*r*.64)+'px');
    callbacks.wake();
  }
  function letGo(){
    stickId=null;
    joyX=joyY=0;
    joystick.removeAttribute('data-hold');
    joystick.style.removeProperty('--dx');joystick.style.removeProperty('--dy');
  }
  joystick.addEventListener('pointerdown',e=>{
    if(e.button!==0||!callbacks.active()||stickId!==null)return;
    e.preventDefault();
    cancelPath();
    control.moved=true;stickId=e.pointerId;
    joystick.setPointerCapture(stickId);joystick.dataset.hold='';
    steerStick(e);
  });
  joystick.addEventListener('pointermove',e=>{
    if(stickId===e.pointerId)steerStick(e);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    joystick.addEventListener(event,e=>{if(stickId===e.pointerId)letGo();});
  }
  let tap=false;
  canvas.addEventListener('pointerdown',e=>{
    tap=false;
    if(e.button!==0||!callbacks.active()||fingers.size>1)return;
    canvas.focus({preventScroll:true});
    if(fingers.size)for(const touch of fingers.values())touch.moving=true;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,moving:fingers.size>0});
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const a=fingers.get(e.pointerId);
    if(!a)return;
    const dx=e.clientX-a.x,dy=e.clientY-a.y;
    if(fingers.size===2){
      const b=[...fingers.values()].find(f=>f!==a);
      zoom(Math.max(20,distance2(a.x,a.y,b))/Math.max(20,distance2(e.clientX,e.clientY,b)));
    }else{
      if(!a.moving&&Math.hypot(dx,dy)<6)return;
      look(dx,dy);
    }
    a.moving=true;a.x=e.clientX;a.y=e.clientY;
  });
  function distance2(x,y,point){return Math.hypot(x-point.x,y-point.y);}
  canvas.addEventListener('pointerup',e=>{
    const a=fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    tap=Boolean(a&&!a.moving);
  });
  // A touch click can hit a newly opened dialog if the scene changes on pointerup.
  canvas.addEventListener('click',e=>{
    if(!tap||!callbacks.active())return;
    tap=false;
    const box=canvas.getBoundingClientRect();
    callbacks.pick((e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height);
  });
  for(const event of ['pointercancel','lostpointercapture']){
    canvas.addEventListener(event,e=>fingers.delete(e.pointerId));
  }
  canvas.addEventListener('wheel',e=>{
    if(!callbacks.active()||e.ctrlKey)return;
    e.preventDefault();
    zoom(Math.exp(.001*e.deltaY));
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(!callbacks.active()||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const k=e.code;
    if(directions.has(k)){
      if(keyDrive.has(k))cancelPath();
      keys.add(k);control.moved=true;callbacks.wake();
    }else if(k==='Space'&&!e.target.closest?.('button,a')){
      if(!e.repeat)jump();
    }else if(k==='KeyF'){
      if(!e.repeat)callbacks.interact();
    }else if(k==='KeyR')recenter();
    else if(k==='Escape'||k==='KeyM'){
      if(!e.repeat)callbacks.menu();
    }else return;
    e.preventDefault();
  },{signal:callbacks.signal});
  document.addEventListener('keyup',e=>keys.delete(e.code),{signal:callbacks.signal});
  function stop(){
    keys.clear();fingers.clear();tap=false;letGo();
    cancelPath();air=0;
  }
  function tick(dt,quiet){
    const held=(a,b)=>Number(keys.has(a)||keys.has(b));
    const side=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
    const orbit=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
    if(orbit){
      arrival=undefined;
      control.yaw+=orbit*dt*2.5;
      manualLook=true;
    }
    const startX=p.x,startZ=p.z;
    let face;
    if(route.length){
      if(p.phase!==3||callbacks.ready())advanceAlong(p,route,dt*4.96);
      if(!manualLook&&route.length<2&&destination.heading!==undefined&&
         Math.hypot(p.x-destination.x,p.z-destination.z)<4.6)arrival=destination;
      if(!route.length){
        const target=destination;
        if(!manualLook)face=target.heading;
        destination=undefined;
        callbacks.arrive(target);
      }
    }else{
      const dx=joyX+side,dz=joyY+forward;
      if(Math.hypot(dx,dz)>.112){
        const dir=screenMotion(dx,dz,control.yaw);
        const speed=held('ShiftLeft','ShiftRight')?6.62:4.21;
        if(callbacks.ready()||p.phase!==3)move(p,dir.x*dt*speed,dir.z*dt*speed);
      }
    }
    if(arrival){
      const delta=turn(control.yaw,arrival.heading);
      const pitch=arrival.id==='planks'?.365:arrival.id==='stage'?.181:.265;
      const zoom=arrival.id==='dyer'?1:1.14;
      const blend=quiet?1:ease(6.2,dt);
      control.yaw+=delta*blend;
      control.pitch+=(pitch-control.pitch)*blend;
      control.zoom+=(zoom-control.zoom)*blend;
      if(!route.length&&Math.abs(delta)+Math.abs(zoom-control.zoom)+Math.abs(pitch-control.pitch)<.009)arrival=undefined;
    }
    const length=Math.hypot(p.x-startX,p.z-startZ);
    if(length>1e-6){
      p.yaw=face??Math.atan2(p.x-startX,startZ-p.z);
      if(route.length&&!manualLook&&!arrival){
        control.yaw+=turn(control.yaw,p.yaw)*(quiet?1:ease(3.36,dt));
      }
      steps+=length;
      if(steps>.906&&!air){
        steps%=.906;
        callbacks.effect('step');
      }
      callbacks.change();
      walking=true;
    }else if(walking){
      walking=false;
      callbacks.flush();
    }
    if(air){
      air=Math.max(0,air-dt);
      if(!air)callbacks.effect('land');
    }
    return {speed:dt?length/dt:0,jump:air*(.64-air)*7.84,route,control};
  }
  return {control,moveTo,cancelPath,stop,jump,recenter,tick,
    get routing(){return route.length>0;},
    get busy(){return !!(air||keys.size||stickId!==null||route.length||arrival||walking);},
  };
}
