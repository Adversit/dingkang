import {PLACES,hasSeal,stamps} from './rules.mjs';
import {icon,shell} from './guide.mjs';
import {paperTown} from './postcard-view.mjs';
import {fairMusic} from './ensemble.mjs';
import {activities} from './activities.mjs';
import {journal} from './journal.mjs';
import {walking} from './walking.mjs';
import {encounters} from './encounters.mjs';
import {mountEncounter} from './encounter-ui.mjs';

export function createFair(root,state,{reduced,save,onRoad,onMap,onAdventure}) {
  root.innerHTML=shell();
  const one=selector=>root.querySelector(selector);
  if(onAdventure){
    one('.fair-name').dataset.fair='adventure';
    one('.fair-name span').innerHTML=icon('back',17)+'回到探险';
  }
  const fair=state.fair,sound=fairMusic();
  const placeButtons=[...root.querySelectorAll('.fair-dock [data-place]')];
  const person=one('.fair-person'),meeting=one('.fair-encounter');
  const marker=one('.fair-action'),ding=one('.fair-notice'),wait=one('.fair-wait');
  const world=one('[data-three]'),flat=one('[data-flat]'),paper=paperTown(flat);
  const game=activities(root,fair,{sound,save,notice,complete,wake});
  const book=journal(root,fair,{pause,draw});
  const roam=walking(root,{wake,quiet:reduced,reach(id){
    if(fair.place===id)return;
    fair.place=id;
    root.dataset.scene=id;
    sound.location(id,fair.night,false);sound.effect('change');
    save();
  }});
  let view=paper,valley,loading=false,active=false,info='',warning='';
  let frame=0,last=0,moving=false,drag,noticeTimer,endMeeting;
  const atlas=one('.fair-atlas'), flyButtons=Array.from(atlas.querySelectorAll('[data-place]'));
  const mode=()=>roam.active?'walk':endMeeting?'meet':!atlas.hidden?'atlas':game.playing?'play':'look';
  const paused=()=>!active||book.visible||document.hidden;
  function notice(text) {
    clearTimeout(noticeTimer);
    ding.textContent=text;
    if(text)noticeTimer=setTimeout(()=>{noticeTimer=undefined;ding.textContent=warning;},3900);
    else {noticeTimer=undefined;ding.textContent=warning;}
  }
  function soundError(error){
    state.sound=false;
    notice(error.message||'未能打开声音，请点声音键重试。');
    tools();
  }
  function pause(){
    cancelAnimationFrame(frame);
    frame=last=0;drag=undefined;roam.release();
    void sound.pause(true).catch(soundError);
  }
  function resume(){
    if(paused())return;
    void sound.pause(false).catch(soundError);
    wake();
  }
  function wake(){
    if(!frame&&!paused())frame=requestAnimationFrame(tick);
  }
  function draw(dt=0) {
    if(roam.active)roam.update(dt);
    const result=view.draw({dt,opening:root.dataset.exhibit==='opening',route:roam.route,reduced:reduced(),progress:game.display,beat:game.beat,kite:game.kite});
    moving=result.moving;
    if(result.step)sound.effect('step');
    game.locate(result);
    if(result.points){
      for(const button of flyButtons) {
        const at=result.points[button.dataset.place];
        button.style.setProperty('--x',(at.x*100).toFixed(2)+'%');
        button.style.setProperty('--y',(at.y*100).toFixed(2)+'%');
        button.style.visibility=result.ready?'visible':'hidden';
      }
    }
    marker.style.visibility=person.style.visibility=result.ready?'visible':'hidden';
    if(mode()==='look'&&result.ready){
      person.style.setProperty('--x',(result.friend.x*100).toFixed(2)+'%');
      person.style.setProperty('--y',(result.friend.y*100).toFixed(2)+'%');
      marker.style.setProperty('--x',(result.pin.x*100).toFixed(2)+'%');
      marker.style.setProperty('--y',(result.pin.y*100).toFixed(2)+'%');
    }
    return view.canvas;
  }
  function tick(now){
    frame=0;
    if(paused())return;
    const quiet=reduced();
    const idle=!moving&&!roam.busy&&!drag&&!game.playing;
    if(idle&&!quiet&&last&&now-last<33){wake();return;}
    const dt=last?Math.min((now-last)/1000,.1):0;
    last=now;
    game.update(dt,quiet);
    draw(dt);
    if(!quiet||roam.busy||game.singing&&game.listening)wake();
    else last=0;
  }
  function tools(){
    const soundButton=one('[data-fair="sound"]');
    const timeButton=one('[data-fair="time"]');
    function update(button,title,name) {
      button.setAttribute('aria-label',title);
      button.title=title;
      button.innerHTML=icon(name)+'<span>'+title+'</span>';
    }
    update(soundButton,state.sound?'关闭声音':'开启声音',state.sound?'sound':'muted');
    update(timeButton,fair.night?'回到白天':'看夜景',fair.night?'day':'night');
    root.dataset.night=String(fair.night);
    sound.location(fair.place,fair.night,game.singing);
  }
  function refresh(){
    const place=PLACES[fair.place];
    root.dataset.scene=fair.place;
    root.dataset.mode=mode();
    root.dataset.view=view===paper?'flat':'three';
    const near=mode()==='look';
    one('.fair-header').hidden=mode()==='meet';
    one('.fair-name').hidden=!near;
    one('.fair-back').hidden=near;
    one('.fair-locations').hidden=!near&&!roam.active;
    one('.fair-dock').setAttribute('aria-label',roam.active?'沿路漫步到':'自由换景');
    one('.fair-walk').hidden=view===paper;
    one('.fair-name b').textContent=place.title;
    one('.fair-action span').textContent=place.action;
    const friend=encounters[fair.place],done=Boolean(fair.encounters&friend.bit);
    person.dataset.done=String(done);
    person.innerHTML=icon(done?'check':'talk',18)+`<span>${friend.name} · ${friend.action}</span>`;
    person.setAttribute('aria-label',`找${friend.name}${friend.action}${done?'，再玩一次':''}`);
    one('.fair-collection span').textContent='手记 '+stamps(fair)+'/4';
    for(const button of placeButtons) {
      const id=button.dataset.place;
      if(!roam.active)button.setAttribute('aria-current',String(id===fair.place));
      button.querySelector('i').hidden=!hasSeal(fair,id);
    }
    tools();wake();
  }
  function switchTo(next){
    if(next===paper){atlas.hidden=true;roam.end();}
    view=next;
    flat.hidden=next!==paper;
    // Give the GPU canvas its real dimensions even while a model is loading.
    world.style.visibility=next===paper?'hidden':'visible';
    view.move(fair.place,mode(),true);
    refresh();
  }
  function fallBack(error){
    console.warn('三维村镇不可用',error);
    valley?.dispose();valley=undefined;
    switchTo(paper);
    notice('当前是轻量画面。可在「更多」里重试三维。');
  }
  async function load(){
    loading=true;wait.hidden=false;
    try {
      const {openValley}=await import('./explore.mjs');
      valley=await openValley(world,fair);
      switchTo(valley);
    } catch(error) {fallBack(error);}
    finally {
      wait.hidden=true;loading=false;
      const button=one('[data-fair="switch"]');
      if(button){button.disabled=false;button.innerHTML=icon('repeat')+(view===paper?'打开三维村镇':'切到轻量画面');}
    }
  }
  function arrive(id) {
    book.close();game.end();atlas.hidden=true;
    const changed=fair.place!==id;
    fair.place=id;
    if(changed)save();
    view.move(id,'look',reduced());
    marker.style.visibility=person.style.visibility='hidden';
    refresh();resume();
    sound.effect('change');
  }
  function meet(place=fair.place){
    if(place!==fair.place)arrive(place);
    else book.close();
    const {bit}=encounters[place];
    endMeeting=mountEncounter({
      root:meeting,place,
      sound:note=>sound.effect('reply',note),
      onComplete(){
        if(!(fair.encounters&bit)){
          fair.encounters|=bit;
          save();wake();
        }
      },
      onClose(){
        endMeeting();
        endMeeting=undefined;
        view.move(place,'look',reduced());
        refresh();resume();
        if(reduced())person.focus({preventScroll:true});
        else one('.fair-name').focus({preventScroll:true});
      },
    });
    view.move(place,'meet',reduced());
    refresh();resume();
  }
  function play(){
    book.close();
    view.move(fair.place,'play',reduced());
    game.start(fair.place);
    refresh();resume();
    if(fair.place!=='village')one('.fair-back').focus({preventScroll:true});
  }
  function wander(){
    roam.start(fair.place);
    view.move(fair.place,'walk',reduced());
    refresh();wake();
    world.focus({preventScroll:true});
  }
  function flyover(){
    atlas.hidden=false;
    for(const button of flyButtons)button.style.visibility='hidden';
    view.move(fair.place,'atlas',reduced());
    refresh();
    one('.fair-back').focus({preventScroll:true});
  }
  function leave(){
    roam.end();atlas.hidden=true;
    game.end();
    view.move(fair.place,'look',reduced());
    refresh();
    one('.fair-name').focus({preventScroll:true});
  }
  function complete(){
    leave();
    // Capture the finished scene and the applied print, even for reduced motion.
    view.move(fair.place,'look',true);
    draw();
    book.story(true);
  }
  async function toggleSound(){
    try {
      await sound.enable(!state.sound);
      state.sound=sound.enabled;
      save();tools();sound.effect('change');
    }catch(error){soundError(error);}
  }
  function gesture(e){
    if(!paused() && state.sound && !sound.enabled && !e.target.closest?.('[data-fair="sound"]'))
      void sound.enable(true).catch(soundError);
  }
  root.addEventListener('pointerdown',gesture);
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(endMeeting||!button||button.disabled)return;
    if(button.dataset.meet){meet(button.dataset.meet);return;}
    const {place,fair:action}=button.dataset;
    if(place){
      if(roam.active)roam.go(place);
      else arrive(place);
      return;
    }
    switch(action) {
      case 'restart':
        if(confirm('清除这次的印花、集章和行程，回到开场？')){
          const start=new URL(location.href);
          start.search='';
          start.hash='';
          location.replace(start);
        }
        break;
      case 'adventure': onAdventure();break;
      case 'sound': void toggleSound();break;
      case 'time':
        fair.night=!fair.night;
        sound.effect('change');save();tools();wake();break;
      case 'geo':book.close();onMap();break;
      case 'sandbox':case 'flight':case 'kite':book.close();onMap(action);break;
      case 'ride':book.close();onMap('ride');break;
      case 'atlas':book.close();flyover();break;
      case 'walk':wander();break;
      case 'visit':leave();break;
      case 'stop':roam.stop();world.focus({preventScroll:true});break;
      case 'leave':leave();break;
      case 'activity':play();break;
      case 'meet':meet();break;
      case 'story':book.story(false);break;
      case 'album':book.album();break;
      case 'photo':book.photo();break;
      case 'close':book.close();break;
      case 'download':book.download();break;
      case 'copy':void book.copy();break;
      case 'more':book.help(info,view===paper,loading);break;
      case 'road':case 'sync':book.close();onRoad(action==='sync');break;
      case 'switch':
        book.close();
        if(view!==paper)switchTo(paper);
        else if(valley)switchTo(valley);
        else if(!loading)void load();
        break;
      default:game.press(button);
    }
  });
  one('dialog').addEventListener('close',resume);
  for(const canvas of [flat,world]){
    function pixel(e){
      const bounds=canvas.getBoundingClientRect();
      return {x:(e.clientX-bounds.left)/bounds.width,y:(e.clientY-bounds.top)/bounds.height};
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||game.playing&&!game.flying)return;
      const p=pixel(e);
      drag={...p,walk:true};
      canvas.setPointerCapture(e.pointerId);
      if(game.flying)game.steer(p.x,p.y);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const {x,y}=pixel(e);
      if(game.flying)game.steer(x,y);
      else if(roam.active){
        const hit=view.pointer(x,y);
        if(hit?.kind==='target')roam.aim(hit.point);
      } else {
        const dx=x-drag.x,dy=y-drag.y;
        if(drag.walk && Math.hypot(dx,dy)<.009)return;
        view.turn(dx,dy);drag={x,y,walk:false};
      }
      wake();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      if(roam.active){
        const {x,y}=pixel(e),hit=view.pointer(x,y);
        if(hit?.kind==='target')roam.aim(hit.point);
      } else if(drag.walk && mode()==='look') {
        const {x,y}=pixel(e),hit=view.pointer(x,y);
        if(hit?.kind==='activity')play();
        if(hit?.kind==='meet')meet();
        if(hit?.kind==='greet'){sound.effect('greet');notice('点路面走一走，小狗会跟上你。');}
      }
      drag=undefined;wake();
    });
    canvas.addEventListener('pointercancel',()=>{drag=undefined;});
    canvas.addEventListener('wheel',e=>{
      if(mode()!=='look'||!view.zoom)return;
      e.preventDefault();view.zoom(e.deltaY*.001);wake();
    },{passive:false});
  }
  document.addEventListener('keydown',e=>{
    if(paused()||e.metaKey||e.ctrlKey||e.altKey)return;
    gesture(e);
    if(endMeeting)return;
    const x=Number(e.code==='ArrowRight'||e.code==='KeyD')-Number(e.code==='ArrowLeft'||e.code==='KeyA');
    const y=Number(e.code==='ArrowDown'||e.code==='KeyS')-Number(e.code==='ArrowUp'||e.code==='KeyW');
    if(roam.active&&roam.key(e))e.preventDefault();
    else if(roam.active&&e.code==='Space'&&!e.target.closest?.('button')){
      if(roam.route.moving)roam.stop();
      else if(roam.route.near)leave();
      e.preventDefault();
    }
    else if(game.key(e,x,y))e.preventDefault();
    else if(e.code==='Escape'&&mode()!=='look'){leave();e.preventDefault();}
    else if(mode()==='look' && (x||y)){view.step(x,y);e.preventDefault();wake();}
    else if(mode()==='look' && e.code==='Space' && !e.target.closest?.('button')){play();e.preventDefault();}
  });
  world.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(valley)fallBack(new Error('画面已断开'));
  });
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('resize',wake);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',wake);
  new MutationObserver(wake).observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']});
  let started=false;
  return {
    arrive,
    show(){
      root.hidden=false;active=true;
      if(!started){
        switchTo(paper);started=true;
        void load();
      } else {
        if(!state.sound&&sound.enabled)void sound.enable(false).catch(soundError);
        refresh();
      }
      resume();
    },
    hide(){
      active=false;pause();
      if(roam.active){roam.end();view.move(fair.place,'look',true);}
      if(endMeeting){endMeeting();endMeeting=undefined;view.move(fair.place,'look',true);}
      root.hidden=true;
    },
    status(text,alert){
      info=text;
      book.syncStatus(text);
      if(alert)warning=text;
      else warning='';
      if(!noticeTimer||alert)ding.textContent=warning;
    },
    notice,
  };
}
