import {zipSync} from 'three/addons/libs/fflate.module.js';

export const maxBytes=32*1024*1024;
export const maxItems=50;
type Named={name:string;size:number};

/** Stop at the first file that does not fit so "前 N 份" always matches the visible order. */
export function fittingCount(chosen:readonly {size:number}[], available:readonly {size:number}[]) {
  let bytes=chosen.reduce((sum,item)=>sum+item.size,0);
  let count=0;
  for (const item of available) {
    if (chosen.length+count>=maxItems||bytes+item.size>maxBytes) break;
    bytes+=item.size;
    count++;
  }
  return count;
}

export function checkBundle(items:readonly {size:number}[]) {
  if (!items.length) return '请先选择资料。';
  if (items.length>maxItems) return '一次最多打包 50 份，请分批选择。';
  if (items.some(i=>!Number.isSafeInteger(i.size)||i.size<0)) return '文件大小异常，请重新选择。';
  if (items.reduce((sum,item)=>sum+item.size,0)>maxBytes) return '合计超过 32 MiB，请分批打包。';
  return '';
}

const encoder=new TextEncoder();
function fit(text:string,limit:number) {
  let bytes=0;
  let result='';
  for (const char of text) {
    bytes+=encoder.encode(char).length;
    if (bytes>limit) break;
    result+=char;
  }
  return result.trimEnd();
}

function safeName(name:string) {
  const flat=name.normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}<>:"/\\|?*]/gu,'_')
    .replace(/^[.\s]+|[.\s]+$/gu,'')||'未命名';
  return /^(?:__proto__|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i.test(flat)?'_'+flat:flat;
}

export function archiveTitle(title:string) {
  return fit(safeName(title.trim().replace(/\.zip$/i,'')||'资料包'),160)+'.zip';
}

/** Use the very same flat, collision-free names for preview and ZIP entries. */
export function archiveNames(items:readonly {name:string}[]) {
  const used=new Set<string>();
  return items.map(item=>{
    const base=safeName(item.name);
    const ext=base.match(/\.[^.]{1,16}$/u)?.[0]??'';
    const stem=base.slice(0,base.length-ext.length);
    let name='',n=1;
    do {
      const suffix=(n===1?'':'（'+n+'）')+ext;
      name=fit(stem,200-encoder.encode(suffix).length)+suffix;
      ++n;
    } while (used.has(name.toLowerCase()));
    used.add(name.toLowerCase());
    return name;
  });
}

export async function packFiles<T extends Named>(
  items:readonly T[],read:(item:T,signal:AbortSignal)=>Promise<Blob>,signal:AbortSignal,onRead?:(count:number)=>void,
) {
  const problem=checkBundle(items);
  if (problem) throw Error(problem);
  const names=archiveNames(items);
  const files:Record<string,Uint8Array>=Object.create(null);
  for (const [index,item] of items.entries()) {
    signal.throwIfAborted();
    const blob=await read(item,signal);
    signal.throwIfAborted();
    if (blob.size!==item.size) throw Error('「'+names[index]+'」大小与清单不符，请重新选择。');
    files[names[index]]=new Uint8Array(await blob.arrayBuffer());
    signal.throwIfAborted();
    onRead?.(index+1);
  }
  // STORE keeps already-compressed media cheap to package. Exclude source timestamps.
  return zipSync(files,{level:0,mtime:new Date(2000,0,1)});
}
