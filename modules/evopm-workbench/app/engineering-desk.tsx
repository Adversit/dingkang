import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowUpRight,BookOpenCheck,Check,ChevronLeft,ChevronRight,ClipboardCheck,Download,FileArchive,
  FileText,Flag,FolderOpen,GitBranch,ListChecks,MessagesSquare,PencilLine,Plus,Quote,ShieldCheck,X} from 'lucide-react';
import {downloadText,useDraftGuard} from '@/components/tool-draft';
import {invalidSetup,kinds,limits,priorities,review,type Draft,type Note,type Review,type Row,type Story} from '../lib/meeting';
import {archive,filenames,packageFiles,reviewSheet,type DocumentName} from '../lib/engineering-package';
import type {Advice} from '../lib/brief-exchange';
import BriefAdviser from './brief-adviser';
import styles from './engineering.module.css';

type Tab='stories'|'sources'|'issues'|'files';
type Props={
  initial:Draft;
  restored:boolean;
  separateOriginal:boolean;
  keepOriginal:boolean;
  onClose:(saved:boolean)=>void;
};
type Editor={doc:Review;edit:(row:Row,fields:Partial<Row>)=>void};
type Jump=(id:string)=>void;

function Origin({row,locate}:{row:Row;locate:Jump}) {
  return <button className={styles.origin} type="button" onClick={()=>locate(row.id)}
    aria-label={'查看 '+row.id+' 第 '+row.line+' 行原文'}>
    <Quote size={15}/>{row.id} · 第 {row.line} 行<ArrowUpRight size={15}/>
  </button>;
}

function Quoted({row,doc}:{row:Row;doc:Review}) {
  const mark=doc.issues.flatMap(issue=>issue.marks??[]).find(m=>m.id===row.id);
  if (!mark) return <blockquote>{row.quote}</blockquote>;
  return <blockquote>{row.quote.slice(0,mark.start)}
    <mark>{row.quote.slice(mark.start,mark.end)}</mark>{row.quote.slice(mark.end)}</blockquote>;
}

function Associate({row,doc,edit}:Editor & {row:Row}) {
  const check=doc.checks.find(c=>c.row.id===row.id);
  return <select value={check?.row.link??row.link} disabled={!row.selected} aria-label={row.id+' 关联功能'}
    onChange={e=>edit(row,{link:e.target.value})}>
    <option value="auto">{check?.target&&row.link==='auto'?'建议关联 '+doc.stories.find(s=>s.row.id===check.target)?.id:'自动匹配'}</option>
    <option value="none">暂不关联</option>
    {doc.stories.map(s=><option key={s.id} value={s.row.id}>{s.id} · {s.row.text.slice(0,26)}</option>)}
  </select>;
}

function useFocusedItem(focus:string) {
  const selected=useRef<HTMLLIElement>(null);
  useEffect(()=>{
    if(focus) {
      selected.current?.scrollIntoView({block:'center'});
      selected.current?.focus({preventScroll:true});
    }
  },[focus]);
  return selected;
}

function SourceBoard({rows,doc,focus,edit}:Editor & {rows:Row[];focus:string}) {
  const selected=useFocusedItem(focus);
  return <section className={styles.paper} aria-label="原稿与分类">
    <header className={styles.paperHeading}><h2>原稿与分类</h2><span>已选 {doc.rows.length} / {rows.length} 段</span></header>
    <p>可修改分类和验收关联。去掉勾选后，该段及其批注不会进入文件或复核稿。</p>
    <ol className={styles.sources}>
      {rows.map(row=><li key={row.id} data-active={row.id===focus} data-included={row.selected}
        tabIndex={-1} ref={row.id===focus?selected:null}>
        <div>
          <label><input type="checkbox" checked={row.selected} aria-label={'带入 '+row.id}
            onChange={e=>edit(row,{selected:e.target.checked})}/>{row.id}</label>
          <small>第 {row.line} 行 · 第 {row.column} 列</small>
          <select value={row.kind} disabled={!row.selected} aria-label={row.id+' 分类'}
            onChange={e=>{
              if(row.notes.length&&!confirm('改分类会清除这项功能的建议。继续吗？')) return;
              edit(row,{kind:e.target.value as Row['kind'],link:'auto',notes:[]});
            }}>
            {kinds.map(k=><option key={k}>{k}</option>)}
          </select>
          {row.kind==='验收'&&<Associate row={row} doc={doc} edit={edit}/>}
        </div>
        <Quoted row={row} doc={doc}/>
      </li>)}
    </ol>
  </section>;
}

function IssueBoard({doc,focus,locate,showSources}:{doc:Review;focus:string;locate:Jump;showSources:()=>void}) {
  const selected=useFocusedItem(focus);
  return <section className={styles.paper} aria-label="待澄清清单">
    <header className={styles.paperHeading}><h2>待澄清</h2><span>共 {doc.issues.length} 项</span></header>
    {doc.issues.length?<p>点来源号回到原稿。先核对说法，再确定范围或验收标准。</p>:
      <p>当前规则没有发现缺口。交付前仍请逐条核对原话和验收关联。</p>}
    <ol className={styles.issues}>
      {doc.issues.map((issue,i)=><li key={i} tabIndex={-1} data-active={focus===String(i)} ref={focus===String(i)?selected:null}>
        <header><strong>Q{String(i+1).padStart(3,'0')}　{issue.kind}</strong><span>{issue.message}</span></header>
        {issue.ids.map(id=>{
          const row=doc.rows.find(s=>s.id===id)!;
          return <div key={id}><Origin row={row} locate={locate}/><Quoted row={row} doc={doc}/></div>;
        })}
        {!issue.ids.length&&<button type="button" className="sk-btn" onClick={showSources}>调整原稿分类</button>}
      </li>)}
    </ol>
  </section>;
}

function StorySheet({story,doc,edit,locate,showIssues}:Editor & {story:Story;locate:Jump;showIssues:Jump}) {
  const {row,checks}=story;
  const manual=row.notes.find(n=>n.origin==='人工补充'&&n.kind==='验收建议');
  const rest=row.notes.filter(n=>n!==manual);
  const full=row.notes.length>=limits.notes;
  function reviseNote(text:string) {
    const note:Note={text,kind:'验收建议',origin:'人工补充'};
    edit(row,{notes:text.trim()?[...rest,note]:rest});
  }
  return <article className={styles.sheet} aria-label="当前功能">
    <header>
      <strong title={story.id+' 对应 '+story.fr}>{story.fr}</strong>
      <Origin row={row} locate={locate}/>
      <select value={row.priority} aria-label={row.id+' 建议优先级'} onChange={e=>edit(row,{priority:e.target.value as Row['priority']})}>
        {priorities.map(p=><option key={p} value={p}>建议 {p}</option>)}
      </select>
    </header>
    <h2>{row.text}</h2>
    {!!story.pending.length&&<div className={styles.warnings}>
      {story.pending.map(i=><button key={i} type="button" className={styles.warning} onClick={()=>showIssues(String(i))}>
        <Flag size={16}/>Q{String(i+1).padStart(3,'0')} · {doc.issues[i].kind}<ArrowUpRight size={16}/>
      </button>)}
    </div>}
    <div className={styles.checks}>
      <h3><ClipboardCheck size={19}/>验收依据 <small>{checks.length} 条原文</small></h3>
      {checks.map(c=><section key={c.id}>
        <div><b>{c.id}</b><Origin row={c.row} locate={locate}/><Associate row={c.row} doc={doc} edit={edit}/></div>
        <Quoted row={c.row} doc={doc}/>
        <small>{c.reason}{c.vague?'。请补充具体结果或阈值。':''}</small>
      </section>)}
      {!checks.length&&<p>还没有原文与这项功能关联。可以回到原稿指定关联，或先写一条验收建议。</p>}
    </div>
    <section className={styles.notes}>
      <h3><PencilLine size={18}/>复核建议 <small>待需求方确认</small></h3>
      {rest.map((n,i)=><div key={i}>
        <p><small>{n.origin} · {n.kind}</small>{n.text}</p>
        <button type="button" aria-label={'移除第 '+(i+1)+' 条建议'} onClick={()=>edit(row,{notes:row.notes.filter(v=>v!==n)})}><X size={17}/></button>
      </div>)}
      {!full&&!row.notes.some(n=>n.text===story.suggestion)&&<div className={styles.suggestion}>
        <p><small>本机建议 · 未加入</small>{story.suggestion}</p>
        <button type="button" aria-label="加入本机建议" onClick={()=>edit(row,{
          notes:[...row.notes,{kind:'验收建议',origin:'本机建议',text:story.suggestion}],
        })}><Plus size={16}/>加入</button>
      </div>}
      {(!full||manual)?<label>
        <input type="text" value={manual?.text??''} maxLength={300} aria-label="我的验收建议" autoComplete="off"
          placeholder="写下前提、操作和可观察的结果" onChange={e=>reviseNote(e.target.value)}/>
        <small>手动填写的建议会随包带走，与原稿分开标注。</small>
      </label>:<small>本项已保留 8 条建议，可移除后再添加。</small>}
    </section>
  </article>;
}

function Stories({doc,edit,active,pick,locate,showIssues,showSources}:Editor & {
  active:string;pick:Jump;locate:Jump;showIssues:Jump;showSources:()=>void;
}) {
  const story=doc.stories.find(s=>s.row.id===active)??doc.stories[0];
  if (!story) return <section className={styles.empty}>
    <GitBranch size={38}/><h2>哪段原文描述了功能？</h2>
    <p>在原稿中选中一段操作，把分类改为“功能”，就能继续关联验收。</p>
    <button type="button" className="sk-btn is-primary" onClick={showSources}>调整原稿分类</button>
  </section>;
  const index=doc.stories.indexOf(story);
  return <div className={styles.spread}>
    <aside className={styles.directory} aria-label="功能清单">
      <h2>功能清单 <span>{doc.stories.length}</span></h2>
      <ol>{doc.stories.map(s=><li key={s.row.id}>
        <button onClick={()=>pick(s.row.id)} type="button" aria-current={s===story?'true':undefined}>
          <span>{s.fr}　{s.row.priority}<em data-covered={!s.pending.length}>{s.pending.length?s.pending.length+' 项待核':s.checks.length+' 条验收'}</em></span>
          <strong>{s.row.text}</strong>
        </button></li>)}</ol>
    </aside>
    <div className={styles.mobilePicker}>
      <button type="button" aria-label="上一项功能" disabled={!index} onClick={()=>pick(doc.stories[index-1].row.id)}><ChevronLeft/></button>
      <select aria-label="选择功能" value={story.row.id} onChange={e=>pick(e.target.value)}>
        {doc.stories.map(s=><option key={s.row.id} value={s.row.id}>{s.id} · {s.row.text.slice(0,30)}</option>)}
      </select>
      <button type="button" aria-label="下一项功能" disabled={index+1===doc.stories.length} onClick={()=>pick(doc.stories[index+1].row.id)}><ChevronRight/></button>
    </div>
    <StorySheet doc={doc} edit={edit} story={story} locate={locate} showIssues={showIssues}/>
  </div>;
}

function Files({doc,change}:{doc:Review;change:(d:Partial<Draft>)=>void}) {
  const [current,setCurrent]=useState<DocumentName>('spec.md');
  const {packet}=doc;
  const issue=invalidSetup(packet);
  const files=useMemo(()=>issue?null:packageFiles(doc),[doc,issue]);
  const fields=[
    ['stack','技术栈与约束','例如使用现有 TypeScript 接口，保持数据格式'],
    ['files','仓库相对路径','每行一个，例如 src/export.ts'],
    ['rollback','失败与回退','填写恢复上一个可用版本的步骤'],
  ] as const;
  function save() {
    if(!files) return;
    const type=current==='review.html'?'text/html':current==='review.json'?'application/json':'text/markdown';
    downloadText(current.split('/').at(-1)!,files[current],type+';charset=utf-8');
  }

  return <div className={styles.document}>
    <aside>
      <h2>工程说明</h2>
      <label>功能目录
        <input value={packet.folder} maxLength={60} autoComplete="off" placeholder="001-feature" aria-label="功能目录"
          onChange={e=>change({folder:e.target.value})}/>
      </label>
      <small>写入 specs/ 下。解压前确认目录未占用。</small>
      {fields.map(([key,title,placeholder])=><label key={key}>{title}
        <textarea rows={2} value={packet[key]} onChange={e=>change({[key]:e.target.value})}
          maxLength={600} placeholder={placeholder} autoComplete="off"/>
      </label>)}
      <small>以上三项可留空，会列为待澄清。</small>
    </aside>
    <section>
      <header>
        <select aria-label="预览文件" value={current} onChange={e=>setCurrent(e.target.value as DocumentName)}>
          {filenames.map(name=><option key={name}>{name}</option>)}
        </select>
        <button type="button" className="sk-btn" onClick={save} disabled={!files||!doc.stories.length}>
          <Download size={16}/>单独下载</button>
      </header>
      {issue?<p className={styles.error} role="alert">{issue}</p>:!doc.stories.length?<p>选中一条功能后，才能生成工程文件。</p>:
        files&&(current==='review.html'?<>
          <p>此处仅供预览。请下载后填写并打印保存。</p>
          <iframe sandbox="" title="离线需求复核单" srcDoc={files[current].replace('<main>','<main inert>')}/>
        </>:
          <pre tabIndex={0} aria-label="文件正文">{files[current]}</pre>)}
    </section>
  </div>;
}

export default function EngineeringDesk({initial,restored,keepOriginal,separateOriginal,onClose}:Props) {
  const [draft,setDraft]=useState(initial);
  const [saved,setSaved]=useState<Draft|null>(null);
  const [tab,setTab]=useState<Tab>('stories');
  const [active,setActive]=useState('');
  const [focus,setFocus]=useState('');
  const [ai,setAi]=useState(false);
  const [message,setMessage]=useState('');
  const [failure,setFailure]=useState('');
  const doc=useMemo(()=>review(draft),[draft]);
  const changed=initial!==draft&&saved!==draft;
  useDraftGuard(changed||(keepOriginal&&(separateOriginal||!saved)));
  useEffect(()=>{window.scrollTo(0,0);},[]);
  function change(fields:Partial<Draft>) {
    setFailure('');
    setMessage('');
    setDraft({...draft,...fields});
  }
  function edit(row:Row,fields:Partial<Row>) {
    if(fields.priority) setActive(row.id);
    change({rows:draft.rows.map(item=>item.id===row.id?{...item,...fields}:item)});
  }
  function navigate(next:Tab) {
    setFocus('');
    setTab(next);
    window.scrollTo(0,0);
  }
  function locate(id:string) {
    setFocus(id);
    setTab('sources');
  }
  function apply(advice:Advice[]) {
    change({rows:draft.rows.map(row=>{
      const notes=advice.filter(a=>a.id===row.id).map(({kind,origin,text})=>({kind,origin,text}));
      return notes.length?{...row,notes:[...row.notes,...notes]}:row;
    })});
    setActive(advice[0].id);
    setAi(false);
    setTab('stories');
    setMessage('已带入 '+advice.length+' 条外部建议，等待需求方确认。');
  }
  function save(format:'zip'|'sheet') {
    const error=invalidSetup(doc.packet);
    if(error) {
      navigate('files');
      setFailure(error);
      return;
    }
    if(format==='sheet') {
      downloadText(draft.folder+'-复核单.html',reviewSheet(doc),'text/html;charset=utf-8');
      setMessage('已请求下载复核单。请在浏览器打开，填写后打印保存。');
      return;
    }
    try {
      const bytes=archive(draft.folder,packageFiles(doc));
      const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:'application/zip'}));
      const link=document.createElement('a');
      link.download=draft.folder+'.zip';
      link.href=url;
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      setSaved(draft);
      setFailure('');
      setMessage('已请求下载 7 份文件。可用包内 review.json 继续编辑。');
    } catch {
      setFailure('无法创建 ZIP，请在“交付文件”中逐份下载。');
    }
  }
  const setup=[draft.stack,draft.files,draft.rollback].filter(value=>value.trim()).length;
  const tabs=[
    ['stories','功能与验收',doc.stories.length,ListChecks],
    ['sources','原稿',doc.rows.length,FileText],
    ['issues','待澄清',doc.issues.length,Flag],
    ['files','交付文件',filenames.length,FolderOpen],
  ] as const;
  return <main className={styles.desk} spellCheck={false} aria-label="需求工程包">
    <header className={styles.top}>
      <button type="button" className={styles.back} onClick={()=>{
        if(!changed||confirm('尚有工程包修改未下载，确定返回原稿吗？')) onClose(!!saved);
      }}><ArrowLeft size={17}/>返回原稿</button>
      <label><input aria-label="工程包标题" value={draft.title} autoComplete="off" maxLength={70}
        onChange={e=>change({title:e.target.value})} placeholder="工程包标题"/><PencilLine size={16}/></label>
      <button type="button" className="sk-btn" disabled={!doc.stories.length} onClick={()=>setAi(true)}>
        <MessagesSquare size={17}/>请 AI 复核</button>
      <button type="button" className="sk-btn" disabled={!doc.stories.length} onClick={()=>save('sheet')} title="可离线填写与打印">
        <ClipboardCheck size={17}/>下载复核单</button>
      <button type="button" className="sk-btn is-primary" disabled={!doc.stories.length} onClick={()=>save('zip')}>
        <FileArchive size={18}/>下载 ZIP</button>
    </header>
    <div className={styles.blueprint}>
      <div>
        <h1><BookOpenCheck size={24}/>需求工程包</h1>
        <span><ShieldCheck size={16}/>{restored?'清单内引文，请核对原始材料':'本机整理 · 原文不上传'}</span>
      </div>
      <button className={styles.setup} type="button" onClick={()=>navigate('files')}>
        <PencilLine size={17}/>工程说明 {setup}/3<ArrowUpRight size={16}/>
      </button>
      <div className={styles.meter}>
        <strong>{doc.covered} / {doc.stories.length}</strong>
        <span>有关联验收</span>
        <div aria-hidden>{doc.stories.map(s=><i key={s.row.id} data-pending={!!s.pending.length}/>)}</div>
        <small>{doc.stories.filter(s=>s.pending.length).length} 项功能待澄清</small>
      </div>
    </div>
    <nav aria-label="工程包视图" className={styles.tabs}>
      {tabs.map(([id,title,count,Icon])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{
        navigate(id);
      }}><Icon size={17}/>{title}<span>{count}</span></button>)}
    </nav>
    {message&&<p className={styles.success} role="status"><Check size={17}/>{message}</p>}
    {failure&&tab!=='files'&&<p role="alert" className={styles.error}>{failure}</p>}
    {tab==='stories'&&<Stories doc={doc} edit={edit} active={active} pick={setActive} locate={locate}
      showSources={()=>locate('')} showIssues={id=>{setFocus(id);setTab('issues');}}/>}
    {tab==='sources'&&<SourceBoard doc={doc} rows={draft.rows} edit={edit} focus={focus}/>}
    {tab==='issues'&&<IssueBoard doc={doc} focus={focus} locate={locate} showSources={()=>locate('')}/>}
    {tab==='files'&&<Files doc={doc} change={change}/>}
    {ai&&<BriefAdviser doc={doc} onClose={()=>setAi(false)} onApply={apply}/>}
  </main>;
}
