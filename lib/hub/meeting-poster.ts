import {meetingHash} from './meeting-card';
import type {MeetingSlot} from './calendar-openings';
import {drawShareQr} from './share-qr';

/** A local, printable copy of the time choices. The source is the dedicated landscape, never the surrounding page. */
export async function meetingPoster(scene:SVGSVGElement,slots:readonly MeetingSlot[]) {
  const drawing=scene.cloneNode(true) as SVGSVGElement;
  drawing.setAttribute('width','1080');
  drawing.setAttribute('height','564');
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(drawing));
  await image.decode();

  const days=new Map<string,string[]>();
  for (const slot of slots) {
    const times=days.get(slot.date)??[];
    times.push(slot.start+'–'+slot.end);
    days.set(slot.date,times);
  }
  const row=days.size<=3?116:96;
  const foot=817+days.size*row;
  const codeSize=slots.length>5?456:360;
  const middle=foot+28+codeSize/2;
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=foot+codeSize+56;
  const ctx=canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle='#fffef6';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0);
  const type=(text:string,x:number,y:number,px:number,color='#103c38',weight=600)=>{
    ctx.font=weight+' '+px+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
    ctx.fillStyle=color;
    ctx.fillText(text,x,y);
  };
  const rule=(y:number)=>{
    ctx.fillStyle='#c6d1c8';
    ctx.fillRect(68,y,944,2);
  };

  type(slots.length===1?'这个时间方便吗？':'哪段时间方便？',68,684,73);
  const from=slots[0].date.slice(0,4);
  const to=slots[slots.length-1].date.slice(0,4);
  type((from===to?from:from+' → '+to)+' 年  ·  北京时间',70,758,34,'#46645c',500);
  ctx.textAlign='right';
  type('共 '+slots.length+' 个时段',1010,758,34,'#46645c',500);
  let y=796;
  for (const [date,times] of days) {
    ctx.textAlign='left';
    rule(y);
    const line=y+row/2+15;
    type(Number(date.slice(5,7))+'月'+Number(date.slice(-2))+'日',68,line,42);
    type('周'+'日一二三四五六'[new Date(date).getUTCDay()],292,line,36,'#46645c',500);
    ctx.textAlign='right';
    type(times.join('   /   '),1010,line,42);
    y+=row;
  }
  ctx.textAlign='left';
  ctx.fillStyle='#e4efdf';
  ctx.fillRect(0,foot,1080,codeSize+56);
  type('扫码选时间',68,middle-53,58);
  type('选好后，复制回复发给我。',68,middle+23,37,'#35574a',500);
  type('也可以下载日历。',68,middle+79,37,'#35574a',500);
  if (!drawShareQr(ctx,'/meet'+meetingHash(slots),1012-codeSize,foot+28,codeSize)) throw new Error('Invalid meeting link');
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if (blob) resolve(blob);
    else reject(new Error('PNG encoding unavailable'));
  },'image/png'));
}
