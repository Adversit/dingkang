import {asset,offline,shareOrigin} from '../files.mjs';
import {games} from '../corridor/route.mjs';
import {travelMusic} from './geo-music.mjs';
import {mapPanel,badge} from './geo-panel.mjs';
import {checkBuildings,decodeClearance,decodeTerrain,journey} from './geo-data.mjs';
import {stopNames,blend,preset,follow,magnify} from './geo-camera.mjs';
import {routeInk} from './geo-route.mjs';
import {mapComparison} from './geo-compare.mjs';
import {bindTravel} from './geo-controls.mjs';
import {createPlan} from './geo-plan.mjs';

async function coverPixels(blob){
  const image=await createImageBitmap(blob);
  try{
    if(image.width!==1200||image.height!==1200)throw new RangeError('地表范围不符');
    const buf=document.createElement('canvas');
    buf.width=buf.height=1200;
    const ctx=buf.getContext('2d');
    ctx.drawImage(image,0,0);
    const raw=ctx.getImageData(0,0,1200,1200).data;
    const pixels=new Uint8Array(1200*1200);
    for(let i=0;i<pixels.length;i++)pixels[i]=raw[i*4];
    return pixels;
  }finally{image.close();}
}

export async function loadAtlas(world,signal){
  async function layer(file,method){
    const response=await fetch(asset('data/'+file),{signal});
    if(!response.ok)throw new Error(file+' '+response.status);
    // On a throttled preload Chrome can reject response.blob() despite a complete PNG.
    if(method==='blob')return new Blob([await response.arrayBuffer()],{type:response.headers.get('Content-Type')||''});
    return response[method]();
  }
  const results=await Promise.allSettled([
    layer('terrain.bin','arrayBuffer').then(b=>decodeTerrain(b,world.data.origin)),
    layer('cover.png','blob').then(coverPixels),
    layer('clearance.bin','blob').then(decodeClearance),
    ...['footprints.json','footprints-extra.json'].map(name=>
      layer(name,'json').then(data=>checkBuildings(data,world))),
  ]);
  const missing=['高程','地表','林地净空','建筑','补充轮廓'].filter((_,i)=>results[i].status==='rejected');
  const [terrain,cover,clearance,main,extra]=results.map(r=>r.value);
  return {terrain,cover,clearance,buildings:[...(main||[]),...(extra||[])],missing};
}

export const corridorPlaces = new Set(['sandbox','flight','kite',...games.map(game=>game.id)]);

export function mapEntry(){
  const places=new URLSearchParams(location.search).getAll('map');
  const [place]=places;
  return places.length===1 && (corridorPlaces.has(place)||place==='ride'||Object.hasOwn(stopNames,place))?place:null;
}

export function publish(place){
  if(offline)return;
  if(window.parent!==window){
    window.parent.postMessage({type:'hub:hometown-map',map:place},location.origin);
  }else{
    const url=new URL(location.href);
    if(place)url.searchParams.set('map',place);
    else url.searchParams.delete('map');
    history.replaceState(history.state,'',url);
  }
}

function scaleBar(ruler,mpp){
  const limit=87*mpp;
  const base=10**Math.floor(Math.log10(limit));
  const metres=base*(limit>=5*base?5:limit>=2*base?2:1);
  ruler.style.width=metres/mpp+'px';
  ruler.textContent=metres>=1000?metres/1000+' km':metres+' m';
}

export function openMap(root,world,{place,reduced,onReturn}){
  const path=journey(world);
  const music=travelMusic();
  const lifetime=new AbortController();
  const {signal}=lifetime;
  root.innerHTML=mapPanel();
  root.hidden=false;
  root.dataset.view='loading';
  const one=s=>root.querySelector(s);
  const stage=one('.geo-stage'),overlay=one('[data-geo-overlay]');
  let land=one('[data-geo-land]');
  const paper=one('[data-geo-flat]'),loader=one('.geo-loading');
  const scrub=one('[data-geo=scrub]'),player=one('[data-geo=play]'),mode=one('[data-geo=mode]');
  const ruler=one('.geo-ruler'),distance=one('.geo-value'),north=one('[data-geo=reset] svg');
  const status=one('.geo-status'),sources=one('.geo-info'),share=one('.geo-share');
  const post=one('.geo-post'),image=one('.geo-post img'),progressText=one('.geo-post-wait');
  const saveButton=one('[data-geo=download]');
  const filmButton=one('[data-geo=film]');
  let studio;
  const song=one('[data-geo=music]');
  let sounding=false;
  song.setAttribute('aria-pressed','false');
  let photoUrl,photoSequence=0;
  const tabs=[...root.querySelectorAll('[data-stop]')];
  let ink,landscape,plan,layers,view,trip,noticeTimer,idleTimer;
  let progress=0,playing=false,clean=false,flat=false,framed=true;
  let frame=0,last=0,warning='',ready=false;
  scrub.max=Math.round(path.length);
  function select(name){
    place=name;root.dataset.place=name;
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.stop===place));
    publish(name);
  }
  select(place);

  function message(text){
    clearTimeout(noticeTimer);
    status.hidden=!text&&!warning;
    status.textContent=text||'';
    status.removeAttribute('title');
    if(!text&&warning){
      const full=document.createElement('span'),short=document.createElement('span');
      full.textContent=warning;
      short.textContent=warning.includes('未能载入')?'图层不全':warning.includes('三维')||warning.includes('图形')?'三维不可用':'打开失败';
      status.title=warning;status.append(full,short);
    }
    if(text)noticeTimer=setTimeout(()=>message(),3200);
    else if(warning){
      const retry=document.createElement('button');
      retry.textContent='重试';retry.dataset.geo='retry';
      status.append(retry);
    }
  }
  function readout(){
    const value=Math.round(progress);
    const km=(progress/1000).toFixed(2);
    if(scrub.value!==String(value))scrub.value=value;
    const label=km+' / '+(path.length/1000).toFixed(2)+' km';
    if(distance.textContent!==label){
      distance.textContent=label;
      scrub.setAttribute('aria-valuetext','已行 '+km+' 公里，全程 '+(path.length/1000).toFixed(2)+' 公里');
    }
    scrub.style.setProperty('--fill',progress/path.length*100+'%');
  }
  async function toggleSong(){
    song.disabled=true;song.setAttribute('aria-busy','true');
    if(!sounding)message('正在准备配乐…');
    try{
      const enabled=await music.enable(!sounding);
      if(signal.aborted)return;
      sounding=enabled;
      music.update(progress/path.length,playing,place);
      if(sounding)message(playing?'正在听《风过枣林》':'已开配乐，点「'+player.textContent+'」随路听');
      else message();
    }catch(error){
      if(signal.aborted)return;
      sounding=false;
      message(error.message||'暂时无法发声，可再点一次声音键');
    }finally{
      song.setAttribute('aria-pressed',String(sounding));
      song.title=sounding?'关闭飞行配乐':'打开飞行配乐';
      song.setAttribute('aria-label',song.title);
      song.innerHTML=badge(sounding?'sound':'muted');
      song.disabled=false;song.removeAttribute('aria-busy');
    }
  }
  function playState(running){
    playing=running;
    music.update(progress/path.length,playing,place);
    player.setAttribute('aria-pressed',String(running));
    const label=running?'暂停':progress>=path.length?'重播':progress>0?'继续':'沿路飞';
    if(player.textContent!==label)player.innerHTML=badge(running?'pause':'play')+'<b>'+label+'</b>';
  }
  function home(){return preset(place,path.stops,stage.clientWidth,stage.clientHeight,flat);}
  function tracking(){return follow(path,progress,stage.clientWidth,stage.clientHeight);}
  function transition(target){
    if(!view||reduced())view=target;
    else trip={from:view,target,start:performance.now()};
    wake();
  }
  function jump(name){
    playState(false);trip=null;framed=true;
    select(name);transition(home());
  }
  function change(adjust){
    if(!ready)return;
    trip=null;framed=false;
    if(playing)playState(false);
    adjust(view,flat);
    wake();
  }
  function play(){
    if(!ready)return;
    if(playing){
      playState(false);trip=null;wake();
    }else{
      if(progress>=path.length)progress=0;
      if(place!=='route')select('route');
      if(clean)toggleMarks();
      playState(true);framed=false;
      last=performance.now();
      transition(tracking());
    }
  }

function toggleMarks(){
    clean=!clean;
    const control=one('[data-geo=clean]');
    control.setAttribute('aria-pressed',String(clean));
    control.title=clean?'显示路线标记':'隐藏路线标记';
    control.setAttribute('aria-label',control.title);
    wake();
  }
  function choosePlane(useFlat){
    flat=useFlat;
    if(flat&&!plan)plan=createPlan(paper,world,layers.buildings,layers.cover,layers.terrain?.elevation);
    land.hidden=flat;paper.hidden=!flat;
    root.dataset.view=flat?'flat':'three';
    mode.innerHTML=badge(flat?'cube':'route')+'<span>'+(flat?'三维':'平面')+'</span>';
    mode.title=flat?'切到三维':'切到平面';
    mode.setAttribute('aria-label',mode.title);
    if(framed){
      const target=home();
      if(view)Object.assign(view,{mpp:target.mpp,yaw:target.yaw,tilt:target.tilt});
      else view=target;
    }
    wake();
  }
  function release(){
    clearTimeout(idleTimer);cancelAnimationFrame(frame);frame=0;
    plan?.dispose();landscape?.dispose();
    plan=landscape=null;
  }
  function fallback(text){
    studio?.interrupt('三维画面已中断，请回到地图重拍。',true);
    playState(false);
    trip=null;
    landscape?.dispose();landscape=null;
    warning=text;message();
    choosePlane(true);
  }
  function watchLoss(){
    land.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      if(ready&&landscape)fallback('图形连接已断开，已切到平面图');
    },{signal});
  }
  function wake(){
    if(!ready||frame||document.hidden||signal.aborted||sources.open||share.open||post.open)return;
    clearTimeout(idleTimer);
    frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!ready||document.hidden||signal.aborted)return;
    // Flight and music share elapsed time. Blur and page hiding explicitly stop both.
    const elapsed=Math.max(0,now-last);
    last=now;
    if(playing){
      progress=Math.min(path.length,progress+elapsed*.094);
      if(progress===path.length){
        playState(false);trip=null;
        view=tracking();message('到口头镇了');
      }else if(trip)trip.target=tracking();
      else view=tracking();
      readout();
      if(playing)music.update(progress/path.length,true,place);
    }
    if(trip){
      const t=reduced()?1:Math.min(1,Math.max(0,now-trip.start)/1060);
      view=blend(trip.from,trip.target,t*t*(3-2*t));
      if(t>=1)trip=null;
    }
    const time=reduced()?0:now*.001;
    if(flat)plan.draw(view,clean);
    else {
      try{landscape.draw(view,time);}
      catch(error){
        console.warn('三维地形绘制失败',error);
        fallback('三维绘制中断，已切到平面图');
        return;
      }
    }
    ink.draw(view,progress,flat,time,playing,clean,place);
    for(const key of ['x','z','mpp','yaw'])root.dataset[key]=view[key].toFixed(5);
    north.style.transform='rotate('+(flat?0:view.yaw)+'rad)';
    scaleBar(ruler,view.mpp);
    if(playing||trip)wake();
    else if(!flat&&!reduced()&&(place==='lake'||view.z< -1400||view.mpp>2.8))idleTimer=setTimeout(wake,65);
  }

  function freeze(){
    if(playing)playState(false);
    cancelAnimationFrame(frame);frame=0;clearTimeout(idleTimer);
    if(trip&&framed)view=trip.target;
    trip=null;
  }
  function leave(where){
    lifetime.abort();release();music.dispose();
    clearTimeout(noticeTimer);
    discardPhoto();sources.close();share.close();post.close();
    root.hidden=true;root.replaceChildren();
    publish(null);onReturn(where);
  }
  async function copy(){
    const url=new URL('/?app=xilizhuang-koutou&map='+place,shareOrigin());
    try{
      await navigator.clipboard.writeText(url.href);
      if(!signal.aborted)message('已复制「'+stopNames[place]+'」地图链接');
    }catch{
      if(signal.aborted)return;
      freeze();
      const input=share.querySelector('input');
      input.value=url.href;share.showModal();input.select();
    }
  }

  function discardPhoto(){
    studio?.close();
    photoSequence++;
    image.hidden=true;
    image.removeAttribute('src');
    if(photoUrl)URL.revokeObjectURL(photoUrl);
    photoUrl=null;
  }
  async function prepareFilm(){
    if(studio||filmButton.disabled)return;
    filmButton.disabled=true;
    try{
      const {filmStudio}=await import('./geo-film.mjs');
      if(signal.aborted)return;
      studio=filmStudio(root,signal);
      filmButton.disabled=false;
    }catch(error){
      post.querySelector('footer>span').textContent='短片未载入，请刷新后重试';
      console.warn('短片组件未能加载',error);
    }
  }
  function film(){
    if(!post.open||!studio)return;
    const screen=flat?plan:landscape;
    studio.open({
      path,flat,reduced:reduced(),monitor:sounding,source:flat?paper:land,
      missing:layers.missing.join('、'),
      groundAt:layers.terrain?.groundAt,
      draw:(lens,time)=>screen.draw(lens,flat?true:time),
      restore(){
        if(!signal.aborted&&screen===(flat?plan:landscape)){
          screen.draw(view,flat?clean:reduced()?0:last*.001);
        }
      },
    });
  }
  async function photo(){
    freeze();
    void prepareFilm();
    const serial=++photoSequence;
    saveButton.disabled=true;
    progressText.hidden=false;progressText.textContent='正在印制…';
    post.showModal();
    try{
      const {makeCard}=await import('./geo-print.mjs');
      if(signal.aborted||!post.open||serial!==photoSequence)return;
      const time=reduced()?0:last*.001;
      const canvas=makeCard({
        view,flat,place,framed,journey:path,groundAt:layers.terrain?.groundAt,
        source:flat?paper:land,
        draw:(lens,isPrint)=>{
          if(flat)plan.draw(lens,isPrint||clean);
          else landscape.draw(lens,time);
        },
      });
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(signal.aborted||!post.open||serial!==photoSequence)return;
      if(!blob)throw new Error('生成图片失败');
      photoUrl=URL.createObjectURL(blob);
      image.src=photoUrl;
      await image.decode();
      if(serial!==photoSequence)return;
      progressText.hidden=true;image.hidden=false;
      saveButton.disabled=false;
    }catch(error){
      if(signal.aborted||!post.open||serial!==photoSequence)return;
      console.warn('明信片无法生成',error);
      progressText.textContent='明信片没能印好，请关闭后重试。';
    }
  }
  function download(){
    if(!photoUrl)return;
    const a=document.createElement('a');
    a.href=photoUrl;a.download='行唐-'+stopNames[place]+'.png';a.click();
  }
  post.addEventListener('close',discardPhoto,{signal});

  function seek(m,animate){
    trip=null;framed=false;
    if(place!=='route')select('route');
    if(clean)toggleMarks();
    progress=m;readout();playState(false);
    if(animate)transition(tracking());
    else {view=tracking();wake();}
  }
  const compare = mapComparison(sources,world,path,target=>{
    if(target.key){
      playState(false);trip=null;framed=false;
      select(target.key);view=home();
    }else seek(target.m,false);
    view.x=target.x;view.z=target.z;
    view.yaw=0;view.tilt=1.09;
    view.mpp=180/Math.min(view.width,view.height);
    stage.focus({preventScroll:true});
  },signal);
  scrub.addEventListener('input',()=>{
    seek(+scrub.value===+scrub.max?path.length:+scrub.value,false);
  },{signal});
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const action=button.dataset.geo;
    if(action==='exit'){leave();return;}
    if(action==='retry'){void start();return;}
    if(!ready)return;
    if(button.hasAttribute('data-stop')){jump(button.dataset.stop);return;}
    switch(action){
      case 'mode':
        if(flat&&!landscape){void start();return;}
        if(playing)playState(false);
        trip=null;choosePlane(!flat);break;
      case 'zoom-in':case 'zoom-out':
        change((v,f)=>magnify(v,action==='zoom-in'?1/1.65:1.65,f));break;
      case 'left':case 'right':
        change(v=>{v.yaw+=action==='left'?-.46:.46;});break;
      case 'reset':jump(place);break;
      case 'play':play();break;
      case 'copy':void copy();break;
      case 'photo':void photo();break;
      case 'film':film();break;
      case 'music':void toggleSong();break;
      case 'download':download();break;
      case 'clean':toggleMarks();break;
      case 'info':freeze();compare(view,progress,place);break;
      case 'dismiss':button.closest('dialog').close();break;
      case 'sandbox':case 'flight':case 'ride':case 'road':case 'village':case 'market':case 'lake':leave(action);break;
    }
  },{signal});
  for(const dialog of [sources,share,post]){
    dialog.addEventListener('close',wake,{signal});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();},{signal});
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!sources.open&&!share.open&&!post.open){
      e.preventDefault();leave();
    }
  },{signal});
  bindTravel(stage,change,play,(x,y,radius)=>{
    if(!ready||clean)return;
    const item=ink.pick(x,y,radius);
    if(typeof item==='string')jump(item);
    else if(item!==null)seek(item,true);
  },signal);
  window.addEventListener('blur',freeze,{signal});
  window.addEventListener('focus',wake,{signal});
  document.addEventListener('visibilitychange',()=>document.hidden?freeze():wake(),{signal});
  window.addEventListener('resize',()=>{
    if(!ready)return;
    trip=null;
    if(framed)view=home();
    else {view.width=stage.clientWidth;view.height=stage.clientHeight;}
    wake();
  },{signal});

async function start(){
    if(ready){
      release();
      const fresh=land.cloneNode(false);
      land.replaceWith(fresh);land=fresh;
    }
    ready=false;playState(false);trip=null;
    loader.hidden=false;root.dataset.view='loading';
    warning='';message();land.hidden=false;paper.hidden=true;
    watchLoss();
    const data=loadAtlas(world,signal);
    const model=import('./geo-scene.mjs').catch(error=>{
      console.warn('三维组件暂不可用',error);
      return null;
    });
    try{
      const [loaded,three]=await Promise.all([data,model]);
      if(signal.aborted)return;
      layers=loaded;
      const {buildings,cover,terrain,clearance,missing}=layers;
      ink=routeInk(overlay,world,path,terrain?.groundAt);
      if(missing.length)warning=missing.join('、')+'未能载入';
      if(three&&cover&&terrain&&land.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'})){
        try{landscape=three.openLandscape(land,world,buildings,cover,terrain,clearance);}
        catch(error){console.warn('三维地形暂不可用',error);}
      }
      if(!landscape)warning=(warning||'设备暂时无法显示三维')+'，已打开平面图';
      one('[data-geo-summary]').textContent=(warning?warning+'。':'')+'路网推算 '+(path.length/1000).toFixed(2)+' 公里，共 '+path.stops.length
        +' 个主线节点。当前载入 '+buildings.length.toLocaleString('zh-CN')+' 个建筑轮廓，部分相邻院落可能合并或缺失。';
      choosePlane(!landscape);
      ready=true;readout();message();
      if(document.activeElement===document.body)stage.focus({preventScroll:true});
      wake();
    }catch(error){
      console.error('地图打开失败',error);
      warning='地图暂时无法打开，可重试或回村';message();
      root.dataset.view='unavailable';
    }finally{
      loader.hidden=true;
    }
  }
  void start();
}
