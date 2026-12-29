import type {ExcerptSource} from './local-excerpts';

const order=['问题','方法','结果','局限'] as const;
type Role=typeof order[number];
export type ReadingPick={role:Role;index:number;via:'栏目'|'句式'};

// A section can suggest a nearby passage, never an inference or a new paraphrase.
const headings:Record<Role,RegExp>={
  问题:/^(?:问题|研究问题|研究目标|研究目的|目的|目标|objectives?|research questions?|aims?|purpose)$/i,
  方法:/^(?:研究方法|材料与方法|材料和方法|研究设计|实验方法|实验设计|方法|方法与数据|数据与方法|methods?|materials (?:and|&) methods|methodology|study design|approach)$/i,
  结果:/^(?:结果|结论|研究结果|主要结果|实验结果|主要发现|研究发现|研究结论|结果与分析|results?|findings?|key findings|conclusions?)$/i,
  局限:/^(?:局限|局限性|研究局限性?|研究限制|不足与展望|局限与展望|限制|limitations?|limitations and future work|study limitations|threats to validity)$/i,
};
const phrases:Record<Role,RegExp>={
  问题:/^(?:(?:本文|本研究|我们)(?:旨在|主要探讨|探讨|考察|试图回答)|研究问题是|研究目的是|we (?:asked|investigated|examined|sought to)|(?:our|this) study (?:aims?|aimed) to)/i,
  方法:/^(?:(?:本文|本研究|我们)(?:分别)?(?:采用|招募|采集|比较|选取|提出|设计|使用|构建|构造|收集|对比)|we (?:compared|conducted|evaluated|recruited|used|collected|designed|propose[ds]?)\b)/i,
  结果:/^(?:(?:实验|测试|研究|分析)?结果(?:显示|表明|发现)|数据(?:显示|表明)|(?:我们|本研究)发现|we (?:found|observed)\b|(?:the |our )?(?:results|findings) (?:show|indicate|suggest)(?:s|ed|d)?\b)/i,
  局限:/^(?:(?:本研究|本文|本方法|该方法)(?:仅限|局限|仅在|无法|仍有|存在局限)|(?:本研究的)?局限(?:性)?(?:在于|是)|(?:our|the) (?:findings|results) (?:are limited|cannot be generalized)|(?:our|this) study (?:is limited|has several limitations))/i,
};
const numbering=/^(?:第[一二三四五六七八九十\d]+[节章]|[一二三四五六七八九十]+、|(?:\d+(?:\.\d+)*|[ivx]+)[.)、]?(?=\s|\p{Script=Han}))\s*/iu;
const endMatter=/^(?:参考文献|引用文献|references|bibliography|works cited|literature cited)[.:。]?$/i;
const priorWork=/^(?:相关工作|文献综述|文献回顾|研究现状|related work|literature review|prior studies)$/i;
const labelOf=(text:string)=>text.replace(/^#{1,6}\s+/,'').replace(/^(?:\*\*|【)|(?:\*\*|】)$/g,'')
  .replace(numbering,'').replace(/[.:。]+$/,'').replace(/(\p{Script=Han}) +(?=\p{Script=Han})/gu,'$1').trim();
const fold=(text:string)=>text.normalize('NFKC').replace(/[ \t]+/g,' ');
const roleFor=(tests:Record<Role,RegExp>,text:string)=>order.find(role=>tests[role].test(text));

function repeatedMargins(source:ExcerptSource) {
  const repeated=new Set<string>();
  if (source.kind==='text') return repeated;
  const seen=new Map<string,number>();
  source.passages.forEach(({page,text},i,all)=>{
    if (all[i-1]?.page===page&&all[i+1]?.page===page) return;
    const key=text.replace(/\s+/g,'');
    if (seen.has(key)&&seen.get(key)!==page) repeated.add(key);
    seen.set(key,page);
  });
  return repeated;
}

export function readingGuide(source:ExcerptSource):ReadingPick[] {
  const margins=repeatedMargins(source);
  const best=new Map<Role,{pick:ReadingPick;score:number}>();
  let fence='';
  let section:Role|undefined;
  let inReview=false;
  let until=0;
  for (const [index,passage] of source.passages.entries()) {
    const {text}=passage;
    const marker=/^(`{3,}|~{3,})/.exec(text);
    if (marker) {
      if (!fence) fence=marker[1];
      else if (text.startsWith(fence)&&marker[1]===text) fence='';
      continue;
    }
    if (fence||text.length<2) continue;
    if (margins.size&&margins.has(text.replace(/\s+/g,''))) continue;
    // TXT and Markdown split on the 500-character bound, PDF also on sentence boundaries.
    if (source.kind==='text') {
      const n=source.passages[index].line;
      if (source.passages[index-1]?.line===n||source.passages[index+1]?.line===n) continue;
    } else {
      const prev=source.passages[index-1],p=source.passages[index];
      if (prev?.page===p.page&&!/[。？！!?.；;”’」』"']$/.test(prev.text)&&
          !/[\n\r]/.test(source.pages[p.page-1].slice(prev.end,p.start))) continue;
    }
    const line=fold(text);
    const tagged=/^(?:【([^】]{1,32})】|([^:\n]{1,42})[:\n])\s*([\s\S]+)$/.exec(line);
    const heading=labelOf(tagged?tagged[1]||tagged[2]:line);
    if (endMatter.test(heading)) break;
    const role=roleFor(headings,heading);
    const newSection=/^#{1,6}\s|^第.{1,8}[节章]/.test(line)||!tagged&&!!role;
    if (priorWork.test(heading)) {
      section=undefined;
      inReview=true;
      continue;
    }
    if (inReview&&!newSection) continue;
    inReview=false;
    if (role) {
      section=role;
      until=index+5;
      if (!tagged) continue;
    } else if (newSection||
      /^(?:引言|相关工作|致谢|附录|背景|摘要|讨论|abstract|discussion|introduction|acknowledgements?|appendix)$/i.test(heading)) {
      section=undefined;
      continue;
    }
    if (index>until) section=undefined;
    const body=role&&tagged?tagged[3]:line;
    if (body.length<10||/^([#|>\["“‘「『']|https?:|doi:|图\s*\d|表\s*\d|(?:fig(?:ure)?|table)\.?\s*\d)/i.test(body)) continue;
    if (!/[。？！!?.][”’」』"')\]]?$/.test(body)||!/[\p{Letter}]{2}/u.test(body)) continue;
    const explicit=roleFor(phrases,body);
    const candidate=role||explicit||section;
    if (!candidate) continue;
    const score=(role?6:explicit?4:1)+(section===candidate?1:0)+
      (candidate==='结果'&&/\d/.test(body)?1:0)+(body.length<=150?1:0);
    if (score>(best.get(candidate)?.score??0)) {
      const via=role||!explicit?'栏目':'句式';
      best.set(candidate,{score,pick:{role:candidate,index,via}});
    }
  }
  return order.flatMap(role=>best.get(role)?.pick??[]);
}
