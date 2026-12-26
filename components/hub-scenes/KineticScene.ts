import * as T from 'three';
import {computer, guideRail, toolModel} from '@/lib/hub/kinetic-models';
import {studioFinish} from '@/lib/hub/kinetic-surface';
import {deskTools, stationFrame, stationIndex, stationSlot, stationStep} from '@/lib/hub/kinetic-workstation';
import {OrbitSpin} from './kinetic-spin';

export type DeskControls = {
  setMotion(enabled:boolean):void;
  turn(direction:number):void;
  dispose():void;
};

export function mountKinetic(host:HTMLDivElement, motion:boolean, fail:()=>void):DeskControls {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context||context.isContextLost())throw new Error('WebGL 2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-6,6,5,-5,.1,42);
  camera.position.z=16;
  const spin=new OrbitSpin();
  const events=new AbortController();
  const options={signal:events.signal};
  const keys=[...host.querySelectorAll<HTMLButtonElement>('button[data-tool]')];
  const clock=host.querySelector<HTMLButtonElement>('.orbit-clock')!;
  const finish=studioFinish();
  const desk=computer(finish);
  const rail=guideRail(finish);
  scene.add(desk.rig,desk.floor,rail.assembly);
  const tools=deskTools.map(({id})=>{
    const model=toolModel(id,finish);
    scene.add(model.pivot);
    return model;
  });
  const resize=new ResizeObserver(measure);
  const intersection=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  });
  let visible=false, closed=false, frame=0, alarm=0, last=0, t=0, updated=-1;
  let layout=stationFrame(1,20);
  let target:number|null=null;
  let focused=-1, focusTime=0, lastSelection=-1;
  let aimX=0, aimY=0, x=0, y=0;
  let projected=NaN, intro=motion?1:0;
  let startX=0, startY=0, dragged=false;

  function measure() {
    const width=host.clientWidth, height=host.clientHeight;
    if(!width||!height)return;
    layout=stationFrame(width,height);
    projected=NaN;
    const {cx,cy,unit}=layout;
    camera.left=-cx/unit;
    camera.right=cx/unit;
    camera.top=cy/unit;
    camera.bottom=(cy-height)/unit;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(1_150_000/(width*height))));
    renderer.setSize(width,height,false);
    host.style.setProperty('--unit',unit+'px');
    host.style.setProperty('--center',cy+'px');
    sync();
  }

  function focus(index:number) {
    if(focused===index)return;
    focused=index;
    focusTime=t;
    schedule();
  }

  function pose() {
    const {unit,cx,cy}=layout;
    const clockTime=new Date();
    const minute=Math.floor(clockTime.getTime()/60000);
    if(updated!==minute||lastSelection!==focused){
      desk.update(clockTime,deskTools[focused]?.action);
      updated=minute;
    }
    desk.rig.rotation.set(.242+.056*y,-.307+.147*x+.033*Math.sin(t*.67)-.44*intro,-.029+.018*x);
    desk.rig.position.y=.06*Math.sin(t*1.22)-.21*intro;
    desk.light.scale.setScalar(1+.166*Math.sin(t*3.9));
    rail.move(t*.63+spin.angle);
    const turn=spin.angle;
    for(let index=0;index<tools.length;index++){
      const model=tools[index];
      const button=keys[index];
      const pos=stationSlot(turn+stationStep*(index-.5));
      const selected=index===focused;
      const lift=motion?model.focus:Number(selected);
      const drift=.048*Math.sin(t*1.68+index*2.53);
      model.pivot.position.set(pos.x,pos.y,pos.z);
      model.group.position.y=drift+.13*lift;
      model.group.scale.setScalar(pos.scale*(1+.098*lift));
      model.shadow.scale.setScalar(pos.scale*(1-.16*lift));
      model.animate(t,lift);
      model.group.rotation.y+=.114*Math.sin(t*.99+index+turn)+x*.079+.68*intro;
      if(projected!==turn){
        // Keep both touch and keyboard targets stationary during idle breathing.
        const left=cx+unit*pos.x, top=cy-unit*pos.y;
        const shift=pos.x*Math.max(0,pos.y-1.53)*.274*Math.min(31,unit);
        // The label under each object takes precedence over padding above its neighbour.
        button.style.zIndex=String(Math.round(30+pos.y*10));
        button.style.setProperty('--tag-shift',shift.toFixed(1)+'px');
        button.style.transform='translate3d('+left.toFixed(1)+'px,'+top.toFixed(1)+'px,0)';
      }
    }
    projected=turn;
    if(lastSelection!==focused){
      keys[lastSelection]?.removeAttribute('data-lit');
      keys[focused]?.setAttribute('data-lit','');
      lastSelection=focused;
    }
    renderer.render(scene,camera);
    if(!host.dataset.orbit)host.dataset.orbit='live';
  }

  function schedule() {
    if(!closed&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(draw);
  }

  function draw(now:number) {
    frame=0;
    if(closed||document.hidden||!visible)return;
    const active=spin.pointer!==null||target!==null||spin.speed!==0||t-focusTime<.4;
    const elapsed=now-last;
    if(last&&motion&&!active&&elapsed<30){schedule();return;}
    const dt=last?Math.min(.065,elapsed/1000):1/60;
    last=now;
    if(motion){
      t+=dt;
      intro=Math.max(0,intro-dt*1.15)*Math.exp(-dt*4.3);
      const ease=1-Math.exp(-12*dt);
      x+=(aimX-x)*ease;
      y+=(aimY-y)*ease;
      for(const [i,item] of tools.entries())item.focus+=(Number(i===focused)-item.focus)*ease;
      if(spin.pointer===null&&spin.speed){
        spin.advance(dt);
        focus(stationIndex(spin.angle));
        if(Math.abs(spin.speed)<1.41)snap();
      }
      if(target!==null){
        const diff=target-spin.angle;
        spin.angle+=diff*ease;
        if(Math.abs(diff)<.001){spin.angle=target;target=null;}
      }
    }
    pose();
    if(motion)schedule();
    else{
      window.clearTimeout(alarm);
      alarm=window.setTimeout(schedule,60010-Date.now()%60000);
    }
  }

  function settle(angle:number) {
    spin.cancel();
    if(motion)target=angle;
    else{spin.angle=angle;target=null;}
    focus(stationIndex(angle));
    schedule();
  }

  function snap() {
    settle(Math.round(spin.angle/stationStep)*stationStep);
  }

  function turn(direction:number) {
    const n=Math.round((target??spin.angle)/stationStep)+direction;
    settle(n*stationStep);
  }

  function cancel() {
    if(spin.pointer!==null||spin.speed)snap();
    delete host.dataset.dragging;
    aimX=aimY=0;
  }

  function sync() {
    window.clearTimeout(alarm);
    cancelAnimationFrame(frame);
    frame=last=0;
    if(!visible||document.hidden)cancel();
    else schedule();
  }

  host.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(!e.isPrimary){dragged=true;cancel();return;}
    startX=e.clientX;
    startY=e.clientY;
    dragged=false;
    target=null;
    spin.start(e.pointerId,startX,e.timeStamp);
  },options);
  host.addEventListener('pointermove',e=>{
    if(spin.pointer===e.pointerId){
      if(!dragged&&Math.hypot(e.clientX-startX,e.clientY-startY)<7)return;
      if(!dragged){
        dragged=true;
        host.setPointerCapture(e.pointerId);
        host.dataset.dragging='';
      }
      spin.move(e.pointerId,e.clientX,e.timeStamp,host.clientWidth);
      focus(stationIndex(spin.angle));
      schedule();
    }else if(e.pointerType==='mouse'&&spin.pointer===null&&target===null&&!spin.speed){
      const box=host.getBoundingClientRect();
      aimX=(e.clientX-box.left)/box.width*2-1;
      aimY=(e.clientY-box.top)/box.height*2-1;
      focus(keys.indexOf((e.target as Element).closest('button')!));
    }
  },options);
  host.addEventListener('pointerup',e=>{
    if(e.pointerId!==spin.pointer)return;
    spin.end(e.pointerId,e.timeStamp);
    delete host.dataset.dragging;
    if(dragged&&(!motion||!spin.speed))snap();
  },options);
  host.addEventListener('pointerleave',()=>{
    aimX=aimY=0;
    if(spin.pointer===null&&target===null&&!spin.speed&&!dragged)focus(-1);
  },options);
  for(const name of ['pointercancel','lostpointercapture'] as const){
    host.addEventListener(name,e=>{
      // On touch, moving capture from a button to the rail releases the button first.
      if(e.type==='lostpointercapture'&&e.target!==host)return;
      if(spin.pointer===e.pointerId){dragged=true;cancel();}
    },options);
  }
  host.addEventListener('click',e=>{
    if(dragged&&e.detail){e.preventDefault();e.stopPropagation();}
  },{...options,capture:true});
  host.addEventListener('focusin',e=>{
    focus(keys.indexOf(e.target as HTMLButtonElement));
  },options);
  host.addEventListener('focusout',()=>focus(-1),options);
  host.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    const index=keys.indexOf(e.target as HTMLButtonElement);
    const next=index<0?stationIndex(spin.angle):index+(e.key==='ArrowRight'?1:-1);
    const goal=-next*stationStep;
    const circle=2*Math.PI;
    settle(goal+Math.round((spin.angle-goal)/circle)*circle);
    keys[stationIndex(goal)].focus({preventScroll:true});
  },options);
  clock.title='今日日程';
  window.addEventListener('blur',cancel,options);
  document.addEventListener('visibilitychange',sync,options);
  canvas.addEventListener('webglcontextlost',()=>{
    dispose();
    fail();
  },options);

  function dispose(){
    if(closed)return;
    closed=true;
    events.abort();
    resize.disconnect();
    intersection.disconnect();
    window.clearTimeout(alarm);
    cancelAnimationFrame(frame);
    scene.traverse(item=>{
      if(!(item instanceof T.Mesh))return;
      item.geometry.dispose();
      item.material.map?.dispose();
      if(item.material!==finish)item.material.dispose();
    });
    finish.dispose();
    renderer.dispose();
    if(!renderer.getContext().isContextLost())renderer.forceContextLoss();
    canvas.remove();
    delete host.dataset.orbit;
    delete host.dataset.dragging;
    host.style.removeProperty('--unit');
    host.style.removeProperty('--center');
    for(const key of keys){
      key.style.removeProperty('transform');
      key.style.removeProperty('z-index');
      key.style.removeProperty('--tag-shift');
      key.removeAttribute('data-lit');
    }
    clock.removeAttribute('title');
  }

  host.insertBefore(canvas,clock);
  resize.observe(host);
  intersection.observe(host);
  return {
    turn, dispose,
    setMotion(enabled) {
      motion=enabled;
      if(!motion){
        intro=0;
        if(target!==null)settle(target);
        else if(spin.pointer===null&&spin.speed)snap();
        x=y=0;
      }
      sync();
    },
  };
}
