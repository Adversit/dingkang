import {illustrator} from './art';
import type {LanternResult} from './host';

/** A postcard uses public chart metadata and aggregate results, never the solution or save. */
export async function exportPostcard(result:LanternResult,link:string){
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1440;
  const c=canvas.getContext('2d');
  if(!c)throw Error('浏览器无法绘制战绩图片');
  c.scale(canvas.width/390,canvas.height/520);
  const {harbor,whale,rect,disk,line,text,star,gradient}=illustrator(c);
  const cream='#fff2ce',ink='#153651',gold='#ffca78';
  c.save();
  c.translate(-27,6);
  c.scale(1.14,1.14);
  harbor(1.4,result.chapter,result.stage,198);
  c.restore();
  rect(0,0,390,111,0,gradient(0,111,'rgba(6,35,66,.82)','rgba(11,37,67,0)'));
  rect(0,212,390,308,0,gradient(212,308,'rgba(6,34,56,0)','#143850','#0a233b'));
  c.fillStyle=cream;
  c.font='bold 34px "Songti SC", "SimSun", serif';
  c.textAlign='center';
  c.textBaseline='middle';
  c.fillText('潮 汐 灯 港',195,49);
  for(const side of [-1,1]){
    const x=195+side*130;
    star(x,48,6,true);
    line([x+side*12,48,x+side*33,48],cream,1);
  }
  rect(21,225,348,282,21,'#0c2940');
  rect(21,221,348,282,21,gradient(221,282,'#fff7dc','#ffe9bc'));
  const day=result.beacon.startsWith('d')?result.beacon.slice(1):'';
  const pair=result.beacon.startsWith('w');
  if(pair){
    whale(76,193,1.02,false,true,1.6);
    whale(323,193,.92,true,true,0);
  }
  const heading=pair?'鲸岛海图 · '+result.beacon:day?day.slice(0,4)+' / '+day.slice(4,6)+' / '+day.slice(6):'第 '+result.beacon.slice(1)+' 关';
  text(heading,195,243,14,'#7a4836',true);
  text(result.name,195,270,25,ink,true);
  for(let i=0;i<3;i++){
    const x=155+i*40,y=i===1?304:307,earned=result.stars>i;
    disk(x,y,i===1?19:16,earned?'#9b4d35':'#b4b9a2');
    disk(x,y-1.5,i===1?18:15,earned?'#de853d':'#c9bea2');
    star(x,y-1,i===1?15:12,earned);
  }
  const stats=[['步数',String(result.moves)],['用时',result.time],['点亮灯岛',String(result.lamps)]];
  stats.forEach(([label,value],i)=>{
    const x=92+i*103;
    if(i)line([x-51,337,x-51,369],'#d7be8f',1);
    text(value,x,344,20,ink,true,'center',94);
    text(label,x,365,14,'#704835',false);
  });
  for(let x=36;x<356;x+=9)line([x,384,x+4,384],'#bb986c',1);
  for(const x of [21,369])disk(x,384,9,'#102e45');
  let qr=false;
  try{
    const {drawShareQr}=await import('../hub/share-qr');
    // Six pixels per module on a 37×37 chart, plus the full white border.
    qr=drawShareQr(c,link,244,392,104);
  }catch{
    // The game can remain open while a new deployment replaces the optional QR chunk.
    qr=false;
  }
  const x=qr?136:195;
  text(qr?'扫码挑战同一题':'同题挑战',x,414,19,ink,true);
  text(qr?'或在灯港输入题号':'在灯港输入题号',x,441,14,'#704835');
  rect(x-76,457,152,29,14,ink);
  text(result.beacon,x,472,16,gold,true);

  const image=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!image)throw Error('战绩图片编码失败');
  const href=URL.createObjectURL(image);
  const download=document.createElement('a');
  download.href=href;
  download.download='lantern-'+result.beacon+'.png';
  try{
    document.body.appendChild(download);
    download.click();
  }finally{
    download.remove();
    window.setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  return qr?'已请求下载战绩图 · 1080 × 1440':'已请求下载题号版，扫码暂不可用';
}
