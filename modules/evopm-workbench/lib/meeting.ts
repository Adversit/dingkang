import {z} from 'zod';
import type {Product, Signal} from './contracts';

export const kinds=['目标','用户','功能','验收','暂不做','约束','待澄清'] as const;
export const noteKinds=['验收建议','澄清问题','风险提示'] as const;
export const priorities=['P1','P2','P3'] as const;
export const limits={text:30_000, bytes:128*1024, rows:180, statement:1500, notes:8, packet:2*1024*1024};
const invalidCharacters=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u;
export const validateFolder=(s:string)=>s.length<=60&&/^\d{3,4}-[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(s);
const bounded=(max:number)=>z.string().max(max).refine(v=>!invalidCharacters.test(v));
const line=(max:number)=>bounded(max).refine(v=>!!v.trim()&&!/[\r\n\u2028\u2029]/u.test(v));
const sourceId=z.string().regex(/^S\d{3}$/);
const noteSchema=z.object({
  origin:z.enum(['本机建议','人工补充','外部建议']),kind:z.enum(noteKinds),text:line(300),
}).strict();
const rowSchema=z.object({
  id:sourceId,line:z.number().int().min(1).max(limits.text),column:z.number().int().min(1).max(limits.text),
  quote:line(limits.statement),kind:z.enum(kinds),priority:z.enum(priorities),selected:z.boolean(),
  link:z.union([z.literal('auto'),z.literal('none'),sourceId]),notes:z.array(noteSchema).max(limits.notes),
}).strict();
const packetSchema=z.object({
  format:z.literal('brief-package/1'),title:line(70),folder:z.string().refine(validateFolder),
  stack:bounded(600),files:bounded(600),rollback:bounded(600),rows:z.array(rowSchema).min(1).max(limits.rows),
}).strict();
export type Draft=z.infer<typeof packetSchema>;
export type Row=z.infer<typeof rowSchema>;
export type Note=z.infer<typeof noteSchema>;
type Item=Row & {text:string};
type Mark={id:string;start:number;end:number};
type Issue={kind:string; message:string; ids:string[];marks?:Mark[]};
type Check={id:string;row:Item;reason:string;target:string;vague:boolean};
export type Story={id:string;fr:string;row:Item;checks:Check[];suggestion:string;pending:number[]};

export function projectSeed(product:Product|undefined,signals:Signal[],chosen:string[]) {
  if (!product) return {title:'',source:''};
  return {title:product.name.slice(0,70),source:signals.filter(s=>s.productId===product.id&&chosen.includes(s.id))
    .map(s=>s.text).join('\n')};
}

export function readText(bytes:Uint8Array) {
  try {
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  } catch {
    throw new Error('无法读成 UTF-8。请转存为 UTF-8 文本，或直接粘贴原文。');
  }
}

const labels=new Map<string,Row['kind']>([
  ['目标','目标'],['背景','目标'],['goal','目标'],['objective','目标'],
  ['用户','用户'],['对象','用户'],['使用者','用户'],['user','用户'],['users','用户'],
  ['需求','功能'],['功能','功能'],['范围','功能'],['feature','功能'],['requirement','功能'],
  ['验收','验收'],['验收标准','验收'],['标准','验收'],['acceptance','验收'],['ac','验收'],
  ['本期不做','暂不做'],['暂不做','暂不做'],['不做','暂不做'],['非目标','暂不做'],['out of scope','暂不做'],
  ['限制','约束'],['约束','约束'],['constraint','约束'],['问题','待澄清'],['待澄清','待澄清'],['question','待澄清'],
]);

// The quote is immutable. These transformations only affect the suggested display text.
function phrase(quote:string) {
  let text=quote.replace(/^(?:[-*•#]+|\d+[.)、])\s+/u,'')
    .replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*/u,'')
    .replace(/[。；;，,]+$/u,'').trim();
  let label:Row['kind']|undefined;
  for(let i=0;i<2;i++) {
    const tagged=text.match(/^([\p{L}0-9 ]{1,16})[：:]\s*(.+)$/u);
    if(!tagged) break;
    label=labels.get(tagged[1].toLowerCase().trim());
    if (!label&&(!/^[\p{Script=Han}]{2,7}$|^(PM|QA|UX|FE|Dev|CEO)$/iu.test(tagged[1])||i===1)) break;
    text=tagged[2].trim();
    if (label) break;
  }
  return {label,text};
}

function infer(quote:string,first:boolean):Row['kind'] {
  const {label,text}=phrase(quote);
  if (label) return label;
  if (/[？?]$|待确认|拿不准|待讨论/u.test(quote)) return '待澄清';
  if (/^(?:本期|这次|先|本轮)?(?:不做|不要求|不支持|暂不|不需要|排除|不考虑|不包含)/u.test(text)) return '暂不做';
  if (/^(?:面向|使用人群|使用者是|使用者为|目标用户)/u.test(text)) return '用户';
  if (/^(?:为了|目标是|希望降低|减少|提升|解决|需要解决)/u.test(text)) return '目标';
  if (/^(?:当.+时|应当|确保|given\b|then\b)|(?:至少|不超过|不得超过|小于|大于|低于|高于|最多)\s*\d|\d+\s*(?:毫秒|秒|分钟|小时|天)内|(?:后|时)[，,]?(?:应|能|仍|必须)|必须/u.test(text)) return '验收';
  if (/^(?:不得|禁止|兼容|只能|仅限|注意|约定)/u.test(text)) return '约束';
  if (/(?:支持|可以|允许|提供|新增|增加|一键|希望能|需要能|实现|加入|导出|批量)/u.test(text)) return '功能';
  return first?'目标':'功能';
}

export function fromMeeting(input:string,title=''):Draft {
  if(input.length>limits.text) throw new Error('原稿最多 3 万字符，请按议题拆分后导入。');
  if(invalidCharacters.test(input)) throw new Error('原稿含二进制或不可见控制字符，请导入纯文本。');
  const rows:Row[]=[];
  input.replace(/^\uFEFF/,'').split(/\r\n?|\n|\u2028|\u2029/u).forEach((line,index)=>{
    if(/^\s*\[略\](?:\s|$)/u.test(line)) return;
    let start=0;
    function append(end:number) {
      const span=line.slice(start,end);
      const quote=span.trim();
      const column=start+span.indexOf(quote)+1;
      start=end;
      if (!quote||!phrase(quote).text||/^(?:目标|用户|功能|验收|暂不做|约束|待澄清)[：:]$/u.test(quote)) return;
      if(quote.length>limits.statement) throw new Error('第 '+(index+1)+' 行有一段超过 1500 字符，请在句子之间换行。');
      if(rows.length>=limits.rows) throw new Error('一次支持 180 段，请按议题拆分材料。');
      const kind=infer(quote,rows.length===0);
      rows.push({id:'S'+String(rows.length+1).padStart(3,'0'),line:index+1,column,quote,kind,
        priority:/首要|第一期|首先|优先|必须|P1\b/iu.test(quote)?'P1':'P2',selected:true,link:'auto',notes:[]});
    }
    for (const m of line.matchAll(/[。；;！？!?]+[”’」"]*|\.(?=\s|$)|[，,](?=\s*(?:用户|目标|功能|验收标准|验收|暂不做|约束|待澄清)[：:])/gu)) {
      append(m.index+m[0].length);
    }
    append(line.length);
  });
  if(!rows.length) throw new Error('未找到可使用的原文。请写下或导入至少一条需求。');
  return {format:'brief-package/1',title:title.trim().slice(0,70)||'研发需求',
    folder:'001-feature',stack:'',files:'',rollback:'',rows};
}

export function invalidSetup(draft:Draft) {
  if(!validateFolder(draft.folder)) return '目录示例 012-order-export。请用 3 至 4 位编号、短横线和小写英文，最多 60 个字符。';
  if(!line(70).safeParse(draft.title).success) return '请填写单行工程包标题并移除不可见控制字符。';
  const invalidNote=draft.rows.find(r=>r.selected&&r.notes.some(n=>!noteSchema.safeParse(n).success));
  if(invalidNote) return invalidNote.id+' 的建议含有控制字符或换行，请在“功能与验收”中修正。';
  if(invalidCharacters.test(draft.files+draft.stack+draft.rollback)) return '工程说明中含有不可见控制字符。';
  const invalid=draft.files.split('\n').map(s=>s.trim()).filter(Boolean).some(s=>
    s.length>180||!/^[\p{L}\p{N}_.@()[\]/-]+$/u.test(s)||s.split('/').some(p=>!p||p==='..'||p==='.'));
  return invalid?'每行填写一个仓库相对路径，如 src/entries.ts。请去掉空格、反斜线或上级目录。':'';
}

/** Re-open only the evidence and preferences. Never import tasks, decisions or inferred links. */
export function readPacket(raw:string) {
  const bad='请选择本工具导出的完整 review.json，检查字段、长度和原文关联。';
  let parsed:unknown;
  try {parsed=JSON.parse(raw);} catch {throw new Error(bad);}
  const result=packetSchema.safeParse(parsed);
  if(!result.success||invalidSetup(result.data)) throw new Error(bad);
  const doc=result.data;
  if(!doc.rows.some(r=>r.kind==='功能')||doc.rows.reduce((n,r)=>n+r.quote.length,0)>limits.text) throw new Error(bad);
  let previous:Row|undefined;
  for(const row of doc.rows) {
    if(previous&&(row.id<=previous.id||row.line<previous.line||
      (previous.line===row.line&&row.column<previous.column+previous.quote.length))) throw new Error(bad);
    if(!row.selected||row.id==='S000'||Number(row.id.slice(1))>limits.rows||!phrase(row.quote).text||row.column+row.quote.length-1>limits.text||
      (row.kind!=='功能'&&row.notes.length)||(row.kind!=='验收'&&row.link!=='auto')||
      (row.link.startsWith('S')&&!doc.rows.some(other=>other.id===row.link&&other.kind==='功能'))) throw new Error(bad);
    previous=row;
  }
  return doc;
}

function tokens(raw:string) {
  const terms=new Set<string>();
  const text=raw.normalize('NFKC').toLowerCase().replace(/支持|需要|允许|提供|可以|功能|用户|进行|原有|一键|一个/gu,'');
  for (const word of text.match(/[\p{Script=Han}]+|[a-z]{3,}/gu)??[]) {
    if (/^[a-z]/.test(word)) terms.add(word);
    else for(let n=0;n<word.length-1;n++) terms.add(word.slice(n,n+2));
  }
  return terms;
}

function match(row:Item,features:Item[],terms:Map<string,Set<string>>) {
  if(row.link!=='auto') return {
    target:features.some(f=>f.id===row.link)?row.link:'',reason:row.link==='none'?'暂不关联':'手动关联',
  };
  if(features.length===1) return {target:features[0].id,reason:'唯一功能，建议关联'};
  const words=terms.get(row.id)!;
  const ranked=features.map(f=>{
    const count=Array.from(terms.get(f.id)!).filter(t=>words.has(t)).length;
    return {f,count};
  }).sort((a,b)=>b.count-a.count);
  if(ranked[0]?.count>0&&ranked[0].count>ranked[1]?.count)
    return {target:ranked[0].f.id,reason:'关键词相近，建议关联'};
  const previous=features.filter(f=>f.id<row.id).at(-1);
  if(previous&&row.line-previous.line<=1&&row.line>=previous.line) return {target:previous.id,reason:'原文相邻，建议关联'};
  return {target:'',reason:'请指定功能'};
}

function proposal(text:string) {
  if(/断网|离线/u.test(text)) return '断网后完成一次操作，关闭再打开，核对原内容逐字一致。';
  if(/导出|下载/u.test(text)) return '选取两条已知记录后导出，复开文件，核对条数、原文字段和未选项。';
  if(/导入|上传/u.test(text)) return '分别导入有效与损坏的文件，核对有效记录数量，错误时保留原数据。';
  if(/权限|授权|登录/u.test(text)) return '分别使用授权和未授权账号操作，核对可见范围和拒绝后的数据状态。';
  if(/退款|退款单|支付|提交/u.test(text)) return '连续提交两次同一笔请求，核对操作记录和最终状态，检查是否重复处理。';
  if(/检索|搜索|筛选/u.test(text)) return '用一个命中词和一个无结果的词分别检索，核对条目及空结果提示。';
  if(/提醒|通知/u.test(text)) return '设置两次相邻提醒，取消其中一次，核对实际接收时间和次数。';
  return '在一组已知输入上执行操作，记录预期结果，再用缺失输入验证提示与数据状态。';
}

function scope(text:string) {
  return text.replace(/^(?:本期|本轮|这次|先)?(?:暂不做|不需要|暂不支持|不支持|不做|支持|允许|提供|需要|新增|实现|不包含|暂不)\s*/u,'')
    .normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu,'');
}

export function review(draft:Draft) {
  const selected=draft.rows.filter(r=>r.selected);
  const activeFeatures=new Set(selected.filter(r=>r.kind==='功能').map(r=>r.id));
  const packet:Draft={...draft,rows:selected.map(row=>({...row,notes:row.kind==='功能'?row.notes.map(({origin,kind,text})=>({origin,kind,text})):[],
    link:row.kind!=='验收'?'auto':row.link.startsWith('S')&&!activeFeatures.has(row.link)?'none':row.link}))};
  const rows:Item[]=packet.rows.map(row=>({...row,text:phrase(row.quote).text}));
  const features=rows.filter(r=>r.kind==='功能');
  const terms=new Map(rows.map(row=>[row.id,tokens(row.text)]));
  const checks:Check[]=rows.filter(r=>r.kind==='验收').map((row,n)=>({
    row,id:'AC-'+String(n+1).padStart(3,'0'),...match(row,features,terms),
    vague:/^(?:好|通过|成功|正常|没问题|可用|流畅|方便|美观|.*(?:体验好|更快|友好|足够快|容易使用|尽快|好用|稳定))$/u.test(row.text),
  }));
  const stories:Story[]=features.toSorted((a,b)=>a.priority.localeCompare(b.priority)).map((row,index)=>({
    row,id:'US'+(index+1),fr:'FR-'+String(index+1).padStart(3,'0'),checks:checks.filter(c=>c.target===row.id),suggestion:proposal(row.text),pending:[],
  }));
  const issues:Issue[]=[];
  const issue=(kind:string,message:string,...ids:string[])=>issues.push({kind,message,ids});
  for(const role of ['目标','用户','功能'] as const)
    if(!rows.some(s=>s.kind===role)) issue('缺少'+role,({目标:'这次要解决什么问题？',用户:'谁会使用这项能力？',功能:'哪一段描述了实际操作？'})[role]);
  const excluded=rows.filter(row=>row.kind==='暂不做').map(row=>({row,subject:scope(row.text)}));
  for(const story of stories) {
    const subject=scope(story.row.text);
    const other=excluded.find(e=>e.subject&&subject&&((e.subject===subject)||
      (Math.min(subject.length,e.subject.length)>=3&&(subject.includes(e.subject)||e.subject.includes(subject)))));
    if(other) issue('范围冲突','同一操作出现在功能与暂不做中，本轮要交付哪部分？',story.row.id,other.row.id);
    if(!story.checks.length) issue('缺少验收','如何用一个可观察的结果验证这项功能？',story.row.id);
  }
  for(const check of checks) {
    if(!check.target) issue('验收待关联','这条标准要验证哪项功能？',check.row.id);
    if(check.vague) issue('验收不明确','请给出实际输入、预期结果或可测阈值。',check.row.id);
  }
  const seen=new Map<string,Item>();
  for(const row of rows) {
    if(row.kind==='待澄清') issue('原文疑问',row.text,row.id);
    if(!['验收','约束','功能'].includes(row.kind)) continue;
    const text=row.text.normalize('NFKC').toLowerCase().replace(/\s/gu,'');
    const numbers=/\d+(?:\.\d+)?/g;
    if(!text.match(numbers)) continue;
    const related=checks.find(c=>c.row.id===row.id)?.target??'';
    const signature=related+'|'+text.replace(numbers,'#');
    const previous=seen.get(signature);
    if(!previous) {seen.set(signature,row);continue;}
    const spans=(item:Item)=>Array.from(item.text.matchAll(/[0-9０-９]+(?:[.．][0-9０-９]+)?(?:[ \t]*(?:分钟|毫秒|秒|小时|天|[%％]|万元|元|次|条|行))?/gu),m=>{
      const start=item.quote.lastIndexOf(item.text)+m.index;
      return {id:item.id,start,end:start+m[0].length};
    });
    const a=spans(previous),b=spans(row);
    const value=(item:Item,range:Mark)=>item.quote.slice(range.start,range.end);
    const norm=(item:Item,range:Mark)=>value(item,range).normalize('NFKC').replace(/\s/gu,'');
    const diff=a.findIndex((left,i)=>b[i]&&norm(previous,left)!==norm(row,b[i]));
    if(diff!==-1) issues.push({
      kind:'数值待核',ids:[previous.id,row.id],marks:[a[diff],b[diff]],
      message:'原文分别为 '+value(previous,a[diff])+' 和 '+value(row,b[diff])+'，请确认适用条件和最终阈值。',
    });
  }
  const constraints=new Set(rows.filter(r=>r.kind==='约束').map(r=>r.id));
  for(const story of stories) {
    const sources=new Set([story.row.id,...story.checks.map(c=>c.row.id)]);
    issues.forEach((issue,index)=>{
      if(!issue.ids.length||issue.ids.some(id=>constraints.has(id)||sources.has(id))) story.pending.push(index);
    });
  }
  return {packet,rows,checks,stories,issues,covered:stories.filter(s=>s.checks.some(c=>!c.vague)).length};
}
export type Review=ReturnType<typeof review>;
