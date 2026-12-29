import {books} from '../launch.mjs';
import {shelf} from '../stories/catalog.mjs';
import {fileStem, listChapters, manuscript} from '../edition-book.mjs';

export const limits={title:24,author:24,line:40};
const controls=/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufffd]/u;
const fields=['author','format','lines','music','seconds','source','template','title','version'];
const symbols=s=>Array.from(s);

export function address(search){
  const query=new URLSearchParams(search);
  const [name='whale',duplicate]=query.getAll('book');
  const book=shelf.find(work=>work.id===name);
  if(!book||duplicate!==undefined)return {book:shelf[0],index:0,issue:'没找到这本书，先看看《'+shelf[0].title+'》。'};
  const [chapter='1',extra]=query.getAll('chapter');
  if(extra!==undefined||!/^[1-9]\d*$/u.test(chapter)||Number(chapter)>book.length){
    return {book,index:0,issue:'这本书没有对应章节，已打开第一章。'};
  }
  return {book,index:Number(chapter)-1,issue:''};
}

export function publicLink({source}){
  return source?'?book='+source.book+'&chapter='+source.chapter:'';
}

function plain(value,label,limit,required=true){
  if(typeof value!=='string'||controls.test(value))throw new Error(label+'需要单行纯文字。');
  if(required&&!value.trim())throw new Error('请填写'+label+'。');
  if(symbols(value).length>limit)throw new Error(label+'最多 '+limit+' 个字。');
}

export function validate(p){
  if(p?.version!==1)throw new Error('请选择剪辑台导出的第 1 版工程文件。');
  if(Object.keys(p).sort().join(',')!==fields.join(',')||Array.isArray(p)||
     !shelf.some(b=>b.id===p.template)||!['wide','tall'].includes(p.format)||
     ![16,24].includes(p.seconds)||typeof p.music!=='boolean'||!Array.isArray(p.lines)||p.lines.length!==3){
    throw new Error('工程的画面、时长或三镜设置不完整。');
  }
  if(p.source!==null){
    const {book,chapter}=p.source;
    if(Object.keys(p.source).sort().join(',')!=='book,chapter'||!Number.isInteger(chapter)||chapter<1||
      !shelf.some(b=>b.id===book&&b.length>=chapter))throw new Error('没有匹配的公开原章。');
  }
  plain(p.title,'书名',limits.title);
  plain(p.author,'署名',limits.author,false);
  for(let i=0;i<3;i++)plain(p.lines[i],'第 '+(i+1)+' 镜字幕',limits.line);
  return p;
}

export function parseProject(text){
  let project;
  try{project=JSON.parse(text);}
  catch{throw new Error('工程文件格式有误，请选择剪辑台导出的 JSON。');}
  return validate(project);
}

export function stem(project){
  return fileStem(project.title.trim()).replace(/\.{2,}/gu,'·');
}

export function excerpt(text,n=limits.line){
  const items=symbols(text.trim());
  if(items.length<=n)return items.join('');
  const part=items.slice(0,n-1).join('');
  const end=part.search(/[。！？…!]/u);
  if(end>=7)return part.slice(0,end+1)+(part[end+1]==='”'?'”':'');
  return part.replace(/[，、。；！？\s“]+$/u,'')+'…';
}

function project(template,title,author,lines,source,settings){
  const {format='tall',seconds=16,music=true}=settings||{};
  return validate({version:1,template,title,author,lines,source,format,seconds,music});
}

export function fromStory(story,index,settings){
  const book=books.find(item=>item.id===story.id);
  const first=story.chapters[index].paragraphs[0];
  const lead=book.excerpts[index]||excerpt(first);
  return project(book.id,story.title,story.author,[lead,...book.captions],{book:book.id,chapter:index+1},settings);
}

export function fromText(text,current){
  const {groups,title,author}=manuscript({name:'',local:true,scenes:[{title:'',body:text,current:true}]});
  const parts=[];
  for(const {paragraphs} of listChapters(groups,true)){
    for(const paragraph of paragraphs){
      for(const match of paragraph.matchAll(/[^。！？!?]+[。！？!?]*[”’」』]?/gu)){
        if(match[0].trim())parts.push(match[0].trim());
        if(parts.length===3)break;
      }
      if(parts.length===3)break;
    }
    if(parts.length===3)break;
  }
  if(!parts.length)throw new Error('请写至少三个字的正文。');
  // Very short copy still gets three shots. Split on a nearby natural pause when possible.
  while(parts.length<3){
    const lengths=parts.map(p=>symbols(p).length);
    const index=lengths.indexOf(Math.max(...lengths));
    const line=symbols(parts[index]);
    let split=Math.ceil(line.length/(4-parts.length));
    for(let i=split;i>split*.6;i--)if(/[，；、,\s]/u.test(line[i-1])){split=i;break;}
    const a=line.slice(0,split).join('').trim(), b=line.slice(split).join('').trim();
    if(!a||!b)throw new Error('请写至少三个字的正文。');
    parts.splice(index,1,a,b);
  }
  return project(current.template,excerpt(title,limits.title),excerpt(author,limits.author),
    parts.map(line=>excerpt(line)),null,current);
}

export async function readLocal(file,current){
  if(!/\.(?:md|txt|json)$/iu.test(file.name))throw new Error('请选择 TXT、Markdown 或 JSON 工程文件。');
  if(file.size>1024*1024)throw new Error('文件超过 1 MB，请截取一章或三段文字。');
  const raw=await file.arrayBuffer();
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw);}
  catch{throw new Error('无法识别文字编码，请另存为 UTF-8。');}
  if(!text.trim())throw new Error('文件内容是空的。');
  if(/\0/u.test(text))throw new Error('请使用 UTF-8 纯文本。');
  return /\.json$/iu.test(file.name)?parseProject(text):fromText(text,current);
}

export function timeline(project){
  const {lines,title,author,seconds}=project;
  const times=[0,6,10,13.6,16].map(n=>n*seconds/16);
  return [...lines,[title,author].filter(Boolean).join('\n')].map((text,i)=>({
    start:times[i],end:times[i+1],text,
  }));
}

export function cueAt(cues,t){
  for(let i=0;i<cues.length-1;i++)if(t<cues[i].end)return i;
  return cues.length-1;
}

function stamp(seconds){
  const ms=Math.round(seconds*1000);
  return '00:00:'+String(Math.floor(ms/1000)).padStart(2,'0')+','+String(ms%1000).padStart(3,'0');
}

export function toSrt(project){
  return timeline(validate(project)).map(({text,start,end},i)=>
    (i+1)+'\n'+stamp(start)+' --> '+stamp(end)+'\n'+text.replace(/&/g,'&amp;')
      .replace(/</g,'&lt;').replace(/>/g,'&gt;')+'\n').join('\n');
}

const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
export function fitLines(text,width,measure){
  const letters=segmenter?Array.from(segmenter.segment(text.trim()),part=>part.segment):symbols(text.trim());
  if(!letters.length)return [];
  const total=measure(letters.join(''));
  if(total<=width)return [letters.join('')];
  // At most 40 code points. Prefer complete clauses and balance short lines.
  const target=total/Math.ceil(total/width);
  const result=[{loss:0,lines:[]}];
  for(let end=1;end<=letters.length;end++){
    if(letters[end-1]===' '){result[end]=result[end-1];continue;}
    for(let start=end-1;start>=0;start--){
      const line=letters.slice(start,end).join('').trim();
      const size=measure(line);
      if(size>width&&start<end-1)break;
      const hanging=/^[，。！？；：、,.!?…）”’」》]/u.test(line)||/[（“‘「《]$/u.test(line);
      const splitWord=/\w$/u.test(line)&&/\w/u.test(letters[end]||'');
      const pause=/[。！？，；、,.?!：…]/u.test(line.at(-1));
      const loss=result[start].loss+1+((size-target)/width)**2+
        (hanging?8:0)+(splitWord?4:0)-(pause ? .207:0);
      if(!result[end]||loss<result[end].loss){
        result[end]={loss,lines:[...result[start].lines,line]};
      }
    }
  }
  return result.at(-1).lines;
}
