import {mark} from './shell.mjs';
import {viewfinderScene} from './viewfinder-scene.mjs';
import {sights,focusAt,framing,sightCamera} from './viewfinder-rules.mjs';
import {printFrame,triptych} from './triptych.mjs';

const controls=`
  <div class="cr-hunt-head">
    <strong></strong>
    <button data-snap="leave">返回飞览</button>
  </div>
  <div class="cr-hunt-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="cr-hunt-tools">
    <p role="status"></p>
    <div class="cr-hunt-keys">
      <button data-snap="pause">暂停</button>
      <button data-snap="left" aria-label="向左移动">${mark('prev')}</button>
      <button data-snap="shutter" aria-label="按下快门">${mark('camera',27)}</button>
      <button data-snap="right" aria-label="向右移动">${mark('next')}</button>
      <button data-snap="slow" aria-pressed="false">慢速</button>
      <button data-snap="again">再拍一组</button>
      <button data-snap="album">保存三联照</button>
    </div>
  </div>
  <div class="cr-hunt-shots"></div>`;

export function viewfinder({table,scene,land,queue,exit,music,chime,showAlbum,reduced}){
  const layer=viewfinderScene();
  const root=document.createElement('section');
  root.className='cr-hunt';
  root.setAttribute('aria-label','行唐寻影');
  root.innerHTML=controls;
  table.insertBefore(root,table.querySelector('.cr-bottom'));
  const button=id=>root.querySelector('[data-snap="'+id+'"]');
  const status=root.querySelector('p'),heading=root.querySelector('strong');
  const reticle=root.querySelector('.cr-hunt-mark');
  const shutter=button('shutter'),proofs=root.querySelector('.cr-hunt-shots');
  const dispose=new AbortController();
  const frames=[];
  let elapsed=0,last,paused=false,slow=false,manual=reduced,step;
  let plate,shot,feedback='',sceneTime=0;
  const complete=()=>frames.length===sights.length;
  const playing=()=>!paused&&!complete()&&!manual&&!document.hidden;
  const speak=text=>{if(status.textContent!==text)status.textContent=text;};
  function synchronize(){
    const done=complete();
    reticle.hidden=shutter.hidden=done;
    button('again').hidden=button('album').hidden=!done;
    button('left').hidden=button('right').hidden=done||!manual;
    button('pause').hidden=button('slow').hidden=done||manual;
    button('pause').textContent=paused?'继续':'暂停';
    button('slow').setAttribute('aria-pressed',String(slow));
    if(done){
      heading.textContent='三景拍齐';
      speak('获得 '+frames.reduce((sum,f)=>sum+f.stars,0)+' / 9 颗星');
    }else{
      const sight=sights[frames.length];
      heading.textContent=(frames.length+1)+' / 3  ·  '+sight.name;
    }
    music(playing(),sceneTime);
    queue();
  }
  function begin(){
    elapsed=0;last=undefined;plate=shot=undefined;paused=!manual&&document.hidden;
    step=frames.length%2?2:-2;
    root.dataset.focus='waiting';
    shutter.disabled=true;
    speak('正在取景…');
    synchronize();
  }
  function pause(value=true){
    if(manual||complete()||paused===value)return;
    paused=value;feedback='';last=undefined;
    synchronize();
  }
  function align(direction){
    if(!manual||complete())return;
    step=Math.min(3,Math.max(-3,step+direction));
    shot=undefined;
    feedback='';
    queue();
  }
  function selectMotion(reduce){
    if(manual===reduce||complete())return;
    manual=reduce;
    step=Math.round((shot?.offset??0)*3);
    last=shot=undefined;feedback='';paused=!manual&&document.hidden;
    synchronize();
  }
  function frame(view){
    const {width:w,height:h}=view;
    const index=Math.min(sights.length-1,frames.length);
    const sight=sights[index];
    const fresh=!plate||plate.width!==w||plate.height!==h;
    if(fresh){
      scene.draw({view,airborne:true,progress:sight.metres,seconds:0,
        evening:sight.evening,photo:true,compose:(...args)=>sightCamera(sight,...args)});
      layer.prepare(sight,w,h,land);
      plate={width:w,height:h};
      const {x,y,radius}=framing(w,h);
      reticle.style.cssText='left:'+x+'px;top:'+y+'px;width:'+radius*2+'px;height:'+radius*2+'px';
      last=undefined;
    }
    const now=performance.now();
    const running=playing();
    if(running&&last!==undefined){
      const delta=Math.min(.12,(now-last)/1000);
      elapsed+=delta*(slow?.43:1);
      sceneTime+=delta;
    }
    last=now;
    if(!complete())shot=focusAt(index,elapsed,manual?step:undefined);
    layer.pose(elapsed,shot.offset);
    scene.drawSubject(layer,view);
    if(complete())return;
    const focus=!!shot.stars;
    const code=focus?'ready':'waiting';
    if(root.dataset.focus!==code)root.dataset.focus=code;
    if(fresh){
      root.dataset.sight=sight.id;
      shutter.disabled=false;
      if(document.activeElement===document.body||document.activeElement===table.querySelector('[data-cr="hunt"]')){
        shutter.focus({preventScroll:true});
      }
    }
    const aim=manual?(step<0?'向右移到框内':'向左移到框内'):paused?'已暂停，点继续':'绿框亮起时拍照';
    if(focus&&running)feedback='';
    speak(feedback||(focus?'对准了，按快门':aim));
    if(running)queue();
  }
  function album(){
    void showAlbum('行唐寻影',canvas=>triptych(canvas,frames),'triptych');
  }
  function capture(){
    if(!shot||complete())return;
    if(!shot.stars){
      feedback=manual?(step<0?'再往右移一点':'再往左移一点'):paused?'先点继续，等它进入绿框':'错过了，等绿框再拍';
      speak(feedback);return;
    }
    const sight=sights[frames.length];
    let take;
    try{
      scene.drawSubject(layer,plate,true);
      take=printFrame(land,sight,shot.stars);
    }catch(error){
      console.warn('本次快门未能保存',error);
      pause();
      feedback='这张没有拍好，再按一次快门';
      speak(feedback);
      return;
    }
    frames.push(take);
    chime(frames.length);
    take.image.setAttribute('aria-label',sight.name+'，'+shot.stars+' 星');
    proofs.append(take.image);
    if(!manual)take.image.animate([{transform:'scale(.7)',opacity:.3},{transform:'scale(1)',opacity:1}],{duration:280});
    feedback='';
    if(!complete())begin();
    else {
      synchronize();
      button('album').focus({preventScroll:true});
      album();
    }
  }

  function clear(){
    for(const {image} of frames)image.width=image.height=0;
    frames.length=0;
    proofs.replaceChildren();
  }
  root.addEventListener('click',event=>{
    const control=event.target.closest('button');
    switch(control?.dataset.snap){
      case 'leave':exit();break;
      case 'pause':pause(!paused);break;
      case 'slow':slow=!slow;synchronize();break;
      case 'shutter':capture();break;
      case 'left':align(-1);break;
      case 'right':align(1);break;
      case 'album':album();break;
      case 'again':clear();begin();break;
      default:if(event.target===root||reticle.contains(event.target))capture();
    }
  });
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||table.querySelector('dialog[open]'))return;
    if(!['ArrowLeft','ArrowRight','Space','KeyP','Escape'].includes(e.code))return;
    if(e.code==='Space'&&e.target.closest('button')&&e.target!==shutter)return;
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return;
    if(e.code==='Escape')exit();
    else if(e.code==='Space')capture();
    else if(e.code==='KeyP')pause(!paused);
    else align(e.code==='ArrowLeft'?-1:1);
  },{capture:true,signal:dispose.signal});
  begin();
  return {frame,pause,selectMotion,playing,elapsed:()=>sceneTime,
    metres:()=>sights[Math.min(sights.length-1,frames.length)].metres,
    dispose(){
    dispose.abort();root.remove();clear();layer.dispose();
  }};
}
