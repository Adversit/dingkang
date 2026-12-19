import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Braces, ClipboardCopy, Download, FileArchive, FileText, FileUp, ListPlus, PencilLine} from 'lucide-react';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {renderReport} from '@/components/tool-report';
import {useDraftGuard,useToolExport} from '@/components/tool-draft';
import {fromMeeting,limits,readPacket,readText,type Draft} from '../lib/meeting';
import EngineeringDesk from './engineering-desk';
import styles from './engineering.module.css';
import {groups, parseBrief, type BriefGroup} from '../lib/brief';

const example = '在地铁里离线记下灵感\n用户：通勤的写作者\n一键新建便签，自动记录时间\n验收：飞行模式下关闭再打开，原文仍在\n暂不做：跨设备同步';

export function Blueprint() {
  return <svg className="sk-blueprint" viewBox="0 0 254 152" fill="none" aria-hidden>
    <g stroke="#a2bcff" opacity=".7" strokeDasharray="3 4">
      <path d="M9 74 144 9l99 48M18 97l103 50 125-62M38 62v43m91-92v136M219 50v59"/>
      <path d="m10 35 224 107M13 131 227 18"/>
    </g>
    {[39,19,0].map((y,i) => <g key={y} transform={'translate(0 '+y+')'}>
      <path d="M47 62v6l82 37 84-39v-6" fill="#28499c" stroke="#bed1ff"/>
      <path d="m47 62 82 37 84-39-84-38Z" fill={i===2?'#e9f4ff':'#526ed8'} stroke="#dbe6ff" />
    </g>)}
    <g stroke="#224bbb" strokeWidth="3">
      <path d="m85 66 49-22m-35 28 45-21m-34 27 29-13"/>
      <path d="m151 65 17-8 10 5-17 8z" fill="#a9f4ce"/>
    </g>
    <g fill="#c9fa8b">{[[48,62],[213,60],[129,99],[129,22]].map(([x,y])=><circle key={y} cx={x} cy={y} r="3.5"/>)}</g>
  </svg>;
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
  const dirty=token!==delivered&&!!(source.trim()||title.trim())&&(source!==example||!!title.trim());
  useDraftGuard(!session&&dirty);
  useEffect(()=>()=>{pending.current=null;},[]);

  function begin() {
    try {
      setSession({draft:fromMeeting(source,title),fromFile:false,restored:false});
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
      facts: ['共 '+count+' 条', '验收 '+checks+' 项', source===example ? '示例需求' : '按本页原文整理'],
      rows: rows.map(row=>({
        heading: row.group, body: (row.group==='验收' ? '□　' : '') + row.value,
        reference:'原稿第 '+(row.index+1)+' 行',
      })),
    }));
  }

  function insert(group: BriefGroup) {
    setSource(source.trimEnd() + (source.trim() ? '\n' : '') + group + '：');
    editor.current?.focus();
    requestAnimationFrame(() => {
      const field = editor.current;
      if (field) field.setSelectionRange(field.value.length, field.value.length);
    });
  }
  function updateLine(index: number, excluded: boolean, line?: string) {
    const lines = source.split('\n');
    lines[index] = (excluded ? '[略] ' : '') + (line ?? lines[index].replace(/^\[略\]\s+/, ''));
    setSource(lines.join('\n'));
  }
  return <main className="sk-desk">
    <header>
      <div className="sk-brand"><Braces size={26}/><h1>SpecKit 研发台</h1></div>
      {onBack?<button type="button" className={styles.back} onClick={()=>{
        if(!dirty||confirm('原稿尚未带走，确定返回项目吗？')) onBack();
      }}><ArrowLeft size={17}/>返回项目</button>:restricted ? <span>项目同步仅对站主开放</span> :
        <a target="_top" href={moduleSignInPath('evopm-workbench')}>登录工作空间</a>}
    </header>
    <div className="sk-desk-grid">
      <section className="sk-drawing">
        <div className="sk-intro">
          <div><h2><label htmlFor="brief-source">写下需求</label></h2>
            <p>粘贴会议纪要，或每行写一条。</p></div>
          <Blueprint />
        </div>
        <textarea ref={editor} id="brief-source" value={source} spellCheck={false} autoComplete="off"
          placeholder={'例如：让便签离线可用\n验收：关掉网络后仍能读写'}
          onChange={e=>{setSource(e.target.value);setIssue('');}} aria-describedby="brief-lifetime" />
        <div className={styles.entry}>
          <input type="file" accept=".txt,.md,.markdown,.json" ref={fileField} hidden aria-label="选择原稿文件"
            onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void open(file);}}/>
          <button type="button" onClick={()=>fileField.current?.click()} disabled={reading} title="本机读取 TXT、MD 或 review.json">
            <FileUp size={18}/>{reading?'正在读取':'导入文件'}</button>
          <button type="button" disabled={reading||!source.trim()} onClick={begin}><FileArchive size={18}/>生成工程包</button>
        </div>
        {issue&&<p role="alert" className={styles.entryError}>{issue}</p>}
        <div className="sk-helpers">
          {!source.trim() && <button type="button" onClick={()=>{setSource(example); editor.current?.focus();}}>
            <PencilLine size={16}/>填入示例</button>}
          {(['用户', '验收', '暂不做'] as const).map(group =>
            <button key={group} type="button" onClick={()=>insert(group)}><ListPlus size={16}/>{group}</button>)}
        </div>
        <p id="brief-lifetime">在本机读取 TXT、MD 或工程包的 review.json。离开前请下载或复制。</p>
      </section>
      <section className="sk-sheet" aria-label="需求简报">
        <div className="sk-sheet-head">
          <label><input aria-label="项目简报标题" maxLength={70} value={title}
            placeholder="需求简报" onChange={e=>setTitle(e.target.value)}/><PencilLine aria-hidden size={17}/></label>
          <button type="button" className="sk-btn is-small" onClick={()=>setCode(!code)} aria-pressed={code}>
            {code ? <><FileText size={17}/>分组预览</> : <><Braces size={17}/>Markdown</>}
          </button>
        </div>
        <div className="sk-sheet-content">
          {!sections.length ? <div className="sk-guide">
            <h3>目标</h3><p>第一行写要解决的问题。</p>
            <h3>功能</h3><p>接着写操作，每条都能调整分类。</p>
            <h3>验收</h3><p>用「验收：」开头，生成待勾选清单。</p>
          </div> : code ? <pre>{markdown || '切换至分组预览，勾选要导出的内容。'}</pre> :
            sections.map(({group,rows})=><div key={group} className="sk-group">
              {rows.map(({index,value,excluded})=><div key={index} className={excluded?'sk-excluded':''}>
                <input aria-label={'导出第'+(index+1)+'行'} type="checkbox" checked={!excluded}
                  onChange={e=>updateLine(index,!e.target.checked)}/>
                <select aria-label={'第'+(index+1)+'行分类'} value={group}
                  onChange={e=>updateLine(index,excluded,e.target.value+'：'+value)}>
                  {groups.map(k=><option key={k}>{k}</option>)}
                </select>
                <p>{value}</p>
              </div>)}
            </div>)}
        </div>
        <footer>
          <span role="status">{message||count+' 条'}</span>
          <button className="sk-btn" disabled={!count} onClick={copy}><ClipboardCopy size={16}/>复制</button>
          <button className="sk-btn" disabled={!count} onClick={download} title="Markdown 格式"><Download size={17}/>下载简报</button>
          <button className="sk-btn is-primary" disabled={!count} onClick={handoff} title="可离线打印的网页"><FileText size={17}/>交付报告</button>
        </footer>
      </section>
    </div>
  </main>;
}
