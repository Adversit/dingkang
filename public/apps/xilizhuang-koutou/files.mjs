// Only the exported HTML contains this inert, build-time manifest.
const packageNode=globalThis.document?.getElementById?.('hometown-files');
export const offline=Boolean(packageNode);
const files=offline?JSON.parse(packageNode.textContent):null;
const urls=new Map();

export function asset(path) {
  if(!files)return './'+path;
  if(!urls.has(path)){
    const entry=files[path];
    if(!entry)throw new Error('展台文件缺失：'+path);
    const [mime,encoded]=entry;
    const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
    urls.set(path,URL.createObjectURL(new Blob([bytes],{type:mime})));
  }
  return urls.get(path);
}

export function shareOrigin() {
  return offline?'https://dingkang.vercel.app':location.origin;
}

// The route and printable score are public. No archive contains an account or a save.
export const takeHome=offline?'':'<a download="行唐乡集-离线展台.zip" href="/downloads/xingtang.zip">下载离线展台</a>';
