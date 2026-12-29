import {z} from 'zod';
import type {LocalSource, Passage, Review} from './local-pairing';

type TextPassage = Omit<Passage,'page'> & {line:number};
export type TextSource = {
  kind:'text'; file:File; hash:string; body:string; lines:number; passages:TextPassage[];
};
export type ExcerptSource = (LocalSource & {kind:'pdf'}) | TextSource;
export type Excerpts = {
  source:ExcerptSource;
  title:string;
  /** Original passage index, even when the list is filtered or paginated. */
  notes:ReadonlyMap<number,string>;
  edited:boolean;
};
export type Desk = Review | Excerpts;
export const excerptLimit = 100;
export const textLimits = 'TXT、MD 请用 UTF-8，每份最多 2 MiB、30 万字符。';

// Only the original bytes identify teaching material, including after a rename or handoff.
export const readingExample={
  name:'retrace-v1.pdf',
  title:'六次改稿，还能找到原句吗？',
  label:'教学示例 · 构造数据',
  hash:'521f231b400056c5818a5fec7f9f1421782abc4351b07f05bf1d5132c16250c2',
};
const defaultTitle=(source:ExcerptSource)=>source.hash===readingExample.hash?readingExample.title:'';
const sourceName=(source:ExcerptSource)=>source.file.name+(source.hash===readingExample.hash?' · '+readingExample.label:'');

export async function fingerprint(buffer:ArrayBuffer) {
  if (!globalThis.crypto?.subtle) throw new Error('此页面无法核验文件指纹。请使用 HTTPS 打开工作台。');
  const digest=await crypto.subtle.digest('SHA-256',buffer);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

export function fileKind(file:File) {
  if (!file.size) throw new Error('文件为空，请重选。');
  if (/\.(txt|md)$/i.test(file.name)) {
    if (file.size > 2 * 1024 * 1024) throw new Error('文件过大。'+textLimits);
    return 'text';
  }
  if (/\.pdf$/i.test(file.name) || file.type==='application/pdf') return 'pdf';
  throw new Error('请选择 PDF、TXT 或 MD 文件。');
}

export function textSource(file:File, bytes:ArrayBuffer, hash:string):TextSource {
  let body:string;
  try {
    body=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  } catch {
    throw new Error('未能读取 UTF-8 文字，请在本地用 UTF-8 编码另存一份。');
  }
  if (body.length>300_000) throw new Error('内容过长。'+textLimits);
  if (!body.trim()) throw new Error('未读到正文，请选择有文字的文件。');
  if (body.startsWith('%PDF-') || /[\p{Cc}]/u.test(body.replace(/[\t\n\r]/g,'')))
    throw new Error('文件内容不是纯文本，请核对文件格式和扩展名。');
  const passages:TextPassage[]=[];
  let lines=0, cursor=0;
  function nextLine(end:number) {
    lines++;
    while (cursor<end) {
      let stop=Math.min(end,cursor+500);
      if (stop<end && /[\ud800-\udbff]/.test(body[stop-1])) stop--;
      const span=body.slice(cursor,stop), text=span.trim();
      if (text) {
        const start=cursor+span.indexOf(text);
        passages.push({line:lines,start,end:start+text.length,text});
      }
      cursor=stop;
    }
  }
  for (const separator of body.matchAll(/\r\n|[\r\n]/g)) {
    nextLine(separator.index);
    cursor=separator.index+separator[0].length;
  }
  nextLine(body.length);
  return {kind:'text',file,hash,body,lines,passages};
}

export function excerptsFrom(source:ExcerptSource):Excerpts {
  return {source,title:defaultTitle(source),notes:new Map(),edited:false};
}

export function editExcerpts(sheet:Excerpts, changes:Partial<Pick<Excerpts,'title'|'notes'>>):Excerpts {
  const {title=sheet.title,notes=sheet.notes}=changes;
  const edited=!!notes.size||!!title.trim()&&title!==defaultTitle(sheet.source);
  return {...sheet,title,notes,edited};
}

const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');

export function matchingIds(source:ExcerptSource, query:string, numbers:boolean) {
  const term=normalize(query);
  const result:number[]=[];
  source.passages.forEach(({text},index)=>{
    if (numbers && !/\p{Decimal_Number}/u.test(text)) return;
    if (!term || normalize(text).includes(term)) result.push(index);
  });
  return result;
}

/** Ranges reference the unfiltered passages. PDF numbering always uses physical pages. */
export function readingSections(source:ExcerptSource) {
  const sections:{label:string; start:number; end:number}[]=[];
  const total=source.passages.length;
  function open(label:string,start:number) {
    if (sections.length) sections[sections.length-1].end=start;
    sections.push({label,start,end:total});
  }
  if (source.kind==='pdf') {
    source.passages.forEach(({page},i)=>{
      if (source.passages[i-1]?.page!==page) open('第 '+page+' 页',i);
    });
    return sections;
  }
  let fence='';
  source.passages.forEach(({text,line},i)=>{
    if (source.passages[i-1]?.line===line) return;
    const code=/^(`{3,}|~{3,})/.exec(text);
    if (code) {
      if (!fence) fence=code[1];
      else if (text.startsWith(fence) && text===code[1]) fence='';
      return;
    }
    const heading=!fence && /^(?:#{1,6}\s+(.+)|第[一二三四五六七八九十百〇零\d]+[章节篇部]\s*.{0,40})$/u.exec(text);
    if (heading) {
      if (i && !sections.length) open('篇首',0);
      open((heading[1] || heading[0]).slice(0,64),i);
    }
  });
  // Plain text can have hundreds of thousands of short lines. Bound the menu size.
  if (sections.length<2 || sections.length>200) {
    sections.length=0;
    const span=Math.max(8, Math.ceil(total/160));
    for(let i=0;i<total;i+=span) {
      const last=source.passages[Math.min(i+span,total)-1];
      const first=source.passages[i].line;
      open('第 '+first+(first===last.line?'':'–'+last.line)+' 行',i);
    }
  }
  return sections;
}

const graphemes=new Intl.Segmenter('zh',{granularity:'grapheme'});

/** The search key is disposable. All visible text comes from the original string. */
export function marked(text:string, query:string) {
  const term=normalize(query);
  if (!term) return [{text,match:false}];
  const key=normalize(text);
  const start:number[]=[], end:number[]=[];
  for (const {segment,index} of graphemes.segment(text)) {
    const folded=normalize(segment);
    for (let i=0; i<folded.length; ++i) {
      start.push(index);
      end.push(index+segment.length);
    }
  }
  const parts:{text:string;match:boolean}[]=[];
  let cursor=0;
  for (let i=key.indexOf(term);i>=0;i=key.indexOf(term,i+term.length)) {
    const from=start[i], to=end[i+term.length-1];
    if (from<cursor) continue;
    if (from>cursor) parts.push({text:text.slice(cursor,from),match:false});
    parts.push({text:text.slice(from,to),match:true});
    cursor=to;
  }
  if (cursor<text.length) parts.push({text:text.slice(cursor),match:false});
  return parts;
}

export function selection(sheet:Excerpts, index:number, note:string|null):Excerpts {
  const notes=new Map(sheet.notes);
  if (note===null) notes.delete(index);
  else {
    if (note.length>3000) throw new Error('每条批注最多 3000 字。');
    if (notes.size>=excerptLimit && !notes.has(index)) throw new Error('每份摘录单最多 100 段。');
    notes.set(index,note);
  }
  return editExcerpts(sheet,{notes});
}

/** Add original passage ids together, without rewriting an earlier annotation. */
export function addExcerpts(sheet:Excerpts, indices:readonly number[]):Excerpts {
  const missing=[...new Set(indices)].filter(index=>!sheet.notes.has(index));
  if (!missing.length) return sheet;
  if (missing.some(index=>!Number.isInteger(index)||!sheet.source.passages[index])) {
    throw new Error('请重新核对需要摘录的原文。');
  }
  if (missing.length+sheet.notes.size>excerptLimit) throw new Error('每份摘录单最多 100 段。');
  const notes=new Map(sheet.notes);
  for (const index of missing) notes.set(index,'');
  return editExcerpts(sheet,{notes});
}

export function positionLabel(p:TextPassage | Passage) {
  return 'page' in p ? 'PDF 第 '+p.page+' 页' : '第 '+p.line+' 行';
}

export function sourceQuote(source:ExcerptSource,index:number) {
  if (source.kind==='text') {
    const p=source.passages[index];
    return source.body.slice(p.start,p.end);
  }
  const p=source.passages[index];
  return source.pages[p.page-1].slice(p.start,p.end);
}

function locationKey(source:ExcerptSource) {
  const basis=source.kind==='pdf'?'PDF 物理页，按文字层读取顺序定位':'按原件行号定位，空行计入行数';
  return basis+'。位置按 UTF-16 从 0 计，含起点、不含终点。';
}

export function excerptDocument({source,notes,title}:Excerpts) {
  const rows=Array.from(notes.keys()).sort((a,b)=>a-b).map(index=>{
    const p=source.passages[index];
    return {
      heading:positionLabel(p),
      body:sourceQuote(source,index),
      reference:('page' in p?'页内':'全文')+'位置 '+p.start+'–'+p.end,
      note:notes.get(index)?.trim() ? '批注　'+notes.get(index) : '',
    };
  });
  const count=source.kind==='pdf'?source.pages.length+' 页':source.lines+' 行';
  const report={
    design:'evidence' as const, label:'原文摘录单', title:title.trim()||'资料摘录',
    context:sourceName(source)+'\n'+locationKey(source)+'\nSHA-256　'+source.hash,
    facts:[rows.length+' 段摘录',rows.filter(row=>row.note).length+' 条批注','原件 '+count],
    rows,
  };
  const plain=[report.title,report.context,...rows.map((r,i)=>[
    '['+(i+1)+'] '+r.heading+' · '+r.reference,r.body,r.note,
  ].filter(Boolean).join('\n'))].join('\n\n');
  return {report,plain};
}

export function excerptMarkdown(sheet:Excerpts) {
  const {report}=excerptDocument(sheet);
  const escape=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replace(/([\\`*_[\]~|])/g,'\\$1');
  const lines=['# '+escape(report.title),escape(report.context)];
  for (const row of report.rows) {
    lines.push('## '+row.heading+' · '+row.reference,escape(row.body).replace(/^/gm,'> '));
    if (row.note) lines.push(escape(row.note));
  }
  return lines.join('\n\n')+'\n';
}

const archiveSchema=z.object({
  version:z.literal(1),
  kind:z.enum(['pdf','text']),
  filename:z.string().min(1).max(1024),
  hash:z.string().regex(/^[a-f0-9]{64}$/),
  title:z.string().max(120),
  entries:z.array(z.object({
    index:z.number().int().nonnegative(), position:z.number().int().positive(),
    start:z.number().int().nonnegative(), end:z.number().int().positive(),
    quote:z.string().min(1).max(500), note:z.string().max(3000),
  }).strict()).min(1).max(excerptLimit),
}).strict();
export type ExcerptArchive=z.infer<typeof archiveSchema>;
const marker='<template id="zhizheng-excerpts">';
const trailer='</template></body></html>';
const checksum=(text:string)=>fingerprint(new TextEncoder().encode(text).buffer);

/** The visible report and its inert handoff data travel together. No source bytes or unselected passages. */
export async function excerptArchive(sheet:Excerpts, render:typeof import('@/components/tool-report').renderReport) {
  const {source,notes,title}=sheet;
  const packet:ExcerptArchive={
    version:1, kind:source.kind, filename:source.file.name, hash:source.hash, title,
    entries:Array.from(notes.keys()).sort((a,b)=>a-b).map(index=>{
      const p=source.passages[index];
      return {index,position:'page' in p?p.page:p.line,start:p.start,end:p.end,
        quote:sourceQuote(source,index),note:notes.get(index)!};
    }),
  };
  const {report}=excerptDocument(sheet);
  report.context=sourceName(source);
  const footer='<footer style="margin-top:24px;break-inside:avoid;color:#35574d">'+
    '<strong>继续批注</strong><p>在知证选择「重开摘录单」，同时选中这份 HTML 和原件。</p>'+
    '<small>'+locationKey(source)+'</small><small>原件 SHA-256　'+source.hash+'</small></footer>';
  const data=JSON.stringify(packet).replace(/[<&>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const html=render(report).replace('</main></body></html>',()=>footer+'</main>'+marker+data+trailer);
  return html+'<!--sha256:'+await checksum(html)+'-->';
}

/** Read as UTF-8 text only. The checksum detects accidental edits, not the author's identity. */
export async function readArchive(file:File):Promise<ExcerptArchive> {
  if (!file.size) throw new Error('摘录单为空，请重选。');
  if (file.size>8*1024*1024) throw new Error('摘录单超过 8 MiB，请选择直接下载的 HTML 文件。');
  const bytes=await file.arrayBuffer();
  let raw:string;
  try { raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
  catch { throw new Error('无法读取摘录单，请选择 UTF-8 格式的 HTML 原文件。'); }
  const at=raw.indexOf(marker);
  if (at<0) throw new Error('这份 HTML 不含复核数据。重开请选「下载摘录单」生成的 HTML 和原件。只读报告可直接阅读或打印。');
  const stamp=/<!--sha256:([a-f0-9]{64})-->$/.exec(raw);
  const html=raw.slice(0,stamp?.index);
  if (!stamp||!html.endsWith(trailer)||raw.lastIndexOf(marker)!==at||await checksum(html)!==stamp[1])
    throw new Error('文件有改动或损坏，请重新选择直接下载的摘录单。');
  let data:unknown;
  try { data=JSON.parse(html.slice(at+marker.length,-trailer.length)); }
  catch { throw new Error('复核数据损坏，请重新下载摘录单。'); }
  if (data&&typeof data==='object'&&'entries' in data&&Array.isArray(data.entries)&&data.entries.length>excerptLimit)
    throw new Error('摘录单超过 100 段，请分批复核。');
  const packet=archiveSchema.safeParse(data);
  if (!packet.success) throw new Error('摘录单格式或版本不支持，请使用知证导出的单份摘录单。');
  return packet.data;
}

export function restoreExcerpts(source:ExcerptSource,packet:ExcerptArchive):Excerpts {
  if (packet.kind!==source.kind||packet.hash!==source.hash)
    throw new Error('原件内容与摘录单不一致。请选取「'+packet.filename+'」的同一版本。');
  const notes=new Map<number,string>();
  let previous=-1;
  for (const {index,position,start,end,quote,note} of packet.entries) {
    if (index<=previous) throw new Error('摘录重复或顺序不符，请重新下载摘录单。');
    previous=index;
    const p=source.passages[index];
    if (!p||('page' in p?p.page:p.line)!==position||p.start!==start||p.end!==end||sourceQuote(source,index)!==quote)
      throw new Error('第 '+(notes.size+1)+' 条的原文或位置不符，请核对原件与摘录单。');
    notes.set(index,note);
  }
  return {source,title:packet.title,notes,edited:false};
}
