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
  return {source,title:'',notes:new Map(),edited:false};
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
  return {...sheet,notes,edited:!!notes.size || !!sheet.title.trim()};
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
  const basis=source.kind==='pdf'?'PDF 物理页，按文字层读取顺序定位':'原始行号，保留换行';
  const report={
    design:'evidence' as const, label:'原文摘录单', title:title.trim()||'资料摘录',
    context:source.file.name+'\n'+basis+'。位置按 UTF-16 从 0 计，含起点、不含终点。\nSHA-256　'+source.hash,
    facts:[rows.length+' 段摘录',rows.filter(row=>row.note).length+' 条批注','原件 '+count],
    rows,
  };
  const plain=[report.title,report.context,...rows.map((r,i)=>[
    '['+(i+1)+'] '+r.heading+' · '+r.reference,r.body,r.note,
  ].filter(Boolean).join('\n'))].join('\n\n');
  return {report,plain};
}
