import {cases, traceSteps} from './trace-model.js';

const style = `
*{box-sizing:border-box}
body{margin:0;background:#e7eeec;color:#18282c;font:16px/1.7 "PingFang SC","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
main{max-width:940px;margin:3vw auto 5vw;padding:clamp(18px,5vw,60px);background:#fff}
header{background:#132a30;color:#eefffc;padding:24px;print-color-adjust:exact}
h1,h2,p{margin:0}
h1{font-size:clamp(27px,4vw,43px);line-height:1.4}
header p:first-child{font-size:15px;color:#a7f5cb}
header p:last-child{margin-top:8px}
nav{display:flex;background:#dcf2e8;color:#074732;padding:12px;justify-content:space-around;font-size:15px}
nav span+span:before{content:'→';padding-right:2vw;color:#568b76}
h2{font-size:21px;line-height:1.42;margin:28px 0 12px}
article{display:grid;grid-template-columns:112px minmax(0,1fr);gap:14px;border-top:1px solid #c3d7d0;padding:12px 0}
strong{color:#146246}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px}
section>div{background:#f1f7f3;border-left:3px solid #28845b;padding:16px}
section>div+div{background:#fff3e5;border-color:#b45123}
section>div+div strong{color:#924522}
summary{margin-top:10px;color:#364c58;cursor:pointer;text-decoration:underline;text-underline-offset:4px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#192932;color:white;font-size:14px;line-height:1.65;padding:16px}
li{padding:5px}
aside{background:#f1f5f5;padding:8px 18px 20px;margin-top:28px}
aside p{white-space:pre-wrap}
@media(max-width:540px){main{margin:0}article{grid-template-columns:1fr;gap:2px}nav{font-size:14px;padding:12px 4px}nav span+span:before{padding-right:2px}}
@page{size:A4;margin:16mm}
@media print{body{background:white}main{margin:0;padding:0}h2{break-after:avoid}article,section,aside{break-inside:avoid}
details:not([open]){display:none}header{background:white;color:#18282c;border-top:4px solid #132a30;padding:10px 0}header p:first-child{color:#146246}}
`;

function escaped(value) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function condition(step, title) {
  return '<div><strong>'+title+'</strong><p>'+escaped(step.output)+'</p><p>'+escaped(step.desc)+'</p>'+
    '<details><summary>查看模拟数据</summary><pre>'+
    escaped(JSON.stringify(step.payload,null,2))+'</pre></details></div>';
}

/** A shareable exercise always contains both paths. Personal notes are opt-in. */
export function renderHandout(scenario, modules, notes = {}) {
  const normal=traceSteps(scenario,false);
  const failed=traceSteps(scenario,true);
  const {title,exercise,fault}=cases[scenario];
  const observations=modules.flatMap(mod=>notes[mod.id]?.trim()
    ? ['<aside><strong>'+escaped(mod.title)+'</strong><p>'+escaped(notes[mod.id])+'</p></aside>'] : []);
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title} · 复盘讲义</title><style>${style}</style></head><body><main>
<header><p>Agent 架构实验室 · 复盘讲义</p><h1>${title}</h1><p>本地模拟案例，所有运行结果均为示例数据。</p></header>
<nav>${normal.map(step=>'<span>'+step.label+'</span>').join('')}</nav>
<h2>任务与约束</h2><p>${normal[0].desc}</p>
${normal.slice(0,3).map((step,i)=>'<article><strong>0'+(i+1)+'　'+step.label+'</strong><p>'+step.output+'</p></article>').join('')}
<h2>第 4 步出现分叉 · ${fault}</h2>
<section>${condition(normal[3],'正常路径')}${condition(failed[3],'故障路径')}</section>
<h2>验证结果</h2>
<section>${condition(normal[4],'通过')}${condition(failed[4],'中止')}</section>
<h2>${exercise.prompt}</h2>
<ol type="A">${exercise.choices.map(choice=>'<li>'+choice+'</li>').join('')}</ol>
<details><summary>展开参考答案</summary><p>${exercise.choices[exercise.answer]}。\n${exercise.why}</p></details>
${observations.length ? '<h2>我的笔记</h2>'+observations.join('') : ''}
</main></body></html>`;
}
