import type {SampleBook} from './public-works';
import type {HubThemeId} from './theme';
import {drawShareQr} from './share-qr';
import {downloadFile} from './tide-media';

const editions={
  classic:{sheet:'#f5f9fc',ink:'#132d47',color:'#174d81'},
  'night-harbor':{sheet:'#06191f',ink:'#fff9e6',color:'#f2ca81'},
  kinetic:{sheet:'#f1f3ff',ink:'#121342',color:'#3536bf'},
  cozy:{sheet:'#fff4d9',ink:'#452418',color:'#87351b'},
};
const sans='"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const serif='"Songti SC","STSong","SimSun",serif';

function printCover(ctx:CanvasRenderingContext2D,theme:HubThemeId,image:HTMLImageElement,name:string) {
  const {color}=editions[theme];
  const plate=(x:number,y:number,w:number,h:number)=>{
    ctx.drawImage(image,0,0,image.width,image.width*h/w,x,y,w,h);
  };
  ctx.save();
  if(theme==='classic') {
    ctx.fillStyle=color;
    ctx.fillRect(0,0,24,1620);
    ctx.strokeStyle=color;
    ctx.lineWidth=3;
    ctx.strokeRect(52,36,992,1044);
    plate(65,49,966,1018);
    ctx.strokeStyle='#fff9dfaf';
    ctx.strokeRect(89,73,918,970);
  } else if(theme==='night-harbor') {
    plate(72,0,936,1080);
    ctx.fillStyle=color;
    for(let y=19;y<1080;y+=72) {
      ctx.fillRect(13,y,42,34);
      ctx.fillRect(1025,y,42,34);
    }
    ctx.fillRect(72,1078,936,3);
    ctx.fillStyle='#ffe1a2';
    ctx.fill(new Path2D('M268 250h228l44 9 44-9h228l-228 6-44 13-44-13z'));
  } else if(theme==='kinetic') {
    ctx.save();
    ctx.fillStyle='#b6fc54';
    ctx.fill(new Path2D('M0 0H1080V996Q580 1186 0 986Z'));
    ctx.clip(new Path2D('M0 0H1080V968Q580 1158 0 958Z'));
    plate(0,0,1080,1080);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(540,164,442,118,-.08,0,2*Math.PI);
    ctx.lineWidth=4;
    ctx.strokeStyle='#eaffaa';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(916,71,21,0,2*Math.PI);
    ctx.fill();
  } else {
    ctx.translate(-7,9);
    ctx.rotate(-.017);
    ctx.strokeStyle='#fffdf3';
    ctx.lineWidth=20;
    ctx.shadowColor='#50240968';
    ctx.shadowBlur=20;
    ctx.shadowOffsetY=7;
    ctx.strokeRect(53,64,974,998);
    ctx.shadowColor='transparent';
    plate(53,64,974,998);
    ctx.fillStyle='#d9b069cd';
    ctx.fill(new Path2D('M0 112 156 7l35 52L33 168zM898 4l169 106-34 57L862 56z'));
  }
  ctx.font='700 112px '+(theme==='kinetic'?sans:serif);
  ctx.textAlign='center';
  ctx.fillStyle='#fffbe7';
  ctx.shadowColor='#02122aa6';
  ctx.shadowBlur=12;
  ctx.shadowOffsetY=4;
  ctx.fillText(name,540,theme==='kinetic'?200:222);
  ctx.restore();
}

export async function saveReadingCard(cover:SVGSVGElement,book:SampleBook,theme:HubThemeId) {
  // Only the dedicated illustration is rasterized. The private workspace never enters the card.
  const art=cover.cloneNode(true) as SVGSVGElement;
  art.setAttribute('width','1104');
  art.setAttribute('height','1512');
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art));
  await image.decode();

  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1620;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  const {sheet,color,ink}=editions[theme];
  ctx.fillStyle=sheet;
  ctx.fillRect(0,0,1080,1620);
  const offset=(4-book.lines.length)*36;
  if(theme==='cozy') {
    ctx.fillStyle='#d9bea7';
    for(let y=64+offset;y<1490;y+=72)ctx.fillRect(0,y,1080,2);
  }
  printCover(ctx,theme,image,book.name);
  ctx.fillStyle=ink;
  ctx.font='400 46px '+sans;
  book.lines.forEach((line,i)=>ctx.fillText(line,66,1190+offset+i*72));
  ctx.fillStyle=color;
  ctx.fillRect(66,1480,507,3);
  ctx.font='600 42px '+sans;
  ctx.fillText('丁康的短篇书架 · AI 创作',66,1564);
  ctx.textAlign='center';
  ctx.fillText('扫码读全文',836,1572);
  // At 360 px display width each QR module occupies exactly three pixels on the public site.
  if(!drawShareQr(ctx,book.href,633,1116,405))throw new Error('Unavailable QR target');

  const png=await new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG unavailable')),'image/png');
  });
  if(cover.isConnected)downloadFile(png,book.name+' · 读书卡.png');
}
