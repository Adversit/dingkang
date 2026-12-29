import {fairMusic} from '../fair/ensemble.mjs';
import {openLandscape} from './view.mjs';
import {steer} from './movement.mjs';
import {hud,shell} from './interface.mjs';
import {keepsake,downloadImage} from './postcard.mjs';
import {relics,goals} from './land.mjs';
import {advance,chimes,collect,endings,fruit,goalFor,harvest,harvestComplete,nearby,nextRelic,refrain,ring,unlocked} from './story.mjs';

const trackZone=z=>z>-16?'village':z>-31?'orchard':z>-49?'lake':'market';
const beats=[
  [69,71,74,0,76,74,71,0,69,62,66,69,71,69,66,0,74,78,81,0,78,76,74,0,69,66,62,0,69,71,74,0],
  [50,0,62,0,69,0,62,62,55,0,67,74,67,0,62,0,57,0,69,0,74,69,76,0,50,62,0,62,74,0,50,0],
];

export async function openAdventure(root,state,{reduced,change,flush,sync,visit,unavailable}){
  const p=state.expedition;
  root.innerHTML=shell();
  const ui=hud(root,p);
  const view=await openLandscape(ui.surface,p);
  const lifetime=new AbortController(),options={signal:lifetime.signal};
  const music=fairMusic();
  let active=false,frame=0,last=0,time=0,ringTime=1,waveTime=0;
  let chorus=null,choice=null,bridgeNotes=0,picked=0,previousZone='',previousListen=false;
  let treasure;
  const objective=()=>treasure??goalFor(p);
  const inReach=()=>{
    const near=nearby(p);
    return treasure&&near===goalFor(p)?undefined:near;
  };
  const playing=()=>active&&!document.hidden;
  const free=()=>playing()&&!ui.page&&!chorus;
  function wake(){
    if(!frame&&playing())frame=requestAnimationFrame(tick);
  }
  function audioError(error){
    state.sound=false;ui.sound(false);
    ui.say(error.message||'打开声音失败，请再试一次。');
  }
  function effect(event,note){music.effect(event,note);}
  function score(){
    const place=trackZone(p.z),listen=!!chorus||ui.page==='cross';
    const zone=place+(p.phase===4?'Night':'');
    if(zone===previousZone&&listen===previousListen)return;
    previousZone=zone;previousListen=listen;
    music.location(place,p.phase===4,listen);
  }
  function gesture(e){
    if(!active||e.target.closest?.('[data-bell="sound"]'))return;
    if(state.sound&&!music.enabled)void music.enable(true).catch(audioError);
  }
  async function toggle(){
    try{
      await music.enable(!state.sound);
      state.sound=music.enabled;
      ui.sound(state.sound);change();flush();
      effect('bell');
    }catch(error){audioError(error);}
  }
  function pulse(){
    effect(p.phase?'bell':'greet');
    ringTime=0;waveTime=1;
  }
  const motion=steer(root,p,{
    active:free,wake,change,flush,interact,menu,effect,ready:()=>view.litBridge,
    notice:ui.say,signal:lifetime.signal,
    pick(x,y){
      const item=view.select(x,y,objective());
      if(item){
        if(inReach()===item){
          motion.cancelPath();
          interact();
        }else guide(item);
        return;
      }
      const point=view.point(x,y);
      if(point)motion.moveTo(point);
      else ui.say('点地面走过去，拖动画面看四周');
    },
    arrive(target){
      if(!target.id)return;
      effect('greet');
      waveTime=.97;
      ui.say(target.action);
    },
  });

  function freeze(){
    motion.stop();
    last=0;
    flush();
  }
  function close(){
    ui.dismiss();
    last=0;score();wake();
  }
  function menu(){
    if(!free())return;
    freeze();ui.menu(treasure);wake();
  }
  function guide(target){
    if(motion.moveTo(target))pulse();
    ui.surface.focus({preventScroll:true});
  }
  function interact(){
    if(!free())return;
    if(motion.routing){
      motion.cancelPath();
      ui.surface.focus({preventScroll:true});wake();
      return;
    }
    const near=inReach();
    if(!near){guide(objective());return;}
    freeze();
    if(near===goals[0]){effect('greet');ui.talk();}
    else if(near===goals[1]){picked=0;ui.pick();}
    else if(near===goals[2]){bridgeNotes=0;ui.chime();}
    else if(near===goals[3]){effect('greet');ui.song();}
    else if(collect(p,relics.indexOf(near))){
      if(treasure===near)treasure=undefined;
      change();flush();effect('stamp');ui.keepsake(near);
    }
    score();wake();
  }
  function complete(step,result){
    if(!advance(p,step,result))return;
    change();flush();
    ui.dismiss();pulse();
    if(step===0)ui.say('接到枣铃。往村北的枣园走');
    if(step===1)ui.say('小驴跟上了，去河边找桥');
    if(step===2){
      effect('stamp');
      ui.say('桥搭好了，带它过河吧');
    }
    score();wake();
  }
  function pluck(i){
    const next=harvest(picked,i);
    if(next===picked){
      ui.picked(i,false,fruit.filter((f,j)=>picked&1<<j).length);
      effect('miss');return;
    }
    picked=next;
    const count=fruit.filter((f,j)=>picked&1<<j).length;
    effect('fruit',59+count*3);
    ui.picked(i,true,count);
    if(picked===harvestComplete)complete(1);
    wake();
  }
  function playNote(index){
    const note=refrain[index];
    effect('wood',note.pitch);
    const wrong=chimes[bridgeNotes]!==index;
    bridgeNotes=ring(bridgeNotes,index);
    if(bridgeNotes===chimes.length)complete(2);
    else ui.played(bridgeNotes,wrong);
  }
  function perform(index){
    choice=index;
    chorus={elapsed:0,line:-1,step:-1};
    complete(3,1<<index);
    ui.sing(endings[choice].lines[0]);
    root.querySelector('[data-bell="finish"]').focus({preventScroll:true});
  }
  function concert(dt){
    chorus.elapsed+=dt;
    const line=Math.min(3,Math.floor(chorus.elapsed/2));
    if(line!==chorus.line){
      ui.sing(endings[choice].lines[line]);
      chorus.line=line;
    }
    const beat=Math.floor(chorus.elapsed*4);
    if(beat!==chorus.step){
      const pitch=beats[choice][beat];
      if(pitch)effect(choice?'wood':'flute',pitch);
      if(beat%8===7)effect('hoof');
      chorus.step=beat;
    }
  }
  function capture(){
    paint(0);
    const result=chorus?choice:null;
    const image=view.still(surface=>keepsake(surface,p,result));
    chorus=null;
    ui.sing('');
    ui.photo(image,result);
    score();wake();
  }

  function paint(dt){
    const quiet=reduced();
    const motionFrame=motion.tick(dt,quiet);
    ringTime=Math.min(1,ringTime+dt*1.52);
    waveTime=Math.max(0,waveTime-dt*1.31);
    const crop=ui.page==='pick'?{box:ui.box,picked}:null;
    score();
    view.draw({...motionFrame,dt,time,quiet,crop,
      shake:Math.sin(ringTime*Math.PI*5)*(1-ringTime),
      treasure,performance:!!chorus,choice,sceneTime:chorus?.elapsed??time,
      ring:ringTime,wave:Math.min(1,waveTime*4),
    });
    ui.refresh(inReach(),motion.routing,motion.control,motion.busy,treasure);
  }
  function tick(now){
    frame=0;
    if(!playing())return;
    if(last&&!motion.busy&&!chorus&&now-last<32){wake();return;}
    const dt=last?Math.min(.12,(now-last)/1000):0;
    last=now;
    time+=dt;
    if(chorus)concert(dt);
    paint(dt);
    if(chorus?.elapsed>=8){capture();return;}
    if((!reduced()&&!ui.page)||motion.busy||chorus||ui.page==='pick'&&!reduced()||
       !reduced()&&(waveTime>0||ringTime<1))wake();
    else last=0;
  }
  function pause(){
    cancelAnimationFrame(frame);
    frame=last=0;
    freeze();
    void music.pause(true).catch(audioError);
  }
  function resume(){
    if(!playing())return;
    if(!state.sound&&music.enabled)void music.enable(false).catch(audioError);
    else void music.pause(false).catch(audioError);
    ui.sound(state.sound);
    wake();
  }
  function show(){
    active=true;
    root.hidden=false;
    root.dataset.view='three';
    resume();
    ui.surface.focus({preventScroll:true});
  }
  function hide(){
    active=false;
    pause();
    ui.dismiss(false);
    ui.sing('');
    chorus=null;
    root.hidden=true;
  }
  function dispose(){
    hide();
    lifetime.abort();
    view.dispose();
    root.replaceChildren();
    delete root.dataset.view;
  }
  function handle(e){
    if(!active)return;
    const button=e.target.closest?.('[data-bell]');
    if(!button||button.disabled)return;
    const id=button.dataset.bell;
    if(id==='sound'){void toggle();ui.surface.focus({preventScroll:true});}
    else if(id==='jump'){motion.jump();ui.surface.focus({preventScroll:true});}
    else if(id==='act')interact();
    else if(id==='lead'){
      if(motion.routing||objective()===inReach())interact();
      else guide(objective());
    }
    else if(id==='menu')menu();
    else if(id==='close')close();
    else if(id==='reset-view'){motion.recenter();close();}
    else if(id==='photo')capture();
    else if(id==='save-photo'){
      const message=root.querySelector('.bell-photo-msg');
      void downloadImage(root.querySelector('.bell-card canvas'))
        .then(filename=>{message.textContent='已请求下载 '+filename;},error=>{message.textContent=error.message;});
    }
    else if(id==='seek'||id.startsWith('find-')){
      treasure=nextRelic(p,id==='seek'?undefined:Number(id.slice(5)));
      close();pulse();
      if(treasure)ui.say(treasure.clue);
    }
    else if(id==='story'){
      treasure=undefined;
      close();ui.say(p.phase<4?goalFor(p).task:'回戏台再演一次');
    }
    else if(id==='lamp'&&unlocked(p)){effect('stamp');ui.lamp();}
    else if(id==='sync'){
      freeze();ui.syncPanel();
    }
    else if(['retry','keep-local','use-cloud'].includes(id))void ui.resolve(id,sync);
    else if(id.startsWith('to-')){
      hide();
      visit(id.slice(3));
    }
    else if(id==='take')complete(0);
    else if(id.startsWith('pick-'))pluck(Number(id.slice(5)));
    else if(id.startsWith('note-'))playNote(Number(id.slice(5)));
    else if(id.startsWith('sing-'))perform(Number(id.slice(5)));
    else if(id==='finish'&&chorus)capture();
    else if(id==='again')ui.song();
    wake();
  }
  root.addEventListener('click',handle,options);
  ui.modal.addEventListener('cancel',e=>{e.preventDefault();close();},options);
  root.addEventListener('pointerdown',gesture,options);
  document.addEventListener('keydown',e=>{
    if(!playing()||e.altKey||e.ctrlKey||e.metaKey)return;
    gesture(e);
    if(e.repeat)return;
    if(chorus&&e.code==='Escape'){e.preventDefault();capture();return;}
    const control=ui.page==='pick'?'pick':ui.page==='cross'?'note':'';
    if(!control||!/^Digit[1-5]$/.test(e.code))return;
    const key=Number(e.code.slice(-1))-1;
    const action=ui.modal.querySelector('[data-bell="'+control+'-'+key+'"]');
    if(action&&!action.hidden){action.click();e.preventDefault();}
  },options);
  window.addEventListener('blur',()=>{if(active){freeze();wake();}},options);
  window.addEventListener('resize',wake,options);
  document.addEventListener('visibilitychange',()=>{
    if(active){if(document.hidden)pause();else resume();}
  },options);
  matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',wake,options);
  const observer=new MutationObserver(wake);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']});
  lifetime.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  ui.surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    const visible=active;
    dispose();
    unavailable(visible);
  },options);
  return {show,hide,status:ui.status,notice:ui.say};
}
