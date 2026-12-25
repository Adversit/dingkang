import {journey} from './fair/geo-data.mjs';
import {drawPostmark} from './fair/geo-qr.mjs';
import {icon} from './fair/guide.mjs';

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

// The exhibition has no identity, storage or playlist. It opens the same village and ride.
export function openExhibit(world,open) {
  const {stops,length}=journey(world);
  const village=document.querySelector('#hometown');
  village.dataset.exhibit='opening';
  const lobby=document.createElement('dialog');
  lobby.className='show-home';
  lobby.setAttribute('aria-labelledby','exhibit-title');
  lobby.innerHTML=`
    <div class="show-content">
      <div class="show-location"><i aria-hidden="true"></i>河北 · 行唐县</div>
      <h1 id="exhibit-title">西李庄<br><span>到口头集</span></h1>
      <figure>${routeLine(stops)}
        <figcaption>西李庄村 <b>${(length/1000).toFixed(2)} 公里</b> 口头镇</figcaption>
      </figure>
      <div class="show-actions">
        <button type="button" data-start="ride" autofocus>${icon('bike',27)}骑车赶集${icon('arrow',21)}</button>
        <button type="button" data-start="village">${icon('village',21)}逛村子</button>
        <button type="button" data-start="route">${icon('route',21)}沿路飞</button>
      </div>
      <div class="show-credit">© OpenStreetMap contributors · 路网推算</div>
    </div>
    <a class="show-model" href="./compare.html" target="_blank" rel="noreferrer">${icon('overview',21)}并排看村镇</a>
    <figure class="show-qr"><canvas width="246" height="246" role="img" aria-label="骑行网页版二维码"></canvas><figcaption>扫码在手机上玩</figcaption></figure>
  `;
  const qr=lobby.querySelector('.show-qr canvas');
  drawPostmark(qr.getContext('2d'),'ride',0,0,qr.width);
  function enter(destination){
    delete village.dataset.exhibit;
    lobby.close();
    lobby.remove();
    if(destination==='village')village.querySelector('.fair-name').focus({preventScroll:true});
    else open(destination);
  }
  lobby.addEventListener('click',e=>{
    const choice=e.target.closest('[data-start]');
    if(choice)enter(choice.dataset.start);
  });
  lobby.addEventListener('cancel',e=>{e.preventDefault();enter('village');});
  lobby.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(lobby);
  lobby.showModal();
}
