import {useEffect, useRef, useState} from 'react';
import {ArrowLeft,ArrowUpRight,Braces,ClipboardCopy,Download,FileArchive,FileText,FileUp,Layers3,ListPlus,
  LocateFixed,LockKeyhole,NotebookPen,PencilLine} from 'lucide-react';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {renderReport} from '@/components/tool-report';
import {useDraftGuard,useToolExport} from '@/components/tool-draft';
import {fromMeeting,limits,readPacket,readText,review,type Draft} from '../lib/meeting';
import {examples} from '../lib/workbench';
import EngineeringDesk from './engineering-desk';
import styles from './engineering.module.css';
import {groups, parseBrief, type BriefGroup} from '../lib/brief';

export function Blueprint() {
  return <svg className="sk-blueprint" viewBox="0 0 304 196" fill="none" aria-hidden="true" strokeLinejoin="round">
    <g stroke="#b7d8ff" strokeWidth="1" opacity=".66">
      <path d="M4 98 156 18l144 73M4 133l146 59 148-75M23 33l253 135M13 170 279 30" strokeDasharray="4 5"/>
      <path d="M48 66v70m103-120v174m104-124v70M17 95v16m-8-8h16m250-76v16m-8-8h16"/>
    </g>
    <g stroke="#abc9ff" strokeWidth="1.5" fill="#2450b2">
      <path d="m44 120 106-50 110 50v10l-110 53-106-53z" fill="#102e7e"/>
      <path d="m44 120 106-50 110 50-110 52z"/>
      <path d="m65 121 84-40 88 40-88 40z" strokeDasharray="3 4"/>
      <path d="m44 91 106-50 110 50v9l-110 53-106-53z" fill="#193a98"/>
      <path d="m44 91 106-50 110 50-110 52z" fill="#507ee5"/>
      <path d="m65 92 84-40 88 40-88 40z" fill="#3660c0"/>
      <path d="M74 96v28m76-4v33m75-60v29" strokeDasharray="3 3"/>
    </g>
    <g stroke="#f2fbff" strokeWidth="1.6">
      <path d="m44 60 106-50 110 50v9l-110 53L44 69Z" fill="#b7d6ff"/>
      <path d="m44 60 106-50 110 50-110 52Z" fill="#f0f6ff"/>
      <path d="m150 112v10"/>
    </g>
    <g transform="matrix(1 .47 -1 .47 150 11)" stroke="#214eb9" strokeWidth="4">
      <rect x="12" y="15" width="77" height="15" rx="2" fill="#bcd6fd" strokeWidth="2"/>
      <path d="M15 44h62M15 55h43M15 66h36M15 77h49"/>
    </g>
    <g fill="#ffbe67" stroke="#233b94" strokeWidth="2">
      <circle cx="44" cy="60" r="4"/><circle cx="150" cy="10" r="4"/><circle cx="260" cy="60" r="4"/><circle cx="150" cy="112" r="4"/>
    </g>
    <g transform="translate(180 78) rotate(-9)">
      <path d="m0 1 55-9 5 47-55 10Z" fill="#033e61" stroke="#102763" strokeWidth="4"/>
      <path d="m0-5 55-9 5 47-55 10Z" fill="#a3f3d1" stroke="#e6fff5" strokeWidth="2"/>
      <path d="m14 16 10 8 20-25" stroke="#13544e" strokeWidth="6" strokeLinecap="round"/>
    </g>
    <path d="M47 21h35m-35 6h20m172 130h46m-26 6h26" stroke="#c8dfff" strokeWidth="2"/>
  </svg>;
}

function Sample({choose}:{choose:(source:string,open:boolean)=>void}) {
  const [index,setIndex]=useState(0);
  const {source}=examples[index];
  const draft=review(fromMeeting(source));
  return <div className="sk-example">
    <div className="sk-example-head">
      <div><h2>示例工程包</h2><p>规格、方案与任务清单</p></div>
      <Blueprint/>
    </div>
    <div className="sk-samples" role="group" aria-label="示例项目">
      {examples.map(({name},i)=><button key={name} type="button" aria-pressed={i===index} onClick={()=>setIndex(i)}>{name}</button>)}
    </div>
    <div className="sk-sample-page" aria-live="polite">
      <p>{draft.rows[0].quote}</p>
      {draft.stories.map(story=><div key={story.fr}>
        <strong><b>{story.fr}</b>{story.row.text}</strong>
        {story.checks.map(c=><p key={c.id}><b>{c.id}</b>{c.row.text}</p>)}
      </div>)}
    </div>
    <div className="sk-sample-tools">
      <button type="button" onClick={()=>choose(source,false)}><PencilLine size={17}/>填入示例</button>
      <button type="button" onClick={()=>choose(source,true)}>打开示例工程包<ArrowUpRight size={18}/></button>
    </div>
  </div>;
}

type Entry={restricted:boolean;seed?:{title:string;source:string};onBack?:()=>void};
type Session={draft:Draft;fromFile:boolean;restored:boolean};

export default function BriefBoard({restricted,seed,onBack}:Entry) {
  const [source, setSource] = useState(seed?.source??'');
  const [title, setTitle] = useState(seed?.title??'');
  const [code, setCode] = useState(false);
  const [session,setSession]=useState<Session|null>(null);
  const [issue,setIssue]=useState('');
  const [reading,setReading]=useState(false);
  const pending=useRef<File|null>(null);
  const fileField=useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const token=JSON.stringify([source,title]);
  const [delivered,setDelivered]=useState(token);
  const {sections, markdown, count} = parseBrief(source, title);
  const name = title.trim() || '需求简报';
  const {download, report, copy, message} = useToolExport(name+'.md',markdown,false,()=>setDelivered(token));
  const isExample=examples.some(example=>source===example.source);
  const dirty=token!==delivered&&!!(source.trim()||title.trim())&&(!isExample||!!title.trim());
  useDraftGuard(!session&&dirty);
  useEffect(()=>()=>{pending.current=null;},[]);

  function begin(input=source) {
    try {
      const example=examples.find(item=>item.source===input);
      setSession({draft:fromMeeting(input,title.trim()||example?.name),fromFile:false,restored:false});
      setIssue('');
    } catch(error) {
      setIssue((error as Error).message);
    }
  }

  async function open(file:File) {
    setIssue('');
    const restored=/\.json$/i.test(file.name);
    if(!restored&&!/\.(txt|md|markdown)$/i.test(file.name)) {
      setIssue('请选择 UTF-8 的 TXT、Markdown，或工程包里的 review.json。');
      return;
    }
    if(file.size>(restored?limits.packet:limits.bytes)) {
      setIssue(restored?'复核清单最多 2 MiB。':'单份原稿上限 128 KiB、3 万字符。请按议题拆分。');
      return;
    }
    setReading(true);
    pending.current=file;
    try {
      const buffer=await file.arrayBuffer();
      if (pending.current!==file) return;
      const raw=readText(new Uint8Array(buffer));
      const draft=restored?readPacket(raw):fromMeeting(raw,source.trim()?'':title);
      if (!restored&&!source.trim()) {
        setSource(raw);
        setDelivered(JSON.stringify([raw,title]));
      }
      setSession({draft,fromFile:true,restored});
    } catch(error) {
      if(pending.current===file) setIssue((error as Error).message);
    } finally {
      if(pending.current===file) {pending.current=null;setReading(false);}
    }
  }

  if(session) return <EngineeringDesk initial={session.draft} restored={session.restored}
    keepOriginal={dirty} separateOriginal={session.fromFile}
    onClose={saved=>{if(saved&&!session.fromFile) setDelivered(token);setSession(null);}}/>;

  function handoff() {
    const rows = sections.flatMap(section=>section.rows.filter(row=>!row.excluded));
    const checks = rows.filter(row=>row.group === '验收').length;
    const missing = ['目标','用户','功能','验收'].filter(group=>!rows.some(row=>row.group===group));
    report(renderReport({
      design: 'brief', label: 'SpecKit 研发台 · 需求简报', title: name,
      context: missing.length ? '评审前待补充　' + missing.join('、') : '目标、用户、功能与验收均已列出，待评审。',
      facts: ['共 '+count+' 条', '验收 '+checks+' 项', isExample ? '示例需求' : '按本页原文整理'],
      rows: rows.map(row=>({
        heading: row.group, body: (row.group==='验收' ? '□　' : '') + row.value,
        reference:'原稿第 '+(row.index+1)+' 行',
      })),
    }));
  }

  function editSource(text:string) {
    pending.current=null;
    setReading(false);
    setIssue('');
    setSource(text);
  }
  function insert(group: BriefGroup) {
    editSource(source.trimEnd() + (source.trim() ? '\n' : '') + group + '：');
    editor.current?.focus();
    requestAnimationFrame(() => {
      const field = editor.current;
      if (field) {
        field.setSelectionRange(field.value.length, field.value.length);
        field.scrollTop=field.scrollHeight;
      }
    });
  }
  function updateLine(index: number, excluded: boolean, line?: string) {
    const lines = source.split('\n');
    lines[index] = (excluded ? '[略] ' : '') + (line ?? lines[index].replace(/^\[略\]\s+/, ''));
    editSource(lines.join('\n'));
  }
  function locate(index:number) {
    const field=editor.current;
    if(!field)return;
    const lines=field.value.split('\n');
    const offset=lines.slice(0,index).reduce((n,line)=>n+line.length+1,0);
    field.focus();
    field.setSelectionRange(offset,offset+lines[index].length);
    // Selection alone leaves the textarea scrolled to its last edit. Measure wrapped lines at its current width.
    if (field.scrollHeight>field.clientHeight) {
      const prefix=document.createElement('textarea');
      prefix.style.cssText='position:absolute;visibility:hidden;overflow:hidden;min-height:0;height:0;width:'+field.clientWidth+'px';
      prefix.value=field.value.slice(0,offset);
      field.insertAdjacentElement('afterend',prefix);
      field.scrollTop=prefix.scrollHeight-field.clientHeight/2;
      prefix.remove();
    }
    field.scrollIntoView({block:'center'});
  }

  const empty=!source.trim();
  const included=sections.filter(section=>section.rows.some(r=>!r.excluded));
  const missing=groups.filter(g=>g!=='暂不做'&&!included.some(s=>s.group===g));
  return <main className="sk-desk">
    <header>
      <div className="sk-brand"><Layers3 size={24}/><h1>SpecKit 研发台</h1></div>
      <div className="sk-session"><LockKeyhole size={16}/>本机草稿</div>
      {onBack?<button type="button" className={styles.back} onClick={()=>{
        if(!dirty||confirm('原稿尚未带走，确定返回项目吗？')) onBack();
      }}><ArrowLeft size={17}/>返回项目</button>:restricted ? <span>项目同步仅对站主开放</span> :
        <a target="_top" href={moduleSignInPath('evopm-workbench')}>登录工作空间</a>}
    </header>
    <div className="sk-desk-grid">
      <section className="sk-drawing">
        <div className="sk-intro">
          <h2><label htmlFor="brief-source">需求原稿</label></h2>
          <input type="file" accept=".txt,.md,.markdown,.json" ref={fileField} hidden aria-label="选择原稿文件"
            onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void open(file);}}/>
          <button className="sk-btn" type="button" onClick={()=>fileField.current?.click()} disabled={reading}>
            <FileUp size={18}/>{reading?'正在读取':'导入文件'}</button>
        </div>
        <label className="sk-brief-name"><NotebookPen size={19}/>
          <input aria-label="项目简报标题" maxLength={70} value={title} disabled={reading}
            placeholder="项目名称（选填）" onChange={e=>setTitle(e.target.value)}/>
        </label>
        <div className="sk-ruled">
          <textarea ref={editor} id="brief-source" value={source} spellCheck={false} autoComplete="off"
            placeholder={'粘贴会议纪要，或每行写一条需求。\n\n目标：要解决什么问题？\n用户：谁会使用？\n功能：可以做什么？\n验收：怎样判断结果正确？'}
            onKeyDown={e=>{
              if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing&&!empty&&!reading){
                e.preventDefault();begin();
              }
            }}
            onChange={e=>editSource(e.target.value)} aria-describedby="brief-lifetime"
            aria-keyshortcuts="Control+Enter Meta+Enter"/>
          <div className="sk-helpers">
            {(['用户','功能','验收','暂不做'] as const).map(group=>
              <button type="button" key={group} onClick={()=>insert(group)}><ListPlus size={16}/>{group}</button>)}
          </div>
        </div>
        {issue&&<p role="alert" className={styles.entryError}>{issue}</p>}
        <span id="brief-lifetime">支持 TXT、MD 和 review.json。原稿不上传，离开前请下载。</span>
        <div className="sk-compose">
          <button className="sk-btn" disabled={!count} onClick={download} title="Markdown 格式"><Download size={17}/>下载简报</button>
          <button className="sk-btn" disabled={!count} onClick={handoff} title="可离线打印的网页"><FileText size={17}/>交付报告</button>
          <button className="sk-btn is-primary" type="button" disabled={reading||empty} onClick={()=>begin()}
            title="Ctrl / ⌘ + Enter"><FileArchive size={18}/>生成工程包</button>
        </div>
        {message&&<span className="sk-export-status" role="status">{message}</span>}
      </section>
      <section className="sk-sheet" aria-label="需求简报" data-empty={empty}>
        {empty?<Sample choose={(text,openPackage)=>{
          editSource(text);
          if(openPackage)begin(text);
          else {editor.current?.focus();editor.current?.scrollIntoView({block:'center'});}
        }}/>:<>
          <div className="sk-sheet-head">
            <h2>需求简报</h2>
            <button className="sk-btn is-small" disabled={!count} onClick={copy}><ClipboardCopy size={16}/>复制</button>
            <button type="button" className="sk-btn is-small" onClick={()=>setCode(!code)} aria-pressed={code}>
              {code ? <><FileText size={17}/>分组预览</> : <><Braces size={17}/>Markdown</>}
            </button>
          </div>
          <div className="sk-coverage">
            <span>已选 {count} 条</span>
            {missing.length?<>待补{missing.map(g=><button key={g} type="button" onClick={()=>insert(g)}>+ {g}</button>)}</>:
              <span>目标、用户、功能和验收已列出</span>}
          </div>
          <div className="sk-sheet-content">
            {!sections.length?<p>请在分类后填写具体内容。</p>:code ? <pre>{markdown || '切换至分组预览，勾选要导出的内容。'}</pre> :
              sections.map(({group,rows})=><div key={group} className="sk-group">
                {rows.map(({index,value,excluded})=><div key={index} className={excluded?'sk-excluded':''}>
                  <input aria-label={'导出第'+(index+1)+'行'} type="checkbox" checked={!excluded}
                    onChange={e=>updateLine(index,!e.target.checked)}/>
                  <select aria-label={'第'+(index+1)+'行分类'} value={group}
                    onChange={e=>updateLine(index,excluded,e.target.value+'：'+value)}>
                    {groups.map(k=><option key={k}>{k}</option>)}
                  </select>
                  <p>{value}</p>
                  <button className="sk-locate" type="button" aria-label={'定位原稿第'+(index+1)+'行'}
                    title={'定位原稿第'+(index+1)+'行'} onClick={()=>locate(index)}><LocateFixed size={17}/></button>
                </div>)}
              </div>)}
          </div>
        </>}
      </section>
    </div>
  </main>;
}
