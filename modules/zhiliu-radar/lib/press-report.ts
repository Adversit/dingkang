import type {Clip} from './press';

/** A site is counted once per story, even when two pages from that site are cited. */
export function sourceCounts(clips: Pick<Clip, 'sources'>[]) {
  const sites = new Map<string, number>();
  for (const clip of clips) {
    const domains = clip.sources.length ? new Set(clip.sources.map(url => new URL(url).hostname)) : [''];
    for (const site of domains) sites.set(site, (sites.get(site) || 0) + 1);
  }
  return [...sites].sort(([a, x], [b, y]) => !a ? 1 : !b ? -1 : y - x);
}

function escape(value:string) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

const style = `
*{box-sizing:border-box}
body{margin:0;background:#e6e5da;color:#162f29;font:16px/1.75 "PingFang SC","Microsoft YaHei",sans-serif;
 --red:#ad3c1c;--rule:#c8cec2;--serif:"Songti SC","STSong","SimSun",serif;overflow-wrap:anywhere}
main{max-width:1000px;margin:4vw auto;background:#fffdf6;box-shadow:0 24px 70px #172d2615;padding:clamp(18px,5.5vw,70px)}
header,aside,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{border-bottom:5px double;font-size:14px;padding-bottom:12px}
.brand{font:900 25px var(--serif);letter-spacing:.1em;display:flex;align-items:center;gap:10px}
.brand i{display:inline-block;width:29px;height:29px;border-radius:50%;background:repeating-linear-gradient(155deg,#cc4c28 0 3px,transparent 3px 5px),#ffdfae}
small,footer{font-size:14px;color:#59685e}
h1,h2{margin:0;font-family:var(--serif);line-height:1.36}
h1{font-size:clamp(32px,4.3vw,54px);letter-spacing:.02em;text-wrap:balance}
.hero{display:grid;grid-template-columns:minmax(0,1fr) 34%;gap:5%;align-items:center;margin-block:clamp(20px,3vw,36px)}
aside{justify-content:flex-start;color:var(--red);font-weight:650;margin-top:14px}
figure{margin:0;background:#f0efe2;border-left:3px solid #204637;padding:15px 18px;font-size:14px}
figcaption{font-weight:bold;margin-bottom:10px}
.graph{display:grid;grid-template-columns:minmax(0,1fr) auto;line-height:1.5;gap:3px 10px}
.graph+.graph{margin-top:9px}
.graph span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.graph i{grid-column:1/-1;background:#dadccf;height:4px}
.graph b{display:block;height:100%;background:#ba4424}
nav{border-block:1px solid;padding:12px 0;gap:8px}
select{max-width:100%;min-width:0;flex:1;background:#fffdf6;color:inherit;border:1px solid #999f94;border-radius:4px;font:inherit;padding:9px}
article{display:grid;grid-template-columns:3em minmax(0,1fr);gap:18px;border-bottom:1px solid var(--rule);padding:28px 0}
article:target{background:#fff5cc}
article>b{font:italic 32px/1.2 Georgia,serif;color:var(--red)}
h2{font-size:clamp(22px,2.3vw,30px)}
p{margin:9px 0 0;white-space:pre-wrap}
.lead{font:600 18px/1.8 var(--serif);padding:4px 0 4px 18px;border-left:3px solid var(--red);margin:0 0 24px}
a,article small{display:block;font-size:14px;line-height:1.6;margin-top:10px}
a{color:#235949;text-decoration-thickness:1px;text-underline-offset:3px}
footer{margin-top:22px}
@media(max-width:760px){
 main{margin:0;box-shadow:none}.hero{display:block}figure{margin-top:20px}
 article{grid-template-columns:2em minmax(0,1fr);gap:8px;padding:20px 0}article>b{font-size:23px}
 nav{gap:6px}nav small{width:100%}
}
@page{size:A4;margin:18mm}
@media print{
 body,main{margin:0;background:white;padding:0;box-shadow:none}
 nav,footer{display:none}.hero{display:block;margin:22px 0}figure{display:none}
 article{break-inside:avoid;padding:18px 0}h1,h2,header,.hero{break-after:avoid}p{orphans:3;widows:3}
}`;

/** A standalone, script-free edition. Only the final visible selection travels with the file. */
export function pressReport(title:string, clips:Clip[], sample=false, lead='') {
  const rows = clips.map(({title,summary,sources})=>({title,summary:summary || '',sources:sources.filter(link=>{
    if (!URL.canParse(link)) return false;
    const u = new URL(link);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password;
  })}));
  const counts = sourceCounts(rows);
  const sites = new Map(counts.map(([site],index)=>[site,'d'+index]));
  const missing = counts.find(([site])=>!site)?.[1] || 0;
  const date = new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
  const number = (i:number)=>String(i+1).padStart(2,'0');
  const options = counts.map(([site,count])=>
    '<option value="'+sites.get(site)+'">'+escape(site || '未附链接')+' · '+count+' 条</option>').join('');
  const chart = counts.slice(0,4).map(([site,count])=>
    '<div class="graph"><span>'+escape(site || '未附链接')+'</span><strong>'+count+'</strong>'+
    '<i><b style="width:'+(100*count/rows.length)+'%"></b></i></div>').join('');
  const articles = rows.map(({title,summary,sources},i)=>{
    const classes = sources.length ? sources.map(url=>sites.get(new URL(url).hostname)) : [sites.get('')];
    const links = sources.map(url=>'<a rel="noopener noreferrer" target="_blank" href="'+escape(url)+'">'+escape(url)+'</a>');
    return '<article id="story-'+(i+1)+'" class="'+classes.join(' ')+'"><b>'+number(i)+'</b>'+
      '<div><h2>'+escape(title)+'</h2>'+(summary?'<p>'+escape(summary)+'</p>':'')+
      (links.length ? links.join('') : '<small>未附来源链接</small>')+'</div></article>';
  });
  // Numeric indices are the only dynamic values in the stylesheet. Unsupported selectors leave the full edition visible.
  const rules = [
    ...[...sites.values()].map(id=>'main:has(option[value="'+id+'"]:checked) article:not(.'+id+'){display:none}'),
    ...rows.map((_,i)=>'main:has(option[value="a'+i+'"]:checked) article:not(#story-'+(i+1)+'){display:none}'),
  ];
  const payload = JSON.stringify({title, sample, rows, lead:lead || undefined}).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${escape(title)}</title><style>${style}
@media screen{${rules.join('\n')}}</style></head>
<body><main><header><span class="brand"><i></i>知流</span><span>${sample?'示例素材 · ':''}导出于 ${date}</span></header>
<div class="hero"><div><h1>${escape(title)}</h1>
<aside><span>${rows.length} 条选读</span><span>${sites.size-Number(!!missing)} 个来源站点</span>${missing?'<span>'+missing+' 条未附链接</span>':''}</aside></div>
<figure><figcaption>站点覆盖 · 篇数${counts.length>4?'前四':''}</figcaption>${chart}</figure></div>
${lead.trim()?'<p class="lead">'+escape(lead.trim())+'</p>':''}
<nav><label for="scope">回看</label><select id="scope"><option value="all">全部选读 · 按来源或篇目筛看</option>
<optgroup label="按来源">${options}</optgroup>
<optgroup label="按篇目">${rows.map((row,i)=>'<option value="a'+i+'">'+number(i)+' · '+escape(row.title)+'</option>').join('')}</optgroup>
</select><small>打印包含全稿</small></nav>
${articles.join('\n')}
<footer>将本文件导入知流，可继续选编。打开原文链接需要联网。</footer></main>
<template id="zhiliu-v1">${payload}</template></body></html>`;
}
