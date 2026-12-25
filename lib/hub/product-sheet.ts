import type {Work} from './portfolio';

function escape(text:string) {
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

export function productSheet(work:Work, scenario:string, note:string, url:string, qr?:string) {
  const kind=work.scenarios.find(value=>value===scenario)??work.scenarios[0];
  const requirement=note.trim();
  const page=new URL(url);
  const style=page.searchParams.get('style')??'';
  const route=new URLSearchParams({space:'portfolio',view:'show',work:work.id,style});
  if(!['https:','http:'].includes(page.protocol)||!['classic','night-harbor','kinetic','cozy'].includes(style)||
      page.href!==page.origin+'/?'+route)throw new Error('无法生成公开体验链接。');
  const experience='experience' in work
    ? `<section><h2>直接试玩</h2><p><a href="${escape(work.experience.url)}" rel="noreferrer">${escape(work.experience.label)} ↗</a></p></section>`
    : '';
  const code=qr && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(qr)
    ? `<img width="120" height="120" alt="扫码体验${escape(work.name)}" src="${qr}">` : '';
  const block=(title:string,text:string)=>`<section><h2>${escape(title)}</h2><p>${escape(text)}</p></section>`;
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escape(work.name)} · ${escape(kind)}方案</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#172c34;background:#f1eee6;font:16px/1.7 "PingFang SC","Microsoft YaHei",sans-serif}
main{max-width:800px;margin:3vw auto;padding:clamp(20px,5vw,68px);background:#fffefa;box-shadow:0 12px 48px #12252413}
header{padding:0 0 18px;border-bottom:3px solid #183f3a}strong{font-size:18px;color:#255c50}
h1{font-size:clamp(27px,6vw,44px);line-height:1.22;margin:12px 0 8px;letter-spacing:-.03em}
section{padding:14px 0;display:grid;gap:14px;grid-template-columns:130px auto;break-inside:avoid;border-bottom:1px solid #cdd3cc}
h2,p{font-size:16px;line-height:1.7;margin:0}p{overflow-wrap:anywhere;white-space:pre-wrap}
section h2{color:#255c50}footer{display:flex;align-items:center;gap:18px;margin-top:18px;break-inside:avoid}footer div{min-width:0}footer img{image-rendering:pixelated}a{color:#175249;overflow-wrap:anywhere}
@media(max-width:510px){section{grid-template-columns:auto;gap:3px}}
@media(max-width:465px){footer{flex-direction:column;align-items:start;gap:6px}}
@page{size:A4;margin:16mm}
@media print{main{box-shadow:none;margin:0;padding:0}body{background:white}section{padding:9px 0}header{padding-bottom:10px}h1{font-size:34px}}
</style></head>
<body><main><header><strong>丁康 · ${escape(kind)}</strong>
<h1>${escape(work.name)}</h1><p>${escape(work.title)}</p></header>
${block('适用场景',work.audience)}
${block('现在可以体验',work.deliver)}
${experience}
${block('实现方法',work.method)}
${block('验收时检查',work.proof)}
${block('需要准备',work.needs)}
${block('可讨论的定制',work.custom)}
${requirement?block('我的使用要求',requirement):''}
<footer>${code}<div><h2>${code?'扫码或打开链接体验':'体验作品'}</h2><a href="${escape(page.href)}" referrerpolicy="no-referrer">${escape(page.href)}</a></div></footer>
</main></body></html>`;
}
