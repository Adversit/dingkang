import {icon} from '../fair/guide.mjs';
import {asset} from '../files.mjs';
import {district,relics} from './land.mjs';
import {goalFor,fruit,refrain,chimes,endings,nextRelic,unlocked} from './story.mjs';

const routes=[
  ['sandbox','overview','全程沙盘'],['flight','windflight','沿路飞览'],['kite','kite','放纸鸢'],
  ['ride','bike','单车进镇'],['route','route','真实路线'],['fair','village','逛乡集'],
];
const smallGames=[
  ['pool','村口台球'],['cards','口头纸牌'],['ridge','山径闯关'],['guardian','石兽守关'],
  ['indigo','蓝印对花'],['echo','山谷合奏'],['ferry','枣舟过河'],['touhu','投壶'],
];

const button=(id,value,style='')=>`<button type="button" class="${style}" data-bell="${id}">${value}</button>`;
const close=`<button type="button" class="bell-x" aria-label="返回探险" data-bell="close">${icon('close')}</button>`;
const primary=(id,label)=>button(id,label,'bell-strong');
const routeIcon=(id,mark,label)=>button('to-'+id,icon(mark)+label);
const name=(html)=>`<h2 id="bell-title">${html}</h2>`;
const set=(node,value)=>{if(node.textContent!==value)node.textContent=value;};

export function shell(){
  return `<canvas class="bell-world" tabindex="0" aria-label="枣铃赶集。按方向键或 WASD 移动，拖动画面环视，F 互动，空格跳跃，M 打开行囊。"></canvas>
  <div class="bell-glass"></div>
  <div class="bell-play">
    <header>
      <button type="button" data-bell="lead" class="bell-guide">
        <span class="bell-seal">${icon('bell',25)}</span>
        <span class="bell-label"><span class="bell-where"></span><strong class="bell-task"></strong></span>
        <span class="bell-course">${icon('windflight',19)}</span>
      </button>
      <div class="bell-tools">
        <button type="button" data-bell="sound" class="bell-round" aria-label="打开声音"></button>
        <button type="button" data-bell="menu" class="bell-round" aria-label="行囊和地图" title="行囊和地图">
          ${icon('bag',25)}<span>行囊</span>
        </button>
      </div>
    </header>
    <button data-bell="sync" class="bell-warning" hidden></button>
    <div class="bell-stick" aria-hidden="true">
      <i></i><i></i><i></i><i></i><b></b>
    </div>
    <p class="bell-lesson"><span>按住摇杆走 · 滑动画面环视</span><span>WASD 移动 · 拖动环视</span></p>
    <div class="bell-controls">
      <button type="button" class="bell-jump" data-bell="jump" aria-label="跳跃" title="跳跃 · 空格">${icon('jump',25)}<span>跳</span></button>
      <button type="button" class="bell-do" data-bell="act"></button>
    </div>
  </div>
  <p class="bell-prompt" role="status"></p>
  <div hidden class="bell-encore"><p aria-live="polite"></p>${button('finish','收下纪念照')}</div>
  <dialog class="bell-dialog" aria-labelledby="bell-title"></dialog>`;
}

export function hud(root,p){
  const one=sel=>root.querySelector(sel);
  const action=one('.bell-do'),where=one('.bell-where'),task=one('.bell-task');
  const guide=one('.bell-guide'),compass=one('.bell-course'),hint=one('.bell-lesson');
  const soundButton=one('[data-bell=sound]'),notice=one('.bell-prompt'),warning=one('.bell-warning');
  const modal=one('dialog'),concert=one('.bell-encore');
  const surface=one('.bell-world');
  const actNames={dyer:'对话',tree:'摘枣',planks:'搭桥',stage:'伴奏'};
  let feedback,save='',state='',previous='';
  function say(message){
    clearTimeout(feedback);
    set(notice,message);
    feedback=setTimeout(()=>set(notice,''),3280);
  }
  function status(text,next){
    const changed=state!==next;
    save=text;
    state=next;
    warning.hidden=!['conflict','error','offline'].includes(state);
    if(!warning.hidden)set(warning,text);
    const live=one('.bell-status');
    if(live)set(live,save);
    if(changed&&modal.dataset.page==='sync')syncPanel();
  }
  function syncPanel(){
    const detail=state==='conflict'?
      '<p>另一处也更新了旅程。保留本机进度会更新云端，采用云端会先备份这里的进度，再载入最新版本。</p>'+
      '<div class="bell-duo">'+button('keep-local','保留本机进度')+button('use-cloud','采用云端进度')+'</div>':
      state==='guest'?'<p>本次试玩不会写入账号。离开前可以拍照留念。</p>':
      state==='error'?'<p>请回工作台核对登录账号，再打开旅程。</p>':
      state==='saved'?'<p>上次停下的位置和沿途拾珍都已保存。</p>':
      state==='saving'?'<p>正在保存最新的旅程。</p>':button('retry','重试同步','bell-return');
    show('sync',name('存档与同步')+'<p role="status" class="bell-status"></p>'+detail+
      '<p role="alert" class="bell-photo-msg"></p>'+primary('close','回到探险'));
    one('.bell-status').textContent=save;
  }
  async function resolve(action,run){
    const message=one('[role="alert"]');
    const controls=modal.querySelectorAll('button:not([data-bell=close])');
    for(const el of controls)el.disabled=true;
    try{await run(action);}
    catch(error){
      if(modal.dataset.page==='sync'&&state!=='conflict')one('[role="alert"]').textContent=error.message;
      else if(message.isConnected)message.textContent='同步未完成，请联网后重试。';
    }finally{
      for(const el of controls)el.disabled=false;
    }
  }
  function sound(on){
    const label=on?'关闭声音':'打开声音';
    soundButton.setAttribute('aria-label',label);
    soundButton.title=label;
    soundButton.innerHTML=icon(on?'sound':'muted',24);
    soundButton.setAttribute('aria-pressed',String(on));
  }
  function refresh(near,routing,control,moving,treasure){
    const stop=treasure??goalFor(p),arrived=stop===near;
    const dx=stop.x-p.x,dz=stop.z-p.z;
    const m=Math.max(1,Math.round(Math.hypot(dx,dz)));
    const place=district(p.z);
    const line=treasure?'寻找'+treasure.name:p.phase===4?'再看一次演出':stop.task;
    set(where,place+(arrived?'':' · '+m+' 米'));
    set(task,routing?'带路中 · 点此停下':line);
    const title=routing?'停下':arrived?stop.action:'自动带路 · '+line;
    if(guide.title!==title)guide.title=title;
    compass.hidden=arrived;
    if(!arrived)compass.style.transform='rotate('+(Math.atan2(dx,-dz)-control.yaw-.882)+'rad)';
    hint.hidden=control.moved||!!near||routing||moving;
    const identity=routing?'stop':near?.id||'guide';
    if(previous!==identity){
      previous=identity;
      const mark=routing?'stop':near?(near.id==='dyer'?'talk':near.id==='tree'?'orchard':'flower'):'bell';
      const label=routing?'停下':near?(actNames[near.id]||'拾取'):'带路';
      action.innerHTML=icon(mark,26)+'<span>'+label+'</span>';
      action.title=(routing?'停止带路':near?.action||'摇铃带路')+' · F';
      action.setAttribute('aria-label',routing?'停止带路':near?.action||'自动带路');
      action.classList.toggle('bell-ready',!!near&&!routing);
    }
  }
  function show(id,content){
    say('');
    modal.dataset.page=id;
    modal.innerHTML=close+content;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    const target=modal.querySelector('.bell-strong')||modal.querySelector('.bell-x');
    target?.focus({preventScroll:true});
  }
  function dismiss(focus=true){
    if(modal.open)modal.close();
    modal.replaceChildren();
    delete modal.dataset.page;
    if(focus&&!root.hidden)surface.focus({preventScroll:true});

  }
  function invite(){
    if(unlocked(p))return primary('lamp','点亮六面纸灯');
    const next=nextRelic(p);
    if(!next)return '<p>桥那边还有一件宝贝。</p>';
    return button('seek','去找'+next.name,'bell-return');
  }
  function menu(treasure){
    const n=relics.filter((_,i)=>p.finds&(1<<i)).length;
    const list=relics.map((item,i)=>{
      const found=!!(p.finds&(1<<i)),blocked=!nextRelic(p,i);
      const info=found?item.story:blocked?'过桥后再来找。':item.clue;
      return `<div class="bell-item">
        <div><b>${item.name} ${found?'✓':''}</b><p>${info}</p></div>
        ${blocked||found?'':button('find-'+i,'去找')}
      </div>`;
    }).join('');
    show('bag',`${name('枣铃赶集')}
      <p class="bell-summary">${district(p.z)} · ${p.phase===4?'已赴约':goalFor(p).task}</p>
      <div class="bell-actions">${primary('close','继续探险')}${button('photo',icon('camera',20)+'拍张照')}${button('reset-view',icon('repeat',20)+'摆正视角')}</div>
      <div class="bell-trips">${routes.map(row=>routeIcon(...row)).join('')}</div>
      <details><summary>沿途小游戏</summary><div class="bell-games">${smallGames.map(([id,label])=>button('to-'+id,label)).join('')}</div></details>
      ${treasure?button('story',p.phase===4?'再看一次演出':'回到主线','bell-return'):''}
      <details ${treasure?'open':''}><summary>沿途拾珍　${n} / 3</summary>
        <p>集齐三件宝物，点亮一盏能带回家的六面纸灯。顺着左上角的箭头走，点「带路」也能到。</p>
        ${list}</details>
      ${unlocked(p)?invite():''}
      <details><summary>怎么玩</summary>
        <p>左手推摇杆，右手拖动画面环视。点地面能走过去，点左上目标可自动带路。到跟前按右下按钮互动。</p>
        <p>方向键或 WASD 移动，Shift 加速，Q / E 转身，空格跳跃。F 带路或互动，R 摆正视角，M 打开行囊。双指或滚轮可拉近看。</p>
      </details>
      <details><summary>行唐的手艺和歌谣</summary>
        <p>口头镇歌谣、枣木制品和蓝印花都能在行唐县的非遗名录中找到。兰姨的围裙、桥头的声音和小驴的演出，从这里得来灵感。</p>
        <p>街巷与桥是剧情缩景。真实路线可查看公开路网推算。人物、唱词和旋律均为创作。</p>
        <a href="https://www.xingtang.gov.cn/columns/6f921c90-2516-4dce-8554-7a8dbd074a92/202004/23/e4febc9a-6f0e-4831-a258-2766d4ef698f.html" target="_blank" rel="noopener noreferrer">行唐县政府 · 历史文化 ↗</a>
      </details>
      <div class="bell-save"><span class="bell-status"></span>${button('sync','存档与同步')}</div>`);
    one('.bell-status').textContent=save;
  }

  function talk(){
    show('talk',`${name('兰姨')}
      <p>阿果，快！开戏的角儿跑回枣园了。</p>
      <p>接住这串枣铃。谁一听响就竖起两只长耳朵，你就把谁领到口头集。</p>
      ${primary('take','接过枣铃')}`);
  }
  function pick(){
    const tags=fruit.map(({x,y,ripe},i)=>`<button type="button" aria-label="第${i+1}颗 · ${ripe?'熟枣':'青枣'}"
      data-bell="pick-${i}" style="left:${x*100}%;top:${y*100}%"><span>${i+1}</span></button>`);
    show('pick',`<div class="bell-pick-title">${name('摘三颗红枣，喂小驴')}
      <p role="status">熟透的枣子红得发亮　0 / 3</p></div>
      <div class="bell-crop">${tags.join('')}</div>`);
  }
  function picked(index,good,count){
    if(good)one('[data-bell="pick-'+index+'"]').hidden=true;
    const next=modal.querySelector('.bell-crop button:not([hidden])');
    if(good&&next)next.focus({preventScroll:true});
    set(modal.querySelector('[role="status"]'),(good?'小驴嚼得真香':'青枣还涩，再找找')+'　'+count+' / 3');
  }
  function chime(){
    const keys=refrain.map(({item,icon:mark},i)=>button('note-'+i,icon(mark,31)+item));
    show('cross',`${name('敲出过桥的调子')}
      <p>枣木里藏着一座桥。按图案依次敲响木板。</p>
      <div class="bell-pattern">${chimes.map(i=>`<span>${icon(refrain[i].icon)}${refrain[i].item}</span>`).join('')} </div>
      <div class="bell-planks">${keys.join('')}</div>
      <p role="status">先敲枣花</p>`);
  }
  function played(progress,miss){
    for(const [i,el] of [...modal.querySelectorAll('.bell-pattern span')].entries()){
      el.classList.toggle('is-sung',i<progress);
    }
    set(modal.querySelector('[role="status"]'),(miss?'听，换个音。':'')+(progress===0?'先敲':'下一声，')+refrain[chimes[progress]].item);
  }
  function song(){
    show('song',`${name('任师傅')}
      <p>你把主角领回来了！我拿枣木板学了三年，也敲不出它那一声脆响。</p>
      <p>阿果，你想怎么给它伴奏？</p>
      <div class="bell-duo">${endings.map(({name:label},i)=>primary('sing-'+i,label+(p.endings&1<<i?' ✓':''))).join('')}</div>`);
  }
  function sing(line){
    if(line){
      modal.close();
      concert.hidden=false;
      set(concert.querySelector('p'),line);
      root.dataset.concert='';
    }else{
      concert.hidden=true;
      delete root.dataset.concert;
    }
  }
  function keepsake(item){
    const reward=unlocked(p)?'<p>三样齐了！兰姨给你的背包挂上了一盏新灯。</p>':'';
    show('item',`${name(item.name)}<p>${item.story}</p>${reward}${invite()}${button('close','收进行囊','bell-return')}`);
  }
  function lamp(){
    const file=asset('adventure/lantern.html');
    show('lamp',`${name('一盏行唐')}
      <iframe title="一盏行唐 · 滑动转灯" sandbox="allow-scripts" src="${file}"></iframe>
      <div class="bell-duo">
        <a href="${file}" download="一盏行唐.html">带走纸灯</a>
        <a href="${file}" target="_blank" rel="noopener">打开与打印 ↗</a>
      </div>
      <p>左右滑动或按方向键转面。下载的纸灯可以离线玩，也能印在一张 A4 纸上折起来。</p>`);
  }
  function photo(image,choice){
    show('photo',`${name(choice===null?'行唐旅照':endings[choice].title)}
      <div class="bell-card"></div>
      <div class="bell-duo">${primary('save-photo','保存旅照')}
        ${choice===null?button('close','继续探险'):button('again','再演一次')}</div>
      <p class="bell-photo-msg" role="status"></p>
      ${choice===null?'':invite()+button('close','留在集市走走','bell-return')}`);
    one('.bell-card').append(image);
  }
  return {say,status,sound,refresh,menu,talk,pick,picked,chime,played,song,sing,keepsake,photo,lamp,dismiss,syncPanel,resolve,
    get page(){return modal.dataset.page;},
    get box(){return one('.bell-crop').getBoundingClientRect();},
    modal,surface,
  };
}
