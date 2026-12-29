import {createDiagram} from './diagram';
import {drawing} from './harbor';
import {shot, type Angle, type Display, type Point, type View} from './pose';
import {sample, smooth, type Pose, type Recipe} from './recipe';

export type Mode='loading'|'solid'|'diagram'|'unavailable';
export type Aim='left'|'right'|'front'|'rear'|'reset'|'closer'|'wider';
type Events = {
  mode(state:Mode):void;
  visible(active:boolean):void;
  pick(index:number):void;
  manual():void;
};
export type Showroom = ReturnType<typeof showroom>;

const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const zoom=(z:number)=>clamp(z,.7,1.86);
const tilt=(p:number)=>clamp(p,-1.25,1.25);

function angle({yaw,pitch,zoom,roll}:Angle) {
  return {yaw,pitch,zoom,roll};
}

function tween(from:View,to:View,t:number):View {
  if(t>=1) return to;
  const k=smooth(t), delta=to.yaw-from.yaw;
  const mix=(a:number,b:number)=>a+(b-a)*k;
  return {
    ...to,
    yaw:from.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*k,
    pitch:mix(from.pitch,to.pitch),roll:mix(from.roll,to.roll),zoom:mix(from.zoom,to.zoom),
    open:mix(from.open,to.open),iris:mix(from.iris,to.iris),
    stop:mix(from.stop,to.stop),focus:mix(from.focus,to.focus),
  };
}

/** The renderer has no polling loop. Input starts a finite move; the final frame
 * returns to full resolution. A hidden or obstructed stage owns no animation frame. */
export function showroom(host:HTMLDivElement,events:Events) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let surface:Display | null=null;
  let canvas=document.createElement('canvas');
  let active=false, visible=false, blocked=false, frozen=false, dead=false, hydrated=false;
  let mode:Mode='loading', generation=0;
  let view=shot(sample,''), target=view, start=view;
  let previousPose:Pose|undefined;
  let frame=0, duration=0, elapsed=0, last=0;
  const pointers=new Map<number,Point>();
  let tap:Point|null=null;

  function paint(fast:boolean) {
    if(!active || !surface) return;
    const width=host.clientWidth,height=host.clientHeight;
    if(!width || !height) return;
    const ratio=Math.min(devicePixelRatio,fast?1.25:2,Math.sqrt((fast?540000:2100000)/(width*height)));
    const pin=surface.render(view,Math.round(width*ratio),Math.round(height*ratio));
    if(pin) {
      host.style.setProperty('--pin-x',100*pin.x+'%');
      host.style.setProperty('--pin-y',100*pin.y+'%');
    }
  }

  function animate(time:number) {
    frame=0;
    if (!active) return;
    const moving=!!duration && !frozen;
    if(moving) {
      if(last) elapsed+=Math.min(time-last,90);
      last=time;
      view=tween(start,target,elapsed/duration);
      if (elapsed>=duration) duration=0;
    }
    try {
      paint((!!duration && !frozen) || pointers.size>0);
    } catch {
      degrade();
      return;
    }
    if(duration && !frozen) draw();
  }

  function draw() {
    if(active && !frame) frame=requestAnimationFrame(animate);
  }

  function move(next:View,ms:number) {
    start=view;
    target=next;
    duration=reduced.matches || !hydrated ? 0 : ms;
    elapsed=last=0;
    if(!duration) view=next;
    draw();
  }

  function set(recipe:Recipe,name:string,pose?:Pose) {
    const opening=!!recipe.part!==!!target.part;
    const reframe=opening || pose!==previousPose;
    const next=shot(recipe,name,pose);
    if(!reframe && hydrated) Object.assign(next,angle(target));
    previousPose=pose;
    const shifting=next.focus!==target.focus || next.stop!==target.stop;
    move(next,opening?1120:reframe?790:shifting?340:0);
    hydrated=true;
  }

  function takeover() {
    previousPose=undefined;
    events.manual();
  }
  function steer(action:Aim) {
    takeover();
    const next={...target};
    if(action==='left'||action==='right') next.yaw+=action==='left'?-.37:.37;
    else if(action==='closer'||action==='wider') next.zoom=zoom(next.zoom+(action==='closer'?.22:-.22));
    else {
      const pose=action==='reset'?undefined:action;
      Object.assign(next,angle(shot(target,target.name,pose)));
    }
    move(next,action==='rear'?760:415);
  }

  function sync() {
    active=visible && !blocked && !document.hidden;
    cancelAnimationFrame(frame);
    frame=last=0;
    events.visible(active);
    if(!active) {
      pointers.clear();
      tap=null;
    } else {
      if(!surface && mode==='loading') boot();
      draw();
    }
  }
  // Keep pointer input on a paused demo. A modal covers the stage entirely.
  function block(covered:boolean,paused:boolean) {
    if(blocked===covered && frozen===paused) return;
    blocked=covered;
    frozen=paused;
    sync();
  }
  function motion() {
    if(reduced.matches) move(target,0);
  }

  function detach() {
    canvas.removeEventListener('webglcontextlost',lost);
    surface?.dispose();
    surface=null;
    canvas.remove();
  }
  function install(next:Display,node:HTMLCanvasElement,kind:Mode) {
    detach();
    canvas=node;
    surface=next;
    mode=kind;
    if(kind==='solid') node.addEventListener('webglcontextlost',lost);
    host.replaceChildren(node);
    events.mode(mode);
    draw();
  }
  function lost(event:Event) {
    event.preventDefault();
    degrade();
  }
  function degrade() {
    generation++;
    if(mode==='solid') {
      try {
        const node=document.createElement('canvas');
        install(createDiagram(node),node,'diagram');
        return;
      } catch { /* No usable canvas. Keep the text and public link available. */ }
    }
    detach();
    mode='unavailable';
    events.mode(mode);
  }

  async function boot() {
    const request=++generation;
    mode='loading';
    events.mode(mode);
    if (!surface) {
      const initial=document.createElement('canvas');
      try {install(createDiagram(initial),initial,'loading');}
      catch {degrade();return;}
    }
    // Probe the actual display canvas before requesting Three.js. The vector
    // diagram stays interactive while the optional chunk is in flight.
    const next=document.createElement('canvas');
    let pending:WebGL2RenderingContext|null=null;
    try {
      pending=next.getContext('webgl2',{alpha:true,antialias:true,stencil:false});
      if(!pending) throw Error('无法使用 WebGL 2');
      const {createBench}=await import('./bench');
      if(dead || request!==generation) return;
      if(pending.isContextLost()) throw Error('三维画布已失效');
      install(createBench(next,pending),next,'solid');
      pending=null;
    } catch {
      if(!dead && request===generation) {
        mode='diagram';
        events.mode(mode);
      }
    } finally {
      pending?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  function point(e:PointerEvent) { return {x:e.clientX,y:e.clientY}; }
  function down(e:PointerEvent) {
    if(e.button!==0 || !active || !surface) return;
    const p=point(e);
    host.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,p);
    tap=pointers.size===1?p:null;
  }
  function drag(e:PointerEvent) {
    const previous=pointers.get(e.pointerId);
    if(!previous) return;
    const p=point(e);
    if(tap && Math.hypot(p.x-tap.x,p.y-tap.y)<5) return;
    tap=null;
    takeover();
    const next={...target};
    if(pointers.size===1) {
      next.yaw+=(p.x-previous.x)*4.7/host.clientWidth;
      next.pitch=tilt(next.pitch+(p.y-previous.y)*2.9/host.clientHeight);
    } else {
      const other=Array.from(pointers.values()).find(o=>o!==previous)!;
      const distance=(q:Point)=>Math.max(12,Math.hypot(other.x-q.x,other.y-q.y));
      next.zoom=zoom(next.zoom*distance(p)/distance(previous));
    }
    pointers.set(e.pointerId,p);
    move(next,0);
  }
  function up(e:PointerEvent) {
    if(!pointers.delete(e.pointerId)) return;
    if(e.type==='pointerup' && tap && surface) {
      const r=host.getBoundingClientRect();
      if(target.part) {
        const index=surface.select((tap.x-r.x)/r.width,(tap.y-r.y)/r.height);
        if(index) events.pick(index);
      } else steer(Math.abs(target.yaw)<.03?'reset':'front');
    }
    tap=null;
    draw();
  }
  function key(e:KeyboardEvent) {
    if(e.altKey || e.ctrlKey || e.metaKey) return;
    const shortcuts:Record<string,Aim>={
      ArrowLeft:'left',ArrowRight:'right',Home:'reset','+':'closer','=':'closer','-':'wider',
      Enter:'front',' ':'front',End:'rear',
    };
    const action=shortcuts[e.key];
    if(action) {
      e.preventDefault();
      steer(action);
    } else if(e.key==='ArrowUp'||e.key==='ArrowDown') {
      e.preventDefault(); takeover();
      move({...target,pitch:tilt(target.pitch+(e.key==='ArrowUp'?-.24:.24))},250);
    }
  }

  /** Copy fresh pixels before WebGL clears the back buffer. A placard uses a
   * known angle and no display zoom. A transparent cutout uses the chosen angle. */
  function capture(w:number,h:number,framed:boolean) {
    if(!surface || document.hidden) throw Error('请回到展台重试');
    const output=drawing(w,h);
    const {width,height}=canvas;
    const image=shot(target,target.name);
    if(!framed) Object.assign(image,angle(target),{zoom:1});
    try {
      surface.render(image,w,h);
      output.drawImage(canvas,0,0);
      if(!output.getImageData(0,Math.floor(h/2),w,1).data.some((value,i)=>i%4===3&&value>30))
        throw Error('画面不可用');
      return output.canvas;
    } finally {
      surface.render(view,width,height);
    }
  }

  const layout=new ResizeObserver(draw);
  const sight=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
  layout.observe(host);
  sight.observe(host);
  const listeners = new AbortController();
  const options={signal:listeners.signal};
  document.addEventListener('visibilitychange',sync,options);
  reduced.addEventListener('change',motion,options);
  host.addEventListener('pointerdown',down,options);
  host.addEventListener('pointermove',drag,options);
  host.addEventListener('pointerup',up,options);
  host.addEventListener('pointercancel',up,options);
  host.addEventListener('lostpointercapture',up,options);
  host.addEventListener('keydown',key,options);

  function dispose() {
    dead=true;
    generation++;
    active=false;
    cancelAnimationFrame(frame);
    listeners.abort();
    sight.disconnect();
    layout.disconnect();
    detach();
  }
  return {set,steer,block,capture,retry:boot,dispose};
}
