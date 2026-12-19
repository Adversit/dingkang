import {clamp,pan,magnify} from './geo-camera.mjs';

// In a pinch the midpoint drags the map while radius and angle control the lens.
function gesture(points){
  const [a,b]=points.values();
  if(!b)return {x:a.clientX,y:a.clientY,spin:a.button===2||a.buttons===2};
  const dx=b.clientX-a.clientX,dy=b.clientY-a.clientY;
  return {
    x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
    angle:Math.atan2(dy,dx),distance:Math.max(10,Math.hypot(dx,dy)),
  };
}

export function bindTravel(stage,change,play,pick,signal){
  let tap;
  const points=new Map();
  function zoom(delta,x,y){
    change((v,flat)=>magnify(v,delta,flat,x-v.width/2,y-v.height/2));
  }
  stage.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    const dy=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?stage.clientHeight:1);
    zoom(Math.exp(clamp(dy*.00155,-1,1)),e.clientX,e.clientY);
  },{signal,passive:false});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.button!==2||points.size>=2)return;
    tap=points.size===0&&e.button===0?e:null;
    stage.focus({preventScroll:true});
    stage.setPointerCapture(e.pointerId);
    points.set(e.pointerId,e);
  },{signal});
  stage.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return;
    if(tap){
      if(Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)return;
      tap=null;
    }
    const from=gesture(points);
    points.set(e.pointerId,e);
    const to=gesture(points);
    change((v,flat)=>{
      const dx=to.x-from.x,dy=to.y-from.y;
      if(from.spin&&!flat){
        v.yaw-=dx*.008;
        v.tilt=clamp(v.tilt+dy*.005,.39,1.47);
      } else {
        pan(v,dx,dy,flat);
        if(to.distance){
          magnify(v,from.distance/to.distance,flat,to.x-v.width/2,to.y-v.height/2);
          if(!flat)v.yaw+=to.angle-from.angle;
        }
      }
    });
  },{signal});
  stage.addEventListener('pointerup',e=>{
    if(points.has(e.pointerId)&&tap&&tap.pointerId===e.pointerId&&e.timeStamp-tap.timeStamp<500&&
        Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)
      pick(e.clientX,e.clientY,e.pointerType==='touch'?18:10);
    tap=null;
  },{signal});
  for(const type of ['lostpointercapture','pointerup','pointercancel'])
    stage.addEventListener(type,e=>points.delete(e.pointerId),{signal});
  window.addEventListener('blur',()=>points.clear(),{signal});
  stage.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const dx=Number(['ArrowRight','KeyD'].includes(e.code))-Number(['ArrowLeft','KeyA'].includes(e.code));
    const dy=Number(['ArrowDown','KeyS'].includes(e.code))-Number(['ArrowUp','KeyW'].includes(e.code));
    if(dx||dy)change((v,flat)=>pan(v,-dx*48,-dy*48,flat));
    else if(e.code==='KeyQ'||e.code==='KeyE'){
      change((v,flat)=>{if(!flat)v.yaw+=e.code==='KeyQ'?-.15:.15;});
    }else if(['+','=','-'].includes(e.key))change((v,flat)=>magnify(v,e.key==='-'?1.36:1/1.36,flat));
    else if(e.code==='Space'){if(!e.repeat)play();}
    else return;
    e.preventDefault();
  },{signal});
}
