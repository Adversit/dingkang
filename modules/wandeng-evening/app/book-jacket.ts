import {paintLake} from './letter-art';

const serif='"Songti SC","STSong","SimSun",serif';
const gold='#ffdfa0';

function star(c:CanvasRenderingContext2D,x:number,y:number,r:number){
  c.beginPath();
  c.moveTo(x,y-r);
  for(const [dx,dy] of [[.18,-.2],[.72,0],[.18,.2],[0,1],[-.18,.2],[-.72,0],[-.18,-.2]]){
    c.lineTo(x+dx*r,y+dy*r);
  }
  c.closePath();
  c.fill();
}

function border(c:CanvasRenderingContext2D,inset:number,weight:number){
  const w=1000-inset, h=1400-inset, r=40;
  c.lineWidth=weight;
  c.beginPath();
  c.moveTo(inset+r,inset);
  c.lineTo(w-r,inset); c.quadraticCurveTo(w-r,inset+r,w,inset+r);
  c.lineTo(w,h-r); c.quadraticCurveTo(w-r,h-r,w-r,h);
  c.lineTo(inset+r,h); c.quadraticCurveTo(inset+r,h-r,inset,h-r);
  c.lineTo(inset,inset+r); c.quadraticCurveTo(inset+r,inset,inset+r,inset);
  c.stroke();
}

// A stamped cloth jacket. The notches in the bottom rule are the selected days.
export function paintJacket(canvas:HTMLCanvasElement,title:string,dates:string[]){
  const ctx=canvas.getContext('2d');
  if (!ctx) throw Error('当前浏览器无法绘制封面。');
  canvas.width=1000;
  canvas.height=1400;
  const first=dates[0], last=dates[dates.length-1];
  const cloth=ctx.createLinearGradient(0,0,860,1400);
  cloth.addColorStop(0,'#144b56'); cloth.addColorStop(.5,'#09293c'); cloth.addColorStop(1,'#112537');
  ctx.fillStyle=cloth;
  ctx.fillRect(0,0,1000,1400);
  ctx.fillStyle='#c8e9ce0e';
  for(let x=0;x<1000;x+=5)ctx.fillRect(x,0,1,1400);
  for(let y=0;y<1400;y+=5)ctx.fillRect(0,y,1000,1);
  ctx.strokeStyle='#ecbd75';
  border(ctx,48,4);
  border(ctx,63,1.8);
  ctx.fillStyle=gold;
  for(const x of [86,914])for(const y of [87,1313])star(ctx,x,y,12);

  const art=document.createElement('canvas');
  paintLake(art,first,'');
  const arch=new Path2D('M146 950V670a354 354 0 0 1 708 0V950Z');
  ctx.save();
  ctx.clip(arch);
  ctx.drawImage(art,568,0,570,510,146,316,708,634);
  ctx.restore();
  ctx.lineWidth=6;ctx.stroke(arch);
  ctx.lineWidth=2;
  ctx.stroke(new Path2D('M128 967V670a372 372 0 0 1 744 0V967Z'));
  for(let i=0;i<21;i++){
    const a=Math.PI*(1+i/20);
    const x=500+Math.cos(a)*393, y=670+Math.sin(a)*393;
    star(ctx,x,y,i%5?6:13);
  }
  const text=title.trim()||'未题名';
  let size=97;
  ctx.font='600 '+size+'px '+serif;
  if (ctx.measureText(text).width>750) {
    size=Math.max(34,Math.floor(size*750/ctx.measureText(text).width));
    ctx.font='600 '+size+'px '+serif;
  }
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  ctx.fillText(text,500,187,755);

  ctx.font='500 42px '+serif;
  ctx.fillText(first===last?first.replaceAll('-',' · '):[first,last].map(d=>d.replaceAll('-','.')).join('   —   '),500,1062);
  const range=Date.parse(last)-Date.parse(first);
  ctx.fillStyle='#dcb878';
  ctx.fillRect(165,1150,670,2);
  for(const date of new Set(dates)){
    const x=range?165+670*(Date.parse(date)-Date.parse(first))/range:500;
    ctx.beginPath();ctx.arc(x,1151,8,0,2*Math.PI);ctx.fill();
  }
  ctx.fillStyle=gold;
  ctx.font='600 40px '+serif;
  ctx.fillText('共 '+dates.length+' 篇',500,1248);
  star(ctx,360,1247,12);star(ctx,640,1247,12);
}

export async function coverImage(canvas:HTMLCanvasElement) {
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
  if (!blob||blob.type!=='image/jpeg')throw Error('封面未能生成。请重试，或先下载手账。');
  return new Uint8Array(await blob.arrayBuffer());
}
