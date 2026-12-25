import type {Lens} from '@/lib/astra/instrument';
import type {FilmTexture} from '@/lib/astra/optics';

type Count=readonly [number,number];
type Trace={title:string;from:string;to:string;start:Count;missed:Count;fixed:Count};
type Note={title:string;section:string;quote:string;selector:string;note:string;file:string;hash:string};
export type Result=
  | {id:'astra';lens:Lens;source?:FilmTexture}
  | {id:'hometown';night:boolean}
  | {id:'research';notes:readonly Note[];record:number}
  | {id:'agent';complete:boolean;trace:Trace};

const text=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const baseCSS=`
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--back);font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
main{max-width:880px;margin:clamp(10px,4vw,64px) auto;padding:clamp(18px,5vw,58px);background:var(--paper);box-shadow:0 9px 60px #19262015}
h1,h2,p,figure,blockquote{margin:0}
h1{font-size:clamp(28px,5vw,50px);line-height:1.25;letter-spacing:-.025em}
h2{font-size:clamp(20px,3vw,26px);line-height:1.45}
header,footer,.line,.options{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between}
header{border-bottom:1px solid;padding-bottom:18px;margin-bottom:22px}
a,label{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:7px 15px;border-radius:6px;
  font-weight:650;border:1px solid;color:inherit;cursor:pointer;text-decoration:none}
a:hover,label:hover{text-decoration:underline;text-underline-offset:3px}
small,footer{font-size:14px}
small{display:block}
input{width:1px;height:1px;position:absolute;opacity:0}
input:focus-visible~label,a:focus-visible{outline:3px solid #d58318;outline-offset:3px}
footer{border-top:1px solid #798d8055;padding-top:18px;margin-top:24px}
@media print{body,main{background:white!important;color:#142d28!important;box-shadow:none;margin:0;padding:0}
a,label,input{display:none!important}article,figure,footer{break-inside:avoid}}
`;

function page(title:string,style:string,content:string) {
  return {name:title+'.html',html:`<!doctype html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>${text(title)}</title>
<style>${baseCSS}${style}</style></head><body><main>${content}</main></body></html>`};
}

async function asset(path:string,mime:string,signal:AbortSignal,hash?:string) {
  const response=await fetch(path,{signal,credentials:'omit',redirect:'error'});
  if (!response.ok) throw new Error('Missing public asset');
  const bytes=await response.arrayBuffer();
  if (!bytes.byteLength||bytes.byteLength>1024*1024) throw new Error('Unexpected asset size');
  if (hash) {
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    if (Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==hash)
      throw new Error('Source changed');
  }
  const raw=new Uint8Array(bytes);
  let binary='';
  for (let from=0;from<raw.length;from+=8192) binary+=String.fromCharCode(...raw.subarray(from,from+8192));
  if ((mime==='image/webp'&&!binary.startsWith('WEBP',8))||
      (mime==='image/svg+xml'&&!binary.includes('<svg '))||
      (mime.endsWith('kml+xml')&&!binary.includes('<Placemark id="route">')))
    throw new Error('Invalid journey asset');
  return 'data:'+mime+';base64,'+btoa(binary);
}

async function journey(night:boolean,signal:AbortSignal) {
  const [day,dusk,map,kml]=await Promise.all([
    asset('/assets/portfolio/hometown-day.webp','image/webp',signal),
    asset('/assets/portfolio/hometown-night.webp','image/webp',signal),
    asset('/assets/portfolio/hometown-route.svg','image/svg+xml',signal),
    asset('/apps/xilizhuang-koutou/data/route.kml','application/vnd.google-earth.kml+xml',signal),
  ]);
  return page('行唐路书 · '+(night?'夜游':'日游'),`
body{--ink:#4c321f;--back:#ede7d6;--paper:#fffcf3}
body:has(:checked){--ink:#ffeabf;--back:#0a1a2b;--paper:#142d40}
main{border-top:6px solid #b44e2d}
h1,h2{font-family:"Songti SC",SimSun,serif}
header{color:inherit}
figure{position:relative}
figure img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;object-position:43% 50%}
figure img+img{position:absolute;inset:0;opacity:0}
#night:checked~figure img+img{opacity:1}
#night:checked~label .dark,#night:not(:checked)~label .light{display:none}
main>label{display:flex;width:fit-content;margin:0 0 15px auto}
section{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:20px;margin-top:24px}
section img{width:100%;border-radius:5px}
section p{margin-block:10px 16px}
.line{justify-content:flex-start}
@media(prefers-reduced-motion:no-preference){figure img+img{transition:opacity .8s}}
@media(max-width:600px){section{grid-template-columns:1fr}}
`,`<header><h1>西李庄村到口头镇</h1><span>河北 · 行唐</span></header>
<input type="checkbox" id="night"${night?' checked':''}><label for="night"><span class="dark">点亮村里的灯</span><span class="light">回到白天</span></label>
<figure><img src="${day}" alt="西李庄村门楼日景"><img src="${dusk}" alt="西李庄村门楼夜景"></figure>
<section><img src="${map}" alt="西李庄村至口头镇的公开路网推算路线">
<div><h2>沿乡路 5.32 公里</h2>
<p>用 Google Earth 或 QGIS 打开路线文件，对照两地与口头水库的位置。联网后可沿候选路线骑车赶集，或打开双沙盘，同一比例看街巷。</p>
<div class="line"><a download="西李庄村至口头镇.kml" href="${kml}">保存 KML 路线</a>
<a href="https://dingkang.vercel.app/?app=xilizhuang-koutou&amp;map=ride" target="_blank" rel="noopener noreferrer">骑车赶集 ↗</a>
<a href="https://dingkang.vercel.app/apps/xilizhuang-koutou/compare.html" target="_blank" rel="noopener noreferrer">村镇沙盘 ↗</a></div></div></section>
<footer>村景为游戏中的艺术演绎。候选路线按 2026-12-01 公开路网推算，通行情况待实地确认，不可用于导航。
<small>© OpenStreetMap contributors · ODbL 1.0 · openstreetmap.org/copyright<br>地名核对来自 GeoNames，CC BY 4.0。KML 内附原始来源与许可。</small></footer>`);
}

async function dossier({record,notes}:Extract<Result,{id:'research'}>,signal:AbortSignal) {
  const ordered=[notes[record],...notes.filter((_,i)=>i!==record)];
  const articles=await Promise.all(ordered.map(async(note,i)=>{
    const pdf=await asset('/assets/zhizheng-research/'+note.file,'application/pdf',signal,note.hash);
    const [a,b]=note.quote.split(note.selector);
    return `<article>
<div class="line"><strong>0${i+1}　${text(note.section)}</strong><small>第 2 页</small></div>
<blockquote>${text(a)}<mark>${text(note.selector)}</mark>${text(b)}</blockquote>
<p>批注　${text(note.note)}</p>
<div class="line"><span>《${text(note.title)}》</span><a download="${text(note.file)}" href="${pdf}">保存原文 PDF</a></div>
<small>SHA-256　${text(note.hash)}</small>
</article>`;
  }));
  return page('知证 · 编辑器设计摘录',`
body{--ink:#143e37;--back:#e9efe9;--paper:#fffef8}
header{border-bottom:4px double}
article{border-top:1px solid #cca15d;padding:26px 0}
article:first-of-type{padding-top:0;border:0}
h1,blockquote{font-family:"Songti SC",SimSun,serif}
strong{font-size:19px}
blockquote{font-size:clamp(18px,3.8vw,24px);margin:16px 0;line-height:1.7}
mark{background:linear-gradient(transparent 50%,#f5d382 50%)}
p{background:#eef4eb;border-left:3px solid #2c6d60;padding:14px;margin-bottom:10px}
small{color:#566b65;font-variant-numeric:tabular-nums}
a{font-size:15px}
footer{margin-top:0}
`,`<header><h1>编辑器设计摘录</h1><span>知证 · 原创设计说明 v1.0</span></header>
${articles.join('')}
<footer>两份原件均可离线保存。请打开对应 PDF 的第 2 页，核对原文及上下文。</footer>`);
}

function diagnosis({complete,trace}:Extract<Result,{id:'agent'}>) {
  const {from,to,title,start,missed,fixed}=trace;
  function counts(label:string,[a,b]:Count,kind:string) {
    return `<section class="${kind}"><h2>${label}</h2>
<div class="line"><div>${text(from)}<b>${a} 项</b></div><span>→</span><div>${text(to)}<b>${b} 项</b></div></div>
<p>两日合计 ${a+b} 项</p></section>`;
  }
  return page('跨月日程复盘 · '+(complete?'修复后':'漏写时'),`
body{--ink:#effff8;--back:#07191f;--paper:#102d34}
main{border-top:6px solid #95ffd6}
header{border-color:#799e98}
.options{justify-content:start;margin:25px 0 12px}
input:checked+label{background:#95ffd6;color:#112b2c;border-color:#95ffd6}
input:not(:focus-visible)~label{outline:none}
input:focus-visible+label{outline:3px solid #ffcd7c}
section{padding:20px 0;border-bottom:1px solid #719e91}
section .line{gap:4px;text-align:center;margin:13px 0}
.line div{flex:1;padding:15px 4px;border-radius:5px;border:1px solid #628b86;min-width:0;font-size:14px}
b{display:block;font-size:25px}
.missed{color:#ffd18b}
.fixed{color:#a3ffdc}
article{margin-top:24px}
li+li{margin-top:10px}
@media screen{main:has(#repair:checked) .missed,main:has(#loss:checked) .fixed{display:none}}
@media print{section{color:#142d28!important;padding:8px 0;break-inside:avoid}.options{display:none}.line div{padding:5px}}
`,`<header><h1>跨月日程复盘</h1><span>本机模拟</span></header>
<p>把「${text(title)}」推迟一天。调度器需要将同一个任务从十二月挪到一月。</p>
${counts('操作前',start,'start')}
<div class="options" role="group" aria-label="切换复盘结果">
<input type="radio" id="loss" name="case"${complete?'':' checked'}><label for="loss">模拟漏写</label>
<input type="radio" id="repair" name="case"${complete?' checked':''}><label for="repair">补上目标月份</label>
</div>
${counts('只删除旧记录',missed,'missed')}
${counts('同时写入新月份',fixed,'fixed')}
<article><h2>如何验收</h2>
<ol><li>核对原日期的任务标识。移动后，原日期不应再显示该任务。</li>
<li>在目标日期找到同一标识，且前后两天合计恰好一项。只检查旧日期会漏掉写入失败。</li>
<li>重复提交一次。检查没有重复记录，再刷新核实持久化结果。</li></ol></article>
<footer>本页对照本机内存中的日历样本。重试与持久化是后续检查项。打印时同时列出两种结果。</footer>`);
}

export async function makeTakeaway(result:Result,signal:AbortSignal) {
  signal.throwIfAborted();
  switch (result.id) {
    case 'hometown':return journey(result.night,signal);
    case 'research':return dossier(result,signal);
    case 'agent':return diagnosis(result);
    case 'astra': {
      if (!result.source) throw new Error('Missing public artwork');
      const [{prepareEdition,buildEdition},{default:bundle},{encodeLens}]=await Promise.all([
        import('@/lib/astra/kiosk'),import('@/lib/astra/kiosk-bundle'),import('@/lib/astra/instrument'),
      ]);
      signal.throwIfAborted();
      const edition=prepareEdition('花开八拍',encodeLens(result.lens),'film',null,result.source,false);
      return buildEdition(edition,bundle,true);
    }
  }
}
