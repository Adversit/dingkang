import {useState} from 'react';
import {BookOpen, Copy, Download, FileText, PenLine, Quote} from 'lucide-react';
import type {Evidence, ResearchState, SourceFile} from '../lib/domain';
import {citeEvidence, comparisonRows, doiLinks, locationOf, originalNote, pastedSource, sourceLine} from '../lib/citation';
import {renderReport} from '@/components/tool-report';
import {useToolExport} from '@/components/tool-draft';
import {LocalPicker, LocalReview} from './local-review';
import type {Desk} from '../lib/local-excerpts';

type SpreadProps = {
  state: ResearchState;
  files: SourceFile[];
  demo: boolean;
  onRead: (item: Evidence, edit: boolean) => void;
  onAnnotate: (item: Evidence, text: string) => void;
  onCopy: (item: Evidence) => void;
  onDelivered: (entries:Evidence[])=>void;
  paste: {title:string;quote:string};
  onEditPaste: (value:SpreadProps['paste'])=>void;
  onPaste: ()=>Evidence | undefined;
  onStart: () => void;
  review:Desk|null;
  onReview:(next:Desk|null)=>void;
};

export function EvidenceSpread({state, files, demo, onRead, onAnnotate, onCopy,
  onDelivered, paste, onPaste, onEditPaste, onStart, review, onReview}: SpreadProps) {
  const {papers} = state;
  const [showExamples,setShowExamples]=useState(false);
  const evidence=comparisonRows(state.evidence,papers,demo,showExamples);
  const canSwitch=demo && evidence.length<state.evidence.length;
  const [left, setLeft] = useState(evidence[0]?.id);
  const [right, setRight] = useState(evidence[1]?.id);
  const a = evidence.find(row => row.id === left) || evidence[0];
  const b = evidence.find(row => row.id === right && row !== a) || evidence.find(row=>row !== a);
  const pair = [a,b].filter(row=>row !== undefined);
  const findPaper = (ev:Evidence) => papers.find(p=>p.id === ev.paperId);
  const originals = demo && pair.every(ev=>originalNote(findPaper(ev)));
  const text = pair.map(ev=>citeEvidence(ev,findPaper(ev),files,demo)).join('\n\n---\n\n');
  const {download,report,message} = useToolExport('知证对照报告.md', text, false, ()=>onDelivered(pair));
  function compareReport() {
    const pages = pair.filter(ev=>ev.fileId && locationOf(ev,findPaper(ev),files).readable);
    report(renderReport({
      design:'evidence', label:'知证 · 只读对照报告', title:demo ? '证据对照' : state.title,
      context:originals ? '知证原创设计说明 · v1.0' :
        demo ? '手动粘贴的摘录，请核对原始出处。' : state.topic,
      facts:[pair.length+' 条摘录',pages.length+' 条可定位至 PDF',
        pair.filter(ev=>ev.note.trim()).length+' 条附批注'],
      rows:pair.map(ev=>{
        const paper=findPaper(ev);
        const stamp = pages.includes(ev) ? '\n原件 SHA-256　'+ev.fileHash : '';
        return {
          heading:ev.section || '文献摘录', body:ev.quote,
          reference:sourceLine(ev,paper,files)+stamp, links:doiLinks(paper),
          note:ev.note && '批注　'+ev.note,
        };
      }),
    }));
  }

  if (review) return <LocalReview review={review} onReview={onReview}/>;

  if (!a) return <section className="zz-empty-stage">
    <Quote size={34}/><h2>先摘录一段原文</h2>
    <LocalPicker onReview={onReview}/>
    <button className="zz-btn is-primary" onClick={onStart}>{papers.length ? '打开精读' : '添加文献'}</button>
  </section>;

  return <section className="zz-spread" aria-label="证据对照">
    <LocalPicker onReview={onReview} study={demo}>
    {demo && <details className="zz-paste">
      <summary>粘贴摘录</summary>
      <form onSubmit={event=>{
        event.preventDefault();
        const entry=onPaste();
        if (entry) { setShowExamples(false); setRight(a.id); setLeft(entry.id); }
      }}>
        <label>出处或文献名<input value={paste.title} required maxLength={1000}
          placeholder="如书名、作者、章节与页码" onChange={e=>onEditPaste({...paste,title:e.target.value})}/></label>
        <label>摘录原文<textarea rows={3} value={paste.quote} required maxLength={30000}
          onChange={e=>onEditPaste({...paste,quote:e.target.value})}/></label>
        <p>{originals?'示例与个人摘录分别生成报告。':'当前有 '+evidence.length+' 段，最新摘录排在前面。'}离开前请下载报告。</p>
        <button className="zz-btn is-primary" disabled={!paste.title.trim() || !paste.quote.trim()}>加入对照</button>
      </form>
    </details>}
    </LocalPicker>
    <header>
      <h2>{originals ? '示例 · '+state.title : pair.length>1 ? '对照两段原文' : '核对原文'}</h2>
      {canSwitch && <button type="button" className="zz-btn" onClick={()=>setShowExamples(!showExamples)}>
        {originals?'我的摘录':'示例对照'}
      </button>}
      <span role="status">{message}</span>
      <button type="button" className="zz-btn" onClick={download} aria-label="摘录文本" title="下载 Markdown 原文、出处和批注">
        <Download size={17}/>摘录文本 <small>MD</small>
      </button>
      <button type="button" className="zz-btn" onClick={compareReport} aria-label="只读报告" title="下载供阅读和打印的 HTML 对照报告">
        <FileText size={17}/>只读报告 <small>HTML</small>
      </button>
    </header>
    {demo && !originals && pair.length===1 && <p className="zz-add-another">已收录第一段。再粘贴一段即可并排对读。</p>}
    <div className="zz-sheets">
      {pair.map((ev,i)=>{
        const paper = findPaper(ev);
        const {readable} = locationOf(ev,paper,files);
        const at = ev.selector ? ev.quote.indexOf(ev.selector) : -1;
        return <article key={ev.id}>
          <div className="zz-reference">
            <Quote size={26} aria-hidden/>
            {evidence.length>2 ? <select value={ev.id} aria-label={'选择第'+(i+1)+'段证据'}
              onChange={e=>(i ? setRight : setLeft)(e.target.value)}>
              {evidence.map((item,j)=><option key={item.id} disabled={item===pair[1-i]} value={item.id}>
                {j+1}. {findPaper(item)?.title} · {item.quote.slice(0,35)}
              </option>)}
            </select> : <strong>{ev.section || paper?.title || '原文摘录'}</strong>}
          </div>
          <blockquote>{at<0 ? ev.quote :
            <>{ev.quote.slice(0,at)}<mark>{ev.selector}</mark>{ev.quote.slice(at+ev.selector.length)}</>}
          </blockquote>
          <p className="zz-location">{sourceLine(ev, paper, files)}</p>
          <div className="zz-margin">
            {demo ? <label>我的批注<textarea aria-label={'第'+(i+1)+'段批注'} value={ev.note}
              rows={2} maxLength={2000} placeholder="写下自己的判断…" onChange={e=>onAnnotate(ev,e.target.value)}/></label>
              : <><h3>我的批注</h3><p>{ev.note || '还没有批注'}</p>
                <button className="zz-btn is-small" disabled={!paper} onClick={()=>onRead(ev,true)}><PenLine size={16}/>编辑</button></>}
          </div>
          <footer>
            <button className="zz-btn" disabled={!readable} onClick={()=>onRead(ev,false)}>
              <BookOpen size={17}/>{!readable ? '出处待核对' : ev.fileId ? '查看原页' :
                paper?.source===pastedSource ? '打开精读' : '查看摘要'}
            </button>
            <button className="zz-btn" onClick={()=>onCopy(ev)}><Copy size={17}/>复制引用</button>
          </footer>
        </article>;
      })}
    </div>
  </section>;
}
