import {arrivals,lanes,stroll} from './paths.mjs';
import {PLACES} from './rules.mjs';
import {icon} from './guide.mjs';

const nav=Object.entries(arrivals);
const coord=p=>[p.x,p.z].join(',');
function mapControls(){
  return `
    <div class="stroll-info">
      <svg class="stroll-map" viewBox="-23 -19 46 32" aria-hidden="true">
        ${Object.values(lanes).map(points=>`<polyline points="${points.map(coord).join(' ')}"/>`).join('')}
        ${nav.map(([id,p])=>`<circle data-stop="${id}" cx="${p.x}" cy="${p.z}" r="1.76"/>`).join('')}
        <circle class="walker" r="1.7"/>
      </svg>
      <span class="stroll-status" role="status"></span>
    </div>
    <div class="stroll-stick" aria-hidden="true">
      <svg width="100%" height="100%" viewBox="0 0 100 100"><path fill="currentColor"
        d="M50 6l-6 8h12zM50 94l-6-8h12zM6 50l8-6v12zM94 50l-8-6v12z"/></svg>
      <i></i>
    </div>
    <button class="stroll-visit" data-fair="visit" hidden><span></span>${icon('arrow',18)}</button>
    <button class="stroll-stop" data-fair="stop" hidden>停下</button>
  `;
}

const directions={
  ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
  KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1],
};
export function walking(root,{wake,reach,quiet}){
  const panel=root.querySelector('.fair-stroll');
  panel.innerHTML=mapControls();
  const stick=panel.querySelector('.stroll-stick'),cap=stick.querySelector('i');
  const buttons=Array.from(root.querySelectorAll('.fair-dock [data-place]'));
  const ticker=panel.querySelector('.stroll-status'),avatar=panel.querySelector('.walker');
  const indicators=Array.from(panel.querySelectorAll('[data-stop]'));
  const stop=panel.querySelector('.stroll-stop'),open=panel.querySelector('.stroll-visit');
  const keys=new Set();
  let route,thumb,point,latest;
  function release(){
    if(thumb && stick.hasPointerCapture(thumb.id))stick.releasePointerCapture(thumb.id);
    thumb=undefined;
    cap.style.transform='';
    keys.clear();
  }
  function steer(e){
    if(thumb?.id!==e.pointerId||!route)return;
    const rect=stick.getBoundingClientRect();
    const dx=(e.clientX-rect.left)/rect.width-.5,dz=(e.clientY-rect.top)/rect.height-.5;
    const r=Math.hypot(dx,dz),divisor=Math.max(.31,r);
    thumb.x=r<.075?0:dx/divisor;
    thumb.z=r<.075?0:dz/divisor;
    cap.style.transform=`translate(${thumb.x*rect.width*.3}px,${thumb.z*rect.height*.3}px)`;
    wake();
  }
  stick.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!route)return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    thumb={id:e.pointerId};route.cancel();steer(e);
  });
  stick.addEventListener('pointermove',steer);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
    if(thumb?.id===e.pointerId){release();wake();}
  });
  window.addEventListener('blur',release);
  window.addEventListener('keyup',e=>{if(keys.delete(e.code))wake();});

  function display(){
    const {near,goal,moving,point:here}=route;
    if(here!==point){
      point=here;
      avatar.setAttribute('cx',here.x);
      avatar.setAttribute('cy',here.z);
    }
    const key=moving?'go-'+goal:near||'away';
    if(latest===key)return;
    latest=key;
    const arrived=near&&!moving;
    ticker.textContent=goal?'前往'+PLACES[goal].name:moving?'沿路前行':arrived?'到了'+PLACES[near].name:'点路面或地名前往';
    stop.hidden=!moving;
    open.hidden=!arrived;
    if(arrived)open.querySelector('span').textContent='逛逛'+PLACES[near].name;
    for(const button of buttons)button.setAttribute('aria-current',String(button.dataset.place===(moving?goal:near)));
    for(const dot of indicators)dot.classList.toggle('marked',dot.dataset.stop===(goal||near));
    if(arrived)reach(near);
  }

  function update(dt){
    let x=0,z=0;
    for(const key of keys){const d=directions[key];x+=d[0];z+=d[1];}
    if(thumb){x=thumb.x;z=thumb.z;}
    route.advance(dt,x,z,quiet());
    display();
  }
  function key(event){
    if(!Object.hasOwn(directions,event.code))return false;
    if(!keys.has(event.code)){
      keys.add(event.code);
      // A single tap must move even if key-up precedes the next frame.
      update(.071);
    }
    wake();
    return true;
  }
  return {
    get route(){return route;},
    get active(){return Boolean(route);},
    get busy(){return Boolean(route&&(route.moving||keys.size||thumb));},
    start(id){
      route=stroll(id);
      panel.hidden=false;
      point=latest=undefined;
      display();
    },
    end(){release();route=undefined;panel.hidden=true;},
    go(place){release();route.go(place);wake();},
    aim(position){release();route.aim(position);wake();},
    stop(){release();route.cancel();wake();},
    update,key,release,
  };
}
