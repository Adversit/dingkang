import {studioImage} from './project';

// Only decoded pixels leave the file picker. Preserve transparency and drop metadata.
const limit=8*1024*1024;
const maxSide=960;

export async function readImage(url:string){
  const source=new Image();
  source.src=url;
  try{
    await source.decode();
  }catch{
    throw Error('图片读不出来，请换一张 PNG、JPEG 或 WebP。');
  }
  return source;
}

async function normalizeImage(url:string){
  const source=await readImage(url);
  const w=source.naturalWidth,h=source.naturalHeight;
  if(!w||!h||w*h>48_000_000)throw Error('请先把图片缩小到 4800 万像素以内。');
  const ratio=Math.min(1,maxSide/Math.max(w,h));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*ratio));
  canvas.height=Math.max(1,Math.round(h*ratio));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('无法处理这张图片，请重试。');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const image=studioImage(canvas.toDataURL('image/png'));
  if(!image)throw Error('未能处理图片，请先缩小原图。');
  return image;
}

export async function importImage(file:Blob){
  if(file.size>limit)throw Error('请选择 8 MB 以内的图片。');
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const text=String.fromCharCode(...header);
  const type=text.startsWith('\x89PNG\r\n\x1a\n')?'image/png':text.startsWith('\xff\xd8\xff')?'image/jpeg':
    text.startsWith('RIFF')&&text.endsWith('WEBP')?'image/webp':null;
  if(!type||file.type&&file.type!==type)throw Error('请选择 PNG、JPEG 或 WebP 图片。');
  const url=URL.createObjectURL(file);
  try{return await normalizeImage(url);}
  finally{URL.revokeObjectURL(url);}
}
