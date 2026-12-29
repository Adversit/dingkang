import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Download, FileText,
  Highlighter, ListChecks, PencilLine, Search, Trash2} from 'lucide-react';
import {downloadText} from '@/components/tool-draft';
import {renderReport} from '@/components/tool-report';
import {editExcerpts, excerptArchive, excerptDocument, excerptLimit, excerptMarkdown, marked, matchingIds, positionLabel, readingExample, readingSections, selection, sourceQuote,
  type Excerpts, type TextSource} from '../lib/local-excerpts';
import {readingGuide} from '../lib/reading-guide';
import {ReadingGuide} from './reading-guide';
import {Dialog, OriginalPage} from './local-reader';
import styles from './local-review.module.css';

function TextOriginal({source,index,onClose}:{source:TextSource;index:number;onClose:()=>void}) {
  const p=source.passages[index];
  const selected=useRef<HTMLElement>(null);
  useEffect(()=>{selected.current?.scrollIntoView({block:'center'});},[]);
  return <Dialog title={'核对原文 · '+positionLabel(p)} onClose={onClose}>
    <div className={styles.viewMenu}><span>{source.file.name}</span></div>
    <div className={styles.fullPage}>
      {source.body.slice(0,p.start)}<mark ref={selected}>{source.body.slice(p.start,p.end)}</mark>{source.body.slice(p.end)}
    </div>
    <small>按文件原始行号定位。空行也计入行数。</small>
  </Dialog>;
}

type Props = {
  sheet:Excerpts;
  busy:boolean;
  onChange:(next:Excerpts|null)=>void;
  children:ReactNode;
};

const step=8;
export function ExcerptDesk({sheet,busy,onChange,children}:Props) {
  const {source,notes}=sheet;
  const ids=Array.from(notes.keys()).sort((a,b)=>a-b);
  const [query,setQuery]=useState('');
  const sample=source.hash===readingExample.hash;
  const guide=useMemo(()=>readingGuide(source),[source]);
  const guideHeading=useRef<HTMLHeadingElement>(null);
  const sections=useMemo(()=>readingSections(source),[source]);
  const [section,setSection]=useState(-1);
  const [numbers,setNumbers]=useState(false);
  const [first,setFirst]=useState(()=>Math.floor((ids[0]??0)/step)*step);
  const [selected,setSelected]=useState(()=>ids.length>0);
  const [original,setOriginal]=useState<number|null>(null);
  const [notice,setNotice]=useState(()=>ids.length?'已定位 '+ids.length+' 段摘录。点'+(source.kind==='pdf'?'页码':'行号')+'可核对原文。':'');
  const search=useRef<HTMLInputElement>(null);
  const clippings=useRef<HTMLElement>(null);
  const announcement=useRef<HTMLParagraphElement>(null);
  const copy=useRef<Excerpts|null>(null);
  useEffect(()=>{
    if (document.activeElement?.getAttribute('role')!=='tab') {
      const target=announcement.current||guideHeading.current||search.current;
      target?.focus({preventScroll:true});
      if (target===guideHeading.current&&window.innerHeight<620) {
        target?.closest('section')?.scrollIntoView({block:'start'});
      }
    }
    return ()=>{copy.current=null;};
  },[source]);
  const matches=useMemo(()=>matchingIds(source,query,numbers),[source,query,numbers]);
  const results=useMemo(()=>{
    const range=sections[section];
    return range?matches.filter(index=>index>=range.start && index<range.end):matches;
  },[matches,sections,section]);
  const limit=notes.size>=excerptLimit;
  const emptyPages=source.kind==='pdf'?source.pages.filter(p=>!p.trim()).length:0;
  const count=source.kind==='pdf'?source.pages.length+' 页':source.lines+' 行';

  function update(next:Excerpts) {
    copy.current=null;
    setNotice('');
    onChange(next);
  }
  function toggle(index:number) {
    const current=notes.get(index);
    if (current?.trim()&&!confirm('移除这段原文和批注吗？')) return;
    update(selection(sheet,index,current===undefined?'':null));
  }
  function annotate(index:number) {
    if (!notes.has(index)) update(selection(sheet,index,''));
    setSelected(true);
    requestAnimationFrame(()=>{
      clippings.current?.querySelector<HTMLTextAreaElement>('textarea[data-passage="'+index+'"]')?.focus();
    });
  }
  function delivered(text:string) {
    copy.current=null;
    setNotice(text);
    onChange({...sheet,edited:false});
  }
  async function copyText() {
    copy.current=sheet;
    try {
      await navigator.clipboard.writeText(excerptDocument(sheet).plain);
      if (copy.current===sheet) delivered('已复制 '+notes.size+' 段原文、出处和批注');
    } catch {
      if (copy.current===sheet) setNotice('无法使用剪贴板，请下载摘录单。');
    }
  }
  const fileTitle=(sheet.title.trim()||'资料摘录').slice(0,64);
  function saveMarkdown() {
    downloadText(fileTitle+'.md',excerptMarkdown(sheet));
    delivered('已请求下载 '+notes.size+' 段 Markdown 笔记。需要继续批注时，请另存 HTML 摘录单。');
  }
  async function save() {
    copy.current=sheet;
    try {
      const html=await excerptArchive(sheet,renderReport);
      if (copy.current!==sheet) return;
      downloadText(fileTitle+'.html',html,'text/html;charset=utf-8');
      delivered('已请求下载 '+notes.size+' 段。可离线打印，或用「重开摘录单」配合原件继续批注。');
    } catch {
      if (copy.current===sheet) setNotice('生成摘录单失败。草稿仍在，请重试或复制引用。');
    }
  }
  function exit() {
    if (!sheet.edited||confirm('还有摘录或批注只留在本页，确定退出吗？')) onChange(null);
  }
  function changePage(offset:number) {
    setFirst(offset);
    search.current?.focus({preventScroll:true});
    search.current?.scrollIntoView({block:'center'});
  }
  const close=()=>setOriginal(null);
  return <section className={styles.desk+' '+styles.excerpts} aria-label="本机单份摘录" data-sample={sample} spellCheck={false}>
    <div className={styles.travel}>
      <button type="button" onClick={exit} disabled={busy}><ArrowLeft size={17}/>退出摘录</button>
      {children}
    </div>
    <div inert={busy}>
      <header className={styles.heading}>
        <label><input aria-label="摘录单标题" autoComplete="off" maxLength={120}
          placeholder="资料摘录" value={sheet.title}
          onChange={e=>update(editExcerpts(sheet,{title:e.target.value}))}/>
          <PencilLine size={18}/></label>
        <div>
          <button className="zz-btn" type="button" onClick={copyText} disabled={!notes.size}><Copy size={16}/>复制引用</button>
          <button className="zz-btn" type="button" onClick={saveMarkdown} disabled={!notes.size} title="下载 Markdown 笔记"><FileText size={16}/>下载 MD</button>
          <button className="zz-btn is-primary" type="button" onClick={save} disabled={!notes.size}><Download size={17}/>下载摘录单</button>
        </div>
      </header>
      <div className={styles.fileInfo}>
        <FileText size={18}/><strong title={source.file.name}>{sample?readingExample.label:source.file.name}</strong>
        <span>{count} · 本机读取</span>
      </div>
      {emptyPages>0&&<p className={styles.caution} role="status">有 {emptyPages} 页无文字层。扫描内容请先在本地做 OCR 文字识别。</p>}
      {notice&&<p role="status" ref={announcement} tabIndex={-1} className={styles.notice}>{notice}</p>}
      {guide.length>0&&<ReadingGuide sheet={sheet} heading={guideHeading} picks={guide}
        onOpen={setOriginal} onEdit={annotate} onChange={update}/>}
      <div className={styles.sheetTabs}>
        <button type="button" aria-pressed={!selected} onClick={()=>setSelected(false)}><BookOpen size={17}/>原文</button>
        <button type="button" aria-pressed={selected} onClick={()=>setSelected(true)}><ListChecks size={17}/>已选 {ids.length}</button>
      </div>
      <div className={styles.binder} data-selected={selected}>
        <section className={styles.material} aria-label="资料原文">
          {sections.length>1&&<label className={styles.directory}>
            <BookOpen size={17}/>原文目录
            <select aria-label="原文目录" value={section} onChange={e=>{setFirst(0);setSection(Number(e.target.value));}}>
              <option value={-1}>全部原文</option>
              {sections.map((part,i)=><option value={i} key={part.start}>{part.label} · {part.end-part.start} 段</option>)}
            </select>
          </label>}
          <div className={styles.searchLine}>
            <label><Search size={18}/><input type="search" ref={search} aria-label="查找原文" maxLength={120}
              placeholder="查关键词或数值" value={query} autoComplete="off"
              onKeyDown={e=>{if(e.key==='Escape'&&query){e.preventDefault();e.stopPropagation();setQuery('');setFirst(0);}}}
              onChange={e=>{setQuery(e.target.value);setFirst(0);}}/></label>
            <button type="button" aria-pressed={numbers} onClick={()=>{setNumbers(!numbers);setFirst(0);}}>
              {numbers&&<Check size={16}/>}含数字</button>
          </div>
          <div className={styles.browse}>
            <span role="status">{results.length?first+1+'–'+Math.min(first+step,results.length)+' / '+results.length+' 段':'未找到匹配原文'}</span>
            {results.length>step&&<>
              <button type="button" aria-label="上一组原文" disabled={!first} onClick={()=>changePage(first-step)}><ChevronLeft size={18}/></button>
              <button type="button" aria-label="下一组原文" disabled={first+step>=results.length} onClick={()=>changePage(first+step)}><ChevronRight size={18}/></button>
            </>}
          </div>
          {limit&&<p className={styles.caution} role="status">已选 100 段。移除一段后可继续添加。</p>}
          <ol className={styles.passages}>
            {results.slice(first,first+step).map(index=>{
              const p=source.passages[index], chosen=notes.has(index);
              return <li key={index} data-picked={chosen}>
                <div className={styles.passageTools}>
                  <button type="button" aria-label={'查看'+positionLabel(p)+'原文'} onClick={()=>setOriginal(index)}>
                    {positionLabel(p)}<BookOpen size={14}/></button>
                  <button type="button" aria-label={'批注第 '+(index+1)+' 段'} onClick={()=>annotate(index)} disabled={limit&&!chosen}>
                    <PencilLine size={15}/>{notes.get(index)?'看批注':'写批注'}
                  </button>
                </div>
                <label>
                  <input type="checkbox" checked={chosen} disabled={limit&&!chosen} onChange={()=>toggle(index)}
                    aria-label={'摘录第 '+(index+1)+' 段，'+positionLabel(p)+'，'+p.text.slice(0,50)}/>
                  <span>{marked(p.text,query).map((part,i)=>part.match?<mark key={i}>{part.text}</mark>:part.text)}</span>
                </label>
              </li>;
            })}
          </ol>
          {!results.length&&<button className="zz-btn" type="button" onClick={()=>{
            setQuery('');setNumbers(false);setSection(-1);setFirst(0);search.current?.focus();
          }}>查看全部原文</button>}
        </section>
        <aside className={styles.clippings} aria-label="已选摘录" ref={clippings}>
          <header><Highlighter size={19}/><h3>我的摘录</h3><span aria-live="polite">已选 {ids.length} 段</span></header>
          {!ids.length?<div className={styles.hint}>
            <svg aria-hidden="true" width="120" height="90" viewBox="0 0 120 90" fill="none" strokeWidth="1.6" strokeLinejoin="round">
              <g transform="rotate(-10 53 44)" stroke="#ac8053">
                <rect x="22" y="12" width="60" height="65" rx="2" fill="#f5e5be"/>
                <path d="M30 23h28m-28 9h18m-18 8h30m-30 8h14"/>
              </g>
              <g transform="rotate(7 71 48)" stroke="#286256">
                <rect x="39" y="12" width="57" height="66" rx="2" fill="#fffdf5"/>
                <path d="M48 24h28m-28 9h37m-37 9h18m-18 10h34m-34 9h23"/>
                <path d="M47 42h19" stroke="#dbb35d" strokeWidth="7" opacity=".7"/>
                <path d="M80 24V9a4 4 0 0 1 8 0v15a2 2 0 0 1-4 0V12"/>
              </g>
            </svg>
            <p>勾选原文，写下批注</p><small>导出时会附上文件名、{source.kind==='pdf'?'页码':'行号'}和文件指纹。</small>
            <button type="button" className={styles.returnToText} onClick={()=>setSelected(false)}>去选原文</button>
          </div>:<ol>
            {ids.map((index,i)=>{
              const p=source.passages[index];
              return <li key={index}>
                <div>
                  <b>{String(i+1).padStart(2,'0')}</b>
                  <button type="button" onClick={()=>setOriginal(index)}><BookOpen size={16}/>{positionLabel(p)}</button>
                  <button type="button" aria-label={'移除第 '+(i+1)+' 条摘录'} onClick={()=>toggle(index)}><Trash2 size={17}/></button>
                </div>
                <blockquote>{sourceQuote(source,index)}</blockquote>
                <textarea data-passage={index} value={notes.get(index)} aria-label={'第 '+(i+1)+' 条摘录批注'} rows={2}
                  placeholder="写批注…" maxLength={3000} autoComplete="off"
                  onChange={e=>update(selection(sheet,index,e.target.value))}/>
              </li>;
            })}
          </ol>}
        </aside>
      </div>
    </div>
    {original!==null&&(source.kind==='pdf'
      ?<OriginalPage source={source} quote={source.passages[original]} onClose={close}/>
      :<TextOriginal source={source} index={original} onClose={close}/>)}
  </section>;
}
