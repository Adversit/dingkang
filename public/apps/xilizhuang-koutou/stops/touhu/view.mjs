import {bowls} from './rules.mjs'

const shapes={
  back:'M20 12H4M12 4L4 12l8 8',
  muted:'M3 9h4l5-4v14l-5-4H3ZM16 9l5 6M16 15l5-6',
  sound:'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6M19 5q7 7 0 14',
  arrow:'M3 21L19 5M5 19H1l5-5h4v4l-5 5zM13 6l9-4-3 9z',
  lamp:'M9 2h6M8 4h8M8 17h8M8 4Q-2 10 8 17h8q10-7 0-13ZM10 4q-5 7 0 13m4-13q5 7 0 13M12 17v5m-3-2h6',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 .8 5',
  wind:'M2 9h12a3 3 0 1 0-3-3M2 13h17a2.6 2.6 0 1 0-2.6-2.6M5 17h8a2.4 2.4 0 1 1-2 3',
  arrowL:'M16 4l-8 8 8 8',arrowR:'M8 4l8 8-8 8',
  check:'M4 13l5 5L20 6',close:'M6 6l12 12M6 18L18 6',
}
export function icon(id,s=20){
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[id]}"/></svg>`
}
export const markup=`
<div class="th-field">
  <canvas class="th-lake" aria-hidden="true"></canvas>
  <canvas class="th-model" aria-hidden="true"></canvas>
  <canvas class="th-paint" aria-hidden="true"></canvas>
  <canvas class="th-guide" tabindex="0" aria-label="投壶场，方向键瞄准，数字 1 至 3 选壶，空格投矢" aria-describedby="th-status"></canvas>
  ${bowls.map(b=>`<button class="th-mouth" data-bowl="${b.id}" aria-label="投向${b.name}壶，${b.points}分">
    <span>${icon('check',15)}${b.points} 分</span></button>`).join('')}
</div>
<header>
  <button data-action="exit">${icon('back')}返回沙盘</button>
  <h1>灯下投壶</h1>
  <button data-action="sound" aria-pressed="false">${icon('muted')}声音关</button>
</header>
<div class="th-info">
  <div class="th-modes" role="group" aria-label="切换投壶玩法">
    <button data-action="solo">单人</button>
    <button data-action="duo">双人</button>
  </div>
  <div class="th-state">
    <div class="th-ledger">
      <div class="th-lit">${icon('lamp',22)}<strong></strong></div>
      <div class="th-left">${icon('arrow',20)}<strong></strong></div>
    </div>
    <div class="th-score"></div>
    <div class="th-wind">${icon('wind')}<span></span></div>
  </div>
</div>
<div class="th-play">
  <output id="th-status" role="status"></output>
  <div class="th-buttons">
    <button data-action="west" aria-label="往左瞄准">${icon('arrowL')}</button>
    <button data-action="cast" aria-label="投一矢">${icon('arrow',24)}<span>投一矢</span></button>
    <button data-action="east" aria-label="往右瞄准">${icon('arrowR')}</button>
  </div>
  <div class="th-options">
    <button data-action="help">怎么玩</button>
    <span class="th-flat" hidden>平面模式</span>
    <button data-action="restart">${icon('reset',17)}重来</button>
  </div>
</div>
<section class="th-result" hidden>
  <h2></h2>
  <p class="th-points"></p>
  <p class="th-prize"></p>
  <button data-action="again">再来一局</button>
  <button data-action="return">看纪念卡</button>
</section>
<dialog class="th-help" aria-labelledby="th-guide-title">
  <div><h2 id="th-guide-title">灯下投壶</h2><button data-action="close" aria-label="关闭说明">${icon('close',24)}</button></div>
  <p>点壶口投竹矢。起风时，按住水面往逆风方向拖，壶口亮起金环就松手。也可用左右键微调，按「投一矢」。</p>
  <p><b>单人</b>　五支矢内，三只壶各投中一次。每只壶只点一盏灯。</p>
  <p><b>双人</b>　两人轮流，每人四支。同一轮风向相同，累计分高者胜。</p>
  <p>任一玩法点齐三盏灯，就能给本次旅程的纪念卡添上花灯。返回沙盘，打开「沿途游戏」查看。</p>
  <p class="th-key">键盘按 1、2、3 选对应分值的壶，方向键瞄准，空格投矢。</p>
  <p class="th-history">行唐人过去常亲手糊灯，县城也曾有连绵一里的灯市。这处夜游水院把赏灯与投壶结合，是原创场景。</p>
  <button data-action="understood">知道了</button>
</dialog>`
