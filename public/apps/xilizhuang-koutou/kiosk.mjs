import {journey} from './fair/geo-data.mjs';
import {drawPostmark} from './fair/geo-qr.mjs';
import {games} from './corridor/route.mjs';
import {mark} from './corridor/shell.mjs';

function routeLine(stops) {
  const xs=stops.map(p=>p.x), zs=stops.map(p=>p.z);
  const minX=Math.min(...xs), minZ=Math.min(...zs);
  const scale=312/(Math.max(...xs)-minX);
  const height=Math.ceil(16+scale*(Math.max(...zs)-minZ));
  const points=stops.map(({x,z})=>[(10+(x-minX)*scale).toFixed(1),(8+(z-minZ)*scale).toFixed(1)]);
  const line=points.join(' ');
  return `<svg class="show-line" viewBox="0 0 332 ${height}" aria-hidden="true">
    <polyline points="${line}" fill="none" stroke="#633117" stroke-width="6" stroke-linejoin="round"/>
    <polyline points="${line}" fill="none" stroke="#ffcf70" stroke-width="3.2" stroke-linejoin="round"/>
    ${[points[0],points.at(-1)].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#b93c1c" stroke="#fff6db" stroke-width="3"/>`).join('')}
  </svg>`;
}

export function exhibitMarkup(world){
  const {stops,length}=journey(world);
  return `
    <div class="show-arrival">
      <div class="show-content">
        <div class="show-location"><i aria-hidden="true"></i>河北 · 行唐县</div>
        <h1 id="exhibit-title">西李庄<br><span>到口头集</span></h1>
        <figure>${routeLine(stops)}
          <figcaption>西李庄村 <b>${(length/1000).toFixed(2)} 公里</b> 口头镇</figcaption>
        </figure>
        <div class="show-actions">
          <button type="button" data-start="ride" autofocus>${mark('bike',27)}骑车赶集${mark('arrow',21)}</button>
          <button type="button" data-start="sandbox">${mark('overview',21)}全程沙盘</button>
          <button type="button" data-start="flight">${mark('windflight',21)}沿路飞览</button>
          <button type="button" data-start="kite">${mark('kite',21)}纸鸢同行</button>
          <button type="button" data-show-games aria-controls="exhibit-games">${mark('mask',21)}沿途游戏<span>${games.length}</span></button>
          <button type="button" data-start="village">${mark('village',21)}逛村子</button>
          <button type="button" data-start="route">${mark('route',21)}路线与明信片</button>
        </div>
        <div class="show-credit">© OpenStreetMap contributors · 路网推算</div>
      </div>
      <a class="show-model" href="./compare.html" target="_blank" rel="noreferrer">${mark('overview',21)}并排看村镇</a>
      <figure class="show-qr"><canvas width="246" height="246" role="img" aria-label="骑行网页版二维码"></canvas><figcaption>扫码在手机上玩</figcaption></figure>
    </div>
    <section id="exhibit-games" class="show-stops" hidden>
      <header>
        <button type="button" data-home>${mark('back',21)}返回</button>
        <h2 id="stops-title">沿途游戏</h2>
      </header>
      <div class="show-list">
        ${games.map(g=>`<button type="button" data-start="${g.id}">
          ${mark(g.icon,27)}<span><b>${g.label}</b><small>${g.hint}</small></span>${mark('next',18)}
        </button>`).join('')}
      </div>
      <p>游戏地点为创作，退出后回到全程沙盘。</p>
    </section>
  `;
}

export function openExhibit(world,open) {
  const village=document.querySelector('#hometown');
  village.dataset.exhibit='opening';
  const lobby=document.createElement('dialog');
  lobby.className='show-home';
  lobby.setAttribute('aria-labelledby','exhibit-title');
  lobby.innerHTML=exhibitMarkup(world);
  const qr=lobby.querySelector('.show-qr canvas');
  drawPostmark(qr.getContext('2d'),'ride',0,0,qr.width);
  const arrival=lobby.querySelector('.show-arrival');
  const stops=lobby.querySelector('.show-stops');
  function showGames(on){
    arrival.hidden=on;
    stops.hidden=!on;
    lobby.setAttribute('aria-labelledby',on?'stops-title':'exhibit-title');
    lobby.scrollTop=0;
    lobby.querySelector(on?'.show-list button':'[data-show-games]').focus();
  }
  function enter(destination){
    delete village.dataset.exhibit;
    lobby.close();
    lobby.remove();
    if(destination==='village')village.querySelector('.fair-name').focus({preventScroll:true});
    else open(destination);
  }
  lobby.addEventListener('click',e=>{
    const choice=e.target.closest('button');
    if(!choice)return;
    if(choice.dataset.start)enter(choice.dataset.start);
    else showGames(choice.hasAttribute('data-show-games'));
  });
  // Repeated native close requests can become non-cancelable. Handle Escape
  // before the browser turns a second trip back from the game list into close.
  function goBack(e){
    e.preventDefault();
    if(e.repeat)return;
    if(stops.hidden||!e.cancelable)enter('village');
    else showGames(false);
  }
  lobby.addEventListener('cancel',goBack);
  lobby.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape')goBack(e);
  });
  document.body.append(lobby);
  lobby.showModal();
}
