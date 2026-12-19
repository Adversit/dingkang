import type {Quote, Review} from './local-pairing';

export function reviewManifest(review:Review) {
  const entries=review.pairs.filter(pair=>pair.selected).map(({a,b,kind,manual,note,verdict})=>({
    a,b,kind,manual,verdict,note,
  }));
  return {
    version:1,
    title:review.title.trim()||'资料对读报告',
    createdAt:new Date().toISOString(),
    location:'PDF 物理页从 1 计。页内原文按文字层读取顺序拼接，行末加 LF。start、end 为 UTF-16 下标，含起点、不含终点。marks 为相对摘录的标记范围。',
    method:'本机文字匹配和人工配对。数字按原文比较，未换算单位。请核对统计范围、期间与原始版面。',
    sources:review.sources.map((s,i)=>({
      label:i?'B':'A',name:s.file.name,sha256:s.hash,bytes:s.file.size,pages:s.pages.length,
      pagesWithoutText:s.pages.flatMap((text,index)=>text.trim()?[]:[index+1]),
    })),
    entries,
  };
}

export function quoteParts(quote:Quote) {
  let start=0;
  const parts:{text:string;marked:boolean}[]=[];
  for (const [from,to] of quote.marks) {
    if (from>start) parts.push({text:quote.text.slice(start,from),marked:false});
    parts.push({text:quote.text.slice(from,to),marked:true});
    start=to;
  }
  if (start<quote.text.length) parts.push({text:quote.text.slice(start),marked:false});
  return parts;
}

const escapeText = (text:string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

const css=`
*{box-sizing:border-box}
body{--green:#164d43;--ink:#1c2c2c;--line:#c8d6cd;background:#e3ece6;color:var(--ink);margin:0;
  font:16px/1.65 "Microsoft YaHei","PingFang SC",sans-serif;overflow-wrap:anywhere;line-break:strict}
main{width:min(100%,1050px);padding:clamp(20px,5.5vw,70px);margin:3vw auto;background:#fffefa;box-shadow:0 20px 90px #24322310}
h1,h2,blockquote,p{margin:0}
h1,blockquote{font-family:Georgia,"Songti SC","STSong","SimSun",serif}
h1{font-size:clamp(29px,4vw,46px);line-height:1.3;margin:16px 0 12px;color:var(--green)}
header,article,footer{border-top:1px solid var(--line);padding:22px 0}
header{border-top:5px solid var(--green)}
nav,h2{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;color:var(--green)}
nav{justify-content:space-between;font-size:14px}
h2{font-size:18px;line-height:1.55}
h2 small{font-size:14px;color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:3px 10px;margin-left:auto}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:15px 0}
figure{margin:0;padding:18px;border-top:3px solid #945721;background:#faf3df}
figure+figure{background:#eaf4ef;border-color:var(--green)}
figcaption,small,code,footer p{font-size:14px}
figcaption{font-weight:600}
blockquote{margin-top:10px;white-space:pre-wrap;font-size:19px;line-height:1.85}
mark{font-family:inherit;background:#f8d88a;font-weight:700;color:#2d281b;box-shadow:0 1px #885100}
aside{white-space:pre-wrap;border-left:3px solid #37765f;padding-left:14px}
footer{border-top:3px solid var(--green)}
footer strong,footer small,code{display:block}
footer strong{margin-top:16px}
code{font-family:Consolas,monospace}
footer p{margin-top:20px;color:#465b52}
@media(max-width:660px){main{margin:0}section{grid-template-columns:1fr}article{padding-block:18px}figure{padding:14px}}
@page{size:A4;margin:18mm}
@media print{
  body,main{background:#fff}main{margin:0;max-width:none;width:100%;padding:0;box-shadow:none}
  :root{print-color-adjust:exact;-webkit-print-color-adjust:exact}
  article,aside,figure,footer{break-inside:avoid}
  h1,h2,header,figcaption{break-after:avoid}article{padding-block:16px}
  section{grid-template-columns:repeat(2,minmax(0,1fr))}
  figure{padding:11px}blockquote{font-size:16px}p,blockquote{orphans:3;widows:3}
}
`;

export function reportHTML(manifest:ReturnType<typeof reviewManifest>) {
  const {entries,sources}=manifest;
  const title=escapeText(manifest.title);
  const day=new Date(manifest.createdAt).toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
  const articles=entries.map((pair,i)=>{
    const quotes=[pair.a,pair.b].map((quote,j)=>{
      const content=quoteParts(quote).map(part=>part.marked?'<mark>'+escapeText(part.text)+'</mark>':escapeText(part.text)).join('');
      return '<figure><figcaption>'+sources[j].label+' · '+escapeText(sources[j].name)+' · PDF 第 '+quote.page+' 页</figcaption>'+
        '<blockquote>'+content+'</blockquote></figure>';
    }).join('');
    return '<article><h2>'+String(i+1).padStart(2,'0')+'　'+escapeText(pair.kind)+
      '<small>复核意见　'+escapeText(pair.verdict)+'</small></h2><section>'+quotes+'</section>'+
      (pair.note.trim()?'<aside><b>批注　</b>'+escapeText(pair.note)+'</aside>':'')+'</article>';
  }).join('\n');
  const references=sources.map(source=>{
    const blank=source.pagesWithoutText;
    return '<strong>'+source.label+' · '+escapeText(source.name)+'</strong><small>'+source.pages+' 页 · '+source.bytes+' 字节'+
      (blank.length?' · 第 '+blank.join('、')+' 页无文字层':'')+'</small><code>SHA-256　'+escapeText(source.sha256)+'</code>';
  }).join('');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${css}</style></head><body><main>
<header><nav><strong>${entries.length} 组原文　·　${entries.filter(p=>p.note.trim()).length} 条批注</strong><time>${day}</time></nav>
<h1>${title}</h1><p>${escapeText(manifest.method)}</p></header>
${articles}
<footer><h2>文件与出处</h2>${references}
<p>页数从 PDF 第一页开始计算，可能与印刷页码不同。标记提示数值或局部措辞不同，需结合原文判断。</p></footer>
</main></body></html>`;
}
