import {asset,offline,shareOrigin,takeHome} from '../files.mjs';
import {PLACES, hasSeal, stamps} from './rules.mjs';
import {icon, stories, credits, tool} from './guide.mjs';
import {encounters} from './encounters.mjs';
import {postcard} from './prints.mjs';

const stops=Object.keys(PLACES);
const journey=new URL('/?app=xilizhuang-koutou',shareOrigin()).href;

function listen(fair) {
  if(!fair.print || fair.print===65535)return '';
  return `<a class="fair-song" href="${offline?shareOrigin():''}/?space=play&amp;demo=astra&amp;indigo=${fair.print}" target="_blank" rel="noopener">
    ${icon('flower')}把这块蓝布变成音乐 ↗</a>`;
}

function seal(id,earned) {
  return `<i class="fair-seal" data-earned="${earned}">${PLACES[id].seal}</i>`;
}

function story(fair,success) {
  const place=fair.place, current=PLACES[place], item=stories[place];
  const index=stops.indexOf(place);
  const next=[...stops.slice(index+1),...stops.slice(0,index)].find(id=>!hasSeal(fair,id));
  const onward=success
    ?next?`<button class="fair-primary" data-place="${next}">去${PLACES[next].name} · ${PLACES[next].action}${icon('arrow',18)}</button>`
      :`<button class="fair-primary" data-fair="photo">四枚章集齐了，做张明信片${icon('camera',18)}</button>`
    :`<button class="fair-primary" data-fair="activity">${current.action}${icon('arrow',18)}</button>`;
  return [
    success?item.achievement:current.title,
    `<div class="fair-story">${seal(place,hasSeal(fair,place))}<h3>${item.title}</h3><p>${item.text}</p>
      <p class="fair-aside">${item.extra}</p>${credits(item)}</div>
      ${place==='village'?listen(fair):''}
      ${onward}`,
  ];
}

function album(fair) {
  const done=stops.filter(id=>fair.encounters&encounters[id].bit).length;
  return [`乡集手记 · ${stamps(fair)} / ${stops.length}`,`
    <div class="fair-stops">${stops.map(id=>{
      const done=hasSeal(fair,id);
      return `<button data-place="${id}">${seal(id,done)}<span><b>${PLACES[id].title}</b>
        <small>${done?stories[id].achievement:PLACES[id].action}</small></span>${icon('arrow')}</button>`;
    }).join('')}</div>
    <h3>遇见的人 · ${done} / ${stops.length}</h3>
    <div class="fair-stops fair-people">${stops.map(id=>{
      const {name,bit,action,title}=encounters[id],met=fair.encounters&bit;
      return `<button data-meet="${id}" data-done="${!!met}">${icon(met?'check':'talk')}
        <span><b>${name} · ${met?title:action}</b><small>${PLACES[id].name} · ${met?'已完成，可再玩':'去打声招呼'}</small></span>${icon('arrow')}</button>`;
    }).join('')}</div>${listen(fair)}
    <button class="fair-primary" data-fair="photo">做张明信片 ${icon('camera')}</button>`];
}

function help(saveInfo,flat,loading) {
  return ['西李庄到口头集',`
    <p>拖动画面转身，点地面走动。点花布、枣树和戏台集章，找村民做手艺。底部能直接换景。${flat?'打开三维村镇可以漫步。':'点「漫步」用摇杆走，或点地名自动寻路。'}</p>
    <p class="fair-aside">也可以按方向键走动，按空格体验，按 Esc 返回。接唱时用数字 1 到 4 接音。</p>
    <div class="fair-options">
      ${tool('geo','真实路线','route')}${flat?'':tool('atlas','故事全景','overview')}
      ${tool('road','沿路走','route')}${tool('album','乡集手记','diary')}
      ${tool('story','听本地故事','talk')}
      <button data-fair="switch" ${loading?'disabled':''}>${icon('repeat')}${loading?'正在载入三维':flat?'打开三维村镇':'切到轻量画面'}</button>
      ${offline?tool('restart','重新开场','repeat'):tool('sync','存档与同步','save')}
    </div>
    <p class="fair-aside fair-save">${saveInfo}</p>
    ${takeHome}
    <details><summary>本土资料与素材</summary>
      <p>故事取材于河北省行唐县。在「真实路线」可对照村巷、口头镇和水库。「沿路走」沿公开道路探索，摊位、人物与活动地点是故事创作。</p>
      ${stops.map(id=>`<b>${PLACES[id].title}</b>${credits(stories[id])}`).join('')}
      <p>像素人物为原创。动物、植物和道具选自 Kenney、Quaternius，音乐由浏览器实时演奏。</p>
      <a target="_blank" rel="noreferrer" href="${asset('fair/models/SOURCES.txt')}">查看模型来源与授权 ↗</a>
    </details>`];
}

export function journal(root,fair,{pause,draw}) {
  const dialog=root.querySelector('.fair-dialog');
  const detail=dialog.querySelector('.fair-detail');
  const title=dialog.querySelector('h2');
  function open([label,html]) {
    title.textContent=label;
    detail.innerHTML=html;
    detail.scrollTop=0;
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('.fair-close').focus({preventScroll:true});
    pause();
  }
  function photo(){
    const paper=postcard(draw(),fair);
    open(['行唐明信片',`<figure class="fair-postcard"></figure>
      <div class="fair-options">
        <button data-fair="download" class="fair-primary">${icon('save')}保存图片</button>
        ${tool('copy','邀请来玩','link')}
      </div>
      <p class="fair-message" role="status"></p>${listen(fair)}`]);
    paper.setAttribute('aria-label',PLACES[fair.place].title+'明信片，已盖'+stamps(fair)+'枚章');
    detail.querySelector('figure').append(paper);
  }
  function report(message) {
    const line=detail.querySelector('.fair-message');
    if(line)line.textContent=message;
  }
  async function copy(){
    try {
      await navigator.clipboard.writeText(journey);
      report('游戏链接已复制，发给朋友就能进村。');
    } catch {
      report('请复制下面的链接。');
      const field=document.createElement('input');
      field.value=journey;field.readOnly=true;field.setAttribute('aria-label','游戏链接');
      detail.querySelector('.fair-message').append(field);
      field.select();
    }
  }
  function download(){
    const art=detail.querySelector('canvas');
    art.toBlob(blob=>{
      if(!blob){report('暂时无法生成图片，请重新制作明信片。');return;}
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='行唐-'+PLACES[fair.place].title+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      report('已生成 PNG。若未开始下载，请用浏览器打开本页后重试。');
    },'image/png');
  }
  return {
    get visible(){return dialog.open;},
    close(){dialog.close();},
    story(success){open(story(fair,success));},
    help(...args){open(help(...args));},
    syncStatus(value){const el=detail.querySelector('.fair-save');if(el)el.textContent=value;},
    album(){open(album(fair));},
    photo,download,copy,
  };
}
