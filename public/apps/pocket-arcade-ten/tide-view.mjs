import {colors,marks} from './art.mjs';
import {reducedMotion} from './core.mjs';
import {bellWave,performanceAudio} from './score.mjs';
import {Tide,tideHash} from './tide.mjs';

const names=['菱形','星形','圆形'];
const element=id=>document.getElementById('tide-'+id);
const skyElement=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);

function constellation(phrase,accents) {
  const sky=element('sky');
  const line=skyElement('polyline');
  const points=[];
  sky.replaceChildren(line);
  const stars=phrase.map((note,i)=>{
    const x=32+i*30+Math.floor(i/4)*3;
    const y=45-note*13-Math.sin(i*.74)*7;
    points.push(x+','+y);
    const star=skyElement('path');
    star.setAttribute('transform','translate('+x+' '+y+') scale('+(accents[i]?1.35:1)+')');
    star.setAttribute('d','M0 -6 Q.6 -1 5 0 Q.6 1 0 6 Q-.6 1 -5 0 Q-.6 -1 0 -6Z');
    star.setAttribute('fill',colors[note]);
    sky.append(star);
    return star;
  });
  line.setAttribute('points',points.join(' '));
  return stars;
}

export function openTide(sound,phrase,accents) {
  sound.pause();
  const game=new Tide(phrase);
  const dialog=document.getElementById('tide');
  const strings=element('strings');
  const stars=constellation(phrase,accents);
  const info=element('info'),hear=element('hear'),undo=element('undo'),hint=element('hint');
  const reset=element('reset'),save=element('save'),link=element('link'),copy=element('copy');
  const url=new URL('./index.html',import.meta.url);
  url.hash=tideHash(phrase,accents);
  link.value=url.href;
  link.hidden=true;
  copy.textContent='复制挑战链接';
  const audible=sound.book.sfx>0;
  hear.hidden=!audible;
  let recording;
  strings.replaceChildren();
  const rows=[0,1,2].map(row=>{
    const button=document.createElement('button');
    button.dataset.string=String(row);
    button.onclick=()=>pluck(row);
    button.append(String(row+1));
    for(let i=0;i<4;i++) {
      const cell=document.createElement('span');
      const target=phrase[row*4+i];
      cell.className='pearl';
      cell.style.setProperty('--target',colors[target]);
      cell.dataset.target=marks[target];
      cell.append(document.createElement('b'));
      button.append(cell);
    }
    strings.append(button);
    return button;
  });

  function paint(direction=0,row=-1) {
    const notes=game.notes;
    let count=0;
    const solved=game.solved;
    for(const [r,button] of rows.entries()) {
      button.classList.remove('suggested');
      button.setAttribute('aria-disabled',String(solved));
      const start=r*4;
      const label=items=>items.slice(start,start+4).map(n=>names[n]).join('、');
      button.setAttribute('aria-label','第 '+(r+1)+' 排，目标 '+label(phrase)+'，当前 '+label(notes));
      const delta=r===row?direction:r===(row+1)%3?-direction:0;
      for(const [i,cell] of [...button.children].entries()) {
        const index=start+i;
        const value=notes[index],match=value===phrase[index];
        if(match)count++;
        stars[index].classList.toggle('lit',match);
        cell.classList.toggle('matched',match);
        cell.style.setProperty('--tone',colors[value]);
        const bead=cell.firstElementChild;
        bead.textContent=marks[value];
        if(delta&&!reducedMotion()) {
          bead.animate([{transform:'translateX('+(-delta*67)+'%) scale(.76)',opacity:.45},
            {transform:'translateX(0) scale(1)',opacity:1}],{duration:205,easing:'ease-out'});
        }
      }
    }
    element('count').textContent=count+' / 12 · '+game.history.length+' 步';
    element('guide').textContent=solved?
      (game.history.length<3?'音珠归位！你拨的弦会在三个小节中循环。':'音珠归位！最后三步各配出一小节弦音。'):
      '让音珠对准上方图案。点一排向右移，下一排会向左移。';
    info.textContent=solved?'对奏完成 · '+game.reply.map(r=>['低潮','涌浪','飞沫'][r]).join(' · '):
      game.history.length?'最后三步决定合奏的弦音。':'点第三排时，第一排也会动。';
    undo.disabled=!game.history.length;
    undo.hidden=hint.hidden=solved;
    save.hidden=reset.hidden=!solved;
    hear.textContent=solved?'听合奏':'听原曲';
    if(!recording&&(audible||solved)) {
      const audio=bellWave(performanceAudio(phrase,accents,game.reply));
      recording=URL.createObjectURL(new Blob([audio],{type:'audio/wav'}));
    }
    if(solved)save.href=recording;
  }

  function discard() {
    sound.pause();
    if(recording)URL.revokeObjectURL(recording);
    recording=undefined;
    save.removeAttribute('href');
  }
  function listen() {
    if(hear.dataset.playing==='true')return sound.pause();
    sound.replay(recording,index=>{
      const playing=index!==-1;
      if(hear.dataset.playing!==String(playing)) {
        hear.dataset.playing=String(playing);
        hear.textContent=playing?'停止播放':game.solved?'听合奏':'听原曲';
      }
      for(const [i,star] of stars.entries())star.classList.toggle('playing',i===index);
      for(const [i,cell] of [...strings.querySelectorAll('.pearl')].entries())cell.classList.toggle('playing',i===index);
    });
  }
  function pluck(row) {
    if(game.solved)return;
    game.play(row);
    if(game.solved)discard();
    else sound.pause();
    sound.unlock();
    paint(1,row);
    if(game.solved) {
      if(audible)listen();
      else reset.focus({preventScroll:true});
      return;
    }
    const left=game.notes[row*4];
    sound.effect(['place','collect','upgrade'][left],.82,left===phrase[row*4]);
  }
  hear.onclick=listen;
  undo.onclick=()=>{
    sound.pause();
    const row=game.history.at(-1);
    game.undo();
    paint(-1,row);
    sound.effect('place',.55);
  };
  hint.onclick=()=>{
    const {steps,row}=game.hint;
    rows[row].classList.add('suggested');
    info.textContent='点第 '+(row+1)+' 排，还需 '+steps+' 步就能复原。';
  };
  reset.onclick=()=>{
    discard();
    game.reset();
    paint();
    rows[0].focus({preventScroll:true});
  };
  copy.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent='已复制 · 发给朋友试试';
    } catch {
      link.hidden=false;
      link.focus();
      link.select();
      link.scrollIntoView({block:'nearest'});
      copy.textContent='请手动复制下方链接';
    }
  };
  dialog.onkeydown=event=>{
    if(event.target===link||event.metaKey||event.altKey||event.ctrlKey||event.repeat)return;
    if(/^[123]$/.test(event.key))pluck(+event.key-1);
    if(event.key==='Backspace'&&!undo.disabled&&!undo.hidden) {
      event.preventDefault();
      undo.click();
    }
  };
  dialog.onclose=()=>{
    discard();
    if(location.hash===url.hash)history.replaceState(history.state,'',location.pathname+location.search);
  };
  paint();
  dialog.showModal();
  rows[0].focus({preventScroll:true});
}
