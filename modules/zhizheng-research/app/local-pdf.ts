import {extracts, layerText, limitsText, matchPassages, pdfLimits, validateFile,
  type LocalSource, type Review} from '../lib/local-pairing';
import {getPDF} from './pdf-reader';
import {excerptsFrom, fileKind, textSource} from '../lib/local-excerpts';

type Progress = (text:string)=>void;
const nextStep='请在本地进行 OCR 文字识别并导出可选文字的 PDF，或粘贴自己的摘录。';
class InputError extends Error {}

function hasBody(text:string,index:number) {
  if (!/[\p{Letter}\p{Number}]/u.test(text)) return false;
  const compact=text.normalize('NFKC').replace(/\s+/gu,'');
  const page=/^[-–—]?(?:page|p\.?|第)?(\d{1,3})(?:(?:of|\/)\d{1,3})?页?[-–—]?$/iu.exec(compact);
  return !page || Number(page[1])!==index+1;
}

async function fingerprint(buffer:ArrayBuffer) {
  if (!globalThis.crypto?.subtle) throw new InputError('此页面无法核验文件指纹。请使用 HTTPS 打开工作台。');
  const digest=await crypto.subtle.digest('SHA-256',buffer);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function readExcerpts(file:File,progress:Progress,signal:AbortSignal) {
  if (fileKind(file)==='text') {
    progress('正在读取本机文字…');
    const buffer=await file.arrayBuffer();
    signal.throwIfAborted();
    const hash=await fingerprint(buffer);
    signal.throwIfAborted();
    return excerptsFrom(textSource(file,buffer,hash));
  }
  validateFile(file);
  const source=await readSource(file,'',progress,signal);
  signal.throwIfAborted();
  return excerptsFrom({...source,kind:'pdf'});
}

async function readSource(file:File,label:string,progress:Progress,signal:AbortSignal,otherHash?:string):Promise<LocalSource> {
  progress('正在读取文件 '+label+'…');
  const buffer=await file.arrayBuffer();
  signal.throwIfAborted();
  if (!new TextDecoder().decode(buffer.slice(0,1024)).includes('%PDF-'))
    throw new InputError('文件 '+label+' 缺少 PDF 文件头，请重新选择原件。');
  const [hash,pdf]=await Promise.all([fingerprint(buffer),getPDF()]);
  signal.throwIfAborted();
  if (hash===otherHash) throw new InputError('两份文件内容完全相同。请选取另一份报告或版本。');
  // The worker receives a buffer, never a URL supplied by the document or an upload endpoint.
  const task=pdf.getDocument({data:new Uint8Array(buffer),useWorkerFetch:false});
  let cleanup:Promise<void>|undefined;
  const release=()=>{cleanup??=task.destroy();};
  signal.addEventListener('abort',release,{once:true});
  try {
    const doc=await task.promise;
    if (doc.numPages>pdfLimits.pages)
      throw new InputError('文件 '+label+' 有 '+doc.numPages+' 页。'+limitsText+'请在本地拆分后再选。');
    const pages:string[]=[];
    let length=0;
    for(let n=1;n<=doc.numPages;n++) {
      signal.throwIfAborted();
      progress('正在读取'+(label?' '+label+' ·':'')+' 第 '+n+' / '+doc.numPages+' 页');
      const page=await doc.getPage(n);
      const content=await page.getTextContent();
      const text=layerText(content.items);
      page.cleanup();
      length+=text.length;
      if(length>pdfLimits.text) throw new InputError('文件 '+label+' 的文字太多。'+limitsText+'请在本地拆分后再选。');
      pages.push(text);
    }
    if(!pages.some(hasBody))
      throw new InputError('文件 '+label+' 未读到正文，可能是扫描件或只能提取页码。'+nextStep);
    return {file,pages,hash,passages:extracts(pages)};
  } catch(error) {
    signal.throwIfAborted();
    if(error instanceof InputError) throw error;
    if(error instanceof Error && error.name==='PasswordException')
      throw new InputError('文件 '+label+' 需要密码。请在本地打开获准阅读的文件，或粘贴摘录。');
    throw new InputError('无法读取文件 '+label+'。请核对 PDF 是否损坏，或从原应用重新导出。');
  } finally {
    signal.removeEventListener('abort',release);
    release();
    await cleanup;
  }
}

export async function compareFiles(first:File,second:File,progress:Progress,signal:AbortSignal):Promise<Review> {
  validateFile(first);
  validateFile(second);
  const a=await readSource(first,'A',progress,signal);
  signal.throwIfAborted();
  const b=await readSource(second,'B',progress,signal,a.hash);
  signal.throwIfAborted();
  progress('正在匹配两份材料的原文…');
  const pairs=await matchPassages(a.passages,b.passages,signal);
  signal.throwIfAborted();
  return {sources:[a,b],pairs,title:'资料对读报告',active:0,edited:false};
}
