import {shelf,loadStory} from '../stories/catalog.mjs';
import {makeScene} from '../stories/plates.mjs';
import {art,reel,dimensions} from './reel.mjs';
import {address,fromStory,fromText,publicLink,validate,cueAt,limits,readLocal} from './project.mjs';
import {player} from './playback.mjs';
import {outputPanel} from './output.mjs';

const $=id=>document.getElementById(id);
const screen=$('screen'),canvas=screen.getContext('2d',{alpha:false});
const templates=$('templates'),monitor=$('monitor'),scrub=$('scrub');
const loading=$('loading'),notice=$('notice'),source=$('source');
const fields=[$('title'),$('author')],labels=['开场','特写','片尾'];
const position=i=>[.19,.53,.74][i];
const shots=[],presets=[],jump=[];
const formats=Array.from(document.querySelectorAll('.formats button'));
const essentials=[$('open'),$('export'),$('toggle'),$('toggle-picture'),$('audio'),$('focus'),scrub,$('reset')];
let model,film,illustrations,mark,changed=false,request,noticeTimer,retained;
const current=address(location.search);

function tell(text){
  clearTimeout(noticeTimer);
  notice.textContent=text;notice.hidden=false;
  noticeTimer=setTimeout(()=>{notice.hidden=true;},4100);
}

function goTop(){
  window.scrollTo(0,0);
}

function icon(control,id){
  control.querySelector('use').setAttribute('href','#'+id);
}

function reflect(playing){
  const verb=playing?'暂停':'播放';
  icon($('toggle'),playing?'pause':'play');
  $('toggle').setAttribute('aria-label',verb);
  $('toggle-picture').setAttribute('aria-label',verb+'预告片');
}

function stamp(seconds){
  return '00:'+String(Math.floor(seconds)).padStart(2,'0');
}

function draw(t){
  film.paint(canvas,t);
  $('clock').textContent=stamp(t);
  scrub.value=String(Math.round(30*t));
  scrub.style.setProperty('--pos',100*t/model.seconds+'%');
  scrub.setAttribute('aria-valuetext',stamp(t)+' / '+stamp(model.seconds));
  const which=Math.min(2,cueAt(film.cues,t));
  if(mark===which)return;
  mark=which;
  shots.forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(i===which));
    jump[i].parentElement.parentElement.toggleAttribute('data-here',i===which);
  });
}

const transport=player(draw,reflect,()=>tell('声音未能启动，可关闭配乐后重试。'));
function seek(i){
  transport.seek(position(i)*model.seconds);
}
function setDirty(on){
  changed=on;
  $('selection').textContent=model?.source&&!retained?'选择样片':'换画面与配乐';
}

function fieldChanged(index){
  retained=true;
  const input=fields[index];
  if(index<2)model[input.id]=input.value;
  else model.lines[index-2]=input.value;
  setDirty(true);
  ready();
  if(index<2){
    const thumbnail=shots[2].querySelector('canvas');
    reel({...model,format:'wide'},illustrations).paint(thumbnail.getContext('2d'),0,{poster:true});
  }
  const time=index<2?model.seconds-.51:position(index-2)*model.seconds;
  film=reel(model,illustrations);
  transport.seek(time);
  screen.setAttribute('aria-label',model.title+' · 预告片');
}

function ready(){
  fields.forEach(input=>{
    const limit=limits[input.id]||limits.line;
    const length=Array.from(input.value).length;
    if((!input.value.trim()&&input.id!=='author')||length>limit)input.setAttribute('aria-invalid','true');
    else input.removeAttribute('aria-invalid');
  });
  try{
    validate(model);$('why').textContent='';return true;
  }catch(error){
    $('why').textContent=error.message;return false;
  }
}

function canvasIn(button,width,height){
  const c=document.createElement('canvas');
  c.width=width;c.height=height;c.setAttribute('aria-hidden','true');button.append(c);
  return c.getContext('2d',{alpha:false});
}

function mount(){
  for(const [i,caption] of labels.entries()){
    const card=document.createElement('button');
    card.type='button';card.setAttribute('aria-label','跳至'+caption);
    canvasIn(card,264,154);
    const label=document.createElement('span');
    label.append(caption,document.createElement('small'));
    card.append(label);
    card.addEventListener('click',()=>seek(i));
    shots.push(card);$('shots').append(card);
    const cell=document.createElement('div');
    cell.innerHTML='<div class="linehead"><label for="part'+i+'"><b>0'+(i+1)+'</b>'+caption+'</label>'+
      '<button type="button" aria-label="预览'+caption+'"><svg><use href="#play"/></svg><span></span></button>'+
      '</div><textarea id="part'+i+'" rows="2" autocomplete="off" aria-describedby="why"></textarea>';
    const link=cell.querySelector('button');
    link.addEventListener('click',()=>{seek(i);goTop();});
    const area=cell.querySelector('textarea');
    jump.push(link);fields.push(area);$('lines').append(cell);
  }

  for(const [i,input] of fields.entries()){
    input.maxLength=2*(limits[input.id]||limits.line);
    input.addEventListener('focus',()=>{
      transport.seek(i<2?model.seconds-.51:position(i-2)*model.seconds);
    });
    input.addEventListener('compositionend',()=>fieldChanged(i));
    input.addEventListener('input',event=>{if(!event.isComposing)fieldChanged(i);});
  }
  for(const item of shelf){
    const button=document.createElement('button');
    button.dataset.book=item.id;button.type='button';button.textContent=item.title;
    const c=canvasIn(button,318,205);
    button.prepend(c.canvas);
    makeScene(item.id,.4)(c,318,205,{t:3});
    button.addEventListener('click',()=>{
      if(model.template===item.id)return;
      if(retained||!model.source){
        model.template=item.id;setDirty(true);setup(transport.time);
      }else void choose(item,0);
    });
    presets.push(button);templates.append(button);
  }
}

function setMusic(on){
  const playing=transport.playing;
  transport.pause();
  model.music=on;
  $('audio').setAttribute('aria-pressed',String(on));
  $('audio').setAttribute('aria-label',on?'关闭配乐':'打开配乐');
  icon($('audio'),on?'volume':'mute');
  $('audio').querySelector('span').textContent=on?'配乐':'静音';
  if(playing)void transport.play(model);
}

function disable(locked){
  for(const control of [...essentials,...presets,...formats,...shots,...fields,...jump])control.disabled=locked;
}

function setup(at=0){
  transport.pause();
  const {format,template,seconds,music}=model;
  if(illustrations?.template!==template)illustrations=art(template,1.35);
  film=reel(model,illustrations);
  monitor.dataset.format=format;
  [screen.width,screen.height]=dimensions(format);
  screen.setAttribute('aria-label',model.title+' · 预告片');
  scrub.max=String(seconds*30);
  $('duration').textContent=stamp(seconds);
  presets.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.book===template)));
  formats.forEach(btn=>btn.setAttribute('aria-pressed',String(
    btn.dataset.format===format||Number(btn.dataset.seconds)===seconds)));
  const thumb=reel({...model,format:'wide'},illustrations);
  for(const [i,button] of shots.entries()){
    const {start}=film.cues[i];
    const end=i===2?seconds:film.cues[i].end;
    jump[i].querySelector('span').textContent=start+' – '+end+' 秒';
    button.querySelector('small').textContent=stamp(start);
    thumb.paint(button.querySelector('canvas').getContext('2d'),position(i)*seconds,{subtitle:false,poster:i===2});
  }
  const wash=$('wash');
  illustrations.scene(wash.getContext('2d'),wash.width,wash.height,{t:1});
  const url=publicLink(model);
  $('chapter').hidden=!url;$('chapter').href=$('library').href='shelf.html'+url;
  history.replaceState(null,'',location.pathname+url);
  fields.forEach((input,i)=>{input.value=i<2?model[input.id]:model.lines[i-2];});
  ready();
  setMusic(music);
  mark=undefined;
  transport.seek(at);disable(false);
  loading.hidden=true;
}

function adopt(project,keepText,dirty){
  model=project;retained=keepText;
  setDirty(dirty);setup();goTop();
}

function discard(){
  return !changed||window.confirm('要替换尚未保存的修改吗？选择取消，可先导出工程。');
}

async function choose(item,index){
  transport.pause();
  request?.abort();
  const run=request=new AbortController();
  disable(true);
  loading.hidden=false;
  loading.querySelector('span').textContent='正在布景…';
  const retry=$('retry');retry.hidden=true;
  try{
    const story=await loadStory(item,run.signal);
    if(run.signal.aborted)return;
    adopt(fromStory(story,index,model),false,false);
  }catch(error){
    if(run.signal.aborted)return;
    if(model){
      disable(false);loading.hidden=true;
      tell('没有切换，原内容已保留。请稍后重试。');
      return;
    }
    loading.querySelector('span').textContent='样片没能打开，请检查网络。';
    retry.hidden=false;retry.onclick=()=>void choose(item,index);
    if(!(error instanceof TypeError))console.error(error);
  }
}

function tune(button){
  if(button.getAttribute('aria-pressed')==='true')return;
  const at=transport.time/model.seconds;
  if(button.dataset.format)model.format=button.dataset.format;
  else model.seconds=Number(button.dataset.seconds);
  setDirty(true);
  setup(model.seconds*at);
}

function cinema(full){
  document.body.classList.toggle('cinema',full);
  const control=$('focus');
  control.setAttribute('aria-label',full?'退出放大':'放大预览');
  icon(control,full?'close':'expand');
  control.focus({preventScroll:true});
}

function upload(){
  let pending;
  const mistake=source.querySelector('[role=alert]');
  const file=$('file');
  $('open').addEventListener('click',()=>{
    transport.pause();
    mistake.textContent='';
    source.showModal();
  });
  async function replace(read){
    const id={};
    pending=id;
    $('apply').disabled=$('choose').disabled=true;
    try{
      const copy=await read();
      if(pending!==id||!source.open||!discard())return;
      adopt(copy,true,true);
      $('draft').value='';source.close();
      tell('已放入三镜。切换画面会保留你的文字。');
    }catch(error){
      if(pending===id&&source.open)mistake.textContent=error.message;
    }finally{
      if(pending===id)$('apply').disabled=$('choose').disabled=false;
    }
  }
  source.addEventListener('close',()=>{
    pending=null;
    $('apply').disabled=$('choose').disabled=false;
  });
  $('choose').addEventListener('click',()=>file.click());
  file.addEventListener('change',()=>{
    const local=file.files[0];file.value='';
    if(local)void replace(()=>readLocal(local,model));
  });
  $('apply').addEventListener('click',()=>void replace(()=>fromText($('draft').value,model)));
}

function controls(){
  const toggle=()=>transport.toggle(model);
  $('toggle-picture').addEventListener('click',toggle);
  $('toggle').addEventListener('click',toggle);
  $('audio').addEventListener('click',()=>{
    setMusic(!model.music);setDirty(true);
    tell(model.music?'配乐已开':'预览和导出均已静音');
  });
  $('focus').addEventListener('click',()=>cinema(!document.body.classList.contains('cinema')));
  $('to-preview').addEventListener('click',goTop);
  scrub.addEventListener('input',()=>transport.seek(Number(scrub.value)/30));
  for(const button of formats)button.addEventListener('click',()=>tune(button));

  document.addEventListener('keydown',event=>{
    if(event.isComposing||event.ctrlKey||event.altKey||event.metaKey||!model||document.querySelector('dialog[open]'))return;
    if(event.code==='Escape'&&document.body.classList.contains('cinema'))cinema(false);
    if(!event.target.closest('#monitor')||event.target===scrub)return;
    if(event.code==='ArrowLeft'||event.code==='ArrowRight'){
      event.preventDefault();
      const move=event.code==='ArrowLeft'?-1:1;
      transport.seek(Math.max(0,Math.min(model.seconds,(Math.round(transport.time*30)+move)/30)));
    }
  });
  $('reset').addEventListener('click',()=>{
    if(!discard())return;
    const book=shelf.find(x=>x.id===(model.source?.book||model.template));
    void choose(book,(model.source?.chapter||1)-1);
  });
  for(const id of ['guide','how'])$(id).addEventListener('click',()=>{
    transport.pause();$('notes').showModal();
  });
  const openPanel=outputPanel($('send'),()=>{setMusic(false);setDirty(true);},()=>setDirty(false));
  $('export').addEventListener('click',()=>{
    transport.pause();
    if(!ready()){
      const invalid=document.querySelector('[aria-invalid=true]');
      if(invalid)invalid.focus();
      tell($('why').textContent);return;
    }
    openPanel(model,illustrations);
  });
  const mobile=matchMedia('(max-width:980px)');
  function toggleBack(){
    $('to-preview').hidden=!mobile.matches||window.scrollY<monitor.clientHeight*.57;
  }
  window.addEventListener('scroll',toggleBack,{passive:true});
  window.addEventListener('resize',toggleBack);
  window.addEventListener('beforeunload',event=>{
    if(changed){event.preventDefault();event.returnValue=true;}
  });
}

mount();upload();controls();
void choose(current.book,current.index);
if(current.issue)tell(current.issue);
