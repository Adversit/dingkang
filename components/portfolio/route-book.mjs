import {unzipSync} from 'three/addons/libs/fflate.module.js';
import {XMLParser} from 'fast-xml-parser';

// Read only the digest-checked atlas built by scripts/build-hometown-atlas.mjs.
// Use the same local metres as the sand tables. North is negative SVG y.
function geometry(bytes){
  const doc=unzipSync(bytes)['doc.kml'];
  const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:false});
  const {Folder}=parser.parse(new TextDecoder().decode(doc)).kml.Document;
  const places=new Map(Folder.flatMap(f=>f.Placemark).map(p=>[p['@_id'],p]));
  const parts=(layer,kind)=>[Folder.find(f=>f['@_id']===layer).Placemark].flat()
    .flatMap(p=>p.MultiGeometry[kind]);
  const point=id=>places.get(id).Point.coordinates;
  const [lon,lat]=point('village').split(',').map(Number);
  const east=111320*Math.cos(lat*Math.PI/180);
  function project(value){
    const [x,y]=value.split(',').map(Number);
    return [(x-lon)*east,(lat-y)*111320];
  }
  const neighbours=new Map();
  const streets=parts('streets','LineString').map(line=>{
    const [a,b]=line.coordinates.split(' ');
    for(const [key,to] of [[a,b],[b,a]]){
      if(!neighbours.has(key)) neighbours.set(key,new Set());
      neighbours.get(key).add(to);
    }
    return [project(a),project(b)];
  });
  const forks=[...neighbours].filter(([,links])=>links.size>=3).map(([p])=>project(p));
  const roofs=['estimated','missing','review'].flatMap(key=>parts(key,'Polygon'))
    .map(p=>p.outerBoundaryIs.LinearRing.coordinates.split(' ').slice(0,-1).map(project));
  const path=places.get('route').LineString.coordinates.trim().split(/\s+/).map(project);
  return {streets,forks,roofs,path,village:project(point('village')),town:project(point('town'))};
}

function district(data,id,title){
  const [x,y]=data[id];
  const inside=([u,v])=>Math.abs(u-x)<=600&&Math.abs(v-y)<=600;
  const local=([u,v])=>[Math.round((u-x)*10)/10,Math.round((v-y)*10)/10];
  const line=points=>'M'+points.map(local).join('L');
  const streets=data.streets.filter(([a,b])=>[0,1].every(i=>{
    const c=data[id][i];
    return Math.min(a[i],b[i])<=c+600&&Math.max(a[i],b[i])>=c-600;
  }));
  const forks=data.forks.filter(inside).map(local);
  const roofs=data.roofs.filter(p=>p.every(inside));
  const start=id==='village';
  const [u,v]=local(data.path.at(start?0:-1));
  return `<article>
<h3>${title} · ${start?'起点':'终点'}<span>${roofs.length} 个建筑轮廓</span></h3>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-600 -600 1200 1200" role="img" aria-label="${title}地名点周边街巷，正北朝上">
<path class="grid" d="M-400 -600V600M-200 -600V600M0 -600V600M200 -600V600M400 -600V600M-600 -400H600M-600 -200H600M-600 0H600M-600 200H600M-600 400H600"/>
<path class="roofs" d="${roofs.map(p=>line(p)+'Z').join('')}"/>
<path class="streets" d="${streets.map(line).join('')}"/>
<path class="trail" d="${line(data.path)}"/>
<circle class="stop" cx="${u}" cy="${v}" r="19"/>
${forks.map(([a,b])=>`<circle class="fork" cx="${a}" cy="${b}" r="10"/>`).join('')}
</svg>
<div class="measure"><span>200 米</span><strong>${forks.length} 处路口</strong>↑ 北</div>
</article>`;
}

function comparison(atlas){
  const data=geometry(atlas);
  return `<section class="compare">
<div class="question"><h2>哪里的岔路更多？</h2>
<details><summary><span>圈出路口</span><span>收起圈注</span></summary>
<p>青点标出三岔及以上的路口，相距很近的两个岔口分开计数。</p></details>
</div>
<p>两图都以地名点为中心，边长 1.2 公里。<span>沿粗线找到起终点，再数一数三岔及以上的路口。</span></p>
<div class="key"><span>候选路线</span><span>其他道路</span><span>建筑轮廓</span><span>三岔及以上路口</span></div>
<div class="districts">${district(data,'village','西李庄村')}${district(data,'town','口头镇')}</div>
<small>建筑按图内完整轮廓计数，数据约取自 2020 年。建筑可能合并或错位，街巷可能漏标，空白处需实地核对。</small>
</section>`;
}

export function routeBook({night,day,dusk,map,kml,atlas,kmz,qr}){
  const content=`<header><h1>西李庄村到口头镇</h1><b>河北行唐 · 5.32 公里</b><a href="#files">地图与展台 ↓</a></header>
<input type="checkbox" id="night"${night?' checked':''}>
<label for="night"><span class="dark">点亮村里的灯</span><span class="light">回到白天</span></label>
<div class="overview">
<figure><img src="${day}" alt="村口门楼的游戏画面"><img src="${dusk}" alt=""></figure>
<img src="${map}" alt="从西李庄村向东，再向北抵达口头镇的候选线">
</div>
<p class="notice">从起点算起，约 1.24 至 4.45 公里段沿 S241 延伸。村景为游戏演绎。路线由公开路网推算，<b>不可用于导航</b>。</p>
${atlas?comparison(atlas):'<p class="alert">未能附上村镇图层和街巷对照图。可先保存 KML 路线，联网后从作品集重新下载路书，或直接取用完整展台。</p>'}
<section class="files" id="files"><div>
<h2>离线提取</h2>
<a download="西李庄村至口头镇.kml" href="${kml}">保存 KML 路线</a>
${kmz?`<a download="行唐村镇图层.kmz" href="${kmz}">保存 KMZ 图层</a>`:''}
<p>KML 可在 QGIS 对照路线与水库岸线。${kmz?'用 Google Earth Pro 打开 KMZ，展开图层，双击「随乡路到口头镇」播放导览。':''}</p>
</div><div>
<h2>联网体验</h2>
<a href="https://dingkang.vercel.app/?app=xilizhuang-koutou&amp;map=ride" target="_blank" rel="noopener noreferrer">骑车赶集 ↗</a>
<a href="https://dingkang.vercel.app/apps/xilizhuang-koutou/compare.html" target="_blank" rel="noopener noreferrer">村镇沙盘 ↗</a>
<a href="https://dingkang.vercel.app/downloads/xingtang.zip" target="_blank" rel="noopener noreferrer">下载展台 ZIP ↗</a>
<p>展台约 6 MB。提前下载并完整解压，断网后也能在电脑上展示。</p>
</div></section>
<section class="notes"><div><b>现场记录</b>　有哪些新路、断点或建筑变化？</div>
${qr?`<aside><img src="${qr}" alt="行唐公开路线二维码">扫码看路线</aside>`:''}</section>
<footer>路线按 2026-12-01 河北公开路网推算。© OpenStreetMap contributors · ODbL 1.0 · openstreetmap.org/copyright<br>
地名核对来自 GeoNames，CC BY 4.0。${kmz?'建筑按同一比例裁切，来源为 Che 等 3D-GloBFP v4、Overture Maps Foundation（ODbL 1.0）收录的 Shi 等东亚建筑轮廓，CC BY 4.0。':''}来源与许可详见附件。</footer>`;
  return {style,content};
}

const style=`
body{
  --ink:#203e3e;--back:#d8e0db;--paper:#fffcf4;--ink2:#485e5b;--rule:#bcc6b9;
  --field:#f6eedb;--roof:#a38459;--road:#3f4c47;--red:#b54020;--green:#007165;
}
@media screen{
  body:has(#night:checked){
    --ink:#f5e8ca;--back:#061422;--paper:#10283b;--ink2:#c0cfcc;--rule:#485e69;
    --field:#142334;--roof:#6b7e8e;--road:#e3eaea;--red:#ffae66;--green:#65ebc4;
  }
}
main{position:relative;max-width:1120px;margin:clamp(0px,3vw,48px) auto;padding:clamp(16px,4vw,56px);border-top:6px solid var(--red)}
header{border:0;padding:0;margin-bottom:18px}
header b{margin-left:auto;color:var(--red);font-size:clamp(16px,2vw,21px);font-variant-numeric:tabular-nums}
header a{margin-left:10px}
h1,h2,h3{font-family:"Songti SC",SimSun,serif;letter-spacing:.025em}
.overview,.districts,.files{display:grid;grid-template-columns:1fr 1fr;gap:clamp(12px,2.4vw,28px)}
figure{position:relative}
.overview img{display:block;width:100%;height:100%;aspect-ratio:348/194;object-fit:cover;border-radius:5px}
figure img+img{position:absolute;inset:0;opacity:0}
label{position:absolute;z-index:1;margin:10px;background:#102125dc;color:white;border-color:#ffffff99;text-shadow:0 1px 2px #102125}
#night:checked~.overview figure img+img{opacity:1}
#night:checked~label .dark,#night:not(:checked)~label .light,summary span+span,details[open] summary span:first-child{display:none}
details[open] summary span+span{display:inline}
@media(prefers-reduced-motion:no-preference){figure img+img{transition:opacity .6s}}
.notice,.alert{margin-top:12px}
.notice,.compare>small,.files p,footer{color:var(--ink2)}
.alert{border-left:4px solid var(--red);padding-left:12px}
.compare,.files{border-top:1px solid var(--rule);padding-top:20px;margin-top:22px}
.question{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px}
details{display:contents}
summary{display:flex;margin-left:auto;align-items:center;justify-content:center;min-height:44px;border:1px solid;border-radius:6px;padding:5px 12px;cursor:pointer;font-weight:650;color:var(--green)}
summary::-webkit-details-marker{display:none}
summary:hover,a:hover{outline:1px solid}
summary:focus-visible{outline:3px solid #d58318;outline-offset:3px}
details p{color:var(--green);width:100%}
.key,h3,.measure{display:flex;align-items:center;flex-wrap:wrap}
.key{column-gap:18px;margin:10px 0 14px;font-size:14px}
.key span{display:inline-flex;align-items:center;gap:6px}
.key span::before{content:"";width:22px;border-top:4px solid var(--red)}
.key span+span::before{border-top:2px solid var(--road)}
.key span:nth-child(3)::before{border-top:10px solid var(--roof);width:17px}
.key span:last-child::before{border-top:10px solid var(--green);width:10px;border-radius:50%}
h3{justify-content:space-between;gap:4px;margin:0 0 6px;font-size:22px}
h3 span{font:400 14px/1.5 system-ui,"Microsoft YaHei",sans-serif;letter-spacing:0;color:var(--ink2)}
svg{display:block;width:100%;overflow:hidden;background:var(--field);outline:1px solid var(--rule)}
path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.grid{stroke:var(--rule);stroke-width:2;opacity:.55}
.roofs{fill:var(--roof)}
.streets{stroke:var(--road);stroke-width:6}
.trail{stroke:var(--red);stroke-width:12}
.stop,.fork{stroke:var(--paper);stroke-width:5;fill:var(--red)}
.fork{fill:var(--green);stroke-width:4}
.measure{justify-content:space-between;font-size:14px;margin:9px 0;gap:6px}
.measure span{width:16.66667%;margin-top:5px;position:relative;text-align:center;white-space:nowrap}
.measure span::before{content:"";display:block;position:absolute;top:-8px;left:0;width:100%;border-style:solid;border-width:0 2px 2px;height:5px;box-sizing:border-box}
.measure strong{font-size:16px;color:var(--green)}
@media screen{
  .compare:not(:has(details[open])) .fork,.compare:not(:has(details[open])) strong{visibility:hidden}
  .key span:last-child,.compare:has(details[open])>p span{display:none}
}
.files a{margin:10px 6px 10px 0}
.files [download]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.files p{max-width:31em}
footer{display:block;border-color:var(--rule)}
.notes{display:none}
@media screen and (max-width:720px){
  main{margin:0}
  .overview,.districts,.files{grid-template-columns:1fr}
  header{gap:5px}
  h1{flex-basis:100%;font-size:clamp(27px,7vw,38px)}
  header b{margin:0}
  header a{margin:0;font-size:14px;padding:6px 9px}
  h3{font-size:19px}
  .key{justify-content:space-between;column-gap:6px}
  .key span::before{width:15px}
  .files a{margin:8px 5px 0 0;padding:6px 9px}
  .files p{margin-top:10px}
  .question{display:block}
  summary{margin-top:8px}
  details p{margin-top:8px}
}
@page{size:A4 portrait;margin:13mm}
@media print{
  main{border:0;margin:0;padding:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  body,small,footer,h3 span,.measure,.key,.measure strong{font-size:10pt;line-height:1.42}
  header{margin-bottom:3mm}
  h1{font-size:23pt}
  h2,h3{font-size:15pt}
  header b{font-size:13pt}
  .overview,.districts{gap:5mm}
  .notice{margin-top:2mm}
  .compare,footer{margin-top:3mm;padding-top:3mm}
  .question,h3{margin-bottom:1mm}
  .key{margin:1mm 0}
  .files,details,.compare>p span{display:none}
  .notes{display:flex;align-items:flex-start;gap:4mm;min-height:23mm;border-top:1px solid var(--rule);padding-top:1mm;margin-top:3mm}
  .notes div{flex:1;padding:2mm 0;border-bottom:1px solid var(--rule)}
  .notes div:after{content:"";display:block;height:8mm;border-bottom:1px solid var(--rule);margin-bottom:6mm}
  aside{text-align:center;font-weight:700}
  aside img{display:block;width:23mm;image-rendering:pixelated}
  footer{border:0;margin:0;padding-top:2mm}
}
`;
