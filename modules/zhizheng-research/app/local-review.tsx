import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft,BookOpen,Check,ChevronLeft,ChevronRight,Download,FileJson,Files,FileUp,FolderOpen,
  ListChecks,LoaderCircle,PencilLine,Plus,ShieldCheck,X} from 'lucide-react';
import {downloadText} from '@/components/tool-draft';
import {afterDelivery,limitsText,manualPair,pdfLimits,restoreReview,reviewDirty,validateFile,verdicts,
  type Pair,type Passage,type Review} from '../lib/local-pairing';
import {quoteParts,reportHTML,reviewManifest} from '../lib/local-report';
import {compareFiles, readExcerpts} from './local-pdf';
import {MatchDialog,OriginalPage} from './local-reader';
import styles from './local-review.module.css';
import {ExcerptDesk} from './local-excerpts';
import {ReadingLamp} from './reading-lamp';
import {demoFiles} from '../lib/demo';
import {readingExample, readArchive, restoreExcerpts, textLimits, type Desk, type ExcerptArchive} from '../lib/local-excerpts';

type Change = (review:Desk|null)=>void;
const isArchive=(file:File)=>/\.html?$/i.test(file.name)||file.type==='text/html';
const archiveTypes='.html,.htm,text/html';
const excerptTypes='.pdf,.txt,.md,application/pdf,text/plain,text/markdown,'+archiveTypes;
const examples={paper:readingExample,brief:demoFiles[0]};
const examplePath=(filename:string)=>'/assets/zhizheng-research/'+encodeURIComponent(filename);
export const deskDirty=(desk:Desk)=>'source' in desk ? desk.edited : reviewDirty(desk);

/** Separate input from the library attachment picker. This path never opens a server project. */
export function LocalPicker({onReview,current,onBusy,children,singleOnly=false,study=false}:{
  onReview:Change;current?:Desk;onBusy?:(status:boolean)=>void;children?:ReactNode;singleOnly?:boolean;study?:boolean;
}) {
  const input=useRef<HTMLInputElement>(null);
  const single=useRef<HTMLInputElement>(null);
  const archive=useRef<HTMLInputElement>(null);
  const chooseOriginal=useRef<HTMLButtonElement>(null);
  const job=useRef<AbortController|null>(null);
  const [first,setFirst]=useState<File|null>(null);
  const [pending,setPending]=useState<ExcerptArchive|null>(null);
  const [error,setError]=useState('');
  const [progress,setProgress]=useState('');
  useEffect(()=>()=>job.current?.abort(),[]);
  useEffect(()=>{if (pending) chooseOriginal.current?.focus();},[pending]);

  function cancel() {
    job.current?.abort();
    job.current=null;
    setProgress('');
    setError('');
    setFirst(null);
    setPending(null);
    onBusy?.(false);
  }

  async function choose(files:File[],mode:'pair'|'single'|keyof typeof examples='pair') {
    const example=mode==='brief'||mode==='paper'?examples[mode]:null;
    if ((!files.length&&!example)||job.current) return;
    setError('');
    if (mode==='pair') {
      if (first) files.unshift(first);
      if (files.length>2) {setError('每次对读两份 PDF。请重新选择两份。');return;}
      try {
        for (const file of files) validateFile(file);
      } catch(reason) {
        setError((reason as Error).message);
        return;
      }
      if (files.length===1) {setFirst(files[0]);return;}
    }
    const reports=mode==='single'?files.filter(isArchive):[];
    const needsCheck=!!reports.length||!!pending;
    const canReplace=()=>!current||!deskDirty(current)||confirm('替换后会清空这次选择和未导出的批注。继续吗？');
    if (!needsCheck&&!canReplace()) return;
    setFirst(null);
    const controller=new AbortController();
    job.current=controller;
    onBusy?.(true);
    try {
      const {signal}=controller;
      if (mode==='pair') {
        const review=await compareFiles(files[0],files[1],setProgress,signal);
        if (!signal.aborted) onReview(review);
        return;
      }
      if (files.length-reports.length>1||reports.length>1)
        throw new Error('请选择一份原件，或同时选中一份原件和一份 HTML 摘录单。');
      let original=files.find(f=>f!==reports[0]);
      if (example) {
        setProgress('正在打开示例 PDF…');
        const response=await fetch(examplePath(example.name),{signal,credentials:'omit',mode:'same-origin'});
        if (!response.ok) throw new Error();
        original=new File([await response.arrayBuffer()],example.name,{type:'application/pdf'});
      }
      if (reports.length) setProgress('正在核对摘录单…');
      const packet=reports.length?await readArchive(reports[0]):pending;
      signal.throwIfAborted();
      const sheet=original?await readExcerpts(original,setProgress,signal)
        :current&&'source' in current?current:null;
      signal.throwIfAborted();
      if (!sheet) {setPending(packet);return;}
      if (example&&sheet.source.hash!==example.hash) throw new Error();
      const next=packet?restoreExcerpts(sheet.source,packet):sheet;
      if (packet&&!canReplace()) return;
      onReview(next);
    } catch(reason) {
      if(!controller.signal.aborted) setError(example?'示例 PDF 暂时无法验证或读取。请重试，或使用自己的资料。':
        (reason as Error).message||'暂时无法读取文件，请重选或粘贴原文。');
    } finally {
      if(job.current===controller) {
        job.current=null;
        setProgress('');
        onBusy?.(false);
      }
    }
  }

  const examplesAction=!current&&!first&&!pending&&!singleOnly&&<div className={styles.examples}>
    <button type="button" disabled={!!progress} onClick={()=>void choose([],'paper')}
      title={'教学短文 · '+readingExample.title}>试读示例 PDF <ChevronRight size={17}/></button>
    {study&&<button type="button" disabled={!!progress} onClick={()=>void choose([],'brief')}
      title="原创设计说明 · 离线写作的保存时机">读设计说明</button>}
  </div>;
  const sourceAction=current?'更换资料':first?'摘录这一份':pending?'选择原件':'制作摘录单';
  return <div className={styles.filePicker} data-compact={!!current} data-reopening={!!pending} data-study={study}>
    {study&&<div className={styles.intro}>
      <ReadingLamp/>
      <h2>{first?'再选一份资料':pending?'核对原件':'读论文，找原句'}</h2>
      <p>本机查找研究问题、方法、结果和局限。摘录会附上原文位置。</p>
      {examplesAction}
    </div>}
    {!study&&examplesAction}
    {(!current||singleOnly)&&<>
      <input ref={single} type="file" multiple accept={excerptTypes} hidden
        aria-label="本机摘录文件" data-local-single
        onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void choose(files,'single');}}/>
      <button type="button" ref={chooseOriginal} className={styles.pickFiles+' '+styles.single} title={limitsText+textLimits}
        onClick={()=>{if(first) void choose([first],'single');else single.current?.click();}}
        disabled={!!progress} aria-label={sourceAction}>
        <BookOpen size={20}/><span>{sourceAction}
          {!current&&!first&&!pending&&<small>PDF · TXT · MD</small>}</span>
      </button>
      <input ref={archive} type="file" multiple={!current} accept={current?archiveTypes:excerptTypes} hidden
        aria-label={current?'当前原件的 HTML 摘录单':'HTML 摘录单及原件'} data-local-archive
        onChange={e=>{
          const files=Array.from(e.target.files??[]);e.target.value='';
          if (!files.length) return;
          if (files.some(isArchive)) void choose(files,'single');
          else setError(current?'请选择与当前原件配套的 HTML 摘录单。':
            '重开需要「下载摘录单」生成的 HTML。只有原件时，点「制作摘录单」开始摘录。');
        }}/>
      {!first&&!pending&&<button type="button" className={styles.pickFiles+' '+styles.reopen}
        onClick={()=>archive.current?.click()} disabled={!!progress} aria-label="重开摘录单"
        title={current?'选择「下载摘录单」生成的 HTML':'选择「下载摘录单」生成的 HTML，可同时选原件'}>
        <FolderOpen size={20}/><span>重开摘录单{!current&&<small>HTML 和原件</small>}</span>
      </button>}
    </>}
    {!singleOnly&&!pending&&<>
    <input ref={input} type="file" multiple={!first} accept=".pdf,application/pdf" hidden
      aria-label="本机对读 PDF 文件" data-local-pdf
      onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void choose(files);}}/>
    <button type="button" className={styles.pickFiles} title={limitsText} onClick={()=>input.current?.click()}
      disabled={!!progress} aria-label={first?'选择第二份 PDF':current?'更换 PDF':'对读两份 PDF'}>
      <Files size={20}/><span>{first?'选择第二份 PDF':current?'更换 PDF':'对读两份 PDF'}
        {!current&&<small>本机读取，不上传</small>}</span>
    </button>
    </>}
    {children}
    {(progress||first||pending||error)&&<div className={styles.load} role={error?'alert':'status'}>
      {progress&&<LoaderCircle className="zz-spin" size={17}/>}
      <span>{error||progress||(pending?'请选择原件「'+pending.filename+'」，核对 '+pending.entries.length+' 段摘录。':'已选 '+first!.name)}
        {first&&!error&&<small>{limitsText}</small>}</span>
      <button type="button" onClick={cancel}><X size={16}/>{error?'关闭':'取消'}</button>
    </div>}
  </div>;
}

function Citation({pair,index,review,onRead}:{pair:Pair;index:0|1;review:Review;onRead:()=>void}) {
  const quote=index?pair.b:pair.a;
  const source=review.sources[index];
  const code=index?'B':'A';
  return <article className={styles.sheet} data-source={code}>
    <header>
      <b>{code}</b>
      <span>{source.file.name}</span>
      <button type="button" aria-label={'查看 '+code+' 第 '+quote.page+' 页原文'} onClick={onRead}>
        <BookOpen size={16}/>第 {quote.page} 页
      </button>
    </header>
    <blockquote>
      {quoteParts(quote).map((part,i)=>part.marked?<mark key={i}>{part.text}</mark>:part.text)}
    </blockquote>
  </article>;
}

function Contents({review,toggle,activate,open,selectAll}:{
  review:Review;toggle:(i:number)=>void;activate:(i:number)=>void;open:boolean;selectAll:()=>void;
}) {
  const all=review.pairs.every(p=>p.selected);
  return <aside className={styles.contents} data-open={open} id="local-pdf-candidates" aria-label="对照目录">
    <header><strong>对照目录 · {review.pairs.length}</strong>
      <button type="button" onClick={selectAll}>{all?'取消全选':'全选'}</button>
    </header>
    <ol>{review.pairs.map((p,i)=><li key={i} data-active={review.active===i}>
      <label><input type="checkbox" checked={p.selected} onChange={()=>toggle(i)} aria-label={'将第 '+(i+1)+' 组加入报告'}/></label>
      <button type="button" onClick={()=>activate(i)} aria-current={review.active===i?'true':undefined}>
        <span><b data-number={p.kind==='数字不同'}>{p.kind}</b>A {p.a.page} · B {p.b.page} 页
          {(p.note.trim()||p.verdict!=='待复核')&&<PencilLine size={14} aria-label="有批注或复核意见"/>}
        </span>
        <strong>{p.a.text}</strong>
      </button>
    </li>)}</ol>
  </aside>;
}

export function LocalReview({review,onReview}:{review:Desk;onReview:Change}) {
  const [busy,setBusy]=useState(false);
  const [edition,setEdition]=useState(0);
  if ('source' in review) {
    const example=Object.values(examples).find(doc=>review.source.hash===doc.hash);
    return <ExcerptDesk key={edition} sheet={review} busy={busy} onChange={onReview}>
      {example&&<a className={styles.original} href={examplePath(example.name)} download={example.name}>下载示例原件</a>}
      <LocalPicker current={review} onReview={next=>{setEdition(i=>i+1);onReview(next);}} onBusy={setBusy} singleOnly/>
    </ExcerptDesk>;
  }
  return <PDFReview review={review} onReview={onReview}/>;
}

function PDFReview({review,onReview}:{review:Review;onReview:Change}) {
  const [modal,setModal]=useState<0|1|'match'|null>(null);
  const [busy,setBusy]=useState(false);
  const [restoring,setRestoring]=useState(false);
  const [issue,setIssue]=useState('');
  const importFile=useRef<HTMLInputElement>(null);
  const pending=useRef<File|null>(null);
  const desk=useRef<HTMLElement>(null);
  useEffect(()=>{
    if (window.innerHeight<550) desk.current?.scrollIntoView({block:'start'});
    return ()=>{pending.current=null;};
  },[]);
  const [open,setOpen]=useState(false);
  const [notice,setNotice]=useState('');
  const {active,pairs,sources}=review;
  const selected=pairs.filter(p=>p.selected);
  const pair=pairs[active];
  const blanks=sources.map(s=>s.pages.filter(p=>!p.trim()).length);
  const numberCount=pairs.filter(p=>p.kind==='数字不同').length;

  async function importReview(file:File) {
    setNotice('');
    setIssue('');
    if(file.size>pdfLimits.manifestBytes) {setIssue('清单超过 2 MiB，请选择导出的 JSON 复核清单。');return;}
    pending.current=file;
    setRestoring(true);
    try {
      const raw=await file.text();
      if (pending.current!==file) return;
      const next=restoreReview(review,raw);
      if(reviewDirty(review)&&!confirm('载入清单将替换本页尚未导出的批注和选择。继续吗？')) return;
      onReview(next);
      setOpen(false);
      setNotice('已与两份原始 PDF 逐段核对，载入 '+next.pairs.filter(p=>p.selected).length+' 组。');
    } catch(error) {
      if (pending.current===file) setIssue((error as Error).message);
    } finally {
      if (pending.current===file) {
        pending.current=null;
        setRestoring(false);
      }
    }
  }
  function update(next:Partial<Review>) {
    setNotice('');
    setIssue('');
    onReview({...review,...next,edited:true});
  }
  function changePair(index:number,changes:Partial<Pair>) {
    update({pairs:pairs.map((p,i)=>index===i?{...p,...changes}:p)});
  }
  function toggle(index:number) {
    changePair(index,{selected:!pairs[index].selected});
  }
  function activate(index:number) {
    setOpen(false);
    onReview({...review,active:index});
  }
  function add(left:Passage,right:Passage) {
    const index=pairs.findIndex(p=>p.a.page===left.page&&p.a.start===left.start&&p.b.page===right.page&&p.b.start===right.start);
    const next=index<0?[...pairs,manualPair(left,right)]:pairs.map((p,i)=>i===index?{...p,selected:true}:p);
    update({pairs:next,active:index<0?next.length-1:index});
    setModal(null);
    setOpen(false);
  }
  function deliver(kind:'json'|'html') {
    if (!selected.length) return;
    setIssue('');
    const record=reviewManifest(review);
    const name=record.title.slice(0,64);
    if(kind==='json') downloadText(name+'-复核清单.json',JSON.stringify(record),'application/json;charset=utf-8');
    else downloadText(name+'.html',reportHTML(record),'text/html;charset=utf-8');
    const delivered=afterDelivery(review);
    onReview(delivered);
    setNotice('已请求下载 '+selected.length+' 组。'+(reviewDirty(delivered)?'还有未勾选的批注或手动配对。':''));
  }
  function exit() {
    if (!reviewDirty(review)||confirm('退出会清空本次对读。还有未带走的内容，继续吗？')) onReview(null);
  }

  return <section ref={desk} spellCheck={false} className={styles.desk} aria-label="本机 PDF 对读">
    <div className={styles.travel} inert={restoring}>
      <button type="button" onClick={exit} disabled={busy}><ArrowLeft size={18}/>退出对读</button>
      <input type="file" ref={importFile} hidden data-local-manifest accept=".json,application/json" aria-label="选择复核清单"
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file) void importReview(file);}}/>
      <button type="button" disabled={busy} onClick={()=>importFile.current?.click()} title="载入与这两份 PDF 对应的 JSON 复核清单">
        <FileUp size={17}/>载入清单
      </button>
      <LocalPicker current={review} onReview={next=>{onReview(next);setOpen(false);setNotice('');setIssue('');}} onBusy={setBusy}/>
    </div>
    {restoring&&<p role="status">正在逐段核对原文…</p>}
    {issue&&<p className={styles.caution} role="alert">{issue}</p>}
    <div inert={busy||restoring}>
      <header className={styles.heading}>
        <label><input aria-label="对读报告标题" autoComplete="off" maxLength={120} value={review.title}
          placeholder="资料对读报告" onChange={e=>update({title:e.target.value})}/><PencilLine size={18}/></label>
        <div>
          <button className="zz-btn" type="button" onClick={()=>deliver('json')} disabled={!selected.length}
            title="下载标有物理页和原文位置的 JSON"><FileJson size={17}/>复核清单</button>
          <button className="zz-btn is-primary" type="button" onClick={()=>deliver('html')} disabled={!selected.length}
            title="下载可打印的 HTML 报告"><Download size={17}/>下载报告{selected.length?' · '+selected.length:''}</button>
        </div>
      </header>
      {notice&&<p className={styles.notice} role="status"><Check size={18}/>{notice}</p>}
      <section className={styles.context}>
        <p><ShieldCheck size={17}/>本机文字匹配{numberCount>0?' · '+numberCount+' 组数字不同':''}</p>
        <details>
          <summary>文件信息 · {sources[0].pages.length} / {sources[1].pages.length} 页</summary>
          {sources.map((s,i)=><div key={s.hash}>
            <strong>{i?'B':'A'} · {s.file.name}</strong>
            <span>{s.pages.length} 页 · {s.file.size} 字节</span>
            <code>SHA-256　{s.hash}</code>
          </div>)}
          <small>文件只留在本机。按物理页自动列出至多 {pdfLimits.matches} 组，可手动补到 {pdfLimits.reviewItems} 组。
            复核时，选同两份 PDF，再载入导出的 JSON 清单。</small>
        </details>
      </section>
      {blanks.some(n=>n>0)&&<p className={styles.caution} role="status">
        {blanks.map((n,i)=>n?(i?'B':'A')+' 有 '+n+' 页无文字层':'').filter(Boolean).join('，')}。扫描内容请先在本地做 OCR 文字识别。
      </p>}
      {pair?<div className={styles.layout}>
        <Contents review={review} open={open} toggle={toggle} activate={activate} selectAll={()=>{
          const value=selected.length!==pairs.length;
          update({pairs:pairs.map(p=>({...p,selected:value}))});
        }}/>
        <section className={styles.reading} aria-label="当前原文对照">
          <div className={styles.controls}>
            <button type="button" aria-controls="local-pdf-candidates" aria-expanded={open}
              onClick={()=>setOpen(!open)}><ListChecks size={17}/>{open?'收起':'目录'}</button>
            <div>
              <button type="button" aria-label="上一组" disabled={!active} onClick={()=>activate(active-1)}><ChevronLeft/></button>
              <span aria-live="polite">{active+1} / {pairs.length}</span>
              <button type="button" aria-label="下一组" disabled={active+1===pairs.length} onClick={()=>activate(active+1)}><ChevronRight/></button>
            </div>
            <button type="button" disabled={pairs.length>=pdfLimits.reviewItems} onClick={()=>setModal('match')}>
              <Plus size={17}/>{pairs.length>=pdfLimits.reviewItems?'已达 100 组':'手动配对'}
            </button>
          </div>
          <div className={styles.openBook}>
            <div className={styles.pairHead}>
              <h3>{pair.kind}</h3>
              <label><input type="checkbox" checked={pair.selected} onChange={()=>toggle(active)}/>纳入报告</label>
            </div>
            <div className={styles.leaves}>
              <Citation pair={pair} index={0} review={review} onRead={()=>setModal(0)}/>
              <Citation pair={pair} index={1} review={review} onRead={()=>setModal(1)}/>
            </div>
            <div className={styles.annotations}>
              <div>
                <label htmlFor="pair-remark">我的批注</label>
                <select value={pair.verdict} aria-label="复核意见"
                  onChange={e=>changePair(active,{verdict:e.target.value,unsaved:true})}>
                  {verdicts.map(text=><option key={text}>{text}</option>)}
                </select>
              </div>
              <textarea id="pair-remark" rows={2} autoComplete="off" maxLength={3000} value={pair.note}
                placeholder="记录统计口径、样本范围和你的判断…" onChange={e=>changePair(active,{note:e.target.value,unsaved:true})}/>
              {!pair.selected&&pair.unsaved&&<small>本组未勾选，批注只留在本页。</small>}
            </div>
          </div>
          <p className={styles.footnote}>{selected.length?'点击页码查看原文，数字与措辞请结合上下文核对。':'请勾选至少一组再下载。'}</p>
        </section>
      </div>:<div className={styles.noMatch}>
        <BookOpen size={32}/>
        <h3>没有找到足够相近的段落</h3>
        <p>可以分别搜索两份材料，自己选出相关原文。</p>
        <button type="button" className="zz-btn is-primary" onClick={()=>setModal('match')}><Plus size={17}/>手动配对</button>
      </div>}
    </div>
    {modal==='match'&&<MatchDialog sources={sources} onClose={()=>setModal(null)} onAdd={add}/>}
    {(modal===0||modal===1)&&<OriginalPage source={sources[modal]} quote={modal?pair.b:pair.a} onClose={()=>setModal(null)}/>}
  </section>;
}
