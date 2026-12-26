import {shareOrigin} from '../files.mjs';
import {bindTravel} from '../fair/geo-controls.mjs';
import {clamp,magnify} from '../fair/geo-camera.mjs';
import {mapsUrl,earthUrl,coordinates} from '../fair/geo-reference.mjs';
import {travelMusic} from '../fair/geo-music.mjs';
import {games,stampProgress,roadbook,overview,focus,limit,nearestPin,passed} from './route.mjs';
import {flight,airspeed,laneName} from './flight.mjs';
import {makeInk} from './ink.mjs';
import {shell,mark} from './shell.mjs';
import {album,landscape} from './album.mjs';

async function visit(root,options,game){
  const {place,stamps,leave,reduced,publish}=options;
  publish(place);
  root.innerHTML='<div class="cr-wait" role="status">正在布置游戏…<button>返回沙盘</button></div>';
  let closed=false,cleanup;
  function exit(intent){
    if(closed)return;
    closed=true;
    cleanup?.();
    leave('sandbox',intent==='card'&&game.extra===true&&stamps.has(place));
  }
  root.querySelector('button').onclick=exit;
  try{
    const {openStop}=await game.load();
    if(closed)return;
    root.replaceChildren();
    const stage=document.createElement('section');
    stage.style.cssText='position:relative;width:100%;height:100%;overflow:hidden';
    root.append(stage);
    cleanup=openStop(stage,{exit,reduced,finish(score){
      if(!closed&&Number.isInteger(score)&&score>=0)stamps.set(place,Math.max(stamps.get(place)||0,score));
    }});
  }catch(error){
    if(closed)return;
    console.error('沿途游戏未能打开',error);
    root.innerHTML='<div class="cr-wait" role="alert">游戏未能加载<button>返回沙盘</button></div>';
    root.querySelector('button').onclick=exit;
  }
}

export function openCorridor(root,world,options){
  const {place,reduced,loadAtlas,leave,publish,stamps}=options;
  const game=games.find(item=>item.id===place);
  if(game){void visit(root,options,game);return;}
  const book=roadbook(world);
  const {points,path}=book;
  const life=new AbortController(),{signal}=life;
  const music=travelMusic();
  root.innerHTML=shell(book,stamps);
  const one=q=>root.querySelector(q);
  const key=name=>one('[data-cr="'+name+'"]');
  const table=one('.cr-table'),stage=one('.cr-stage'),input=one('.cr-scrub input');
  const land=one('.cr-land'),ink=one('.cr-ink'),busy=one('.cr-busy'),select=one('.cr-nav select');
  const player=key('toggle'),alert=one('.cr-alert'),dialog=one('.cr-info');
  const choose=one('.cr-choose'),result=one('.cr-result'),lanes=one('.cr-lanes'),live=one('.cr-game');
  const status=one('.cr-notice'),feedback=one('.cr-feedback'),left=one('.cr-live b'),right=one('.cr-live span');
  const sparks=[...root.querySelectorAll('[data-lane]')];
  const output=one('.cr-scrub output'),rose=key('reset').querySelector('svg');
  let mode=place,selected=-1,progress=0,full=true,playing=false,sounding=false,ready=false;
  let scene,paint,run,view,pins=[],last,frame=0,noticeTimer,feedbackTimer,clearance=0;
  let reducedMotion=reduced();
  const spots=[...root.querySelectorAll('.cr-spots button')];
  const showAlbum=album(one('.cr-album'),signal);
  function showCard(){
    playback(false);
    void showAlbum('乡路纪念卡',async canvas=>{
      const {drawSouvenir}=await import('./souvenir.mjs');
      if(!signal.aborted)drawSouvenir(canvas,stamps);
    },'card');
  }
  let windDraft;
  async function arrange(button){
    const current=run;
    button.disabled=true;
    try{
      const {windEditor}=await import('./wind-editor.mjs');
      if(signal.aborted||mode!=='kite'||current!==run||one('dialog[open]'))return;
      button.disabled=false;
      button.focus({preventScroll:true});
      windEditor(table,{run:current?.state,draft:windDraft,save:song=>{windDraft=song;},signal,reduced,mark});
    }catch(error){
      if(!signal.aborted){
        console.error('风谱未能打开',error);
        notice('风谱未能打开，请重试。');
      }
    }finally{button.disabled=false;}
  }
  let evening=false,high=false;
  let hunt,preparing,resumeFlight=false;
  function shootingMusic(on,seconds){
    music.update((seconds*airspeed/path.length)%1,on,'flight');
  }
  function endHunt(back=false){
    if(!hunt&&!preparing)return;
    preparing?.remove();preparing=undefined;
    music.stopChime();hunt?.dispose();hunt=undefined;
    stage.inert=false;
    delete table.dataset.hunting;
    if(signal.aborted)return;
    playback(back&&resumeFlight&&!reducedMotion);
    if(back)key('hunt').focus({preventScroll:true});
  }
  async function startHunt(){
    if(hunt||preparing||mode!=='flight')return;
    clearTimeout(noticeTimer);status.hidden=true;
    resumeFlight=playing;
    playback(false);
    stage.inert=true;
    table.dataset.hunting='';
    const wait=preparing=document.createElement('div');
    wait.className='cr-hunt-loading';
    wait.innerHTML='<p role="status">正在布置三处取景点…</p><button data-cr="cancel-hunt">返回飞览</button>';
    table.append(wait);
    wait.querySelector('button').focus({preventScroll:true});
    try{
      const {viewfinder}=await import('./viewfinder.mjs');
      if(preparing!==wait)return;
      hunt=viewfinder({table,scene,land,queue,music:shootingMusic,chime:music.shutter,exit:()=>endHunt(true),showAlbum,reduced:reducedMotion});
      wait.remove();preparing=undefined;
    }catch(error){
      if(preparing!==wait)return;
      console.warn('寻影加载失败',error);
      endHunt();notice('寻影未能加载，已回到飞览');
    }
  }
  function photography(){
    one('.cr-camera').hidden=!scene||mode!=='flight';
    for(const [id,on,text,icon] of [
      ['light',evening,evening?'晨光':'暮色',evening?'day':'night'],
      ['level',high,high?'低空':'高空',high?'windflight':'peak'],
    ]){
      const button=key(id);
      button.innerHTML=mark(icon)+'<span>'+text+'</span>';
      button.title='切换'+text;
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(on));
    }
  }
  function notice(text){
    clearTimeout(noticeTimer);status.textContent=text;status.hidden=false;
    noticeTimer=setTimeout(()=>status.hidden=true,2850);
  }
  function queue(){
    if(!frame&&ready&&!document.hidden&&!signal.aborted)frame=requestAnimationFrame(draw);
  }
  function sound(){
    if(hunt)shootingMusic(hunt.playing(),hunt.elapsed());
    else music.update(progress/path.length,playing,mode);
  }
  function playback(on){
    playing=on&&!document.hidden;
    last=undefined;
    sound();sync();queue();
  }
  function measure(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    if(!live.hidden)clearance=left.parentElement.offsetTop+left.parentElement.offsetHeight+10;
    if(full||!view)view=overview(w,h);
    else Object.assign(view,{width:w,height:h});
    queue();
  }
  function sync(){
    const game=mode==='kite';
    const title=playing?'暂停':progress===path.length?'再飞一次':reducedMotion?'逐站飞览':progress>0?'继续飞览':'开始飞览';
    const action=game?(reducedMotion?'过圈':playing?'暂停':'继续'):title;
    player.setAttribute('aria-label',action);
    player.innerHTML=mark(playing?'pause':'play')+'<span>'+action+'</span>';
    player.setAttribute('aria-pressed',String(playing));
    player.title=action;
    key('tilt').querySelector('span').textContent=!full&&view?.tilt>1.45?'斜看':'俯视';
    for(const id of ['sandbox','flight','kite']){
      key(id).setAttribute('aria-pressed',String(id===mode));
    }
    table.dataset.mode=mode;
    photography();
    table.dataset.sky=mode==='sandbox'?'no':'yes';
    choose.hidden=!game||!!run;
    result.hidden=!run?.state.done;
    lanes.hidden=live.hidden=!run||run.state.done;
    one('[data-pilot="1"]').hidden=run?.state.players!==2;
    one('.cr-float').hidden=mode!=='sandbox';
    one('.cr-spots').hidden=!full;
    one('.cr-nav').hidden=one('.cr-scrub').hidden=game;
    one('.cr-strip').hidden=game&&(!run||run.state.done);
    key('games').hidden=game;
    one('.cr-hint').textContent=full?'点金色路口看街巷':'拖动平移 · 双指缩放';
    readout();
    measure();
  }
  function readout(){
    const km=(progress/1000).toFixed(2)+' / '+(path.length/1000).toFixed(2)+' km';
    if(output.value!==km){
      output.value=km;
      input.setAttribute('aria-valuetext',km);
    }
    input.value=String(Math.round(progress));
    if(select.value!==String(selected))select.value=String(selected);
    key('prev').disabled=selected<=0&&progress===0;
    key('next').disabled=selected===points.length-1;
    if(!run)return;
    const s=run.state;
    const gate=s.gates[s.next];
    const score=s.score+' 分 · '+s.hits+'/'+s.gates.length;
    if(left.textContent!==score)left.textContent=score;
    const aim=!gate?'抵达镇口':(gate.seal?'合印 ':'')+'蓝 '+laneName(gate.lanes[0])+(s.players===2?' · 红 '+laneName(gate.lanes[1]):'');
    if(right.textContent!==aim)right.textContent=aim;
    for(const el of sparks){
      const pressed=+el.dataset.lane===s.lanes[+el.parentElement.dataset.pilot];
      if(el.getAttribute('aria-pressed')!==String(pressed))el.setAttribute('aria-pressed',String(pressed));
    }
  }
  function score(events){
    for(const {ok,points,gate} of events){
      clearTimeout(feedbackTimer);
      feedback.textContent=ok?(gate.seal?gate.seal+'印 · ':run.state.streak>1?run.state.streak+' 连穿 · ':'')+'+'+points:points?'接住一侧 +40':'下一个圈见';
      feedbackTimer=setTimeout(()=>feedback.textContent='',1020);
    }
    if(run.state.done){
      const s=run.state;
      stamps.set('kite',Math.max(s.score,stamps.get('kite')||0));
      one('.cr-awards span').textContent=stampProgress(stamps)+' 枚印';
      one('.cr-result strong').textContent=s.score+' 分';
      one('.cr-result p').textContent='穿过 '+s.hits+' 组风圈 · 最长 '+s.high+' 连穿';
      const medals=one('.cr-seals');
      medals.replaceChildren();
      for(const seal of s.seals){
        const em=document.createElement('em');em.textContent=seal;medals.append(em);
      }
      medals.hidden=!s.seals.length;
      playback(false);
      key('again').focus({preventScroll:true});
    }
  }
  function move(m){
    progress=clamp(m,0,path.length);
    selected=passed(points,progress);
    if(run)score(run.advance(progress));
    if(!scene){
      const p=path.locate(progress);
      view={...focus(p,view.width,view.height),yaw:-.52,mpp:640/Math.min(view.width,view.height)};
    }
    sound();
  }
  function warn(text){
    alert.hidden=false;alert.querySelector('span').textContent=text;
    key('info').setAttribute('aria-label',text+'，打开地图说明可重试');
    notice(text+' · 点 ⓘ 重试');
  }
  function fallback(){
    endHunt();
    scene?.dispose();scene=undefined;land.hidden=true;
    one('.cr-camera').hidden=true;
    if(ready)warn('三维不可用，已切到平面');
    if(mode!=='sandbox')move(progress);
  }
  function draw(){
    frame=0;
    if(!ready||document.hidden||signal.aborted||!view)return;
    if(hunt){
      try{hunt.frame(view);return;}
      catch(error){
        console.warn('寻影绘制未完成',error);
        endHunt();notice('寻影未能显示，已回到飞览');
      }
    }
    if(playing&&last!==undefined){
      const now=performance.now();
      move(progress+Math.min(250,now-last)*airspeed/1000);
      last=now;
      if(progress===path.length&&playing)playback(false);
    }
    const lens={view,clearance,progress,evening,high:high&&mode==='flight',airborne:mode!=='sandbox',game:run?.state,selected,overview:full,seconds:reducedMotion?0:progress/airspeed,moving:playing};
    let result;
    if(scene){
      try{result=scene.draw(lens);}
      catch(error){console.error('三维绘制失败',error);fallback();}
    }
    pins=paint(lens,result);
    if(full)spots.forEach((button,i)=>{
      const p=pins[book.stops[i]];
      if(!p)return;
      const narrow=view.width<660;
      const dx=narrow?(i%2?-69:58):i===3?80:i===0?-72:0;
      const dy=narrow?(i===3&&p.y<104?44:0):(i%2?1:-1)*Math.min(69,view.height*.22);
      const x=clamp(p.x+dx,narrow?26:72,view.width-(narrow?26:72));
      const y=clamp(p.y+dy,26,view.height-26);
      button.style.left=x+'px';button.style.top=y+'px';
      button.style.setProperty('--length',Math.hypot(p.x-x,p.y-y)+'px');
      button.style.setProperty('--angle',Math.atan2(p.y-y,p.x-x)+'rad');
    });
    rose.style.transform='rotate('+((result?.angle??view.yaw)*180/Math.PI)+'deg)';
    readout();
    if(playing){
      // Uploading terrain and compiling shaders on the first draw is not flight time.
      last??=performance.now();
      queue();
    }
  }
  function changeMode(next){
    endHunt();
    mode=next;
    fingers.clear();
    windDraft=undefined;run=undefined;progress=0;full=next==='sandbox';selected=full?-1:0;
    feedback.textContent='';status.hidden=true;
    publish(next);
    playback(next==='flight'&&!reducedMotion);
    if(!full)move(0);
    if(next==='kite')key('solo').focus({preventScroll:true});
  }
  function jump(i){
    if(i<0){changeMode('sandbox');return;}
    full=false;
    move(points[i].m);
    if(mode==='sandbox')view=focus(points[i],view.width,view.height);
    playback(false);
  }
  function start(players){
    fingers.clear();
    windDraft=undefined;
    run=flight(path.length,players);
    progress=0;selected=0;feedback.textContent='';
    playback(!reducedMotion);
    move(0);
    stage.focus({preventScroll:true});
  }
  function toggle(){
    if(!ready||hunt||preparing)return;
    if(mode==='kite'&&!run){start(1);return;}
    if(run?.state.done){start(run.state.players);return;}
    if(mode==='sandbox'){
      mode='flight';full=false;publish('flight');sync();
      if(selected===-1)selected=0;
    }
    if(reducedMotion){
      if(run)move(run.state.gates[run.state.next]?.m??path.length);
      else move(progress>=path.length?0:points[selected+1].m);
      sync();queue();
    }else{
      if(progress>=path.length)move(0);
      playback(!playing);
    }
  }
  function change(fn){
    if(!ready||hunt||preparing||mode==='kite')return;
    if(mode==='flight'){
      const m=progress;
      changeMode('sandbox');
      full=false;progress=m;selected=passed(points,m);
      view=focus(path.locate(m),view.width,view.height);
    }
    full=false;
    fn(view,false);
    limit(view);sync();queue();
  }
  function close(destination){
    if(signal.aborted)return;
    life.abort();
    cancelAnimationFrame(frame);
    clearTimeout(noticeTimer);clearTimeout(feedbackTimer);
    resize.disconnect();
    endHunt();music.dispose();scene?.dispose();
    root.querySelector('dialog[open]')?.close();
    leave(destination);
  }

  async function soundToggle(){
    const button=key('music');
    button.disabled=true;
    try{
      sounding=await music.enable(!sounding);
      if(signal.aborted)return;
      const title=sounding?'关闭配乐':'开启配乐';
      button.setAttribute('aria-label',title);button.title=title;
      button.innerHTML=mark(sounding?'sound':'muted');
      button.setAttribute('aria-pressed',String(sounding));
      if(sounding&&!playing&&!hunt?.playing())notice('开始飞行时播放《风过枣林》');
      sound();
    }catch(error){if(!signal.aborted)notice(error.message);}
    finally{button.disabled=false;}
  }
  function inspect(){
    hunt?.pause();playback(false);
    const metres=hunt?.metres()??progress;
    const p=path.locate(metres);
    const origin=world.data.origin;
    const [lon,lat]=coordinates([p.x,p.z],origin);
    one('.cr-point').textContent=points[Math.max(passed(points,metres),0)].name+' · '+Math.round(metres)+' 米';
    one('.cr-coords').textContent=lat+'° N　'+lon+'° E';
    for(const a of dialog.querySelectorAll('[data-map]')){
      const layer=a.dataset.map;
      a.href=layer==='earth'?earthUrl(origin,p):mapsUrl(origin,p,layer,19);
    }
    dialog.showModal();
  }
  async function share(){
    hunt?.pause();
    const url=new URL('/?app=xilizhuang-koutou&map='+mode,shareOrigin()).href;
    if(playing)playback(false);
    try{
      if(navigator.share){
        await navigator.share({title:'西李庄村到口头镇',url});
      }else{
        await navigator.clipboard.writeText(url);
        if(!signal.aborted)notice('已复制分享链接');
      }
    }catch(error){
      if(signal.aborted||error.name==='AbortError')return;
      const field=one('.cr-share input');
      field.value=url;
      one('.cr-share').showModal();
      field.select();
    }
  }
  function steer(id,lane){
    if(!run||(!playing&&!reducedMotion))return;
    run.steer(id,lane);queue();
  }
  function controls(e){
    if(!run||e.ctrlKey||e.metaKey||e.altKey||table.querySelector('dialog[open]'))return;
    const id=run.state.players===2&&e.code.startsWith('Arrow')?1:0;
    const step=['KeyA','ArrowLeft'].includes(e.code)?-1:['KeyD','ArrowRight'].includes(e.code)?1:0;
    if(!step&&e.code!=='Space')return;
    if(e.code==='Space'&&e.target.closest('button'))return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat){
      if(step)steer(id,run.state.lanes[id]+step);
      else toggle();
    }
  }
  window.addEventListener('keydown',controls,{capture:true,signal});
  const fingers=new Map();
  function drag(e,initial){
    if(!run||run.state.done||(!playing&&!reducedMotion))return;
    const w=stage.clientWidth,x=e.clientX-stage.getBoundingClientRect().left;
    const span=Math.min(w,stage.clientHeight*1.72),count=run.state.players;
    if(initial){
      const side=count===1||x<w/2?0:1;
      if([...fingers.values()].includes(side))return;
      fingers.set(e.pointerId,side);
      stage.focus({preventScroll:true});
      stage.setPointerCapture(e.pointerId);
    }
    const side=fingers.get(e.pointerId);
    if(side===undefined)return;
    const joint=count===1&&run.state.gates[run.state.next]?.seal;
    const local=(x-w*.5+span*.5)/span*(joint?2:count)-side;
    steer(side,Math.floor(local*3)-1);
    e.preventDefault();e.stopImmediatePropagation();
  }
  stage.addEventListener('pointerdown',e=>drag(e,true),{signal});
  stage.addEventListener('pointermove',e=>drag(e,false),{signal});
  for(const event of ['pointerup','lostpointercapture','pointercancel'])
    stage.addEventListener(event,e=>fingers.delete(e.pointerId),{signal});
  bindTravel(stage,change,toggle,(x,y,radius)=>{
    if(mode!=='sandbox')return;
    const rect=stage.getBoundingClientRect();
    const index=nearestPin(pins,{x:x-rect.left,y:y-rect.top},Math.max(16,radius));
    if(index>=0)jump(index);
  },signal);
  select.addEventListener('change',()=>jump(+select.value),{signal});
  input.addEventListener('input',()=>{
    if(mode!=='flight'){mode='flight';full=false;publish('flight');}
    move(input.value===input.max?path.length:input.valueAsNumber);
    playback(false);
  },{signal});
  table.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const {cr,visit,lane}=button.dataset;
    if(cr==='exit'){close();return;}
    if(cr==='close'){button.closest('dialog').close();return;}
    if(cr==='retry'){close(mode);return;}
    if(visit){close(visit);return;}
    if(cr==='info'||cr==='locate'){inspect();return;}
    if(cr==='share'){void share();return;}
    if(cr==='souvenir'){showCard();return;}
    if(cr==='hunt'&&scene){void startHunt();return;}
    if(cr==='cancel-hunt'){endHunt(true);return;}
    if(cr==='photo'&&scene){
      playback(false);
      void showAlbum('乡路飞览',canvas=>{
        scene.draw({view,progress,evening,high,airborne:true,seconds:reducedMotion?0:progress/airspeed,photo:true});
        landscape(canvas,land,progress,evening);
      },'photo');
      return;
    }
    if(cr==='route'||cr==='ride'){close(cr);return;}
    if(cr==='games'||cr==='challenge'){
      playback(false);one('.cr-games').showModal();return;
    }
    if(!ready)return;
    if(cr==='sample-song'||cr==='my-song'){void arrange(button);return;}
    if(lane!==undefined){steer(+button.parentElement.dataset.pilot,+lane);return;}
    switch(cr){
      case 'music':void soundToggle();break;
      case 'level':high=!high;photography();queue();break;
      case 'light':evening=!evening;photography();queue();break;
      case 'sandbox':case 'flight':case 'kite':changeMode(cr);break;
      case 'reset':changeMode('sandbox');break;
      case 'prev':jump(Math.max(0,selected-(progress>points[selected]?.m+.1?0:1)));break;
      case 'next':jump(Math.min(points.length-1,selected+1));break;
      case 'toggle':toggle();break;
      case 'solo':start(1);break;
      case 'duo':start(2);break;
      case 'again':start(run.state.players);break;
      case 'turn':change(v=>{v.yaw+=Math.PI/4;});break;
      case 'tilt':change(v=>{
        v.tilt=v.tilt>1.45?.72:Math.PI/2-.001;
        button.querySelector('span').textContent=v.tilt>1.45?'斜看':'俯视';
      });break;
      case 'in':case 'out':change(v=>magnify(v,cr==='in'?1/1.65:1.65,false));break;
    }
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      cancelAnimationFrame(frame);frame=0;fingers.clear();
      resumeFlight=false;
      hunt?.pause();
      if(playing)playback(false);
    }else{queue();}
  },{signal});
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||one('dialog[open]'))return;
    if(preparing){endHunt(true);return;}
    if(playing)playback(false);
    else if(mode==='sandbox')close();
    else changeMode('sandbox');
  },{signal});
  function readPreference(){
    const next=reduced();
    if(next===reducedMotion)return;
    reducedMotion=next;
    hunt?.selectMotion(next);
    playback(false);
  }
  const motion=new MutationObserver(readPreference);
  motion.observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']});
  signal.addEventListener('abort',()=>motion.disconnect(),{once:true});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',readPreference,{signal});
  const resize=new ResizeObserver(measure);
  resize.observe(stage);
  land.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    playback(false);fallback();queue();
  },{signal});
  async function begin(){
    sync();
    const controls=table.querySelectorAll('.cr-tabs button,.cr-strip button,.cr-strip input,.cr-strip select,.cr-choose button,[data-cr=music]');
    for(const control of controls)control.disabled=true;
    const [data,engine]=await Promise.all([loadAtlas(world,signal),import('./scene.mjs').catch(error=>{
      console.warn('三维资源未能载入',error);return null;
    })]);
    if(signal.aborted)return;
    paint=makeInk(ink,world,data,book);
    if(engine&&data.terrain&&data.cover){
      try{
        scene=engine.sculpt(land,world,data,path);
        table.dataset.houses=String(scene.houses);table.dataset.trees=String(scene.trees);
      }catch(error){console.warn('三维设备不可用',error);}
    }
    if(!scene)fallback();
    one('.cr-survey').textContent=(scene?'沙盘覆盖 5.4 × 2.7 公里，包含 '+scene.houses+' 处建筑轮廓。':'当前使用平面地图。')+
      '全程 '+points.length+' 处认路点，约 '+(book.road.start/1000).toFixed(2)+' 至 '+(book.road.end/1000).toFixed(2)+' 公里为 S241 标记路段。';
    ready=true;
    for(const control of controls)control.disabled=false;
    busy.hidden=true;
    changeMode(place);
    if(data.missing.length)warn(data.missing.join('、')+'未能加载'+(!scene?'，已切到平面':''));
    else if(!scene)warn('三维不可用，已切到平面');
    if(one('dialog[open]'))playback(false);
  }
  void begin().catch(error=>{
    if(signal.aborted)return;
    console.error('沙盘加载失败',error);
    busy.textContent='沙盘未能打开，点右上角地图说明可重试。';
    warn('沙盘未能打开');
  });
  if(options.revealCard)showCard();
}
