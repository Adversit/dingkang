import type {Work} from './portfolio';

type Scenario=Work['scenarios'][number];
type Plan={outcome:string;tryIt:string;prepare:string;accept:string;checks:[string,string,string]};

const plans:Record<Scenario,Plan>={
  '触屏互动展柜':{
    outcome:'把一件藏品变成观众能亲手弹奏的离线乐器。',
    tryIt:'横向拨动镜面，改动一个音，再点「下载乐器」。断网打开文件，轮流点按八拍。',
    prepare:'选一张获准展示的藏品图，确认触屏方向、扬声器位置和现场音量限制。',
    accept:'断网后八个拍位都能触发，刚才修改的音仍在，画面随拨动改变。',
    checks:['镜面可拨动','八个拍位能发声','断网能重开'],
  },
  '活动现场大屏':{
    outcome:'让观众哼一小段旋律，台上当场展示八拍纸谱。',
    tryIt:'打开「哼成纸谱」，先用合成示例预演。逐拍校音后装入八音盒，手摇试听。',
    prepare:'确认投屏比例、音响和收音条件。现场不便录音时直接使用合成示例。',
    accept:'后排能看清拍位。修改一个音后，纸谱孔位与手摇试听都对应新音。',
    checks:['合成示例可播放','改音后孔位更新','手摇试听一致'],
  },
  '品牌短片制作':{
    outcome:'把授权图案做成一段有节拍变化的万花短片。',
    tryIt:'进入万花琴，导入图片，调好取景与音符，录一段镜面变化并下载。',
    prepare:'准备有使用授权的图案原件、成片比例与品牌色参考。',
    accept:'在目标播放器重开成片，检查开头和结尾、画面裁切、节拍与声音。',
    checks:['授权图案入镜','短片已导出','声音与画面同步'],
  },
  '文旅推广网页':{
    outcome:'从一趟行唐赶集体验，带走一张可转发的赶集票。',
    tryIt:'点「骑车赶集」，选礼物，沿候选线收齐四篮，到集上保存赶集票。',
    prepare:'请当地校对人核准地名和沿途物产，确认可发布的图片、故事与署名。',
    accept:'手机能走完整段旅程并保存赶集票。核实两地名称、路线边界和来源说明。',
    checks:['四篮已收齐','抵达口头镇','赶集票已保存'],
  },
  '研学活动':{
    outcome:'用一张 A4 路书，对照村镇两地的街巷。',
    tryIt:'点「下载路书」，先数两张图里的岔路，再点「圈出路口」。另存 KML 与 KMZ 对照。',
    prepare:'提前下载路书，打印一人一份。选好现场核查范围和安全的观察位置。',
    accept:'按同一比例核对三岔及以上路口，村图 5 处、镇图 9 处。把新路和漏标记在纸上。',
    checks:['两图路口已核对','两份地图已取出','路书可单页打印'],
  },
  '乡村展厅':{
    outcome:'在没有外网的展厅里，用双沙盘并排讲解村镇布局。',
    tryIt:'先下载路书，从「地图与展台」取展台 ZIP。完整解压后断网打开双沙盘。',
    prepare:'备好可离线演示的电脑和投影屏，预先解压展台，选两处街口作讲解对象。',
    accept:'断网后能打开两个同尺度场景。讲解人能区分遥感估高、缺高度和待核轮廓。',
    checks:['展台已完整解压','断网可开启','两地等比例对照'],
  },
  '研究组共读':{
    outcome:'把小组讨论整理成能逐段回原页的摘录单。',
    tryIt:'先点「原文第 2 页」核对样例。打开知证，选一份文本型 PDF，摘录并写下疑问。',
    prepare:'准备一份有权使用、具有文字层的 PDF，约定摘录主题和页码标注方式。',
    accept:'另一位读者用原件重开摘录单，逐字核对引文，能找到原页和讨论批注。',
    checks:['逐字核过原页','摘录已有批注','原件可配对重开'],
  },
  '项目尽调':{
    outcome:'把两版材料中的数字变更列成有出处的复核清单。',
    tryIt:'在知证选择「对读两份 PDF」。检查系统列出的相近段落，手动纠正错配并标注差异。',
    prepare:'选取可用于本次审阅的两个版本，注明日期、统计范围和单位。',
    accept:'对照报告注明两边页码。复核人能凭清单和对应原件查到变更，存疑项单列。',
    checks:['两个版本已标明','数字差异有页码','复核清单可重开'],
  },
  '技术选型评审':{
    outcome:'交付一份能分清原文数据和团队判断的技术对照报告。',
    tryIt:'对读两份方案，选取描述同一指标的段落，在批注中写明负载条件与判断依据。',
    prepare:'先统一测试口径，准备两份技术说明，列出必须核对的性能和部署条件。',
    accept:'每条判断能回到两份原文。单位或测试条件不同的指标明确标记为待核。',
    checks:['指标条件已核对','引文可回到原页','待核事项已列明'],
  },
  '研发复盘':{
    outcome:'把两次请求的耗时差异定位到可回查的调用步骤。',
    tryIt:'打开「运行复盘」，导入两次运行的轨迹。沿父子调用找到异常步骤，下载脱敏报告。',
    prepare:'准备同一任务修复前后的两份 OpenTelemetry 轨迹，先确认采集范围一致。',
    accept:'报告能对应原始耗时与错误状态，保留父子关系，移除原始服务名与追踪标识。',
    checks:['已配对两次运行','耗时与原件一致','报告已检查脱敏'],
  },
  '产品方案评审':{
    outcome:'把跨月日程漏写变成产品和研发都能复现的验收案例。',
    tryIt:'先看日程移到明天后两边都为零的状态，点「补上目标月份」，再点「下载复盘」。',
    prepare:'确认跨月操作前后的预期记录数，列出重复提交和刷新后需要复查的条件。',
    accept:'示例在 12 月 31 日为零项，1 月 1 日为一项。真实写入与刷新另行验证。',
    checks:['已复现跨月漏写','修复后只有一项','复盘已导出'],
  },
  '课堂演示':{
    outcome:'带学生按调用顺序找出漏写的一步，再带走一份练习复盘。',
    tryIt:'演示「展品试音」跨月移动，让学生预测两个列表的结果。补上目标月份后切回模拟漏写。',
    prepare:'提前备好公开案例和投屏设备，给每组一张记录输入、动作和输出的观察表。',
    accept:'学生能指出遗漏的是哪一步，并用离线复盘对照修复前后两个列表的数量。',
    checks:['两组结果已记录','能指出漏写步骤','练习复盘可重开'],
  },
};

export function proposalFor(work:Work,scenario:string){
  const chosen=work.scenarios.find(item=>item===scenario)??work.scenarios[0];
  return {scenario:chosen,...plans[chosen]};
}

function escape(text:string) {
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

export function productSheet(work:Work, scenario:string, note:string, url:string, qr?:string, cover?:string) {
  const plan=proposalFor(work,scenario);
  const requirement=note.trim();
  const page=new URL(url);
  const style=page.searchParams.get('style')??'';
  const route=new URLSearchParams({space:'portfolio',view:'show',work:work.id,style});
  if(!['https:','http:'].includes(page.protocol)||!['classic','night-harbor','kinetic','cozy'].includes(style)||
      page.href!==page.origin+'/?'+route)throw new Error('无法生成公开体验链接。');
  const experience='experience' in work
    ? `<a href="${escape(work.experience.url)}" rel="noreferrer">${escape(work.experience.label)} ↗</a>` : '';
  const code=qr && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(qr)
    ? `<img width="120" height="120" alt="扫码体验${escape(work.name)}" src="${qr}">` : '';
  const picture=cover&&/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*$/.test(cover)
    ? `<img src="${cover}" alt="${escape(work.name)}体验画面">` : '';
  const appendix=requirement.length>150||requirement.split('\n').length>3;
  const brief=requirement
    ? `<section class="${appendix?'appendix':'note'}"><h2>我的使用要求</h2><p dir="auto">${escape(requirement)}</p></section>` : '';
  const block=(label:string,text:string)=>`<div><h2>${label}</h2><p>${escape(text)}</p></div>`;
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escape(work.name)} · ${escape(plan.scenario)}方案</title>
<style>${sheetStyle}</style></head>
<body class="${work.id}"><main>
<header><div><strong>丁康 · ${escape(plan.scenario)}方案</strong><h1>${escape(work.name)}</h1>
<p>${escape(plan.outcome)}</p></div>${picture}</header>
<section class="trial"><h2>现场演示</h2><p>${escape(plan.tryIt)}</p>${experience}</section>
<section class="pair">${block('需要准备',plan.prepare)}${block('验收时检查',plan.accept)}</section>
<section class="scope">
${block('当前可用',work.deliver)}${block('核对范围',work.proof)}
${block('实现方法',work.method)}
${block('定制前提供',work.needs)}${block('可讨论的定制',work.custom)}
</section>
<section class="check"><div><h2>现场核对</h2><small>勾选后可打印留存，文件不会自动保存勾选。</small></div>
<div>${plan.checks.map(check=>`<label><input type="checkbox" autocomplete="off">${escape(check)}</label>`).join('')}</div></section>
${appendix?'':brief}
<footer>${code}<div><a href="${escape(page.href)}" referrerpolicy="no-referrer">打开${escape(work.short)} ↗</a>
<p>${code?'扫码或点击链接，联网体验。':'点击链接，联网体验。'}${appendix?'使用要求见附页。':''}</p>
<small>${escape(page.href)}</small></div></footer>
${appendix?brief:''}
</main></body></html>`;
}

const sheetStyle=`
*{box-sizing:border-box}
body{--accent:#115863;--tint:#e2f2ed;--ink:#172f38;--rule:#c9d3cf;
  margin:0;background:#e6ebe8;color:var(--ink);font:16px/1.65 "PingFang SC","Microsoft YaHei",sans-serif}
.hometown{--accent:#974021;--tint:#fbecda;--ink:#3f2c1d;--rule:#dacbbc;background:#efe8df}
.research{--accent:#275c4c;--tint:#e8f1e7;--ink:#193e33}
.agent{--accent:#384386;--tint:#edf0fb;--ink:#1b2742;--rule:#cdd3e4;background:#e9ebf5}
main{max-width:960px;margin:36px auto 60px;background:#fffefa;padding:clamp(20px,5vw,56px);
  border-top:7px solid var(--accent);box-shadow:0 16px 80px #092c3614}
h1,h2,p{margin:0;overflow-wrap:anywhere}
h1{font-size:clamp(28px,4vw,42px);line-height:1.3;letter-spacing:-.02em;margin:7px 0}
.hometown h1,.research h1{font-family:"Songti SC",SimSun,serif}
header,footer,.trial{display:flex;align-items:center;gap:22px}
header{justify-content:space-between;padding-bottom:24px}
header p{font-size:18px;text-wrap:balance}
header img{display:block;width:38%;max-width:320px;height:auto;border-radius:8px}
strong,h2,a{color:var(--accent);font-weight:700}
h2{font-size:16px;line-height:1.6}
a{display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-underline-offset:.24em}
a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.trial{padding:18px;background:var(--tint);border-left:4px solid var(--accent);gap:16px}
.trial h2,.trial a{flex:none}
.trial p{flex:auto;text-wrap:pretty}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:36px;padding:22px 0}
.pair h2{font-size:18px;margin-bottom:6px}
.scope{border-top:1px solid var(--rule);padding:16px 0}
.scope>div{display:grid;grid-template-columns:7em auto;gap:10px}
.scope>div+div{margin-top:10px}
.check{border-top:1px solid var(--rule);padding:14px 0;break-inside:avoid}
.check div,.check label{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.check div+div{margin-top:6px;gap:1px 22px}
.check label{cursor:pointer;gap:7px;min-height:44px}
.check input{appearance:none;margin:0;width:19px;height:19px;border:1.5px solid var(--accent);border-radius:3px;display:grid;place-items:center;cursor:pointer}
.check input:checked:after{content:"";width:10px;height:5px;border:solid var(--accent);border-width:0 0 3px 3px;transform:translateY(-1px) rotate(-45deg)}
.check input:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.note,.appendix{padding:18px 0;border-top:1px solid var(--rule)}
.note p,.appendix p{white-space:pre-wrap}
footer{padding-top:16px;border-top:2px solid var(--accent);break-inside:avoid}
footer div{min-width:0}
footer img{display:block;width:120px;height:120px;flex:none;image-rendering:pixelated}
footer a{font-size:18px}
small{display:block;overflow-wrap:anywhere;color:#47565b;font-size:14px}
@media screen and (max-width:710px){
  main{margin:0}
  header,.trial{align-items:start;flex-direction:column;gap:10px}
  header img{width:100%}
  .trial{padding:12px}
  .pair,.scope>div{grid-template-columns:1fr;gap:4px}
  .pair{gap:16px;padding:18px 0}
  .pair h2{margin:0;font-size:16px}
}
@media screen and (max-width:480px){
  footer{align-items:start;flex-direction:column;gap:6px}
  .check div{align-items:start;flex-direction:column;gap:4px}
}
@page{size:A4 portrait;margin:15mm}
@media print{
  body[class]{font-size:11.5pt;line-height:1.6;background:white}
  main{margin:0;padding:0;border:0;box-shadow:none;background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  header{border-top:4pt solid var(--accent);padding:5mm 0}
  header img{width:38%}
  h1{font-size:26pt;margin:2mm 0}
  h2,.pair h2{font-size:11.5pt;line-height:1.6}
  header p,footer a{font-size:13pt}
  small{font-size:10pt}
  .trial{padding:4mm;gap:3mm}
  a{min-height:0;text-decoration:none}
  .pair{gap:8mm;padding:5mm 0}
  .pair h2{margin-bottom:1.5mm}
  .scope,.note{padding:4.5mm 0}
  .scope>div+div{margin-top:3mm}
  .check{padding:3mm 0}
  .check label{min-height:0}
  .check input:focus-visible{outline:none}
  .check div+div{justify-content:space-between}
  footer{padding-top:4mm}
  main:has(.note) .scope>div+div{margin-top:1.5mm}
  main:has(.note) .pair,main:has(.note) .scope,main:has(.note) .note{padding-block:2mm}
  .appendix{break-before:page;padding-top:3mm}
  .appendix p{margin-top:4mm}
}
`;
