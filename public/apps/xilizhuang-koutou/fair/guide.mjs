import {PLACES,NOTES,FRUIT,motifs} from './rules.mjs';

const shapes={
  bag:'M4 19V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM9 5V4a3 2 0 0 1 6 0v1M4 9q8 7 16 0M12 12v3M8 18h8',
  bell:'M17 8a5 5 0 0 0-10 0c0 5-2 7-3 9h16c-1-2-3-4-3-9M9 20q3 4 6 0M2 7l1-3m18 0 1 3',
  jump:'M4 18h3m10 0h3M6 13l6-7 6 7M12 7v13M8 3h8',
  stop:'M6 6h12v12H6z',
  bike:'M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M23 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8h7l-5 8H5Zm6 0L8 5H6m13 11L15 4h3',
  village:'M2 10l10-8 10 8M4 9v12h16V9M10 21v-7h4v7M2 10h20',
  orchard:'M12 9C8 5 3 8 3 13c0 6 4 9 9 7 5 2 9-1 9-7 0-5-5-8-9-4Zm0 0c0-5 4-7 8-7-1 4-4 6-8 7Zm0 1C11 6 9 4 7 3',
  market:'M4 12v9h16v-9M4 3h16l2 6a3 3 0 0 1-5 3 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-3l2-6ZM9 21v-5h6v5M7 9l1-6m9 6-1-6',
  lake:'M2 15q2.5-2.5 5 0t5 0 5 0 5 0M2 20q2.5-2.5 5 0t5 0 5 0 5 0M3 11l6-8 4.6 6M12 11l5-6 5 6',
  day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  night:'M20.5 14A8.7 8.7 0 0 1 10 3.5 8.9 8.9 0 1 0 20.5 14ZM16 3v5m-2.5-2.5h5M21 8v2m-1-1h2',
  sound:'M11 4 6 9H2v6h4l5 5ZM15 9a5 5 0 0 1 0 6m3-10a9 9 0 0 1 0 14',
  muted:'M11 4 6 9H2v6h4l5 5ZM16 9l6 6m0-6-6 6',
  camera:'M5 6h3l1.5-3h5L16 6h3a3 3 0 0 1 3 3v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a3 3 0 0 1 3-3ZM12 9a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
  more:'M4 6h16M4 12h16M4 18h16',
  overview:'M2 8l10-5 10 5-10 5L2 8Zm0 4 10 5 10-5M2 16l10 5 10-5',
  route:'m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6 3V5',
  diary:'M4 4a2 2 0 0 1 2-2h14v20H6a2 2 0 0 1-2-2V4Zm4-2v20m3-14h6m-6 4h4',
  talk:'M20 17a4 4 0 0 0 2-3.5v-7A3.5 3.5 0 0 0 18.5 3h-13A3.5 3.5 0 0 0 2 6.5v7A3.5 3.5 0 0 0 5.5 17H7v4l6-4h7ZM7 9.5h.02M12 9.5h.02M17 9.5h.02',
  walk:'M16.5 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM4 13l2-4 5-1 4 5 4 1M11 8l-1 6 5 3 1 5M10 14l-2 5-5 2',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  close:'M6 6l12 12m0-12L6 18',
  back:'M20 12H4m7-7-7 7 7 7',
  repeat:'M20 11a8 8 0 1 0-1 6M20 5v6h-6',
  save:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  link:'M8 16l8-8m-2 8-3 3a5 5 0 1 1-7-7l3-3m3-1 3-3a5 5 0 1 1 7 7l-3 3',
  check:'M4 12l5 5 11-11',
  windflight:'M3 10 21 3l-7 18-3-8-8-3Zm8 3L21 3',
  kite:'M2 10 11 2l10 7-9 9-10-8ZM11 2l1 16M2 10l19-1M12 18q4 5 8 2',
  flower:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
};
export function icon(name,size=22) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${shapes[name]}"/></svg>`;
}

export const stories={
  village:{
    title:'花纹为什么是白的？',achievement:'蓝印花布晾好了',
    text:'行唐蓝印花的巧处在于留白。把防染浆刮过镂空的花版，布入染缸，再洗去浆料，蓝底上就显出了白花。',
    extra:'院子是游戏里的布景。你印的纹样也会挂到集市，飞上纸鸢。',
    source:'行唐县非遗名录',href:'https://www.xingtang.gov.cn/columns/a0c4f46c-50c7-4947-a680-1d91813d58ec/202310/19/dff63c5e-6e95-4c13-9004-9bce27d02d30.html',
    other:['蓝印花工序报道','https://finance.sina.com.cn/wm/2026-07-06/doc-inifwfpu1964823.shtml'],
  },
  orchard:{
    title:'在口头镇，为什么是枣？',achievement:'一篮红枣摘满了',
    text:'口头镇是地理标志产品行唐大枣的产地之一。在行唐，人们也讲箕山的故事，传说许由在这里种枣，女英护枣。',
    extra:'山坡和采摘玩法为游戏创作。箕山故事是民间传说。',
    source:'石家庄市产区公告',href:'https://www.sjz.gov.cn/columns/8e2f0b12-4574-4ced-b339-bcb378d54b2d/202503/11/d0b8073b-2805-48c2-a304-d8218042c4d0.html',
    other:['行唐县大枣故事','https://www.xingtang.gov.cn/columns/cf21dc99-e4ac-4075-9676-f8cf432b8119/202004/23/4a63a64a-5fef-41e4-8e9b-4cc39a2626e3.html'],
  },
  market:{
    title:'一开口就是家乡',achievement:'三句小调接上了',
    text:'「行唐口头镇歌谣」列入河北省级非物质文化遗产名录，属于民间文学。乡音和日常生活，能靠着一代代人的传唱留下来。',
    extra:'集市上唱的三句是为游戏新写的词与曲。这里没有使用传承人的录音。',
    source:'河北省文旅厅名录',href:'https://whly.hebei.gov.cn/c/2019-10-09/558912.html',
  },
  lake:{
    title:'从镇上往北望',achievement:'纸鸢乘风飞起来了',
    text:'郜河从太行山间一路流过口头镇。在镇北，口头水库拦蓄上游来水，承担防洪、灌溉等任务。',
    extra:'眼前是根据当地山水创作的远眺场景。在「沿路走」里能看到地图上的候选路线。',
    source:'行唐县水系资料',href:'https://www.xingtang.gov.cn/columns/51d34441-b679-4297-bda7-f7685038cd67/202004/23/627cf9e0-3849-4e69-a985-5ba24b5d5bd3.html',
    other:['石家庄市水利局','https://slj.sjz.gov.cn/columns/263212c3-e4c7-4aa9-b273-2e02d2089b4e/202608/04/7648a7d3-1f62-44b1-929a-930b434f6796.html'],
  },
};

export function credits(story){
  const urls=[[story.source,story.href]];
  if(story.other)urls.push(story.other);
  return '<div class="fair-sources">'+urls.map(([label,url])=>`<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`).join('')+'</div>';
}
export function tool(action,label,name) {
  return `<button type="button" data-fair="${action}" title="${label}" aria-label="${label}">${icon(name)}<span>${label}</span></button>`;
}
export function shell() {
  return `
    <canvas class="fair-view" data-three tabindex="0" aria-label="家乡三维村镇，可以拖动转向，点击地面或按方向键移动"></canvas>
    <canvas class="fair-view" data-flat hidden tabindex="0" aria-label="家乡轻量场景，可以点击活动标记游玩"></canvas>
    <div class="fair-shade"></div>
    <header class="fair-header">
      <button class="fair-name" data-fair="story"><b></b><span>河北 · 行唐 ${icon('diary',16)}</span></button>
      <button class="fair-back" data-fair="leave" hidden>${icon('back',18)}返回</button>
      <div class="fair-tools">
        ${tool('sound','开启声音','muted')}${tool('time','看夜景','night')}${tool('photo','明信片','camera')}${tool('more','更多','more')}
      </div>
    </header>
    <div class="fair-locations">
      <nav class="fair-sky" aria-label="西李庄到口头镇">
        <button data-fair="sandbox">${icon('overview',19)}全程沙盘</button>
        <button data-fair="flight">${icon('windflight',19)}沿路飞览</button>
        <button data-fair="kite">${icon('kite',19)}放纸鸢</button>
      </nav>
      <button data-fair="activity" class="fair-action"><span></span>${icon('arrow',20)}</button>
      <button data-fair="meet" class="fair-person"></button>
      <button data-fair="geo" class="fair-overview">${icon('route',19)}真实路线</button>
      <button data-fair="walk" class="fair-walk" hidden>${icon('walk',19)}漫步</button>
      <button data-fair="album" class="fair-collection">${icon('diary',19)}<span></span></button>
      <nav class="fair-dock" aria-label="自由换景">
        ${Object.entries(PLACES).map(([id,{name}])=>`<button data-place="${id}">${icon(id,22)}<span>${name}</span><i hidden>${icon('check',13)}</i></button>`).join('')}
        <button data-fair="ride" aria-label="骑行进镇">${icon('bike',22)}<span>骑行</span></button>
        <button data-fair="road">${icon('route',22)}<span>沿路走</span></button>
      </nav>
    </div>
    <nav class="fair-atlas" aria-label="村镇全景" hidden>
      ${Object.entries(PLACES).map(([id,place])=>`<button data-place="${id}">${icon(id,18)}${place.name}</button>`).join('')}
      <span>点地名飞过去 · 游戏场景</span>
    </nav>
    <div class="fair-stroll" hidden></div>
    <div class="fair-encounter"></div>
    <div class="fair-work" hidden>
      <section class="indigo" hidden>
        <div class="fair-help"><h2>印一方蓝布</h2><p>点格子留白，花纹会四面对称。</p></div>
        <canvas role="application" tabindex="0" width="512" height="512" aria-label="花版，用方向键选格，空格刻花"></canvas>
        <div class="indigo-controls">${motifs.map((m,i)=>`<button data-motif="${i}">${m.name}</button>`).join('')}</div>
        <button class="fair-primary" data-fair="dye">染好晾起来 ${icon('check',18)}</button>
      </section>
      <section class="picking" hidden>
        <div class="fair-help"><h2>摘红枣 <em></em></h2><p>点熟透的红枣，青的留在树上。</p></div>
        ${FRUIT.map(({ripe},i)=>`<button data-fruit="${i}" aria-label="${ripe?'红枣':'青枣'} 第${i+1}簇"></button>`).join('')}
      </section>
      <section class="verses" hidden>
        <div class="fair-help"><h2>接唱小调 <em></em></h2><p>听一句，照着亮起的顺序轻点。</p></div>
        <div class="verse-notes"></div>
        <div class="verse-keys">${NOTES.map(({name},i)=>`<button data-note="${i}">${name}</button>`).join('')}</div>
        <div class="verse-footer"><span>游戏原创小调</span><button data-fair="listen">${icon('repeat',17)}重听</button></div>
      </section>
      <section class="flying" hidden>
        <div class="fair-help"><h2>借风放纸鸢 <em></em></h2><p>点风圈或拖动纸鸢，依次穿过三个圈。</p></div>
        <button class="wind" data-fair="wind" aria-label="飞向风圈">${icon('flower',28)}</button>
      </section>
    </div>
    <div class="fair-notice" aria-live="polite" role="status"></div>
    <div class="fair-wait" role="status">正在布置村庄…</div>
    <dialog class="fair-dialog" aria-labelledby="fair-title">
      <div class="fair-top"><h2 id="fair-title"></h2><button class="fair-close" data-fair="close" aria-label="关闭">${icon('close')}</button></div>
      <div class="fair-detail"></div>
    </dialog>`;
}
