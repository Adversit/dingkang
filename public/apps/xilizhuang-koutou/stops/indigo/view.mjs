import { dyes } from './art.mjs'
import { style } from './style.mjs'

const icons = {
  back:'M20 12H4M11 5l-7 7 7 7',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  right:'M21 4v6h-6M21 10a9 9 0 1 0-3 9',
  left:'M3 4v6h6M3 10a9 9 0 1 1 3 9',
  hint:'M9 17v-1C9 14 5 13 5 9a7 7 0 0 1 14 0c0 4-4 5-4 7v1ZM10 21h4',
  gift:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C4 9 4 2 8 3c2 0 3 3 4 5 1-2 2-5 4-5 4-1 4 6-4 5',
  save:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  check:'M5 12l5 5 9-10',
  brush:'M13 14 21 5Q22 1 18 3L8 11M5 13Q9 11 11 15Q13 21 3 20Q5 18 5 13Z',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2Zm4 17h2',
  undo:'M8 5l-5 5 5 5M3 10h10q8 0 8 9',
  flower:'M12 7C7-4 0 7 7 10C-4 13 6 23 10 17C10 26 22 21 17 15C28 13 21 2 16 8C20 0 8 0 12 7ZM14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
}
export const icon = name => `<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="${icons[name]}"/></svg>`

function leaves(side) {
  const leaf = '<path d="M0 0C10-43 65-63 121-32C81-34 55 21 0 0" fill="currentColor"/><path d="M0 0Q48-34 112-32 M24-14L32-31M36-20L67-13M57-28L69-38" stroke="#f0ebde" stroke-width="2" fill="none"/>'
  return `<svg viewBox="0 0 410 325" class="ind-plant ${side}" aria-hidden="true">
    <path d="M345 -8Q291 96 78 125M309 40Q270 190 120 283M271 145Q333 115 381 62M219 212Q272 204 307 167" stroke="currentColor" stroke-width="3" fill="none"/>
    ${[[310,34,218],[275,69,240],[224,84,225],[165,106,229],[121,115,195],[153,113,164],[232,82,134],[260,156,168],[208,216,150],[168,247,99],[270,154,52],[304,169,55],[332,110,44],[219,203,87],[80,124,134]].map(([x,y,r])=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(.84)">${leaf}</g>`).join('')}
  </svg>`
}

export const markup = `<style>${style}</style>
  <div class="ind-leaves">${leaves('')}${leaves('bottom')}</div>
  <div class="ind-space">
    <header>
      <button data-action="exit">${icon('back')}返回沙盘</button>
      <h1>蓝印对花<svg viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="5" fill="#ab4129"/>${Array.from({length:6},(_,n)=>`<path transform="rotate(${n*60} 17 17)" d="M17 14Q10 7 17 4Q24 7 17 14" fill="#fff6dd"/>`).join('')}<circle cx="17" cy="17" r="2.5" fill="#fff6dd"/></svg></h1>
      <button data-action="sound" aria-pressed="false">${icon('mute')}音效关</button>
    </header>
    <div class="ind-studio">
      <div class="ind-loom"><div class="ind-frame">
        <canvas width="1240" height="1240" data-board tabindex="0" aria-label="蓝染花布，方向键移动，空格旋转，回车落印"></canvas>
      </div></div>
      <section class="ind-panel" aria-label="花版">
        <div class="ind-head">
          <div class="ind-title"><h2></h2><span class="ind-count"></span></div>
          <div class="ind-strip" aria-hidden="true">
            ${'<i><canvas width="120" height="120"></canvas></i>'.repeat(5)}
          </div>
          <div class="ind-tools" hidden>
            <button data-action="edit">${icon('brush')}画花边</button>
            <button data-action="wall" aria-label="预览手机壁纸">${icon('phone')}壁纸</button>
          </div>
          <button data-action="cancel" hidden>放弃修改</button>
        </div>
        <p class="ind-instruction" role="status"></p>
        <div class="ind-actions">
          <button data-action="flower" class="ind-main">${icon('flower')}换团花</button>
          <button data-action="left" hidden>${icon('left')}左转</button>
          <button data-action="right" hidden>${icon('right')}右转</button>
          <button data-action="hint">${icon('hint')}提示<small>−30</small></button>
          <button data-action="save" class="ind-main" hidden>${icon('save')}保存图片</button>
          <button data-action="gift" hidden>${icon('gift')}做成礼盒</button>
          <button data-action="again" hidden>${icon('right')}再来一幅</button>
          <button data-action="preset" hidden>${icon('right')}<span></span></button>
          <button data-action="undo" hidden>${icon('undo')}撤一笔</button>
          <button data-action="apply" class="ind-main" hidden>${icon('check')}<span>用花边</span></button>
        </div>
        <p class="ind-keys">方向键移动　空格旋转　回车落印</p>
        <div class="ind-swatches" role="group" aria-label="染色">
          <b>染色</b>
          ${dyes.map(({name,ink},i)=>`<button data-dye="${i}" style="--swatch:${ink}"><span>${icon('check')}</span>${name}</button>`).join('')}
        </div>
        <div class="ind-counts" role="group" aria-label="每边重复次数" hidden>
          <b>每边</b>
          ${[4,6,8].map(n=>`<button data-repeats="${n}">${n} 朵</button>`).join('')}
        </div>
      </section>
    </div>
  </div>
  <dialog class="ind-wall" aria-label="手机壁纸">
    <canvas width="0" height="0" aria-label="山水窗前的蓝印花布"></canvas>
    <div>
      <p aria-live="polite">手机壁纸 · 1440 × 2560</p>
      <button data-action="download">${icon('save')}保存壁纸</button>
      <button data-action="close">返回花布</button>
    </div>
  </dialog>`
