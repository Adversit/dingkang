/** Local, printable deliverables. Only text fields and validated public links enter the document. */
type Report = {
  design: 'brief' | 'bulletin' | 'evidence';
  label: string;
  title: string;
  context: string;
  facts: string[];
  rows: {
    heading: string;
    body: string;
    reference?: string;
    note?: string;
    links?: string[];
  }[];
};

function text(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function citation(value: string) {
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return '';
  const url = new URL(value);
  if (url.username || url.password) return '';
  return '<a href="' + text(url.href) + '" rel="noreferrer noopener">' + text(value) + '</a>';
}

const style = `
*{box-sizing:border-box}
body{--ink:#162d58;--accent:#254dc1;--paper:#f0f5ff;--line:#c3d3ee;--serif:"Songti SC","STSong","SimSun",serif;
  color:var(--ink);background:var(--paper);margin:0;font:16px/1.72 "Microsoft Yahei","PingFang SC",sans-serif;
  overflow-wrap:anywhere;line-break:strict}
.bulletin{--ink:#202d28;--accent:#b33720;--paper:#f6f1e7;--line:#d9d8c8}
.evidence{--ink:#1a3834;--accent:#146658;--paper:#e9f1e9;--line:#c5dbd0}
main{max-width:950px;margin:4vw auto 6vw;background:#fff;padding:clamp(22px,6vw,70px);
  box-shadow:0 14px 64px #18232010;border-top:6px solid var(--accent)}
header,aside{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
header{padding-bottom:14px;border-bottom:1px solid var(--line);color:var(--accent);font-weight:650}
time{font-weight:400;font-variant-numeric:tabular-nums}
h1{font-size:clamp(27px,4vw,43px);letter-spacing:-.015em;line-height:1.35;margin:28px 0 12px}
p{margin:0;white-space:pre-wrap}
aside{margin-top:24px;padding:14px 20px;background:var(--paper);color:var(--accent);font-weight:600}
article{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;padding:26px 0;border-bottom:1px solid var(--line)}
b{font:italic 24px/1.2 Georgia,serif;color:var(--accent)}
h2{margin:0 0 6px;font-size:19px;line-height:1.5}
small,a{font-size:14px;display:block;margin-top:8px;white-space:pre-wrap}
a{color:var(--accent);text-underline-offset:3px}
blockquote{margin:14px 0 0;padding:9px 14px;border-left:3px solid var(--accent);background:var(--paper);white-space:pre-wrap}
.bulletin h1,.bulletin h2,.evidence h1,.evidence article p{font-family:var(--serif)}
.bulletin header{border-bottom:4px double var(--ink)}
.bulletin h2{font-size:23px}
.bulletin aside{padding-inline:0;background:none;border-block:1px solid var(--ink)}
.evidence article p{font-size:19px;line-height:1.95}
.evidence article:nth-of-type(even){--accent:#8a4c29;--paper:#f8f0e8}
@media(max-width:600px){main{margin:0}article{gap:12px;padding:20px 0}aside{gap:6px;padding:12px}}
@page{size:A4;margin:19mm}
@media print{body{background:white}main{margin:0;padding:0;box-shadow:none}
  h1,h2,header,aside{break-after:avoid}article,blockquote{break-inside:avoid}p{orphans:3;widows:3}}
`;

export function renderReport(report: Report) {
  const articles = report.rows.map((row,index) =>
    '<article><b>' + String(index + 1).padStart(2,'0') + '</b><section><h2>' + text(row.heading) + '</h2>' +
    (row.body ? '<p>' + text(row.body) + '</p>' : '') +
    (row.reference ? '<small>' + text(row.reference) + '</small>' : '') +
    (row.links || []).map(citation).join('') +
    (row.note ? '<blockquote>' + text(row.note) + '</blockquote>' : '') +
    '</section></article>').join('\n');
  const date = new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${text(report.title)}</title><style>${style}</style></head><body class="${text(report.design)}"><main>
<header>${text(report.label)}<time>导出于 ${date}</time></header>
<h1>${text(report.title)}</h1><p>${text(report.context)}</p>
<aside>${report.facts.map(value=>'<span>'+text(value)+'</span>').join('')}</aside>
${articles}
</main></body></html>`;
}
