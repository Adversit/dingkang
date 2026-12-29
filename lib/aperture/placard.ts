import {drawShareQr} from '../hub/share-qr';
import {drawing,harbor} from './harbor';
import {aperturePath, finishes, parts, stops, subjects, type Recipe} from './recipe';
import type {Showroom} from './showroom';

type Pen=CanvasRenderingContext2D;
const sans='"Manrope","Microsoft YaHei",sans-serif';
const serif='"Songti SC",SimSun,serif';
const ink='#192120',muted='#555d58',orange='#b93709';

function block(c:Pen,text:string,x:number,y:number) {
  let line='';
  for (const letter of text) {
    if (c.measureText(line+letter).width>925) {
      c.fillText(line,x,y); y+=68;
      line='';
    }
    line+=letter;
  }
  c.fillText(line,x,y);
}

export function shareCode(canvas:HTMLCanvasElement,settings:Recipe) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return false;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  return drawShareQr(ctx,aperturePath(settings),0,0,canvas.width);
}

function shadow(c:Pen,x:number,y:number,w:number,h:number) {
  c.save();
  c.translate(x,y); c.scale(w,h);
  const shade=c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#34241252'); shade.addColorStop(.6,'#58402522'); shade.addColorStop(1,'#1c130900');
  c.fillStyle=shade; c.fillRect(-1,-1,2,2);
  c.restore();
}

/** A 3:4 display print, generated directly from the same model and two original proofs. */
export function placard(stage:Showroom,recipe:Recipe,name:string,diagram:boolean) {
  const c=drawing(1800,2400), style=finishes[recipe.finish];
  const sky=c.createLinearGradient(0,0,1280,1400);
  sky.addColorStop(0,'#fbf8ee'); sky.addColorStop(.63,'#e5e1d9'); sky.addColorStop(1,'#c4bfb7');
  c.fillStyle=sky; c.fillRect(0,0,1800,1130);
  c.fillStyle='#fffdf7'; c.fillRect(0,1130,1800,1270);
  c.textBaseline='middle'; c.fillStyle=ink;
  c.font='600 100px '+serif;
  c.fillText('迟日 50',80,116);
  c.font='600 57px '+sans;
  c.fillStyle=orange; c.fillText(style.name+'  /  f'+stops[recipe.stop],500,123);
  c.font='600 55px '+serif;
  c.fillStyle=ink; c.textAlign='right'; c.fillText(name||'镜头展台',1720,120,620);
  c.textAlign='left';
  shadow(c,922,1011,recipe.part?730:552,85);
  c.drawImage(stage.capture(1660,878,true),70,180);
  c.font='500 38px '+sans;
  c.fillStyle=muted;
  c.fillText(diagram?'二维结构示意':'概念镜头',80,1060);
  c.textAlign='right'; c.fillText('50 mm   /   f1.4 – 16   /   九叶光圈',1720,1060);

  const picture=harbor();
  const other=recipe.stop<4?7:0;
  c.textAlign='left';
  [recipe.stop,other].forEach((stop,i)=>{
    const x=i?927:80;
    c.fillStyle=i?muted:orange;
    c.font='600 44px '+sans;
    c.fillText((i?'对比':'当前')+'   f/'+stops[stop]+'    ·    '+subjects[recipe.focus],x,1202);
    c.drawImage(picture({stop,focus:recipe.focus}),x,1250,792,396);
  });
  c.fillStyle=ink;
  c.font='600 62px '+sans;
  const guide=parts[recipe.part-1];
  c.fillText(guide?.name || '看光圈怎样改变景深',80,1786);
  c.font='400 46px '+sans;
  block(c,guide?.text || '保持焦点不变，试着收小光圈。光圈数字增大时，原本模糊的地方逐渐清晰。',80,1900);
  c.fillStyle=muted;
  c.font='400 37px '+sans;
  c.fillText('景深示意图保持相同亮度，实际成像取决于拍摄条件。',80,2265,944);
  c.fillText('扫码可转动、拆解镜头，继续试拍。',80,2196,930);
  // A 17 px module is about 3 px at 320 px. Keep the offset verified at 320 and 390.
  if(!drawShareQr(c,aperturePath(recipe),1032,1667,697)) throw Error('当前网址无法生成公开展签');
  return c.canvas;
}

export async function png(canvas:HTMLCanvasElement):Promise<Blob> {
  return new Promise((resolve,reject)=>{
    canvas.toBlob(data=>data?.size?resolve(data):reject(Error('PNG 导出失败')),'image/png');
  });
}
