import {useMemo, useRef, useState} from 'react';
import {ArrowDown, ArrowUp, Copy, Download, ExternalLink, Eye, FileUp, Monitor, Newspaper, Pencil,
  Search, Smartphone, X} from 'lucide-react';
import {useToolExport} from '@/components/tool-draft';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {filterClips, loadMaterial, materialLimit, mergeClips, pressMarkdown, readPress, redact, type Clip} from '../lib/press';
import {pressReport, sourceCounts} from '../lib/press-report';

const sample = [
  'MDN 网络开发指南｜从第一张网页开始，按主题学习 HTML、CSS 和 JavaScript。 https://developer.mozilla.org/zh-CN/docs/Learn_web_development',
  'W3C 无障碍设计模式｜对照实际控件，查找键盘交互与标注示例。 https://www.w3.org/WAI/ARIA/apg/patterns/',
  'Web 平台新特性｜了解哪些功能已经得到主流浏览器支持。 https://web.dev/baseline',
].join('\n');

export function PressMark() {
  return <div className="zl-press-mark" aria-hidden>
    <svg viewBox="0 0 400 156" fill="none">
      <path fill="#ebdfc4" d="M0 0h400v156H0z"/>
      <circle cx="286" cy="77" r="58" fill="#e55b31"/>
      <path fill="#f9efd8" d="M0 34h126l35 4H0zm265 24 49-4h86v4zm-91-6 35-4h46l-32 4zM0 76h69l53 4H0z"/>
      <path fill="#759f98" d="M0 82 26 71l25 7 70-24 48 17 27-3 61 21 89-16 54-29v74H0z"/>
      <path fill="#36605d" d="m0 69 55 16 46-13 46 4 33 15 43 7 50-1 55-9 72-30v55H0z"/>
      <path fill="#164244" d="M0 96h400v60H0z"/>
      <g stroke="#82b2a6">
        {Array.from({length:14},(_,i)=><path key={i} d={'M0 '+(97+i*4.5)+' Q120 '+(98+i*3.6)+' 190 '+(97+i*4.5)+'t210 0'}/>)}
      </g>
      <g stroke="#f3ba77" strokeWidth="2">
        {Array.from({length:12},(_,i)=><path key={i} d={'M'+(230+i%3*11+i*1.8)+' '+(98+i*4.6)+'h'+(108-i*7)}/>)}
      </g>
      <path fill="#192f30" d="m0 102 37-9 24-16 51-5 30 15 20 16 44 8 21 12H101l-8 4H0z"/>
      <path fill="#fbebc7" d="M81 86 89 34h19l8 52zM55 92V74h29v18z"/>
      <path fill="#c44322" d="M86 55h25l1 10H84zm-36 19 12-10h20v10z"/>
      <path fill="#173333" d="M99 9v9l14 8h-5v9h7v4H82v-4h6v-9h-5l14-8V9zM60 80h5v7h-5zm12 0h5v12h-5zm23-35h5v6h-5zm0 27h6v14h-6z"/>
      <path fill="#ffc353" d="M92 27h12v7H92z"/>
      <path fill="#183133" d="m0 105 52-13 43 3 49-4 45 20-77-5-66 7zM0 133l35-7 101 5 22-3 49 13-16 4 57 11H0zm400-30-28 12-17 18-45 9-18 14h108z"/>
      <path stroke="#f4e1b3" d="m17 107 60-8 53 2m-75 27 73 7 30-3 40 9m-108-35 23-2 58 5m150 35 43-9 11-14"/>
      <path fill="#fff5d4" d="M309 89h36l-7 5h-24zm16-27v25h-14zm3 6v19h11z"/>
      <path stroke="#173d3d" strokeWidth="2" d="M146 25q9 0 13 6 5-9 16-10m5 18q6-2 10 3 3-6 10-7m-3-23q7 0 10 4 4-6 13-6"/>
    </svg>
  </div>;
}

/** The cloud feed and the guest front page both edit a local, disposable edition. */
export function usePressDesk(events?:Clip[]) {
  const [material,setText] = useState('');
  const [example,setExample] = useState(false);
  const [title,setTitle] = useState('');
  const [lead,setLead] = useState('');
  const [omit,setOmit] = useState<string[]>([]);
  const [order,setOrder] = useState<string[]>([]);
  const [edits,setEdits] = useState<Record<string,{headline?:string;summary?:string}>>({});
  const demo = !events && !material.trim();
  const parsed = useMemo(()=>{
    try {
      return {...readPress(demo ? sample : material), error:''};
    } catch(error) {
      return {clips:[],merged:0,format:'',lineEnds:new Map<number,number>(),error:error instanceof Error ? error.message : '无法识别这份材料。'};
    }
  },[demo,material]);
  const local = events ? parsed.clips.filter(item=>!omit.includes(item.key)) : parsed.clips;
  const clips = events && local.length ? mergeClips([...events,...local]) : events || local;
  const byKey = new Map(clips.map(c=>[c.key,c]));
  const rows = [...new Set([...order,...byKey.keys()])].flatMap(key=>{
    const item = byKey.get(key);
    return item ? [{...item,title:edits[key]?.headline?.trim() || item.title,
      summary:edits[key]?.summary ?? item.summary}] : [];
  });
  const selected = rows.filter(item=>!omit.includes(item.key));
  function move(position:number,other:number) {
    const keys = (events ? selected : rows).map(c=>c.key);
    [keys[position],keys[other]] = [keys[other],keys[position]];
    setOrder(keys);
  }
  function toggle(key:string) {
    setOmit(previous=>previous.includes(key) ? previous.filter(id=>id!==key) : [...previous,key]);
  }
  function selectOnly(keys:Set<string>) {
    setOmit(rows.filter(item=>!keys.has(item.key)).map(item=>item.key));
  }
  function edit(key:string,summary:string) {
    setEdits(previous=>({...previous,[key]:{...previous[key],summary}}));
  }
  function rename(key:string,headline:string) {
    setEdits(previous=>({...previous,[key]:{...previous[key],headline}}));
  }
  function removeLocal(item:Clip) {
    const local=parsed.clips.find(clip=>clip.lines?.[0]===item.lines?.[0]);
    if (local) setOmit(previous=>[...previous,local.key]);
    if (edits[item.key]) setEdits(previous=>{
      const next={...previous};
      delete next[item.key];
      return next;
    });
  }
  function resetLocal() {
    const retained = new Set(events?.map(c=>c.key));
    setOrder(order.filter(key=>retained.has(key)));
    setOmit([]);
    setEdits(Object.fromEntries(Object.entries(edits).filter(([key])=>retained.has(key))));
    setExample(false);
  }
  function change(text:string) {
    if (!text.trim() || demo) resetLocal();
    setText(text);
  }
  function replace(file:ReturnType<typeof loadMaterial>) {
    resetLocal();
    setText(file.material);
    setExample(file.sample);
    if (file.edition) {
      setTitle(file.title);
      setLead(file.lead);
    }
  }
  function clear() {
    setText('');
    setTitle('');
    setLead('');
    setOrder([]);
    setOmit([]);
    setEdits({});
    setExample(false);
  }
  return {material, change, replace, clear, title, setTitle, lead, setLead, rows, selected, move, toggle, selectOnly, edit, omit,
    removeLocal, restore:()=>setOmit([]), rename, edits, lineEnds:parsed.lineEnds,
    sample:demo || example, demo, error:parsed.error, format:parsed.format,
    modified:!!title.trim() || !!lead.trim() || Object.keys(edits).length>0,
    merged:parsed.merged + (events?.length || 0) + local.length - clips.length};
}

type Desk = ReturnType<typeof usePressDesk>;

export function PressInput({desk,onChange}: {desk:Desk;onChange?:()=>void}) {
  const upload = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [error,setError] = useState('');
  const [reading,setReading] = useState(false);
  async function open(file:File) {
    setReading(true);
    setError('');
    const before = input.current?.value;
    try {
      const limit = materialLimit(file.name);
      if (file.size > limit*1024*1024) throw new Error('文件超过 '+limit+' MiB，请拆成多份。');
      const bytes = await file.arrayBuffer();
      if (!input.current) return;
      if (before !== input.current.value) throw new Error('检测到新的输入，已保留当前编辑。请重新导入。');
      let text;
      try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
      catch { throw new Error('无法读取文字，请将文件另存为 UTF-8。'); }
      const imported = loadMaterial(file.name,text);
      if ((desk.material.trim() || desk.modified) && !window.confirm(imported.edition
        ? '重开简报会替换当前本地稿件、编排、标题和导读。继续吗？'
        : '导入会替换当前本地稿件和编排，保留标题与导读。继续吗？')) return;
      desk.replace(imported);
      onChange?.();
    } catch(reason) {
      setError(reason instanceof Error ? reason.message : '读取失败，请重新选择文件。');
    } finally {
      setReading(false);
    }
  }
  return <div className="zl-copydesk">
    <div className="zl-input-head">
      <label htmlFor="zl-material">粘贴素材</label>
      <input ref={upload} hidden type="file" accept=".txt,.md,.markdown,.csv,.tsv,.htm,.html"
        aria-label="选择本地文件" onChange={e=>{
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value='';
          if (file) void open(file);
        }}/>
      <button type="button" disabled={reading} onClick={()=>upload.current?.click()}>
        <FileUp size={17}/>{reading?'正在读取':'导入文件'}
      </button>
    </div>
    <textarea id="zl-material" ref={input} rows={4} value={desk.material} spellCheck={false}
      onChange={e=>{setError('');desk.change(e.target.value);onChange?.();}}
      placeholder={'每行一条，重复链接自动合并\n标题｜摘要  https://…\n也可直接粘贴表格或 Markdown 链接'} />
    {(error || desk.error) && <p className="zl-press-error" role="alert">{error || desk.error}</p>}
    <p className="zl-private">本机编排，不上传素材或访问链接。</p>
    <details className="zl-formats"><summary>支持的文件与表格格式</summary>
      <p>可导入 TXT、Markdown、CSV、TSV（UTF-8，最多 1 MiB）及知流网页版（最多 8 MiB）。每份清单可含 300 条材料。</p>
      <p>表头可用「标题、摘要、链接」或 title、summary、url。多条链接用空格分开。</p>
    </details>
  </div>;
}

export function PressLead({desk}:{desk:Desk}) {
  return <label className="zl-lead">
    <span>导读</span>
    <textarea rows={1} maxLength={500} aria-label="简报导读" value={desk.lead}
      onChange={event=>desk.setLead(event.target.value)}
      placeholder="写下本期最值得关注的变化…"/>
    <small>{desk.lead.length} / 500</small>
  </label>;
}

export function PressActions({selected, title, lead, temporary = false, sample = false, onDelivered}: {
  selected:Clip[]; title:string; lead:string; temporary?:boolean; sample?:boolean;
  onDelivered?:(content:string)=>void;
}) {
  const markdown = pressMarkdown(title, selected, sample, lead);
  const name = redact(title.trim() || '知流选读');
  const {download, report, copy, message} = useToolExport(name+'.md', markdown, temporary, onDelivered);
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview,setPreview] = useState('');
  const [mobile,setMobile] = useState(false);
  function edition() {
    const rows = selected.map(clip=>({...clip,title:redact(clip.title),summary:clip.summary && redact(clip.summary)}));
    return pressReport(name,rows,sample,redact(lead));
  }
  return <div className="zl-press-actions">
    <span role="status">{message || ('已选 '+selected.length+' 条')}</span>
    <button type="button" disabled={!selected.length} onClick={()=>{
      setMobile(window.matchMedia('(max-width: 810px)').matches);
      setPreview(edition());
      dialog.current?.showModal();
    }}><Eye size={18}/>预览</button>
    <button type="button" disabled={!selected.length} onClick={download} title="下载 Markdown 文件" aria-label="下载"><Download size={17}/>下载 MD</button>
    <button type="button" disabled={!selected.length} onClick={copy}><Copy size={17}/>复制简报</button>
    <button type="button" className="zl-save-html" disabled={!selected.length} onClick={()=>report(edition())}
      title="下载可离线阅读、打印和再导入的简报" aria-label="网页版"><Newspaper size={17}/>下载网页版</button>
    <dialog ref={dialog} className="zl-preview" aria-label="简报预览" onClose={()=>setPreview('')}>
      <div>
        <strong>简报预览</strong>
        <button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}><Monitor size={17}/>桌面</button>
        <button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}><Smartphone size={17}/>手机</button>
        <button type="button" className="zl-save-html" onClick={()=>{report(preview);dialog.current?.close();}}>
          <Download size={17}/>下载网页版
        </button>
        <button type="button" aria-label="关闭预览" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      {preview && <iframe sandbox="" title="本期网页版" data-phone={mobile} srcDoc={preview}/>}
    </dialog>
  </div>;
}

function locateLine(line:number,last:number) {
  const input=document.querySelector<HTMLTextAreaElement>('#zl-material');
  if (!input?.parentElement) return;
  const lines=input.value.split('\n');
  const start=lines.slice(0,line-1).reduce((sum,row)=>sum+row.length+1,0);
  const end=start+lines.slice(line-1,last).join('\n').length;
  input.focus({preventScroll:true});
  input.setSelectionRange(start,end);
  // A textarea selection does not scroll its content. Measure wrapped lines at the same width.
  const mirror=input.cloneNode(false) as HTMLTextAreaElement;
  mirror.removeAttribute('id');
  mirror.style.cssText='position:absolute;visibility:hidden;height:0;min-height:0;width:'+input.offsetWidth+'px';
  mirror.style.overflowY=input.scrollHeight>input.clientHeight?'scroll':'hidden';
  mirror.value=input.value.slice(0,start);
  input.parentElement.appendChild(mirror);
  input.scrollTop=mirror.scrollHeight-input.clientHeight/2-parseFloat(getComputedStyle(input).lineHeight);
  mirror.remove();
  input.scrollIntoView({block:'center'});
}

function SourceLines({lines,ends}:{lines:number[];ends:Map<number,number>}) {
  const button = (n:number)=><button type="button" key={n} onClick={()=>locateLine(n,ends.get(n) ?? n)}>原稿第 {n} 行</button>;
  if (lines.length===1) return button(lines[0]);
  return <details><summary>合并 {lines.length} 行</summary>{lines.map(button)}</details>;
}

export function Press({restricted}: {restricted:boolean}) {
  const desk=usePressDesk();
  const [search,setSearch]=useState('');
  const [site,setSite]=useState('');
  const [editing,setEditing]=useState('');
  const [missing,setMissing]=useState(false);
  const domains=sourceCounts(desk.rows);
  const missingCount=desk.rows.filter(item=>!item.summary?.trim()).length;
  const visible=filterClips(desk.rows,search,site,missing,editing);
  const filtering=!!(search || site || missing);
  function clearFilters() {
    setSearch('');
    setSite('');
    setMissing(false);
    setEditing('');
  }
  return <main className="zl-press">
    <header>
      <h1 className="zl-brand-group"><Newspaper aria-hidden/>知流<span>情报简报台</span></h1>
      {restricted ? <span>云端信源仅对站主开放</span> :
        <a href={moduleSignInPath('zhiliu-radar')} target="_top">登录工作空间</a>}
    </header>
    <section className="zl-columns">
      <div className="zl-desk">
        <PressMark/>
        <PressInput desk={desk} onChange={clearFilters}/>
        {!!domains.length && <section className="zl-site-chart" aria-label="选读来源">
          <header><strong>按来源筛看</strong><span>{desk.demo?'示例':desk.format} · {desk.merged?'合并 '+desk.merged+' 条重复稿':'共 '+desk.rows.length+' 条'}</span></header>
          <div>{domains.map(([name,count])=><button type="button" key={name}
            aria-pressed={site===(name || '-')} onClick={()=>{setEditing('');setSite(site===(name || '-')?'':name || '-');}}>
            <span>{name || '未附链接'}</span><i><b style={{width:(100*count/desk.rows.length)+'%'}}/></i>{count} 条
          </button>)}</div>
        </section>}
      </div>
      <div className="zl-proof">
        <div className="zl-proof-title">
          <label><input value={desk.title} onChange={e=>desk.setTitle(e.target.value)} placeholder="知流选读" aria-label="简报标题" maxLength={80}/><Pencil aria-hidden size={18}/></label>
          {desk.sample && <span>示例素材</span>}
        </div>
        <PressLead desk={desk}/>
        <div className="zl-find">
          <Search size={18}/><input type="search" aria-label="查找稿件" placeholder="查找标题、摘要或网址"
            value={search} onChange={e=>{setEditing('');setSearch(e.target.value);}}/>
          {(missingCount>0 || missing) && <button type="button" aria-pressed={missing} onClick={()=>{setEditing('');setMissing(!missing);}}>缺摘要 {missingCount}</button>}
          {desk.selected.length<desk.rows.length && <button type="button" onClick={desk.restore}>恢复全选</button>}
        </div>
        {filtering && <div className="zl-filter-note">
          <span role="status">当前显示 {visible.length} 条，导出全部已选稿件</span>
          <button type="button" onClick={clearFilters}>显示全部</button>
          <button type="button" disabled={!visible.length} onClick={()=>desk.selectOnly(new Set(visible.map(({item})=>item.key)))}>只选这 {visible.length} 条</button>
        </div>}
        {!!desk.error && <p className="zl-filter-note">修正稿件格式后可继续选编。</p>}
        <ol>
          {visible.map(({item,i},index)=>{
            const on=!desk.omit.includes(item.key);
            return <li key={item.key} className={on?'':'is-omitted'}>
              <label>
                <input type="checkbox" checked={on} onChange={()=>desk.toggle(item.key)}/>
                <b>{String(i+1).padStart(2,'0')}</b>
                <span>{item.title}</span>
              </label>
              <div className="zl-sort">
                <button type="button" title="编辑标题和摘要" aria-pressed={editing===item.key} aria-label={'编辑第'+(i+1)+'条摘要'}
                  onClick={()=>setEditing(editing===item.key?'':item.key)}><Pencil size={16}/></button>
                <button type="button" disabled={!index} onClick={()=>desk.move(i,visible[index-1].i)} aria-label={'上移第'+(i+1)+'条'}><ArrowUp size={18}/></button>
                <button type="button" disabled={index===visible.length-1} onClick={()=>desk.move(i,visible[index+1].i)} aria-label={'下移第'+(i+1)+'条'}><ArrowDown size={18}/></button>
              </div>
              {editing===item.key ? <div className="zl-revise">
                <input aria-label={'第'+(i+1)+'条标题'} maxLength={240}
                  value={desk.edits[item.key]?.headline ?? item.title} placeholder="沿用原始标题"
                  onChange={e=>desk.rename(item.key,e.target.value)}/>
                <textarea aria-label={'第'+(i+1)+'条摘要'} rows={3} value={item.summary || ''}
                  onChange={e=>desk.edit(item.key,e.target.value)} placeholder="输入摘要，立即用于本次导出"/>
              </div> :
                item.summary && <p className="zl-clip-summary">{item.summary}</p>}
              <div className="zl-sources">
                {item.sources.map((source,k)=><a key={source} target="_blank" rel="noopener noreferrer" href={source} title={source}>
                  {item.sources.length>1 && (k+1)+'. '}{item.title===new URL(source).hostname ?
                    source.replace(/^https?:\/\//,'') : new URL(source).hostname} <ExternalLink size={14}/></a>)}
                {!item.sources.length && <span>未附链接</span>}
                {!desk.demo && !!item.lines?.length && <SourceLines lines={item.lines} ends={desk.lineEnds}/>}
              </div>
            </li>;
          })}
        </ol>
        <PressActions title={desk.title} lead={desk.lead} selected={desk.selected} sample={desk.sample} temporary={!desk.demo || desk.modified}/>
      </div>
    </section>
  </main>;
}
