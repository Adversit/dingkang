import {useEffect,useRef,useState} from 'react';
import {Check,ClipboardCopy,FileCheck2,X} from 'lucide-react';
import {acceptResponse,reviewPrompt,type Advice} from '../lib/brief-exchange';
import {limits,type Review} from '../lib/meeting';
import styles from './engineering.module.css';

type Props={doc:Review;onClose:()=>void;onApply:(advice:Advice[])=>void};

export default function BriefAdviser({doc,onClose,onApply}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const field=useRef<HTMLTextAreaElement>(null);
  const [request,setRequest]=useState<Awaited<ReturnType<typeof reviewPrompt>>>();
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [raw,setRaw]=useState('');
  const [suggestions,setSuggestions]=useState<Advice[]>([]);
  const [checked,setChecked]=useState<number[]>([]);
  useEffect(()=>{
    const element=dialog.current!;
    element.showModal();
    let active=true;
    reviewPrompt(doc).then(next=>{if(active)setRequest(next);})
      .catch(failure=>{if(active)setError(failure.message);});
    return ()=>{active=false;element.close();};
  },[doc]);

  function close() {
    if(!raw.trim()||confirm('关闭会清空粘贴的回复。确定关闭吗？')) onClose();
  }
  async function copy() {
    if(!request) return;
    try {
      await navigator.clipboard.writeText(request.prompt);
      setStatus('已复制。请自行决定是否粘贴到自己的 ChatGPT。');
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus('复核稿已选中。请用系统复制功能，或直接在工程包中补充。');
    }
  }
  function check() {
    if (!request) return;
    try {
      setSuggestions(acceptResponse(raw,doc,request.key));
      setError('');
      setChecked([]);
    } catch(failure) {
      setError((failure as Error).message);
    }
  }
  function add() {
    const selected=suggestions.filter((_,i)=>checked.includes(i));
    const full=doc.stories.find(s=>s.row.notes.length+selected.filter(a=>a.id===s.row.id).length>limits.notes);
    if(full) {setError(full.row.id+' 最多保留 8 条建议，请减少选择。');return;}
    onApply(selected);
  }

  return <dialog ref={dialog} className={styles.dialog} aria-label="请 AI 复核"
    onCancel={e=>{e.preventDefault();close();}}>
    <header><h2>请 AI 复核</h2><button type="button" onClick={close} aria-label="关闭复核"><X/></button></header>
    <section>
      <p>站点不会发送内容。以下含 {doc.rows.length} 段已选原文，请先核对敏感信息。需要外部建议时，再自行复制给自己的 ChatGPT。</p>
      <label>给 ChatGPT 的复核稿
        <textarea ref={field} value={request?.prompt??''} readOnly rows={5} spellCheck={false} onFocus={e=>e.currentTarget.select()}/>
      </label>
      <div className={styles.copy}>
        <button type="button" className="sk-btn" disabled={!request} onClick={()=>void copy()}><ClipboardCopy size={16}/>复制复核稿</button>
        <span role="status">{status}</span>
      </div>
      <label>粘贴返回的 JSON
        <textarea autoComplete="off" spellCheck={false} value={raw} rows={4} placeholder="只粘贴回复里的 JSON 对象"
          onChange={e=>{setRaw(e.target.value);setSuggestions([]);setChecked([]);setError('');}}/>
      </label>
      {error&&<p role="alert" className={styles.error}>{error}</p>}
      {!!suggestions.length&&<div className={styles.suggestions}>
        <strong>已核对 {suggestions.length} 条引文。请选择要带入的建议</strong>
        {suggestions.map((suggestion,i)=><label key={i}>
          <input type="checkbox" checked={checked.includes(i)} aria-label={'采纳第 '+(i+1)+' 条建议'}
            onChange={e=>setChecked(e.target.checked?[...checked,i]:checked.filter(k=>k!==i))}/>
          <span><strong>{suggestion.kind} · {suggestion.id}</strong>
            <small>{doc.stories.find(s=>s.row.id===suggestion.id)?.row.quote}</small>
            {suggestion.text}
          </span>
        </label>)}
      </div>}
    </section>
    <footer>
      <button type="button" className="sk-btn" onClick={close}>返回</button>
      {suggestions.length?<button type="button" disabled={!checked.length} className="sk-btn is-primary" onClick={add}>
        <Check size={17}/>带入 {checked.length} 条建议</button>:
        <button type="button" disabled={!raw.trim()||!request} className="sk-btn is-primary" onClick={check}>
          <FileCheck2 size={17}/>核对回复</button>}
    </footer>
  </dialog>;
}
