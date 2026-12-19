'use client';

import {useEffect, useRef, useState} from 'react';
import {AlertTriangle, ChevronLeft, ChevronRight, ExternalLink, FileText, LoaderCircle, ZoomIn, ZoomOut} from 'lucide-react';
import type {PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask} from 'pdfjs-dist';

type ReaderProps = {
  url:string;
  page:number;
  onPage:(n:number)=>void;
  onSelect?:(text:string)=>void;
};

export async function getPDF() {
  const pdf=await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc='/assets/zhizheng-research/pdf.worker.min.mjs';
  return pdf;
}

export async function inspectPDF(file:File) {
  const pdf=await getPDF();
  const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer())});
  try {
    const doc=await task.promise;
    if (doc.numPages>500) throw new Error('首版支持最多 500 页 PDF，请拆分后导入');
    let textPages=0;
    const count=Math.min(doc.numPages,20);
    for (let n=1;n<=count;n++) {
      const page=await doc.getPage(n);
      const {items}=await page.getTextContent();
      if (items.some(item=>'str' in item&&item.str.trim())) textPages++;
      page.cleanup();
    }
    return {pages:doc.numPages,status:textPages===0?'no-text':textPages<count?'mixed':'text',checked:count};
  } finally {
    await task.destroy();
  }
}

function Loading() {
  return <div className="pdf-loading" role="status"><LoaderCircle className="spin"/>正在解析页面</div>;
}

type SurfaceProps = Pick<ReaderProps,'page'|'onSelect'> & {
  doc:PDFDocumentProxy;
  zoom:number;
  showText:boolean;
};

function PageSurface({page,doc,zoom,showText,onSelect}:SurfaceProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [text,setText]=useState('');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const selectable=!!onSelect;

  useEffect(()=>{
    let active=true;
    let render:RenderTask|undefined;
    const el=canvas.current!;
    async function paint() {
      try {
        const source=await doc.getPage(page);
        if (!active) return;
        const {width,height}=source.getViewport({scale:1});
        // Zoom changes the visible paper width. Bound the backing bitmap on phones and large-format documents.
        const scale=Math.min(Math.max(1.15,el.clientWidth*window.devicePixelRatio/width),
          4096/Math.max(width,height),Math.sqrt(8_000_000/(width*height)));
        const viewport=source.getViewport({scale});
        el.width=Math.ceil(viewport.width);
        el.height=Math.ceil(viewport.height);
        render=source.render({canvas:el,viewport});
        await render.promise;
        if (!active||!selectable) return;
        const {items}=await source.getTextContent();
        if (active) setText(items.map(item=>'str' in item?item.str:'').join(' '));
      } catch {
        if (active) setError('此页无法显示。请用上方链接打开原始 PDF 核对。');
      } finally {
        if (active) setLoading(false);
      }
    }
    void paint();
    return ()=>{active=false;render?.cancel();};
  },[doc,page,selectable]);

  if (error) return <div className="empty" role="alert"><AlertTriangle/><p>{error}</p></div>;
  return <div className="pdf-body">
    {loading&&<Loading/>}
    <canvas ref={canvas} aria-label={'PDF 第 '+page+' 页'} style={{
      width:zoom+'%',maxWidth:'none',alignSelf:zoom>100?'flex-start':'center',flexShrink:0,visibility:loading?'hidden':'visible',
    }}/>
    {showText&&onSelect&&!loading&&<div className="pdf-text" onMouseUp={()=>{
      const selected=window.getSelection()?.toString().trim();
      if (selected) onSelect(selected);
    }}>
      <strong>当前物理页 {page} · 可选择文本</strong>
      <p style={{fontSize:16}}>{text||'此页未检测到文字层。可在本地 OCR 后摘录。'}</p>
      <small>选中文字即可填入证据摘录。请对照 PDF 核查顺序与内容。</small>
    </div>}
  </div>;
}

export default function PDFReader({url,page,onPage,onSelect}:ReaderProps) {
  const [doc,setDoc]=useState<PDFDocumentProxy>();
  const [error,setError]=useState('');
  const [zoom,setZoom]=useState(100);
  const [showText,setShowText]=useState(false);

  useEffect(()=>{
    let active=true;
    let task:PDFDocumentLoadingTask|undefined;
    async function open() {
      try {
        const pdf=await getPDF();
        if (!active) return;
        task=pdf.getDocument({url,useWorkerFetch:false});
        const loaded=await task.promise;
        if (active) setDoc(loaded);
      } catch {
        if (active) setError('PDF 无法打开。请检查文件是否损坏、加密，或用上方链接打开原始文件。');
      }
    }
    void open();
    return ()=>{active=false;void task?.destroy();};
  },[url]);

  const current=Math.max(1,Math.min(doc?.numPages??500,page));
  return <div className="pdf-viewer">
    <div className="pdf-toolbar">
      <div>
        <button type="button" aria-label="上一页" onClick={()=>onPage(current-1)} disabled={!doc||current<=1}>
          <ChevronLeft size={17}/>
        </button>
        <input aria-label="物理页码" type="number" min="1" max={doc?.numPages??500} disabled={!doc}
          value={current} onFocus={e=>e.currentTarget.select()} onChange={e=>{
            const n=e.currentTarget.valueAsNumber;
            if (Number.isInteger(n)) onPage(Math.min(doc?.numPages??500,Math.max(1,n)));
          }}/>
        <span>/ {doc?.numPages??'—'}</span>
        <button type="button" aria-label="下一页" onClick={()=>onPage(current+1)} disabled={!doc||current>=doc.numPages}>
          <ChevronRight size={17}/>
        </button>
      </div>
      <div>
        <button type="button" aria-label="缩小" onClick={()=>setZoom(zoom-25)} disabled={!doc||zoom<=50}><ZoomOut size={16}/></button>
        <button type="button" aria-label="放大" onClick={()=>setZoom(zoom+25)} disabled={!doc||zoom>=300}><ZoomIn size={16}/></button>
        {onSelect&&<button type="button" className={showText?'active':''} title="显示可选择文本" aria-pressed={showText}
          onClick={()=>setShowText(!showText)}><FileText size={16}/></button>}
        <a href={url+'#page='+current} target="_blank" rel="noreferrer" title="打开原始 PDF"><ExternalLink size={16}/></a>
      </div>
    </div>
    {error?<div role="alert" className="empty"><AlertTriangle/><p>{error}</p></div>:doc?
      <PageSurface key={current+'-'+zoom} doc={doc} page={current} zoom={zoom} onSelect={onSelect} showText={showText}/>:<Loading/>}
  </div>;
}
