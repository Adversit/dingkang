import type {Work} from './portfolio';

function escape(text:string) {
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

export function productSheet(work:Work, scenario:string, note:string, url:string) {
  const kind=work.scenarios.find(value=>value===scenario)??work.scenarios[0];
  const requirement=note.trim();
  const page=new URL(url);
  if(!['https:','http:'].includes(page.protocol))throw new Error('无法生成公开体验链接。');
  const block=(title:string,text:string)=>`<section><h2>${escape(title)}</h2><p>${escape(text)}</p></section>`;
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escape(work.name)} · ${escape(kind)}方案</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#172c34;background:#f1eee6;font:16px/1.7 "PingFang SC","Microsoft YaHei",sans-serif}
main{max-width:800px;margin:3vw auto;padding:clamp(20px,5vw,68px);background:#fffefa;box-shadow:0 12px 48px #12252413}
header{padding:0 0 18px;border-bottom:3px solid #183f3a}strong{font-size:18px;color:#255c50}
h1{font-size:clamp(27px,6vw,44px);line-height:1.22;margin:12px 0 8px;letter-spacing:-.03em}
section{padding:14px 0;display:grid;gap:14px;grid-template-columns:130px auto;break-inside:avoid;border-bottom:1px solid #cdd3cc}
h2,p{font-size:16px;line-height:1.7;margin:0}p{overflow-wrap:anywhere;white-space:pre-wrap}
section h2{color:#255c50}footer{margin-top:22px}a{color:#175249;overflow-wrap:anywhere}
@media(max-width:510px){section{grid-template-columns:auto;gap:3px}}
@page{size:A4;margin:18mm}
@media print{main{box-shadow:none;margin:0;padding:0}body{background:white}section{padding:12px 0}}
</style></head>
<body><main><header><strong>丁康 · ${escape(kind)}</strong>
<h1>${escape(work.name)}</h1><p>${escape(work.title)}</p></header>
${block('适用场景',work.audience)}
${block('现在可以体验',work.deliver)}
${block('实现方法',work.method)}
${block('验收时检查',work.proof)}
${block('需要准备',work.needs)}
${block('可讨论的定制',work.custom)}
${requirement?block('我的使用要求',requirement):''}
<footer><h2>体验作品</h2><a href="${escape(page.href)}" referrerpolicy="no-referrer">${escape(page.href)}</a></footer>
</main></body></html>`;
}
