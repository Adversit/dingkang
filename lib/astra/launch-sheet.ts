import type {Assignment, Plan} from './launch';
import type {stills} from './launch-art';

const escapeText = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

const paper = `
* {box-sizing:border-box}
body {margin:0;color:#342d25;background:#d5d2c8;font:16px/1.65 "PingFang SC","Microsoft YaHei",system-ui,sans-serif}
main {width:min(100%,860px);margin:auto}
section {margin:24px auto;background:#fffcf4;padding:clamp(22px,5vw,50px);box-shadow:0 8px 32px #201f181f}
a {color:#125651;text-decoration-color:#27716c;min-height:40px;display:inline-flex;align-items:center;text-underline-offset:4px}
h1,h2,h3,p,figcaption,pre,figure {margin:0}
h1,h2,h3,.letter {font-family:"Songti SC",SimSun,serif;text-wrap:balance}
h1 {font-size:clamp(34px,6vw,55px);line-height:1.2;letter-spacing:.05em}
h2 {font-size:26px;line-height:1.5}
h3 {font-size:20px}
button {color:#fcf5dc;background:#164d49;border:0;border-radius:8px;padding:0 15px;min-height:44px;font:inherit;cursor:pointer}
button:focus-visible, a:focus-visible {outline:2px solid #7e3c10;outline-offset:4px}
.row {display:flex;gap:12px;align-items:center;justify-content:space-between}
.row a,.row button {flex-shrink:0}
header {border-bottom:3px double #988362;padding-bottom:14px;margin-bottom:24px}
header p,.note,[role=status] {color:#695439;font-size:14px}
.hero {display:flex;align-items:center;gap:6%;margin-bottom:24px}
.hero .cover {width:32%;border-radius:1px 7px 7px 1px;box-shadow:6px 8px 18px #42241642}
.hero b,figcaption b {color:#765222;font-weight:600}
.hero .letter {font-size:21px}
.letter {font-size:18px;margin:12px 0}
.strip {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:14px}
figure img {display:block;width:100%;margin-bottom:12px}
figcaption b {display:block;margin-bottom:6px}
aside,article {border-top:1px solid #b1a385;margin-top:26px;padding-top:18px;break-inside:avoid}
.checks {display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;margin:12px 0}
label {display:flex;align-items:center;gap:9px;min-height:44px;cursor:pointer}
input {flex-shrink:0;width:18px;height:18px;accent-color:#164d49;margin:0}
pre {font:inherit;white-space:pre-wrap;line-height:1.62;margin:12px 0 0;user-select:all}
[role=status]:not(:empty) {padding-top:8px}
@media screen and (max-width:580px) {
  section {margin:0 auto 15px}
  .strip,.checks {grid-template-columns:1fr}
  .row {flex-wrap:wrap;gap:6px}
  h2 {font-size:22px}
  .hero {display:block}
  .hero .cover {float:right;width:34%;margin:0 0 12px 14px}
  .hero .letter {font-size:18px}
}
@page {size:A4;margin:15mm}
@media print {
  body {font-size:11pt;background:white}
  section {background:white;box-shadow:none;margin:0;padding:0}
  section + section {break-before:page}
  button, [role=status], .note {display:none}
  header {margin-bottom:5mm;padding-bottom:3mm}
  .hero {margin-bottom:6mm}
  .hero .cover {width:54mm;box-shadow:none}
  .hero .letter {font-size:14pt}
  h1 {font-size:32pt}
  h2 {font-size:17pt}
  h3 {font-size:14pt}
  .letter {font-size:12pt}
  a {display:block;color:#165b53;text-decoration:none;line-height:1.4;min-height:0}
  .row a {flex:1;text-align:right}
  a::after {content:attr(href);color:#4e4a46;display:block;font-size:8pt;overflow-wrap:anywhere}
  aside, article {margin-top:5mm;padding-top:4mm}
  .checks {margin:4mm 0 0}
  label {min-height:8mm}
  input {width:4mm;height:4mm}
  .strip {gap:4mm;margin-top:3mm}
  figure img {margin-bottom:2mm}
  figcaption b {margin-bottom:1mm}
  pre {margin-top:3mm;line-height:1.55}
}
`;

const copy = `
document.querySelector('#print').addEventListener('click',()=>window.print());
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click',async () => {
    const article = button.closest('article');
    const text = article.querySelector('pre'), message = article.querySelector('[role=status]');
    try {
      await navigator.clipboard.writeText(text.textContent);
      message.textContent = '已复制提示词。';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      message.textContent = '请手动复制选中的文字。';
    }
  });
}
`;

type Images = Awaited<ReturnType<typeof stills>>;

export function launchSheet(plan:Plan, origin:string, images?:Images) {
  const site = new URL(origin);
  if (!['https:', 'http:'].includes(site.protocol)) throw Error('请从工作台下载方案。');
  const {book,chapter,design,choice} = plan;
  const title = escapeText(book.title);
  const link = (stage:Assignment) => {
    const {href,button} = plan[stage];
    const destination = new URL(href,site.origin);
    if (destination.origin !== site.origin) throw Error('作品地址无效。');
    return `<a href="${escapeText(destination.href)}" target="_blank" rel="noopener noreferrer">${escapeText(button)} ↗</a>`;
  };
  const labels = {shelf:'试读页', trailer:'预告片', foil:'首发请柬'};
  const chapters = (Object.keys(labels) as Assignment[]).map(stage => `<article>
    <div class="row"><h3>${labels[stage]}</h3><button data-copy type="button">复制提示词</button></div>
    <p role="status"></p><pre>${escapeText(plan[stage].prompt)}</pre></article>`).join('');
  const image = (src:string) => `<img alt="" src="${escapeText(src)}">`;
  const frames = plan.captions.map((text,i) => `<figure>
    ${images ? image(images.shots[i]) : ''}
    <figcaption><b>${['开场','特写','片尾'][i]}${choice.trailer === i ? ' · 重点镜头' : ''}</b>${escapeText(text)}</figcaption>
  </figure>`).join('');
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title} · 首发方案</title><style>${paper}</style>
</head>
<body>
<main>
  <section>
    <header class="row"><h2>新书首发方案${images ? '' : ' · 文字版'}</h2><button type="button" id="print">打印两页</button></header>
    <div class="hero">
      ${images ? '<img class="cover" alt="" src="'+escapeText(images.cover)+'">' : ''}
      <div>
        <b>AI 创作 · ${chapter}试读</b>
        <h1>${title}</h1>
        <p class="letter">${escapeText(plan.shelf.caption)}</p>
        ${link('shelf')}
      </div>
    </div>
    <div class="row"><h2>预告片分镜草稿</h2>${link('trailer')}</div>
    <p>${plan.shot.label}·${escapeText(plan.shot.direction)}。剪辑台从${chapter}的原句开始。</p>
    <div class="strip">${frames}</div>
    <aside>
      <div class="row"><h2>首发请柬 · ${escapeText(design.label)}</h2>${link('foil')}</div>
      <p class="letter">${escapeText(plan.foil.caption)}</p>
      <p>发送前在请柬工坊填写时间、会场和署名。逐一确认称呼，只发送对方的文件。</p>
    </aside>
    <div class="checks" role="group" aria-label="交付前检查">
      <label><input type="checkbox" autocomplete="off">手机打开目标章节</label>
      <label><input type="checkbox" autocomplete="off">静音也能读清片尾书名</label>
      <label><input type="checkbox" autocomplete="off">请柬与日历的时间一致</label>
      <label><input type="checkbox" autocomplete="off">每份请柬只写一人的称呼</label>
    </div>
    <p class="note">勾选随打印保留，刷新后清空。方案可离线阅读，打开制作工具需要联网。</p>
  </section>
  <section>
    <header><h2>《${title}》创作提示与验收</h2></header>
    <p>以下为本站原创提示词。交给创作工具前，请附上获授权的书稿和插图。换书时同步替换书名、节选与寄语。</p>
    ${chapters}
  </section>
</main>
<script>${copy}</script>
</body>
</html>`;
  return new Blob([html],{type:'text/html;charset=utf-8'});
}
