import {icon} from '../fair/guide.mjs';
import {asset} from '../files.mjs';
import {games,stampProgress} from './route.mjs';

const paths={
  lamp:'M9 2h6M8 4h8M8 17h8M8 4Q-2 10 8 17h8q10-7 0-13ZM10 4q-5 7 0 13m4-13q5 7 0 13M12 17v5m-3-2h6',
  cue:'M4 20 20 4 M18 15a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M9 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  peak:'M2 19 9 5l4 8 3-6 6 12ZM6 11l3 2 2-3',
  mask:'M5 6 2 3l1 7 3 1-1 4 4 5h6l4-5-1-4 3-1 1-7-4 4-6-2-6 2 M7 11l3 2m7-2-3 2m-4 3h4',
  hand:'M5 6 2 7l4 14 4-1 M8 3h12v16H8zM14 7l3 4-3 4-3-4z',
  dye:'M12 2Q19 2 15 9Q22 5 22 12Q22 19 15 15Q19 22 12 22Q5 22 9 15Q2 19 2 12Q2 5 9 9Q5 2 12 2ZM12 9l3 3-3 3-3-3z',
  song:'M8 17V5L21 2v13M8 9l13-3M8 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0m13-2a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  skiff:'M2 13h20l-4 5H6ZM4 21q2-2 4 0t4 0t4 0t4 0M11 13V2l7 8h-7M8 5v5H4Z',
  play:'M6 3 21 12 6 21Z',pause:'M6 4v16M18 4v16',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',
  north:'M12 2 21 21l-9-5-9 5L12 2Zm0 0v14',
  turn:'M4 14a8 8 0 1 1 2 4M4 8v6h6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 8v.4M12 12v5',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
};
export const mark=(name,size=20)=>paths[name]
  ?`<svg viewBox="0 0 24 24" width="${size}" height="${size}" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
  :icon(name,size);
const tool=(id,name,label,text='')=>`<button type="button" data-cr="${id}" aria-label="${label}" title="${label}">${mark(name)}${text}</button>`;
const outside=' target="_blank" rel="noreferrer noopener"';

export function shell({points,path,stops},stamps){
  return `<div class="cr-table">
    <header class="cr-top">
      ${tool('exit','back','返回村庄','<span>回村</span>')}
      <h1>西李庄村<i>到</i>口头镇</h1>
      <div class="cr-actions">
        ${tool('music','muted','开启配乐')}${tool('share','link','分享当前玩法')}${tool('info','info','地图对照与说明')}
      </div>
    </header>
    <nav class="cr-tabs" aria-label="看家乡">
      ${tool('sandbox','overview','全程沙盘','全程沙盘')}
      ${tool('flight','windflight','沿路飞览','沿路飞览')}
      ${tool('kite','kite','纸鸢同行','纸鸢同行')}
    </nav>
    <div class="cr-stage" tabindex="0" aria-label="乡路沙盘，可用方向键移动、加减键缩放、Q E 旋转、空格播放">
      <canvas class="cr-land"></canvas><canvas class="cr-ink"></canvas>
      <div class="cr-busy" role="status">铺开田野与村庄…</div>
    </div>
    <div class="cr-float">
      <div class="cr-spots" aria-label="地图上的游戏">${games.slice(0,stops.length).map(g=>`<button data-visit="${g.id}" title="${g.label}" aria-label="${g.label}">${mark(g.icon,20)}<span>${g.label}</span></button>`).join('')}</div>
      <div class="cr-rose">${tool('reset','north','恢复全景')}<span>北</span></div>
      <div class="cr-tools">
        ${tool('in','plus','放大')}${tool('out','minus','缩小')}${tool('turn','turn','旋转沙盘')}
        ${tool('tilt','overview','切换俯视','<span>俯视</span>')}
      </div>
      <p class="cr-hint"></p>
    </div>
    <div class="cr-camera" hidden>
      ${tool('light','night','切换暮色','<span>暮色</span>')}
      ${tool('level','peak','切换高空','<span>高空</span>')}
      ${tool('photo','camera','拍一张风景','<span>拍照</span>')}
      ${tool('hunt','expand','寻影，拍三件飞行手作','<span>寻影</span>')}
    </div>
    <div class="cr-notice" role="status" hidden></div>
    <div class="cr-game" hidden>
      <div class="cr-live"><b></b><span></span></div>
      <p class="cr-feedback" aria-live="polite"></p>
    </div>
    <div class="cr-choose" hidden>
      <h2>纸鸢同行</h2>
      <p>左右移动，穿过风圈。两只纸鸢一起穿过金圈，就能合印。</p>
      <div><button data-cr="solo">单人开飞</button><button data-cr="duo">双人同屏</button></div>
      <button class="cr-print" data-cr="sample-song">${mark('song')}先试一曲</button>
      <small><span class="cr-touch-tip">单人有同伴接应，双人各滑半屏</span><span class="cr-key-tip">单人用方向键，双人用 A / D 和 ← / →</span></small>
    </div>
    <div class="cr-result" hidden>
      <h2>飞抵口头镇</h2>
      <strong></strong><p></p><div class="cr-seals"></div>
      <div><button data-cr="again">再飞一次</button><button data-cr="challenge">玩下一站</button></div>
      <div class="cr-rewards"><button class="cr-print" data-cr="my-song">${mark('song')}听这次飞行</button>
        <button class="cr-print" data-cr="souvenir">${mark('diary')}保存纪念卡</button></div>
    </div>
    <footer class="cr-bottom">
      <div class="cr-strip">
        <div class="cr-nav">
          ${tool('prev','prev','上一站')}
          <select aria-label="选择认路点"><option value="-1">全程沙盘</option>
            ${points.map((p,i)=>`<option value="${i}">${p.name}</option>`).join('')}
          </select>
          ${tool('next','next','下一站')}
        </div>
        <div class="cr-scrub">
          <div><span>西李庄村</span><output></output><span>口头镇</span></div>
          <input type="range" aria-label="飞览里程" min="0" max="${Math.round(path.length)}" value="0">
        </div>
        <div class="cr-lanes" hidden>
          ${[0,1].map((n)=>`<div data-pilot="${n}">${['左','中','右'].map((label,i)=>`<button data-lane="${i-1}" aria-label="${n?'红':'蓝'}鸢向${label}">${label}</button>`).join('')}</div>`).join('')}
        </div>
        ${tool('toggle','play','开始飞览','<span>开始飞览</span>')}
        ${tool('games','mask','沿途游戏','沿途游戏')}
      </div>
      <div class="cr-credit">
        <button data-cr="info">© OpenStreetMap contributors</button>
        <span>推算路线 · 非导航</span>
        <button data-cr="locate">卫星图对照 ↗</button>
      </div>
    </footer>
    <dialog class="cr-popup cr-games" aria-labelledby="cr-games-head">
      <header><h2 id="cr-games-head">沿途游戏</h2>${tool('close','close','关闭')}</header>
      <button class="cr-awards" data-cr="souvenir">${mark('diary')}乡路纪念卡 <span>${stampProgress(stamps)} 枚印</span>${mark('next')}</button>
      ${games.filter(g=>g.extra).map(g=>`<button class="cr-night" data-visit="${g.id}">${mark(g.icon,29)}<div><b>${g.label}</b><small>${g.hint}</small></div>${stamps.has(g.id)?'<span>已点灯</span>':mark('next')}</button>`).join('')}
      <div class="cr-list">
        ${games.filter(g=>!g.extra).map(g=>`<button data-visit="${g.id}">${mark(g.icon,27)}<div><b>${g.label}</b><small>${g.hint}</small></div>${stamps.has(g.id)?'<em>已盖印</em>':mark('next')}</button>`).join('')}
      </div>
      <p>游戏地点为艺术创作。纸鸢和七站集八枚印，投壶为纪念卡添花灯。本次旅程内保留。</p>
    </dialog>
    <dialog class="cr-popup cr-info" aria-labelledby="cr-info-head">
      <header><h2 id="cr-info-head">看一看这里</h2>${tool('close','close','关闭')}</header>
      <div class="cr-alert" role="status" hidden><span></span><button data-cr="retry">重试三维</button></div>
      <b class="cr-point"></b><p class="cr-coords"></p>
      <div class="cr-links"><a data-map="satellite"${outside}>卫星图 ↗</a><a data-map="terrain"${outside}>地形图 ↗</a><a data-map="earth"${outside}>Google Earth ↗</a></div>
      <p>拖动或按方向键平移，双指或滚轮缩放。双指旋转或按 Q、E 转向。点金色路口拉近镜头。空格暂停或继续飞览。</p>
      <div class="cr-links"><button data-cr="route">路线与明信片</button><button data-cr="ride">骑车赶集</button></div>
      <p class="cr-survey"></p><p>沙盘以公开轮廓示意，飞览中的门楼、远山、光照、院落与无测高房屋按游戏场景补绘。游戏坐标不对应现实店铺。</p>
      <details><summary>来源与地理精度</summary>
        <p>河北省石家庄市行唐县。路线按公开路网推算，村、镇地名点与两端分别相隔约 30 米和 59 米。道路、建筑高度和通行条件待当地核对。树木、房屋外观、活动与田垄为创作。</p>
        <p>道路 © OpenStreetMap contributors · ODbL 1.0。地名 GeoNames。建筑轮廓来自 Che 等 3D-GloBFP v4、Shi 等及 Overture Maps Foundation，CC BY 4.0 / ODbL 1.0。地表 ESA WorldCover 2021，高程 Copernicus DEM GLO-30。配乐《风过枣林》。</p>
        <div class="cr-links">${[['SOURCES','道路'],['TERRAIN','高程'],['COVER','地表'],['FOOTPRINTS','建筑']].map(([file,label])=>`<a href="${asset('data/'+file+'.txt')}"${outside}>${label}资料</a>`).join('')}</div>
      </details>
    </dialog>
    <dialog class="cr-popup cr-album" aria-labelledby="cr-photo-title">
      <header><h2 id="cr-photo-title">乡路纪念卡</h2>${tool('close','close','关闭')}</header>
      <img alt="旅程纪念图" hidden>
      <p role="status"></p>
      <div class="cr-photo-actions">
        <a download hidden>${mark('save')}保存图片</a>
        <button type="button" data-film hidden>${mark('play',17)}做成短片</button>
      </div>
    </dialog>
    <dialog class="cr-popup cr-share"><header><h2>分享这段乡路</h2>${tool('close','close','关闭')}</header><input aria-label="分享地址" readonly></dialog>
  </div>`;
}
