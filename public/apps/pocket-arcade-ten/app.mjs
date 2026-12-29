import {BOOK_KEY,loadBook,previousGames} from './collection.mjs';
import {Relay,chartNames,relayRecord} from './relay.mjs';
import {bellScore,bellWave,performanceAudio} from './score.mjs';
import {ArcadeSound} from './sound.mjs';
import {colors,marks,margin,stageHeight} from './art.mjs';
import {reducedMotion} from './core.mjs';
import {readTide} from './tide.mjs';
import {openTide} from './tide-view.mjs';

const $=selector=>document.querySelector(selector);
const canvas=$('#stage');
const ctx=canvas.getContext('2d');
if (!ctx) throw Error('浏览器无法打开游戏画面');
const storage=window.HubStorage;
const book=loadBook(localStorage);
const sound=new ArcadeSound(book,notice);
const overlay=$('#overlay');
const settings=$('#settings');

let run, mode='lobby', pointer=null, frame=0, lastFrame=0, toastTimer;
let keyboardIsland=-1;

function notice(text) {
  $('#notice').textContent=text;
  $('#notice').hidden=!text;
}

function save() {
  try {
    localStorage.setItem(BOOK_KEY,JSON.stringify(book));
    notice('');
  } catch {
    notice('保存失败，请在工作台检查存档状态。');
  }
}

function storageStatus() {
  const {state,message}=storage.status;
  const label=storage.guest ? (message?.includes('临时存储不可用')?message:'关闭标签页后清除访客记录') :
    ({saved:'已保存',pending:'正在保存',saving:'正在保存',conflict:'请处理存档冲突',offline:'离线存档'})[state]||'请检查存档';
  for (const node of document.querySelectorAll('.save-label')) {
    node.textContent=label;
    node.hidden=node.closest('aside')&&!['offline','conflict','error'].includes(state);
  }
}

function showHistory() {
  const history=$('#history');
  const archive=$('#archive');
  const add=(name,text)=>{
    const item=document.createElement('li');
    const value=document.createElement('span');
    value.textContent=text;
    item.append(name,value);
    history.append(item);
  };
  const old=relayRecord(book.relay);
  if(old.attempts||old.best||old.clears) add('月灯接力',old.clears+' 次全通 · '+old.best+' 分'+(old.fastest?' · 最快 '+old.fastest+' 秒':''));
  for (const entry of previousGames(book.records,localStorage)) {
    add(entry.title,entry.unreadable?'读取失败，可从工作台导出检查':
      entry.stars?entry.solved+' / 6 关 · '+entry.stars+' 星':
      entry.wave?'第 '+entry.wave+' 波进行中':
      entry.id==='potato'?(entry.best?'最深 '+entry.best+' 波':'已玩 '+entry.plays+' 次'):
      entry.plays+' 次 · '+entry.best+' 分');
    if(entry.wave) {
      const button=$('#expedition');
      button.hidden=false;
      button.textContent='继续旧远征 · 第 '+entry.wave+' 波';
      button.onclick=async()=>{
        button.disabled=true;
        try {
          await storage.flush();
          location.assign(new URL('./rogue/index.html?play=1',document.baseURI));
        } catch {
          button.disabled=false;
          archive.close();
          notice('请先在工作台处理存档冲突，再打开旧远征。');
        }
      };
    }
  }
  $('#history-open').hidden=!history.childElementCount;
  $('#history-open').onclick=()=>archive.showModal();
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent=message;
  if (message) toastTimer=setTimeout(()=>$('#toast').textContent='',3100);
}

function release() {
  if (!run) return;
  run.game.keys={};
  if(pointer!==null) {
    run.game.onPointer('cancel',0,0);
    if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
    pointer=null;
  }
}

function stop() {
  cancelAnimationFrame(frame);
  lastFrame=0;
  release();
  sound.pause();
}

function lobby() {
  const practice=run?.practice?run.chapter.id:'';
  const returning=!!run;
  stop();
  mode='lobby';
  run=undefined;
  $('#player').hidden=true;
  $('#lobby').hidden=false;
  const record=relayRecord(book.trilogy);
  $('#record').hidden=!record.clears;
  $('#record').textContent='全通 '+record.clears+' 次 · 最佳 '+record.best+' 分 · 最快 '+record.fastest+' 秒';
  if(returning) $(practice?'[data-run="'+practice+'"]':'#relay-start').focus({preventScroll:true});
}

function start(practice) {
  stop();
  run=new Relay({practice,toast,
    sound:(...args)=>sound.effect(...args),
    cue:(hits,target)=>sound.cue(hits,target),
  });
  if(!practice) {
    const record=relayRecord(book.trilogy);
    record.attempts++;
    book.trilogy=record;
    save();
  }
  $('#lobby').hidden=true;
  $('#tide-error').hidden=true;
  $('#player').hidden=false;
  enter();
}

function enter(message='') {
  const chapter=run.chapter;
  keyboardIsland=-1;
  $('#game-title').textContent=chapter.name;
  $('#game-hint').textContent=chapter.hint;
  $('#relay-time').max=chapter.seconds;
  const controls=$('#controls');
  controls.replaceChildren();
  controls.classList.remove('on-beat');
  controls.style.removeProperty('--beat');
  function button(key,text) {
    const b=document.createElement('button');
    b.textContent=text;
    b.dataset.action=key;
    b.onclick=()=>{
      if(mode!=='play'||!syncBells())return;
      run.game.action(key);
      canvas.focus({preventScroll:true});
      refresh();
    };
    controls.append(b);
  }
  if(run.index===0)button('undo','撤销选岛');
  if(run.index===1)button('pulse','冻结夜影 · 3 秒');
  if(run.index===2) ['左铃','中铃','右铃'].forEach((name,i)=>button(String(i),marks[i]+' '+name));
  toast(message);
  resize();
  play();
}

function play() {
  mode='play';
  sound.unlock();
  sound.playMusic(run.index===1?'battle':'garden',run.chapter.id,run.game);
  canvas.focus({preventScroll:true});
  lastFrame=performance.now();
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(animate);
}

function show(title,text,actions,{score='',phrase=[],accents=[]}={}) {
  mode='dialog';
  cancelAnimationFrame(frame);
  release();
  sound.stopMusic();
  $('#panel-title').textContent=title;
  $('#result-text').textContent=text;
  $('#result-score').textContent=score;
  $('#result-score').hidden=!score;
  const song=$('#song');
  song.hidden=!phrase.length;
  song.replaceChildren();
  for(const [i,note] of phrase.entries()) {
    const marker=document.createElement('span');
    marker.textContent=marks[note];
    marker.style.color=colors[note];
    marker.dataset.note=String(note);
    if(accents[i])marker.className='accent';
    song.append(marker);
  }
  const buttons=overlay.querySelector('.actions');
  buttons.replaceChildren();
  if(phrase.length) {
    const audio=bellWave(performanceAudio(phrase,accents));
    const url=URL.createObjectURL(new Blob([audio],{type:'audio/wav'}));
    overlay.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
    if(book.sfx) {
      const replay=document.createElement('button');
      replay.className='listen primary';
      replay.textContent='听我的铃谱';
      replay.onclick=()=>sound.replay(url,index=>{
        for(const [i,node] of [...song.children].entries())node.classList.toggle('playing',i===index);
      });
      buttons.append(replay);
    }
    const recording=document.createElement('a');
    recording.setAttribute('aria-label','保存音乐 · WAV');
    recording.append('保存音乐',Object.assign(document.createElement('span'),{textContent:'WAV'}));
    recording.download='星海三章-我的风铃曲.wav';
    recording.href=url;
    const scoreLink=document.createElement('a');
    scoreLink.setAttribute('aria-label','保存铃谱 · MIDI');
    scoreLink.append('保存铃谱',Object.assign(document.createElement('span'),{textContent:'MIDI'}));
    scoreLink.download='星海三章-我的风铃曲.mid';
    scoreLink.href='data:audio/midi;base64,'+btoa(String.fromCharCode(...bellScore(phrase)));
    const duet=document.createElement('button');
    duet.className='duet';
    duet.textContent='把铃谱变成对奏挑战';
    duet.setAttribute('aria-haspopup','dialog');
    duet.onclick=()=>openTide(sound,phrase,accents);
    buttons.append(duet,recording,scoreLink);
  }
  for (const [i,[name,action]] of actions.entries()) {
    const b=document.createElement('button');
    b.textContent=name;
    if(!i&&!phrase.length)b.className='primary';
    b.onclick=()=>{overlay.close();action();};
    buttons.append(b);
  }
  overlay.showModal();
}

function pause(leaving=false) {
  if(mode!=='play')return;
  stop();
  show(leaving?'结束这一局？':'已暂停',run.chapter.hint,[
    ['继续游戏',play],
    [run.practice?'重新练习':'重新开始',()=>start(run.practice?run.chapter.id:undefined)],
    ['返回大厅',lobby],
  ]);
}

function updateResult() {
  if (run.state==='next') {
    const next=run.index===0?'按航线依次点亮 '+run.order.map(i=>chartNames[i]).join('、'):'按刚才的拾星顺序敲铃';
    release();
    run.advance();
    enter(next);
    return;
  }
  if (run.state==='lost') {
    show('这一章还差一点',run.message,[
      ['重试本章',()=>{run.retry();enter();}],
      ['返回大厅',lobby],
    ],{score:'本章 '+run.game.score+' 分'});
    return;
  }
  if(run.state==='won') {
    if (!run.practice) {
      book.trilogy=run.settle(book.trilogy);
      save();
    }
    const harmony=run.index===2?' · 合拍 '+run.game.accents.filter(Boolean).length+' 次':'';
    const text=run.practice?run.message:'用时 '+run.elapsed.toFixed(1)+' 秒，十二颗星都写进了铃谱。';
    show(run.practice?'练习完成':'星海三章 · 全通',text,[
      [run.practice?'再练一次':'再玩一次',()=>start(run.practice?run.chapter.id:undefined)],
      ['返回大厅',lobby],
    ],{score:'本局 '+run.score+' 分'+harmony+(run.practice?'':' · 最佳 '+book.trilogy.best+' 分'),
      accents:run.game.accents,
      phrase:run.index===2?run.game.played:[]});
  }
}

function text(selector,value) {
  const node=$(selector);
  if(node.textContent!==value)node.textContent=value;
}

function paint() {
  const g=run.game;
  ctx.save();
  g.draw(ctx);
  if(run.index===0&&keyboardIsland>=0) {
    const n=g.nodes[keyboardIsland+1];
    ctx.beginPath();ctx.arc(n.x,n.y,107,0,Math.PI*2);
    ctx.strokeStyle='#fff9d1';ctx.lineWidth=8;ctx.stroke();
  }
  ctx.restore();
  let goal,description;
  if(run.index===0) {
    goal='合计 '+g.previewTotal+' / '+g.target;
    const values=g.nodes.slice(1).map(n=>n.count);
    description='目标 '+g.target+'。按 1 到 6 依次选岛，或用方向键和回车。数字为 '+values.join('、');
    const undo=$('[data-action=undo]');
    undo.toggleAttribute('disabled',g.path.length===1||!!g.trace.length);
    const preview=g.path.length+g.trace.length;
    const guide=g.stranded||(preview===4&&g.previewTotal!==g.target)?
      (g.trace.length?'回划到上一座岛，或松手在海面取消。':'凑不出目标数，撤销一步再试。'):
      preview===4?'在岛上松手，沿这条航线出发。':
      preview===3?(g.trace.length>1?'再连最后一座岛，回划可以改选。':'选最后一座岛，点撤销可以改选。'):
      preview===2?'再选两座岛，合计还差 '+(g.target-g.previewTotal)+'。':run.chapter.hint;
    text('#game-hint',guide);
  } else if(run.index===1) {
    goal=g.collected+' / 12 '+'♥'.repeat(g.hp);
    const remaining=g.stars.filter(star=>!star.lit).map(star=>star.number);
    description=chartNames[g.chart]+'，剩余 '+remaining.join('、')+' 号星。按 1 到 4 连星，退格撤回，方向键移动，空格冻结夜影。';
    if(g.plan.length)description+='航线 '+g.plan.map(star=>star.number).join('、')+'。';
    const hint=g.trace.length?'划回上一颗可改线，在星星上松手出发。':
      !g.started?run.chapter.hint:
      g.ice?'趁夜影冻住，一笔连星让和声响起。':
      g.charged?'黑影靠近时点冻结，每幅星图能用一次。':
        '再收 '+remaining.length+' 颗星，冻结就能充能。';
    text('#game-hint',hint);
    const pulse=$('[data-action=pulse]');
    pulse.toggleAttribute('disabled',!g.started||!g.charged);
    if (!g.charged) text('[data-action=pulse]',g.ice?'夜影已冻结':'点亮本图后充能');
    else text('[data-action=pulse]','冻结夜影 · 3 秒');
  } else {
    goal=g.hits+' / 12 '+'♥'.repeat(g.hearts);
    description='敲'+['左','中','右'][g.target]+'铃。按 1、2、3 对应左、中、右。';
    text('#game-hint',g.started?'光标进入金区时，敲亮铃多得 80 分。':'先点下方金色的'+['左','中','右'][g.target]+'铃，第一拍不限时。');
    const controls=$('#controls');
    controls.style.setProperty('--beat',Math.min(100,Math.round(g.elapsed/g.period*100))+'%');
    controls.classList.toggle('on-beat',g.perfect);
    for(const b of controls.children) {
      const current=String(b.dataset.action===String(g.target));
      if(b.dataset.current!==current)b.dataset.current=current;
    }
  }
  if (canvas.getAttribute('aria-label')!==description)canvas.setAttribute('aria-label',description);
  text('#goal',goal);
  text('#points',run.score+' 分');
  text('#countdown',Math.ceil(run.left)+' 秒');
  $('#relay-hud').classList.toggle('urgent',run.left<=5);
  $('#relay-time').value=run.left;
}

function refresh() {
  paint();
  if (run.state!=='play') updateResult();
}

function resize() {
  if(!run)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(canvas.clientWidth*ratio);
  canvas.height=Math.round(canvas.clientHeight*ratio);
  ctx.setTransform(canvas.width/960,0,0,canvas.height/stageHeight,0,canvas.height*margin/stageHeight);
  paint();
}

// A press can land between two frames. Advance to its real timestamp before
// judging the note, and restart from that same instant for the next cue.
function syncBells(now=performance.now()) {
  if(run.index!==2)return true;
  if(run.game.started)run.tick((now-lastFrame)/1000);
  lastFrame=now;
  if(run.state==='play')return true;
  refresh();
  return false;
}

function animate() {
  if(mode!=='play'||document.hidden)return;
  const now=performance.now();
  if(lastFrame&&now-lastFrame<(run.started?15:42)) {
    frame=requestAnimationFrame(animate);
    return;
  }
  if(run.index===2) {
    if(!syncBells(now))return;
  } else {
    const dt=Math.min((now-lastFrame)/1000,.1);
    lastFrame=now;
    run.tick(dt);
  }
  if(run.state!=='play') {
    refresh();
    return;
  }
  if(!reducedMotion()||run.started)paint();
  frame=requestAnimationFrame(animate);
}

function point(event) {
  const b=canvas.getBoundingClientRect();
  return [(event.clientX-b.left)*960/b.width,(event.clientY-b.top)*stageHeight/b.height-margin];
}
canvas.addEventListener('pointerdown',event=>{
  if(mode!=='play'||event.button!==0||!event.isPrimary||pointer!==null)return;
  if(!syncBells())return;
  pointer=event.pointerId;
  canvas.setPointerCapture(pointer);
  canvas.focus({preventScroll:true});
  keyboardIsland=-1;
  run.game.onPointer('down',...point(event));
  refresh();
});
canvas.addEventListener('pointermove',event=>{
  if(mode!=='play'||pointer!==event.pointerId)return;
  run.game.onPointer('move',...point(event));
  if(run.index!==2&&reducedMotion())paint();
});
for(const name of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(name,event=>{
    if(pointer!==event.pointerId||mode!=='play')return;
    pointer=null;
    run.game.onPointer(name==='pointerup'?'up':'cancel',...point(event));
    refresh();
  });
}
canvas.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});

canvas.addEventListener('keydown',event=>{
  if(mode!=='play'||pointer!==null||event.metaKey||event.ctrlKey||event.altKey)return;
  const key=event.key;
  const g=run.game;
  if (key==='Escape') {event.preventDefault();pause();return;}
  if (run.index===0) {
    if (/^[1-6]$/.test(key)) keyboardIsland=+key-1;
    else if(key.startsWith('Arrow')) {
      const dx={ArrowLeft:-2,ArrowRight:2,ArrowUp:-1,ArrowDown:1}[key];
      keyboardIsland=keyboardIsland<0?0:(keyboardIsland+dx+6)%6;
      paint();event.preventDefault();return;
    } else if(key==='Backspace'){g.action('undo');paint();event.preventDefault();return;}
    else if(!['Enter',' '].includes(key))return;
    if(event.repeat)return;
    const n=g.nodes[Math.max(0,keyboardIsland)+1];
    g.onPointer('down',n.x,n.y);g.onPointer('up',n.x,n.y);
  } else if(run.index===1) {
    if (/^[1-4]$/.test(key)||key==='Backspace'||key===' ') {
      if(!event.repeat)g.action(key===' '?'pulse':key==='Backspace'?'undo':key);
    } else {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','s','d','w'].includes(key))return;
      g.keys[key]=true;
    }
  } else {
    if (!/^[1-3]$/.test(key)||event.repeat||!syncBells())return;
    g.action(String(+key-1));
  }
  event.preventDefault();
  refresh();
});
window.addEventListener('keyup',event=>{if(run)delete run.game.keys[event.key];});

function hide() {
  if(mode==='play')pause();
  else sound.pause();
}
window.addEventListener('blur',hide);
window.addEventListener('pagehide',()=>{hide();sound.dispose();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});
new ResizeObserver(resize).observe(canvas);
overlay.oncancel=event=>{
  event.preventDefault();
  overlay.close();
  if(run.state==='play')play();else lobby();
};
$('#back').onclick=()=>pause(true);
$('#pause').onclick=()=>pause();
$('#relay-start').onclick=()=>start();
for (const b of document.querySelectorAll('[data-run]'))b.onclick=()=>start(b.dataset.run);

let previousVolumes,fromPlayer=false;
function syncSettings() {
  const muted=!book.music&&!book.sfx;
  $('#mute').textContent=muted?'恢复声音':'全部静音';
  for(const node of document.querySelectorAll('#sound-open use,#game-sound use'))node.setAttribute('href',muted?'#silent-icon':'#sound-icon');
  $('#score').value=book.score==='classic'?'classic':'bells';
  for(const key of ['music','sfx']) {
    $('#'+key+'-volume').value=book[key];
    $('#'+key+'-value').textContent=book[key]+'%';
  }
}
function openSettings() {
  fromPlayer=mode==='play';
  if(fromPlayer)stop();
  mode='settings';
  syncSettings();
  settings.showModal();
}
$('#mute').onclick=()=>{
  sound.pause();
  if(book.music||book.sfx) {
    previousVolumes=[book.music,book.sfx];
    book.music=book.sfx=0;
  } else [book.music,book.sfx]=previousVolumes??[40,65];
  syncSettings();
  save();
};
$('#score').onchange=event=>{sound.pause();book.score=event.target.value;save();};
for (const key of ['music','sfx']) {
  const input=$('#'+key+'-volume');
  input.oninput=()=>{book[key]=+input.value;syncSettings();};
  input.onchange=()=>{
    save();
    sound.unlock();
    if(key==='sfx')sound.effect('collect');
    else sound.playMusic('garden','conquest');
  };
}
settings.onclose=()=>{
  sound.pause();
  if (!fromPlayer)mode='lobby';
  else if(document.hidden||!document.hasFocus()){mode='play';pause();}
  else play();
};
$('#sound-open').onclick=$('#game-sound').onclick=openSettings;
$('#credits-open').onclick=()=>$('#credits').showModal();
window.addEventListener('hub-storage-status',storageStatus);
storageStatus();
showHistory();
syncSettings();
lobby();

$('#tide-open').onclick=()=>openTide(sound,
  [0,1,2,0,2,0,1,2,1,2,0,1],
  [false,true,false,false,true,false,false,true,false,false,true,false]);
if(location.hash.startsWith('#tide=')) {
  const score=readTide(location.hash);
  if(score)openTide(sound,score.phrase,score.accents);
  else {
    $('#tide-error').hidden=false;
    history.replaceState(history.state,'',location.pathname+location.search);
  }
}
