import type {Lens} from './instrument';
import {musicBoxPath} from './music-box-link';
import {holes, strip, tones, tracks, trackY} from './music-box-score';
import {drawShareQr} from '../hub/share-qr';

const ink='#163930', brass='#986637', red='#a33122', paper='#fffbef';
export const pixels=12; // Per millimetre on the 210 × 297 sheet.
type Context=CanvasRenderingContext2D;

export function line(c:Context,x:number,y:number,endX:number,endY:number,color=ink,weight=.2) {
  c.lineWidth=weight;
  c.strokeStyle=color;
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(endX,endY);
  c.stroke();
}
export function label(c:Context,value:string,x:number,y:number,size:number,color=ink,bold=false,center=false) {
  c.font=`${bold?'bold ':''}${size}px "Microsoft YaHei","PingFang SC",sans-serif`;
  c.textAlign=center?'center':'left';
  c.fillStyle=color;
  c.fillText(value,x,y);
}
export function heading(c:Context,value:string,x:number,y:number,size:number,color=ink) {
  c.font=`bold ${size}px "Songti SC",SimSun,serif`;
  c.textAlign='left';
  c.fillStyle=color;
  c.fillText(value,x,y);
}

export function printStrip(c:Context,top:number,marks:{x:number;y:number}[]) {
  c.save();
  c.translate(15,top);
  c.lineWidth=.16;
  c.strokeStyle=ink;
  c.strokeRect(0,0,strip.length,strip.width);
  label(c,'先送入',3,18.5,3,red,true);
  line(c,3.5,21,12,21,red,.4);
  for(const d of [-1,1]) line(c,3.5,21,6,21+1.5*d,red,.4);
  for(let i=0;i<15;i++) {
    const y=trackY(i);
    line(c,21,y,163,y,i%7?'#d2c5ad':'#8c907f',.12);
    label(c,tracks[i],16,y+.6,1.8,ink);
    label(c,tracks[i],165,y+.6,1.8,ink);
  }
  for(const [i,{x,y}] of marks.entries()) {
    line(c,x,5.5,x,35.5,'#b0b9ac',.12);
    label(c,String(i+1),x,4.4,2.9,ink,true,true);
    label(c,tracks[Math.round((trackY(0)-y)/2)],x,39.4,2.9,red,true,true);
    c.fillStyle=red;
    c.beginPath();c.arc(x,y,strip.radius,0,Math.PI*2);c.fill();
    line(c,x-.55,y,x+.55,y,'#fff',.15);
    line(c,x,y-.55,x,y+.55,'#fff',.15);
  }
  c.restore();
}

export function calibration(c:Context) {
  line(c,142,14,192,14);
  line(c,192,14,192,34);
  for(let i=0;i<=50;i++) line(c,142+i,14,142+i,14+(i%10 ? 1 : 2.5));
  for(let i=1;i<=20;i++) line(c,192,14+i,192-(i%10 ? 1 : 2.5),14+i);
  label(c,'校准   50 × 20 毫米',142,24,3.8,ink,true);
}

export function musicBoxQr(c:Context,lens:Lens,x:number,y:number,size:number) {
  if (location.protocol==='file:') return false;
  const code=new URL(musicBoxPath(lens),location.origin);
  const qr=drawShareQr(c,code,x,y,size);
  return qr;
}

export function proofSheet(lens:Lens) {
  const sheet=document.createElement('canvas');
  sheet.width=210*pixels; sheet.height=297*pixels;
  const c=sheet.getContext('2d');
  if (!c) throw Error('无法准备纸谱，请关闭其他图像应用后重试。');
  c.scale(pixels,pixels);
  c.fillStyle='white';
  c.fillRect(0,0,210,297);
  heading(c,'手摇八音盒',15,24,9.4);
  label(c,'15 音 · C 大调   /   纸带打样',15,33,3.8,brass,true);
  // Both axes can be verified even when the print dialog silently scales one.
  calibration(c);
  label(c,'A4 纸按 100% 打印',142,31,3.6);
  line(c,15,40,195,40,brass,.32);
  heading(c,'一   试音条',15,51,5);
  label(c,'先核对尺寸，再试听低音、高音与连续同音。',62,50.6,3.65);
  printStrip(c,56,[0,0,7,7,14,14,7,0].map((row,i)=>({x:strip.lead+i*strip.step,y:trackY(row)})));
  heading(c,'二   旋律条',15,112,5);
  label(c,'沿边框中心线裁开，按红点中心打孔。',62,111.6,3.65);
  printStrip(c,117,holes(lens.notes));
  label(c,'180 × 41 毫米    /    孔径 2 毫米    /    轨距 2 毫米    /    拍距 12 毫米    /    低音 C4 在下',15,168,3.65,ink,true);
  label(c,'用配套空白纸带或同厚卡纸，与原带对齐后转印孔位。核对进纸端和低音方向，逐孔检查边缘。',15,178,3.52);
  label(c,'若音阶反向，将纸带翻面并保持同一端先进。遇到阻力请停下检查。实际音准、回弹和速度以机芯为准。',15,185,3.52);
  line(c,15,195,195,195,brass,.3);
  heading(c,'三   剪下纪念卡',15,207,5);
  c.fillStyle=paper;
  c.fillRect(15,214,90,54);
  c.strokeStyle=brass;c.lineWidth=.28;
  c.strokeRect(15,214,90,54);
  c.strokeRect(17,216,86,50);
  c.fillStyle=ink;
  c.fillRect(17,216,47,50);
  heading(c,'一曲八拍',21,227,6.4,paper);
  const accent='#ffda93';
  for (const [i,pitch] of lens.notes.entries()) {
    const x=22.5+i*5.1;
    const y=242-pitch*1.3;
    line(c,x,231,x,243.8,'#e4cb9e80',.18);
    c.beginPath();
    c.arc(x,y,1.24,0,Math.PI*2);
    c.fillStyle=accent;c.fill();
    label(c,tones[pitch],x,248,2.6,paper,true,true);
  }
  label(c,'手摇八音盒   /   '+lens.tempo+' 拍/分',21,255,3,accent);
  label(c,'赠',21,262,3,paper);
  line(c,26,262.5,59,262.5,accent,.15);
  const qr=musicBoxQr(c,lens,65,219,37);
  if (!qr) label(c,'手摇八音盒',71,241,4,ink,true);
  label(c,qr?'扫码回听与改作':'按左侧八拍重填',83.5,262,3.25,ink,true,true);
  heading(c,'给制作者',115,220,5);
  label(c,'试音条从低音开始，依次上行两个八度，',115,231,3.55);
  label(c,'最后两拍回到中音和低音。',115,238,3.55);
  label(c,'确认同音可连响，再制作旋律条。',115,248,3.55);
  label(c,'手摇快慢决定实际拍速。',115,255,3.55);
  label(c,'适配性待实物试打。',115,265,3.7,red,true);
  line(c,15,276,195,276,brass,.21);
  label(c,'尺寸参考   Darren Embry   /   github.com/dse/music-box-paper',15,283,3.2,brass);
  return {sheet,qr};
}

export function sheetPdf(sheet: HTMLCanvasElement) {
  return sheetsPdf(1,()=>sheet);
}

// One A4 image XObject per sheet. Encode successively so an entire class
// uses a single drawing buffer. The media box is in physical points.
export async function sheetsPdf(count:number,drawPage:(index:number)=>HTMLCanvasElement,signal?:AbortSignal) {
  const pieces:BlobPart[]=[];
  const offsets:number[]=[];
  let length=0;
  function add(value:string|Blob) {
    pieces.push(value);
    length+=typeof value==='string'?value.length:value.size;
  }
  function begin(n:number) {
    offsets.push(length);
    add(n+' 0 obj\n');
  }
  const page='595.27559 841.88976';
  const draw='q\n595.27559 0 0 841.88976 0 0 cm\n/Sheet Do\nQ\n';
  add('%PDF-1.4\n');
  begin(1);add('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>\nendobj\n');
  const kids=Array.from({length:count},(_,i)=>(3+i*2)+' 0 R').join(' ');
  const contents=3+2*count;
  begin(2);add(`<< /Type /Pages /Kids [${kids}] /Count ${count} >>\nendobj\n`);
  for(let i=0;i<count;i++){
    signal?.throwIfAborted();
    const sheet=drawPage(i);
    const jpeg=await new Promise<Blob>((resolve,reject)=>{
      sheet.toBlob(value=>value?.type==='image/jpeg'?resolve(value):reject(Error('图片编码失败，请重试。')),'image/jpeg',.985);
    });
    signal?.throwIfAborted();
    const n=3+2*i;
    begin(n);add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page}] /Resources << /XObject << /Sheet ${n+1} 0 R >> >> /Contents ${contents} 0 R >>\nendobj\n`);
    begin(n+1);add(`<< /Type /XObject /Subtype /Image /Width ${sheet.width} /Height ${sheet.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`);
    add(jpeg);
    add('\nendstream\nendobj\n');
  }
  begin(contents);add(`<< /Length ${draw.length} >>\nstream\n${draw}endstream\nendobj\n`);
  const xref=length;
  const size=offsets.length+1;
  add(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (const offset of offsets) add(String(offset).padStart(10,'0')+' 00000 n \n');
  add(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(pieces,{type:'application/pdf'});
}
