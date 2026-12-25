'use client';

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Download,Expand,Layers,Plus,ScanLine,Trash2,X} from 'lucide-react';
import type {Lens} from '@/lib/astra/instrument';
import {tones} from '@/lib/astra/music-box-score';
import {addStrips,exampleBatch,perPage,serialTag,stripCode,type StripOrder} from '@/lib/astra/music-box-workshop';
import {batchPdf,paintBatch} from '@/lib/astra/music-box-layout';
import styles from './MusicBoxWorkshop.module.css';

type Props={
  lens:Lens; batch:StripOrder[]; update(batch:StripOrder[]):void;
  inspect(target:Lens,tag:string):void; loading:boolean; loadError:string;
  download(pdf:Blob,name:string):void; close():void;
};
const examples=addStrips([],exampleBatch,'').orders;

function Paper({batch,page,expanded}:{batch:StripOrder[];page:number;expanded:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const paper=ref.current!;
    const frame=requestAnimationFrame(()=>{
      try{paintBatch(paper,batch,page,expanded?7:4);setFailed(false);}
      catch{setFailed(true);}
    });
    return ()=>{cancelAnimationFrame(frame);paper.width=paper.height=0;};
  },[batch,page,expanded]);
  return <>
    {failed&&<p>无法显示预览，请关闭多余页面后重试。</p>}
    <canvas ref={ref} hidden={failed} aria-label={batch===examples?'示例纸样':'第 '+(page+1)+' 页拼版预览'}/>
  </>;
}

export default function MusicBoxWorkshop({lens,batch,update,inspect,loading,loadError,download,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const job=useRef<AbortController|null>(null);
  const enlarge=useRef<HTMLButtonElement>(null);
  const [draft,setDraft]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [page,setPage]=useState(0);
  const [undo,setUndo]=useState<StripOrder[]>();
  const [expanded,setExpanded]=useState(false);
  const [working,setWorking]=useState(false);
  const busy=loading||working;
  const pages=Math.ceil(batch.length/perPage);
  const current=batch.slice(page*perPage,(page+1)*perPage);

  useLayoutEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    return ()=>{job.current?.abort();panel.close();};
  },[]);

  function add(text:string){
    setError('');
    try{
      const {orders,repeated}=addStrips(batch,text,location.origin);
      const count=orders.length-batch.length;
      const merged=repeated.length?'合并 '+repeated.length+' 条重复旋律，保留原拍速。':'';
      setMessage(text===exampleBatch?'示例已排好。收新作品前请清空本批。':(count?'已加入 '+count+' 条。':'')+merged);
      setPage(count?Math.floor((orders.length-1)/perPage):Math.floor(orders.findIndex(s=>s.serial===repeated[0])/perPage));
      setDraft('');
      setUndo(undefined);
      update(orders);
      return orders;
    }catch(e){
      setError(e instanceof Error?e.message:'请检查旋律链接。');
    }
  }
  function remove(serial?:number){
    const remaining=serial?batch.filter(o=>o.serial!==serial):[];
    setUndo(batch);
    setError('');
    setMessage(serial?'已移除 '+serialTag(serial)+' 号。':'已清空本批。');
    update(remaining);
    setPage(Math.max(0,Math.min(page,Math.ceil(remaining.length/perPage)-1)));
  }
  async function save(single?:StripOrder){
    const orders=single?[single]:draft.trim()?add(draft):batch;
    if(!orders?.length)return;
    setError('');
    setWorking(true);
    const {signal}=job.current=new AbortController();
    try{
      const pdf=await batchPdf(orders,!!single,signal);
      if(!signal.aborted)download(pdf,single?'纸带重印-'+serialTag(single.serial)+'号.pdf':'工坊拼版-'+orders.length+'条.pdf');
    }catch{
      if(!signal.aborted)setError('无法保存 PDF，请检查下载权限和可用内存后重试。');
    }finally{
      if(!signal.aborted)setWorking(false);
    }
  }
  function zoom(){
    setExpanded(!expanded);
    dialog.current!.scrollTop=0;
    if(expanded)requestAnimationFrame(()=>enlarge.current?.focus());
  }
  function back(){
    if(expanded)zoom();
    else close();
  }

  return <dialog className={styles.workshop} ref={dialog} aria-label="工坊拼版" data-expanded={expanded}
    onCancel={e=>{e.preventDefault();back();}}>
    <header>
      <h2>{expanded?'纸样预览':'工坊拼版'}</h2>
      {expanded?<button onClick={zoom}>返回清单</button>:
        <button className={styles.primary} onClick={()=>save()} disabled={busy||(!batch.length&&!draft.trim())}>
          <Download size={17}/>{working?'正在排版':draft.trim()?'加入并下载':'下载拼版 PDF'}</button>}
      <button aria-label="关闭拼版" onClick={close}><X size={20}/></button>
    </header>
    <div className={styles.body}>
      {!expanded&&<section className={styles.orders}>
        <div className={styles.entry}>
          <label htmlFor="workshop-lines">粘贴八音盒链接，每行一条</label>
          <p>也能输入纸带右端的编号和谱码，如 <code>03 03201210@68</code></p>
          <textarea id="workshop-lines" rows={2} value={draft} spellCheck={false} disabled={busy}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" wrap="off"
            onChange={e=>{setDraft(e.target.value);setError('');setMessage('');setUndo(undefined);}}/>
          <div className={styles.controls}>
            {draft.trim()?<>
              <button className={styles.primary} disabled={busy} onClick={()=>add(draft)}><Plus size={17}/>加入清单</button>
              <button onClick={()=>{setDraft('');setError('');}} disabled={busy}>清除输入</button>
            </>:<>
              <button disabled={busy} onClick={()=>add(stripCode(lens))}><Plus size={17}/>加入当前曲</button>
              {!batch.length&&<button disabled={busy} className={styles.primary} onClick={()=>add(exampleBatch)}>
                <Layers size={17}/>试排 5 条</button>}
              {!!batch.length&&<button disabled={busy} onClick={()=>remove()}>清空本批</button>}
            </>}
          </div>
        </div>
        {(error||loadError)&&<p role="alert">{error||loadError}</p>}
        {message&&<div className={styles.notice} role="status">{message}
          {undo&&<button disabled={busy} onClick={()=>{
            update(undo);setUndo(undefined);setMessage('已恢复移除前的清单。');
          }}>撤销</button>}
        </div>}
        <div className={styles.total}>
          <b>{batch.length?batch.length+' 条纸带 · '+pages+' 页 A4':'待收纸带'}</b>
          <button disabled={busy} onClick={zoom} ref={enlarge}><Expand size={16}/>{batch.length?'看纸样':'看示例纸样'}</button>
        </div>
        {!batch.length?<div className={styles.empty}>
          <h3>一张 A4 纸做五条</h3>
          <p>一批最多 30 条。同样的孔位合并，沿用先加入的拍速。按编号校对和单独重印。</p>
        </div>:
        <ol className={styles.list} aria-label="本页纸带">
          {current.map(item=>{
            const id=serialTag(item.serial);
            return <li key={item.serial}>
              <b>{id}</b>
              <div className={styles.tune}>
                <svg viewBox="0 0 102 22" role="img" aria-label={item.lens.notes.map(n=>tones[n]).join(' ')}>
                  <path d="M2 6h98M2 16h98" stroke="currentColor" opacity=".23"/>
                  {item.lens.notes.map((n,i)=><circle key={i} cx={7+i*12.5} cy={18-n*2} r={3.05} fill="currentColor"/>)}
                </svg>
                <code>{stripCode(item.lens)}</code>
              </div>
              <button disabled={working} aria-disabled={busy} aria-label={'校对 '+id+' 号'} onClick={()=>inspect(item.lens,id)}><ScanLine size={16}/>校对</button>
              <button disabled={busy} aria-label={'重印 '+id+' 号'} onClick={()=>save(item)}>重印</button>
              <button disabled={busy} aria-label={'移除 '+id+' 号'} title="移除" onClick={()=>remove(item.serial)}><Trash2 size={16}/></button>
            </li>;
          })}
        </ol>}
      </section>}
      <aside className={styles.preview}>
        <Paper batch={batch.length?batch:examples} page={page} expanded={expanded}/>
        {!batch.length&&<b>示例纸样</b>}
      </aside>
      <footer>
        {pages>1&&<div className={styles.pager}>
          <button disabled={busy||!page} aria-label="上一页" onClick={()=>setPage(page-1)}><ChevronLeft size={20}/></button>
          <span>第 {page+1} / {pages} 页</span>
          <button disabled={busy||page+1>=pages} aria-label="下一页" onClick={()=>setPage(page+1)}><ChevronRight size={20}/></button>
        </div>}
        <p>{expanded?'按 100% 实际尺寸打印，先量 50 × 20 毫米校准尺。':'清单只留在本页，刷新或退出八音盒前请下载 PDF。'}</p>
      </footer>
    </div>
  </dialog>;
}
