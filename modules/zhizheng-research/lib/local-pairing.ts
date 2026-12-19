/** The local desk never creates a Paper, SourceFile or server-side Evidence. */
export type Passage = {page:number; start:number; end:number; text:string};
export type Quote = Passage & {marks:[number, number][]};
export type LocalSource = {file:File; hash:string; pages:string[]; passages:Passage[]};
export type Pair = {
  a:Quote;
  b:Quote;
  kind:'数字不同'|'表述相近'|'文字相同'|'手动配对';
  manual:boolean;
  selected:boolean;
  note:string;
  verdict:string;
  unsaved:boolean;
};
export type Review = {
  sources:[LocalSource,LocalSource];
  pairs:Pair[];
  active:number;
  title:string;
  edited:boolean;
};
export const pdfLimits = {bytes:20*1024*1024, pages:120, text:300_000, matches:24, reviewItems:100, manifestBytes:2*1024*1024};
export const verdicts = ['待复核','口径一致','口径不同','需要补证'];
export const limitsText = '每份最多 20 MiB、120 页、30 万字符。';

export function validateFile(file:File) {
  if (!file.size) throw new Error('文件为空，请选择有文字层的 PDF。');
  if (file.size>pdfLimits.bytes) throw new Error('文件过大。'+limitsText+'请在本地拆分后再选。');
  if (!/\.pdf$/i.test(file.name) && file.type!=='application/pdf') throw new Error('请选择 PDF 文件。');
}

export function layerText(items:readonly ({str:string;hasEOL:boolean}|{type:string})[]) {
  return items.map(item=>'str' in item ? item.str+(item.hasEOL?'\n':'') : '').join('');
}

/** Page-local offsets survive layout changes, searches and reordering of the review. */
export function extracts(pages:readonly string[]) {
  const results:Passage[]=[];
  pages.forEach((text,index)=>{
    let cursor=0;
    function append(end:number) {
      while(cursor<end) {
        let stop=Math.min(end,cursor+500);
        if (stop<end && /[\uD800-\uDBFF]/.test(text[stop-1])) stop--;
        const part=text.slice(cursor,stop);
        const raw=part.trim();
        if (raw) {
          const start=cursor+part.indexOf(raw);
          results.push({page:index+1,start,end:start+raw.length,text:raw});
        }
        cursor=stop;
      }
    }
    // Keep a single print wrap inside a long sentence, including the exact LF in the quote.
    for (const m of text.matchAll(/[\r\n]+|(?:[。！？!?；;]+|\.(?=\s|$))[”’」』"']*/gu)) {
      if (m[0]==='\n' && m.index-cursor>=22 && !/[：:]/u.test(text[m.index-1]) &&
          !/^(?:[-•●]|\d+[.、]\s|\s*$)/u.test(text.slice(m.index+1,m.index+10))) continue;
      append(m.index+m[0].length);
    }
    append(text.length);
  });
  return results;
}

const key = (text:string) => text.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
export function searchPassages(passages:Passage[],query:string,page?:number) {
  const term=key(query);
  return passages.filter(p=>(!page||p.page===page) && (!term||key(p.text).includes(term)));
}

const quantity=/[+\-−]?[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?(?:[ \t]*(?:[%％‰]|个百分点|万元|亿元|美元|元|千克|公斤|吨|人次|人|件|天|小时|分钟|秒))?/gu;
const quantityKey=(value:string)=>key(value).replaceAll(',','').replaceAll('−','-');

/** Compare the values as written. A missing occurrence is highlighted even if another value repeats. */
export function highlight(text:string,other:string) {
  const left=[...text.matchAll(quantity)];
  const right=[...other.matchAll(quantity)].map(m=>quantityKey(m[0]));
  const ranges:{text:string; changed:boolean; start:number;end:number}[]=[];
  let cursor=0;
  function add(end:number,changed:boolean) {
    if (end>cursor) ranges.push({text:text.slice(cursor,end),changed,start:cursor,end});
    cursor=end;
  }
  const ordered=left.length===right.length;
  for (const [i,match] of left.entries()) {
    const key=quantityKey(match[0]);
    if (ordered && key===right[i]) continue;
    if (!ordered) {
      const index=right.indexOf(key);
      if (index>=0) {right.splice(index,1);continue;}
    }
    add(match.index,false);
    add(match.index+match[0].length,true);
  }
  add(text.length,false);
  return ranges;
}

function quote(passage:Passage, other:Passage):Quote {
  const marks=highlight(passage.text,other.text).filter(piece=>piece.changed)
    .map<[number,number]>(p=>[p.start,p.end]);
  return {...passage,marks};
}
function markWording(left:Quote,right:Quote) {
  const a=left.text,b=right.text;
  let start=0,aEnd=a.length,bEnd=b.length;
  while(start<aEnd&&start<bEnd&&a[start]===b[start]) start++;
  while(aEnd>start&&bEnd>start&&a[aEnd-1]===b[bEnd-1]) {aEnd--;bEnd--;}
  if (/[\uD800-\uDBFF]/.test(a[start-1])) start--;
  if (/[\uDC00-\uDFFF]/.test(a[aEnd])) {aEnd++;bEnd++;}
  if(Math.max(aEnd-start,bEnd-start)>18) return;
  if(/\p{Letter}/u.test(a.slice(start,aEnd))) left.marks.push([start,aEnd]);
  if(/\p{Letter}/u.test(b.slice(start,bEnd))) right.marks.push([start,bEnd]);
}

function compare(a:Passage,b:Passage,manual:boolean):Pair {
  const left=quote(a,b), right=quote(b,a);
  const kind=manual?'手动配对':left.marks.length||right.marks.length?'数字不同':
    key(a.text)===key(b.text)?'文字相同':'表述相近';
  if (kind==='表述相近') markWording(left,right);
  return {a:left,b:right,manual,kind,selected:manual,note:'',verdict:verdicts[0],unsaved:manual};
}

export function manualPair(a:Passage,b:Passage) {
  return compare(a,b,true);
}

// Match on the words around a quantity, never the number alone.
const stopWords=new Set(['the','a','an','of','and','or','by','to','in','as','on','at','for','is','are','was','were','be','this','that','with','from']);
function features(source:string) {
  const terms=new Set<string>();
  const text=source.normalize('NFKC').toLowerCase().replace(quantity,' ');
  for (const token of text.match(/[\p{Script=Han}]+|[\p{Script=Latin}\p{Mark}]+/gu)??[]) {
    if (/^\p{Script=Han}/u.test(token)) {
      const glyphs=Array.from(token);
      for (let i=1;i<glyphs.length;i++) terms.add(glyphs[i-1]+glyphs[i]);
    } else if (token.length>=2&&!stopWords.has(token)) terms.add(token);
  }
  return terms;
}

function uniquePassages(passages:Passage[]) {
  const seen=new Map<string,Passage>();
  const repeat=new Map<string,Set<number>>();
  for (const p of passages) {
    const signature=key(p.text);
    const first=seen.get(signature);
    if (!first) {seen.set(signature,p);continue;}
    const pages=repeat.get(signature)??new Set([first.page]);
    pages.add(p.page);
    repeat.set(signature,pages);
  }
  // Suppress repeated mastheads, but keep them searchable in the full page text.
  return [...seen].filter(([signature])=>(repeat.get(signature)?.size??1)<3).map(([,p])=>p);
}

// Break ties between rows such as the same measure for several years. These hints never qualify a match.
function rowHints(p:Passage) {
  const text=key(p.text);
  return {
    text,
    period:(text.match(/(?<!\d)(?:19|20)\d{2}(?!\d)|第?[1-4一二三四]季度|q[1-4]\b/gu)??[]).join('/'),
    numbers:Array.from(p.text.matchAll(quantity),m=>quantityKey(m[0])),
  };
}

type Candidate = {score:number; tie:number; distance:number; a:Passage; b:Passage};
export async function matchPassages(left:Passage[],right:Passage[],signal?:AbortSignal) {
  signal?.throwIfAborted();
  const a=uniquePassages(left), b=uniquePassages(right);
  const postings=new Map<string,number[]>();
  const sizes:number[]=[];
  const candidates:Candidate[]=[];
  const hints:ReturnType<typeof rowHints>[]=[];
  // Yield between groups so phone users can cancel a long document.
  async function tick() {
    await new Promise(resolve=>setTimeout(resolve,0));
    signal?.throwIfAborted();
  }
  for(let j=0;j<b.length;j++) {
    if(j && j%160===0) await tick();
    const terms=features(b[j].text);
    sizes.push(terms.size);
    if(terms.size<2) continue;
    for (const term of terms) {
      const list=postings.get(term);
      if (!list) postings.set(term,[j]);
      else list.push(j);
    }
  }
  for(let i=0;i<a.length;i++) {
    if(i && i%160===0) await tick();
    const terms=features(a[i].text);
    if(terms.size<2) continue;
    const overlaps=new Map<number,number>();
    for (const term of terms) {
      const list=postings.get(term);
      if(!list || list.length>160) continue;
      for (const j of list) overlaps.set(j,(overlaps.get(j)??0)+1);
    }
    let best:Candidate|undefined;
    const leftHint=rowHints(a[i]);
    for(const [j,n] of overlaps) {
      const score=2*n/(terms.size+sizes[j]);
      if (n<2 || (n===2&&score<1) || score<.55 || (best&&score<best.score)) continue;
      const rightHint=hints[j]??=rowHints(b[j]);
      const samePeriod=leftHint.period&&leftHint.period===rightHint.period;
      const agreement=leftHint.numbers.filter((value,k)=>value===rightHint.numbers[k]).length;
      const tie=leftHint.text===rightHint.text?2:(samePeriod?1:0)+agreement/(leftHint.numbers.length+1);
      const distance=Math.abs(i-j);
      if (!best || score>best.score || tie>best.tie || (tie===best.tie&&distance<best.distance))
        best={score,tie,distance,a:a[i],b:b[j]};
    }
    if(best) candidates.push(best);
  }
  const used=new Set<Passage>();
  const pairs:Pair[]=[];
  for (const row of candidates.sort((a,b)=>b.score-a.score||b.tie-a.tie||a.distance-b.distance)) {
    if(used.has(row.b)) continue;
    used.add(row.b);
    pairs.push(compare(row.a,row.b,false));
  }
  const order={'数字不同':0,'表述相近':1,'文字相同':2,'手动配对':3};
  const result=pairs.sort((x,y)=>order[x.kind]-order[y.kind]).slice(0,pdfLimits.matches);
  if (result.length) result[0].selected=true;
  return result;
}

export const reviewDirty = (review:Review) => review.edited||review.pairs.some(p=>p.unsaved);
export function afterDelivery(review:Review):Review {
  return {...review,edited:false,pairs:review.pairs.map(p=>p.selected ? {...p,unsaved:false} : p)};
}

function object(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value);
}

function sourceFor(sources:LocalSource[],item:unknown) {
  if(object(item)) return sources.find(s=>s.hash===item.sha256&&s.file.size===item.bytes&&s.pages.length===item.pages);
}

function locate(source:LocalSource,anchor:unknown) {
  if (object(anchor)) {
    const passage=source.passages.find(p=>p.page===anchor.page&&p.start===anchor.start&&p.end===anchor.end);
    if (passage&&passage.text===anchor.text) return passage;
  }
  throw new Error('清单中的页码或原文与 PDF 不符，已保留当前对读。');
}

const pairKey=(a:Passage,b:Passage)=>[a.page,a.start,b.page,b.start].join(':');

/** Only the current, locally parsed files can supply quotes and highlights. */
export function restoreReview(review:Review, raw:string):Review {
  const invalid='请选择本工具导出的完整 JSON 复核清单。';
  let data:unknown;
  try {data=JSON.parse(raw);} catch {throw new Error(invalid);}
  if (!object(data)||data.version!==1||typeof data.title!=='string'||data.title.length>120||
    !Array.isArray(data.sources)||data.sources.length!==2||!Array.isArray(data.entries)||
    !data.entries.length||data.entries.length>pdfLimits.reviewItems) throw new Error(invalid);
  const a=sourceFor(review.sources,data.sources[0]);
  const b=sourceFor(review.sources,data.sources[1]);
  if(!a||!b||a===b) throw new Error('文件版本不一致。请用生成这份清单的两份原始 PDF 重新对读。');
  const reversed=review.sources[0]!==a;
  const automatic=new Map<string,Pair>();
  for(const row of review.pairs) {
    if(row.manual) continue;
    const pair=reversed?compare(row.b,row.a,false):compare(row.a,row.b,false);
    automatic.set(pairKey(pair.a,pair.b),pair);
  }
  const pairs:Pair[]=[];
  const seen=new Set<string>();
  for(const row of data.entries) {
    if (!object(row)||typeof row.note!=='string'||row.note.length>3000||typeof row.verdict!=='string'||
      !verdicts.includes(row.verdict)||typeof row.manual!=='boolean') throw new Error(invalid);
    const left=locate(a,row.a), right=locate(b,row.b);
    const id=pairKey(left,right);
    if(seen.has(id)) throw new Error('清单包含重复配对，请核对清单。');
    seen.add(id);
    // A client-supplied match absent from the current suggestions is never promoted to an automatic match.
    const pair=compare(left,right,row.manual||!automatic.has(id));
    pairs.push({...pair,selected:true,verdict:row.verdict,note:row.note,unsaved:false});
    automatic.delete(id);
  }
  for(const pair of automatic.values()) {
    if(pairs.length===pdfLimits.reviewItems) break;
    pairs.push(pair);
  }
  return {sources:[a,b],pairs,active:0,title:data.title,edited:false};
}
