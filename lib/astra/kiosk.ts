import type {Source} from './instrument';
import type {FilmTexture} from './optics';

export type Edition = {
  title: string;
  recipe: string;
  art: {kind: 'indigo'; mask: number} | {kind: 'film' | 'photo'; jpeg: string};
};

type Bundle = {script: string; scriptHash: string; css: string; cssHash: string};

export const maxBytes = 5 * 1024 * 1024;
export const kioskReady = 'astra:edition:ready';
export const kioskError = 'astra:edition:error';
export const kioskExit = 'astra:edition:exit';

export const captions = [
  {
    title: 'Vase with Floral Scrolls', credit: 'The Norweb Collection',
    detail: '工匠用细金属丝勾勒花叶，再往每一格里填入珐琅釉。转动镜面，看看瓶身上的菊花怎样沿着金线重新绽放。',
  },
  {
    title: 'Silk Panel with Dragon and Cloud Motif', credit: 'Gift of C. L. Burton',
    detail: '江南织造用丝和金属线织出层云。镜片截取织物的一角，细密的云带顺着节拍聚拢、舒展。',
  },
  {
    title: 'A Myriad of Birds', credit: 'Gift of Mr. and Mrs. Severance A. Millikin',
    detail: '绣面上，鹤、孔雀和鸳鸯成双栖息。沿着镜面慢慢移动，羽色和花枝会在光里连成一圈。',
  },
];

export function checkTitle(text: string) {
  const title = text.trim();
  if (!title || [...title].length > 24) throw new Error('请填写 1 至 24 个字的展名。');
  if (/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(text) || !/[^\p{Cf}\s]/u.test(title)) {
    throw new Error('请使用单行可见文字作为展名。');
  }
  return title;
}

export function prepareEdition(title: string, recipe: string, source: Source, indigo: number | null,
  texture: FilmTexture, consent: boolean): Edition {
  title = checkTitle(title);
  if (source === 'indigo') {
    if (!indigo || !Number.isInteger(indigo) || indigo < 1 || indigo > 65534) throw new Error('请重新选择蓝印花。');
    return {title, recipe, art: {kind: 'indigo', mask: indigo}};
  }
  if (source === 'photo' && !consent) throw new Error('请确认你有权将这张图片交给展方。');
  if ((source === 'photo') !== Boolean(texture.custom) || !texture.image.width) {
    throw new Error('取景已改变，请重新打开离线展演。');
  }
  const jpeg = texture.image.toDataURL('image/jpeg', .95);
  if (!isJpeg(jpeg)) throw new Error('取景未能写入，请重新选择镜片。');
  return {title, recipe, art: {kind: source, jpeg}};
}

export function isJpeg(value: string) {
  return typeof value === 'string' && value.length <= maxBytes && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(value);
}

// The only visitor data in the document is inert template text. Escaping
// HTML delimiters also prevents character references from changing the title.
export function buildEdition(edition: Edition, bundle: Bundle, linkMusicBox = false) {
  const showBox = linkMusicBox && edition.art.kind === 'film' &&
    /^1\.[012]\.\d{1,3}\.\d{1,3}\.\d{2,3}\.[0-7]{8}$/.test(edition.recipe);
  const payload = JSON.stringify(edition).replaceAll('&', '\\u0026').replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  const name = '万花琴-' + edition.title.replace(/[<>:"/\\|?*]/g, '·') + '.html';
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'; img-src data:; script-src 'sha256-${bundle.scriptHash}'; style-src 'sha256-${bundle.cssHash}'">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>万花琴</title>
<style>${bundle.css}</style>
</head>
<body>
<main hidden>
  <div class="mirror">
    <canvas width="1080" height="1080" tabindex="0" role="button" aria-label="万花镜，拖动或按方向键演奏，回车升一音"></canvas>
  </div>
  <div class="heading"><h1></h1></div>
  <section aria-label="演奏">
    <div class="strings" role="group" aria-label="八拍旋律"></div>
    <p id="hint">轻触镜面，听见纹样里的声音</p>
    <nav aria-label="展演控制">
      <button id="sound"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="mute" d="m16 10 5 5m-5 0 5-5"/></svg><span>开声</span></button>
      <button id="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1.8 7M4 4v6h6"/></svg>还原</button>
      <button id="screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg><span>全屏</span></button>
      <button id="about"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5zm4 5h6m-6 4h6m-6 4h3"/></svg>展签</button>
    </nav>
  </section>
  <p id="status" role="status" hidden></p>
</main>
<dialog aria-labelledby="art-title">
  <button id="close" aria-label="收起展签">×</button>
  <div class="label">
    <div class="sample"></div>
    <div>
      <h2 id="art-title"></h2>
      <p id="story"></p>
      <p id="credit"></p>
    </div>
  </div>
  <p id="guide">在镜面上左右换拍，上下变调。轻敲铜管可逐拍升音。也可以选中镜面，用方向键和回车弹奏。</p>
  <p id="clock"></p>${showBox ? `
  <p><a href="https://dingkang.vercel.app/?space=play&amp;demo=music-box&amp;lens=${edition.recipe}" target="_blank" rel="noopener noreferrer" aria-label="用导出时的八拍打开手摇八音盒，需联网">
    <svg width="222" height="44" viewBox="0 0 222 44" aria-hidden="true">
      <rect width="222" height="44" fill="#f8dc9c" rx="7"/>
      <text x="111" y="28" fill="#173531" text-anchor="middle" font-size="16">联网手摇这份原谱 ↗</text>
    </svg>
  </a></p>` : ''}
</dialog>
<p id="opening" role="status">正在点亮镜面。若画面未出现，请用支持脚本的现代浏览器打开完整的 HTML 文件。</p>
<template id="edition">${payload}</template>
<script>${bundle.script}</script>
</body>
</html>`;
  const bytes = new Blob([html]).size;
  if (bytes > maxBytes) throw new Error('展品超过 5 MiB，请改用较简单的图片。');
  return {name, html, bytes};
}
