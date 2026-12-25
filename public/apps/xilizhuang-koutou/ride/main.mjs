import {badge} from '../fair/geo-panel.mjs';
import {journey} from '../fair/geo-data.mjs';
import {mapsUrl,verifiedRoad} from '../fair/geo-reference.mjs';
import {customers,goods,orders,rideGame,stations} from './journey.mjs';
import {token,paper,color} from './goods.mjs';
import {photograph,rideTicket} from './ticket.mjs';
import {dashboard} from './panel.mjs';
import {paperRide} from './paper.mjs';
import {rideSong} from './song.mjs';

const km=m=>(m/1000).toFixed(2);
const seed=()=>Math.floor(Math.random()*0x7fffffff);
const edge=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));

export function openRide(root,world,{reduced,loadAtlas,leave,print}) {
  const lifetime=new AbortController(),{signal}=lifetime;
  const path=journey(world);
  const road=verifiedRoad(world,path);
  function region(m){
    if(!road)return '沿途';
    return m<road.start?'西李庄村':m<road.end?road.ref:'往口头镇';
  }
  let gameSeed=seed(),play=rideGame(path,gameSeed,road);
  const sound=rideSong();
  let buttons;
  root.innerHTML=dashboard(path);
  const find=q=>root.querySelector(q), action=k=>find('[data-ride="'+k+'"]');
  const panels=['loading','order','controls','rest','lap','results','meta','choice','cruise','toast','level'];
  const ui=Object.fromEntries(panels.map(key=>[key,find('.ride-'+key)]));
  const info=find('.ride-info'),large=find('.ride-large');
  const where=find('.ride-where'),distance=find('.ride-meters'),track=find('.ride-track');
  const choices=[action('left'),action('right')];
  const paceButtons=[...root.querySelectorAll('[data-pace]')];
  const audio=action('audio'),angle=action('height'),pause=action('pause');
  let canvas=find('.ride-view'),visual,atlas,frame=0,last=0,time=0,phase=0;
  let still=reduced(),overview=false,orbit=0,started=false,sounding=false;
  let picture,ticket,drag,toastTimer,stillTimer,previousMetre=-1,lastStatus='';
  let lightMode=0,finishTimer,studio,preparing;
  const clock=action('light');
  let pace=still?'step':'auto';

  function message(text,ms=2800) {
    clearTimeout(toastTimer);
    ui.toast.textContent=text;
    ui.toast.hidden=!text;
    if(text)toastTimer=setTimeout(()=>{ui.toast.hidden=true;},ms);
  }
  function pictureControl(button,label,icon,caption=true) {
    button.title=label;button.setAttribute('aria-label',label);
    button.innerHTML=badge(icon,21)+(caption?'<span>'+label+'</span>':'');
  }
  function updateButtons() {
    const off=!sounding;
    pictureControl(audio,off?'打开声音':'关闭声音',off?'muted':'sound',false);
    audio.setAttribute('aria-pressed',String(sounding));
    for(const b of paceButtons)b.setAttribute('aria-pressed',String(b.dataset.pace===pace));
    pictureControl(angle,overview?'近看':'俯瞰',overview?'bike':'overview');
    pictureControl(pause,play.paused?'继续赶集':'停车看景',play.paused?'play':'pause',false);
    root.dataset.pace=pace;
    clock.textContent=['随路','白昼','灯会'][lightMode];
    clock.title='光线 · '+clock.textContent+'，切换至'+['白昼','灯会','随路'][lightMode];
    clock.setAttribute('aria-label',clock.title);
    root.dataset.light=['auto','day','night'][lightMode];
  }
  function readout() {
    const metres=Math.round(play.m);
    if(metres===previousMetre&&!play.finished)return;
    previousMetre=metres;
    distance.textContent=km(play.m)+' / '+km(path.length)+' km';
    where.textContent=play.finished?'口头集':region(play.m);
    track.style.setProperty('--distance',play.m/path.length*100+'%');
    root.dataset.metres=String(metres);
  }
  function refresh(force=false) {
    readout();
    const n=play.picks.length;
    const key=[n,play.side,play.choosing,play.paused,play.finished].join('-');
    if(!force && key===lastStatus)return;
    lastStatus=key;
    root.dataset.state=play.finished?'finish':play.paused?'paused':play.choosing?'choose':'riding';
    root.dataset.collected=String(n);
    root.dataset.score=String(play.score);
    ui.loading.hidden=true;
    ui.results.hidden=!play.finished;
    ui.controls.hidden=play.finished;
    ui.order.hidden=play.finished;
    ui.rest.hidden=!play.paused;
    ui.meta.hidden=play.paused||play.finished;
    ui.lap.hidden=play.finished||play.paused;
    ui.choice.hidden=!play.choosing;
    ui.cruise.hidden=play.choosing;
    updateButtons();
    if(play.finished)return;
    buttons??=goods.map((_,i)=>token(i).toDataURL());
    const basket=play.basket();
    const index=play.gifts.length;
    const order=play.order;
    const name=customers[index]?.name;
    find('.ride-wish strong').textContent=index===4?'去赶集':name+' '+(index+1)+'/4';
    find('.ride-wish span').textContent=index===4?'四篮已齐':order==='same'?'想要三件一样':'想要三件不同';
    const slots=find('.ride-slots');
    slots.innerHTML=[0,1,2].map(i=>basket[i]!=null?
      '<i><img src="'+buttons[basket[i]]+'" alt="'+goods[basket[i]]+'"></i>':
      '<i aria-hidden="true">'+(i+1)+'</i>').join('');
    slots.hidden=index===4;
    find('.ride-score').textContent=play.score+' 分';
    const options=play.pair;
    if(play.choosing) {
      const prompt=basket.length===0?'任选一件，开个新篮':
        basket.length===1?(order==='same'?'再挑一样的，凑一色':'换个花样，凑三彩'):
          basket[0]===basket[1]?'最后一件也选相同的':'最后一件选没拿过的';
      find('.ride-cue').textContent=prompt;
      for(const [i,b] of choices.entries()){
        const id=options[i];
        b.dataset.good=String(id);
        b.style.background=paper[id];b.style.color=color[id];
        b.setAttribute('aria-label',(i?'右边 · ':'左边 · ')+goods[id]);
        b.innerHTML='<img alt="" src="'+buttons[id]+'"><span>'+goods[id]+'</span>'+
          '<kbd aria-hidden="true">'+(i?'→':'←')+'</kbd>';
      }
    } else {
      const picked=play.side?goods[options[play.side>0?1:0]]:null;
      ui.cruise.querySelector('output').textContent=picked?'去取'+picked:
        index===4?'去口头集交货':n%3===0?'第 '+(index+1)+' 篮 · '+name:'已选 '+basket.length+'/3 件';
      const button=action('skip');
      pictureControl(button,index===4?'到集市':'到下一处','arrow');
    }
    if(play.paused) {
      const position=path.locate(play.m);
      find('[data-satellite]').href=mapsUrl(world.data.origin,position,'satellite',18);
    }
  }

  function pose() {
    const m=play.m;
    const near=play.remaining;
    const showGoods=play.choosing || !!play.side;
    const turn=play.line.pose(m-6).yaw-play.line.pose(m+6).yaw;
    const sway=play.side*edge(24,8,near)*edge(0,4,near);
    const offset=.76*sway;
    const bank=still?0:.145*Math.sin(turn)+sway*.041;
    return {line:play.line,m,time,phase,offset,bank,count:play.gifts.length,orbit,overview,quiet:still,
      dusk:lightMode?lightMode-1:edge(820,4860,m),
      pair:showGoods?play.pair:null,stop:stations[play.picks.length],side:play.side};
  }

  function draw(photo=false) {
    const view=pose();
    if(!picture||photo) {
      visual.draw({...view,pair:null},{width:980,height:460});
      picture=photograph(canvas);
    }
    visual.draw(view);
  }

  function enterPaper(reason) {
    stop();
    visual?.dispose();
    const next=canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas=next;
    visual=paperRide(canvas,world,path,atlas);
    root.dataset.view='paper';
    ui.level.textContent='平面 · 非导航';
    for(const dir of ['turn-back','turn-next','light'])action(dir).hidden=true;
    orbit=0;
    message(reason+'，已打开平面骑行。',4900);
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(stillTimer);
    frame=last=0;
  }
  function wake() {
    clearTimeout(stillTimer);
    if(!frame&&started&&!signal.aborted&&!document.hidden)frame=requestAnimationFrame(run);
  }
  async function loadFilm(){
    const [{filmStudio},{composeRide}]=await Promise.all([
      import('../fair/geo-film.mjs'),import('./film.mjs'),
    ]);
    if(signal.aborted)return;
    studio=filmStudio(root,signal,{
      compose:composeRide,title:'赶集短片',backTo:'赶集票',filename:'行唐-骑车去口头集',
    });
  }
  function prepareFilm(){
    if(!preparing)preparing=loadFilm().catch(error=>{
      preparing=undefined;
      if(!signal.aborted)console.warn('赶集短片未加载',error);
    });
    return preparing;
  }
  async function film(){
    const control=action('film');
    if(!studio) {
      control.disabled=true;
      await prepareFilm();
      control.disabled=false;
      if(signal.aborted||!play.finished)return;
      if(!studio){message('短片未加载，请检查网络后重试。');return;}
    }
    studio.open({
      flat:root.dataset.view==='paper',reduced:reduced(),monitor:sounding,source:canvas,
      path,play,road,draw:visual.draw,missing:atlas.missing.join('、'),
      restore(){if(!signal.aborted&&play.finished)draw();},
    });
  }
  function finish(){
    sound.delivered('finish');
    if(sounding)finishTimer=setTimeout(()=>sound.pause(),1660);
    stop();
    ticket=rideTicket(play,path,picture);
    action('enlarge').replaceChildren(ticket);
    find('.ride-receipt>div span').textContent=play.score+' 分 · '+play.gifts.filter(g=>g.score).length+' 篮成礼';
    action('enlarge').focus({preventScroll:true});
    message('');
  }
  function afterMove(before) {
    const n=play.picks.length;
    if(n>before && n%3===0) {
      const gift=play.gifts.at(-1);
      if(n===9)void prepareFilm();
      if(!play.finished){
        sound.delivered(gift.kind);
        message(gift.kind==='loose'?'这篮散装，也能送到':orders[gift.kind]+'成篮　+'+gift.score);
      }
    }
    refresh();
    if(play.finished)finish();
  }
  function run(now) {
    frame=0;
    if(signal.aborted||document.hidden)return;
    if(!play.paused&&!play.finished&&!info.open) {
      const dt=last?Math.min(.09,(now-last)/1000):0;
      last=now;
      const n=play.picks.length;
      if(!still) {
        time+=dt;
        play.advance(dt);
        phase+=dt*Math.min(8.7,play.speed*.524);
      }
      sound.update(play.speed,play.gifts.length);
      afterMove(n);
    }
    draw();
    if(!play.paused&&!play.finished&&!info.open) {
      if(!still&&play.speed>.01)wake();
      else if(!still||sounding)stillTimer=setTimeout(wake,still?74:48);
    }
  }
  function nextStop(){
    const n=play.picks.length;
    play.step();
    afterMove(n);
    wake();
  }
  function pick(index) {
    if(!play.pick(index))return;
    sound.selected(play.pair[index]);
    if(still)nextStop();
    else {
      refresh();
      wake();
    }
    if(!play.finished)canvas.focus({preventScroll:true});
  }
  async function listen(on) {
    if(!on){
      sounding=false;
      sound.close();
      updateButtons();
      return;
    }
    audio.disabled=true;
    try{
      const ok=await sound.activate();
      if(!signal.aborted&&ok) {
        sounding=true;
        if(play.paused || document.hidden)sound.pause();
        updateButtons();
        wake();
      }
    }catch(error){
      if(!signal.aborted){
        sounding=false;
        message(error.message||'声音未开启，请再试一次。');
        updateButtons();
      }
    }finally{audio.disabled=false;}
  }
  function rest(){
    if(!started||play.finished||play.paused)return;
    stop();
    play.paused=true;
    sound.pause();
    refresh();
    wake();
  }
  function go() {
    if(!play.paused)return;
    orbit=0;
    overview=false;
    play.paused=false;
    last=0;
    if(sounding)void listen(true);
    if(still && !play.choosing)nextStop();
    else refresh();
    if(!play.finished)canvas.focus({preventScroll:true});
    wake();
  }
  function switchPace(value){
    pace=value;
    still=value==='step';
    play.scenic=value==='scenic';
    updateButtons();wake();
  }
  function again(){
    clearTimeout(finishTimer);
    lightMode=0;
    if(sounding)void listen(true);
    gameSeed=(gameSeed+1)>>>0;
    play=rideGame(path,gameSeed,road);
    time=phase=orbit=0;last=0;
    picture=ticket=null;
    action('enlarge').replaceChildren();
    find('.ride-large img').removeAttribute('src');
    overview=false;
    switchPace(pace);
    refresh(true);
    canvas.focus({preventScroll:true});
  }
  function handleLoss(event) {
    event.preventDefault();
    if(root.dataset.view!=='three')return;
    studio?.interrupt('三维画面已中断，请返回后用平面版重录。',true);
    enterPaper('三维画面中断');
    rest();wake();
  }
  function end(place){
    lifetime.abort();
    stop();
    clearTimeout(toastTimer);
    clearTimeout(finishTimer);
    sound.close();
    visual?.dispose();
    root.hidden=true;
    root.replaceChildren();
    for(const key of ['view','metres','state','score','pace','collected','light'])delete root.dataset[key];
    leave(place);
  }

  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    if(button.dataset.pace){switchPace(button.dataset.pace);return;}
    switch(button.dataset.ride){
      case 'exit':
        if(started&&play.picks.length&&!play.finished&&!play.paused)rest();
        else end();
        break;
      case 'market':end('market');break;
      case 'dismiss':button.closest('dialog').close();break;
      case 'info':rest();info.showModal();info.scrollTop=0;break;
      case 'audio':void listen(!sounding);break;
      case 'pause':if(play.paused)go();else rest();break;
      case 'go':go();break;
      case 'height':overview=!overview;updateButtons();wake();break;
      case 'turn-back':orbit+=Math.PI/4;wake();break;
      case 'turn-next':orbit-=Math.PI/4;wake();break;
      case 'light':lightMode=(lightMode+1)%3;updateButtons();wake();break;
      case 'photo':
        draw(true);
        message('这张风景会印在赶集票上');
        break;
      case 'left':pick(0);break;
      case 'right':pick(1);break;
      case 'skip':nextStop();break;
      case 'again':again();break;
      case 'film':void film();break;
      case 'enlarge':
        find('.ride-large img').src=ticket.toDataURL();
        large.showModal();large.scrollTop=0;
        break;
      case 'save':{
        const a=document.createElement('a');
        a.href=ticket.toDataURL();
        a.download='西李庄到口头集-赶集票.png';
        a.click();
        break;
      }
    }
  },{signal});
  root.addEventListener('pointerdown',e=>{
    if(e.target!==canvas||!play.paused||root.dataset.view!=='three')return;
    drag={id:e.pointerId,x:e.clientX,yaw:orbit};
    canvas.setPointerCapture(e.pointerId);
  },{signal});
  root.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id||!play.paused)return;
    orbit=drag.yaw+(e.clientX-drag.x)/canvas.clientWidth*5;
    wake();
  },{signal});
  root.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  document.addEventListener('keydown',e=>{
    if(!started||e.metaKey||e.ctrlKey||e.altKey||e.repeat||info.open||large.open||play.finished)return;
    if(e.code==='Escape'||(e.code==='Space'&&!e.target.closest('button'))) {
      e.preventDefault();if(play.paused)go();else rest();
    }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();
      const right=e.code==='ArrowRight';
      if(play.paused&&root.dataset.view==='three'){
        orbit+=right?-Math.PI/4:Math.PI/4;wake();
      }else pick(right?1:0);
    }
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){rest();stop();sound.pause();}
    else wake();
  },{signal});
  window.addEventListener('blur',rest,{signal});
  window.addEventListener('resize',wake,{signal});
  const preference=()=>{
    const step=reduced();
    if(step!==still){switchPace(step?'step':'auto');if(started)rest();}
  };
  matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',preference,{signal});
  const observer=new MutationObserver(preference);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});

  // Let each built layer paint before starting the next one. Closing, even from
  // a hidden tab, immediately releases a pending frame and its partly built scene.
  const messageLine=ui.loading.querySelector('span');
  function stage(text) {
    signal.throwIfAborted();
    if(text)messageLine.textContent=text+'…';
    return new Promise((resolve,reject)=>{
      const cancel=()=>{
        cancelAnimationFrame(id);
        reject(signal.reason);
      };
      const id=requestAnimationFrame(()=>{
        signal.removeEventListener('abort',cancel);
        resolve();
      });
      signal.addEventListener('abort',cancel,{once:true});
    });
  }
  async function load() {
    root.dataset.view='loading';
    const art=Promise.all([import('./scene.mjs'),import('./verge.mjs').then(module=>module.loadProps())])
      .catch(error=>{console.warn('骑行模型载入失败',error);return null;});
    const [content,model]=await Promise.all([loadAtlas(world,signal),art]);
    if(signal.aborted)return;
    atlas=content;
    if(model&&atlas.terrain&&atlas.cover) {
      try{
        if(canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})) {
          visual=await model[0].rideScene(canvas,world,path,atlas,model[1],print,stage);
          if(signal.aborted){visual.dispose();return;}
          root.dataset.view='three';
          ui.level.textContent='路网推算 · 非导航';
          canvas.addEventListener('webglcontextlost',handleLoss,{signal});
          draw();
        }
      }catch(error){
        if(signal.aborted)return;
        console.warn('骑行三维初始化失败',error);
        enterPaper('三维画面未能绘制');
      }
    }
    const missing=atlas.missing.join('、');
    if(!visual)enterPaper(missing?missing+'未载入':!model?'模型未载入':'设备暂时无法显示三维');
    else if(missing)message(missing+'未载入，可稍后重新进入。',4600);
    started=true;
    refresh(true);
    if(document.hidden)rest();
    else canvas.focus({preventScroll:true});
    wake();
  }
  void load().catch(error=>{
    if(signal.aborted)return;
    console.error('骑行未能载入',error);
    ui.loading.textContent='未能载入，请回村后重试。';
    ui.loading.hidden=false;
  });
}
