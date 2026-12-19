import {
  isWhite, stampTile, motifs, harvest, basketCount, HARVEST_SIZE, hasSeal, VERSES, reply, NOTES, WIND, fly,
} from './rules.mjs';
import {printCloth} from './prints.mjs';

const cap=(a,min,max)=>Math.min(max,Math.max(min,a));
const panels={village:'indigo',orchard:'picking',market:'verses',lake:'flying'};

export function activities(root,progress,{sound,save,notice,complete,wake}) {
  const one=s=>root.querySelector(s),many=s=>Array.from(root.querySelectorAll(s));
  const work=one('.fair-work'),grid=one('.indigo canvas'),ctx=grid.getContext('2d');
  const fruitButtons=many('[data-fruit]'),keys=many('[data-note]'),wind=one('.wind');
  let stage,run,plot,cell=[0,0],stamping=false;
  let phrase,heard=false,flash=-1,index=0,nextBeat=0,input=0,timer=0;
  let aim,kite;
  function start(place) {
    stage=place;
    // Replay attempts never lower the stored best completion.
    run=progress;
    const field={orchard:'picked',lake:'flight',market:'verses'}[place];
    if(field && hasSeal(progress,place))run={...progress,[field]:0};
    work.hidden=false;
    for(const [id,css] of Object.entries(panels))one('.'+css).hidden=id!==stage;
    if(place==='village'){
      plot=progress.print||motifs[0].mask;
      showPlot();
      grid.focus({preventScroll:true});
    } else if(place==='orchard'){
      syncFruit();
      for(const b of fruitButtons)b.style.visibility='hidden';
    } else if(place==='market')playVerse();
    else {
      kite={x:.49,y:.52};
      aim={...kite};
      mark();
    }
  }
  function end() {
    stage=undefined;run=undefined;flash=-1;kite=aim=null;
    work.hidden=true;
    notice('');
  }
  function earned() {
    if(run===progress)save();
    sound.effect('stamp');
    complete(stage);
  }
  function showPlot() {
    printCloth(ctx,plot,1,1,true);
    if(grid.matches(':focus-visible')){
      const [x,y]=cell;
      ctx.strokeStyle='#d44917';ctx.lineWidth=7;ctx.strokeRect(4+x*64,4+y*64,56,56);
    }
    const uniform = plot===0 || plot===65535;
    one('[data-fair="dye"]').disabled=uniform;
    one('.indigo p').textContent=uniform?'换一款纹样，或点几格留下蓝白两色。':'点格子留白，花纹会四面对称。';
    for(const button of many('[data-motif]'))button.setAttribute('aria-pressed',String(motifs[+button.dataset.motif].mask===plot));
    wake();
  }
  function point(e) {
    const box=grid.getBoundingClientRect();
    const x=Math.floor((e.clientX-box.left)/box.width*8), y=Math.floor((e.clientY-box.top)/box.height*8);
    if(x<0||x>7||y<0||y>7)return;
    cell=[x,y];
    if(e.type==='pointerdown')stamping=!isWhite(plot,x,y);
    if(isWhite(plot,x,y)===stamping)return;
    plot=stampTile(plot,x,y);sound.effect('fabric');showPlot();
  }
  grid.addEventListener('pointerdown',e=>{grid.setPointerCapture(e.pointerId);point(e);});
  grid.addEventListener('pointermove',e=>{if(grid.hasPointerCapture(e.pointerId))point(e);});
  grid.addEventListener('focus',showPlot);
  grid.addEventListener('blur',showPlot);

  function syncFruit(){
    one('.picking em').textContent=basketCount(run.picked)+' / '+HARVEST_SIZE;
    for(const [i,b] of fruitButtons.entries())b.hidden=Boolean(run.picked&(1<<i));
  }
  function pick(id) {
    const result=harvest(run,id);
    if(result==='green'){
      sound.effect('miss');notice('这簇还青，找红的再摘。');return;
    }
    if(result!=='picked')return;
    notice('');
    syncFruit();
    sound.effect('fruit',[62,64,66,69,71][basketCount(run.picked)-1]);
    if(hasSeal(run,'orchard'))earned();
    else if(run===progress)save();
    wake();
  }
  function showSequence(advance=false) {
    for(const [i,key] of keys.entries()) {
      key.dataset.active=String(i===flash);
      key.disabled=!heard;
    }
    const words=Array.from(one('.verse-notes').children);
    for(const [i,word] of words.entries()) {
      word.dataset.state=i<input?'ok':(heard?i===input:advance&&i===index-1)?'lit':'';
    }
  }
  function playVerse(){
    phrase=VERSES[run.verses];
    heard=false;index=0;input=0;timer=0;flash=-1;nextBeat=.16;
    one('.verses em').textContent=(run.verses+1)+' / '+VERSES.length;
    one('.verses p').textContent='看亮起的字，听一句，再跟着点。';
    one('.verse-notes').innerHTML=phrase.notes.map((note,i)=>
      `<span><b>${phrase.text[i]}</b><small>${NOTES[note].name}</small></span>`).join('');
    showSequence();wake();
  }
  function advanceSong(dt) {
    timer+=dt;
    if(timer<nextBeat)return;
    if(heard){
      if(flash>=0){flash=-1;showSequence();}
      return;
    }
    if(index<phrase.notes.length){
      flash=phrase.notes[index++];sound.effect('reply',NOTES[flash].pitch);
      nextBeat=timer+.58;
    } else {
      heard=true;flash=-1;
      one('.verses p').textContent='轮到你了。按下方对应的字接唱。';
    }
    showSequence(true);
  }
  function sing(note){
    if(!heard)return;
    const result=reply(phrase,input,note);
    if(result==='miss'){
      sound.effect('miss');
      one('.verses p').textContent='听听这个音，再点「'+NOTES[phrase.notes[input]].name+'」。';
      sound.effect('reply',NOTES[phrase.notes[input]].pitch);
      return;
    }
    one('.verses p').textContent='跟着亮起的字接下去。';
    flash=note;nextBeat=timer+.18;
    input++;
    sound.effect('reply',NOTES[note].pitch);
    if(result==='done') {
      run.verses++;
      if(hasSeal(run,'market'))earned();
      else{if(run===progress)save();playVerse();}
    } else showSequence();
    wake();
  }
  function mark(){
    const n=WIND[run.flight];
    one('.flying em').textContent=run.flight+' / '+WIND.length;
    wind.style.left=n.x*100+'%';wind.style.top=n.y*100+'%';
    wind.setAttribute('aria-label','飞向第'+(run.flight+1)+'个风圈');
  }
  function steer(x,y){
    aim={x:cap(x,.1,.90),y:cap(y,.19,.81)};wake();
  }
  function flyKite(dt,reduced){
    const f=reduced?1:1-Math.exp(-dt*5.1);
    kite.x+=(aim.x-kite.x)*f;kite.y+=(aim.y-kite.y)*f;
    if(fly(run,kite.x,kite.y)){
      sound.effect('glide');
      if(hasSeal(run,'lake'))earned();
      else{if(run===progress)save();mark();}
    }
  }

  function press(button){
    const {motif,fruit,note,fair}=button.dataset;
    if(stage==='village'){
      if(motif!==undefined){
        plot=motifs[Number(motif)].mask;sound.effect('fabric');showPlot();
      } else if(fair==='dye' && plot && plot!==65535){
        progress.print=plot;earned();
      }
    }
    if(stage==='orchard'&&fruit!==undefined)pick(Number(fruit));
    if(stage==='market'){
      if(note!==undefined)sing(Number(note));
      else if(fair==='listen')playVerse();
    }
    if(stage==='lake'&&fair==='wind'){
      const n=WIND[run.flight];steer(n.x,n.y);
    }
  }
  function key(e,dx,dy){
    if(stage==='village'&&e.target===grid) {
      if(e.code==='Space'||e.code==='Enter'){plot=stampTile(plot,...cell);sound.effect('fabric');}
      else if(dx||dy)cell=[(cell[0]+dx+8)%8,(cell[1]+dy+8)%8];
      else return false;
      showPlot();return true;
    }
    if(stage==='lake'&&(dx||dy)){
      steer(aim.x+dx*.044,aim.y+dy*.044);return true;
    }
    if(stage==='market' && /^[1-4]$/.test(e.key)) {sing(Number(e.key)-1);return true;}
    return false;
  }
  return {
    start,end,press,key,steer,pick,
    get playing(){return Boolean(stage);},
    get singing(){return stage==='market';},
    get listening(){return !heard || flash>=0;},
    get beat(){return flash;},
    get flying(){return stage==='lake';},
    get kite(){return kite;},
    get display(){
      if(stage==='village')return {...progress,print:plot};
      if(run && run!==progress){run.night=progress.night;return run;}
      return progress;
    },
    update(dt,reduced) {
      if(stage==='market')advanceSong(dt);
      if(stage==='lake')flyKite(dt,reduced);
    },
    locate({fruits,ready}) {
      if(stage!=='orchard'||!fruits)return;
      for(const [i,button] of fruitButtons.entries()){
        button.style.visibility=ready?'visible':'hidden';
        button.style.left=fruits[i].x*100+'%';button.style.top=fruits[i].y*100+'%';
      }
    },
  };
}
