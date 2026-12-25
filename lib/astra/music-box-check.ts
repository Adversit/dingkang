import type {Lens} from './instrument';
import {checkPicture} from './exhibit';
import {strip, holes, rows, tracks, trackY} from './music-box-score';
import {printStrip} from './music-box-print';
import {density, type Picture, type Beat, type State} from './music-box-scan';

const ink='#113f36',rust='#a5321c',amber='#885215',cream='#fffaea';
export const verdicts:Record<State,string>={
  match:'对齐',missing:'漏孔',off:'错轨',extra:'多孔',unclear:'待查',
};
const advice:Record<State,string>={
  match:'孔位与目标对齐，仍须试听。',
  missing:'先确认没有遮挡，再按目标位置补孔。',
  off:'错孔无法复原，换一条新带。',
  extra:'多孔会多响，换一条新带。',
  unclear:'先调四角或重拍，暂时别打孔。',
};

function canvas(w:number,h:number){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  const c=image.getContext('2d',{willReadFrequently:true});
  if(!c)throw Error('无法读取像素，请关闭多余页面后重试。');
  return c;
}

export async function readStrip(file:File,signal:AbortSignal) {
  if(file.size>12*1024*1024)throw Error('请选择不超过 12 MB 的照片。');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 照片。');
  if(typeof createImageBitmap!=='function')throw Error('浏览器无法读取照片，可先试模拟样张。');
  const input=await file.arrayBuffer();
  signal.throwIfAborted();
  const size=checkPicture(input,file.type);
  const bitmap=await createImageBitmap(file);
  try{
    signal.throwIfAborted();
    if(!(bitmap.width===size.width&&bitmap.height===size.height)&&
      !(bitmap.height===size.width&&bitmap.width===size.height))throw Error('无法核对照片尺寸，请换一张。');
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const w=Math.round(scale*bitmap.width), h=Math.round(scale*bitmap.height);
    const c=canvas(Math.max(w,h),Math.min(w,h));
    // Fit a portrait shot along its long edge so that corner handles stay
    // separated in a narrow dialog. The feed mark still determines direction.
    if(w<h){
      c.translate(0,w);
      c.rotate(-Math.PI/2);
    }
    c.fillStyle='#fff';
    c.fillRect(0,0,w,h);
    c.drawImage(bitmap,0,0,w,h);
    return c.getImageData(0,0,c.canvas.width,c.canvas.height);
  }finally{
    bitmap.close();
  }
}

// A visible strip on a dark mat. Its demo faults are punched into pixels
// before any detection; re-importing the PNG exercises the very same reader.
export function specimen(lens:Lens,tag?:string){
  const paper=canvas(strip.length*density,strip.width*density);
  paper.scale(density,density);
  paper.fillStyle='#fffcf1';
  paper.fillRect(0,0,strip.length,strip.width);
  const dots=holes(lens.notes);
  paper.save();paper.translate(-15,0);printStrip(paper,0,dots);paper.restore();
  function punch(x:number,y:number){
    paper.fillStyle='#1a2423';
    paper.beginPath();
    paper.arc(x,y,strip.radius,0,Math.PI*2);
    paper.fill();
  }
  dots.forEach(({x,y},i)=>{
    if(i!==2)punch(x,i===4?trackY(rows[lens.notes[i]]+2):y);
    if(i===6)punch(x,trackY(rows[lens.notes[i]]+4));
  });
  const w=1600,h=728;
  const photo=canvas(w,h);
  const source=paper.getImageData(0,0,paper.canvas.width,paper.canvas.height);
  const image=photo.createImageData(w,h);
  const d=image.data;
  let seed=3189;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    const u=.994*(x-778)-.111*(y-368),v=.111*(x-778)+.994*(y-368);
    const depth=.89+.0001*u-.00016*v;
    const a=Math.floor(u/depth+source.width/2),b=Math.floor(v/depth+source.height/2);
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const grain=((seed>>>24)-128)*.12;
    if(a>=0&&a<source.width&&b>=0&&b<source.height){
      const j=(b*source.width+a)*4;
      for(let k=0;k<3;k++)d[i+k]=source.data[j+k]*(.88+.105*x/w)+grain;
    }else{
      const shade=grain+12*(1-y/h)+2*Math.sin(x*1.4+y*.2);
      d[i]=16+shade;d[i+1]=36+shade;d[i+2]=35+shade;
    }
    d[i+3]=255;
  }
  photo.putImageData(image,0,0);
  photo.fillStyle='#efc374';
  photo.fillRect(56,46,8,48);
  photo.font='600 32px "Microsoft YaHei",sans-serif';
  photo.fillText('模拟打孔样张'+(tag?'   /   '+tag+' 号':''),84,82);
  photo.font='26px "Microsoft YaHei",sans-serif';
  photo.fillStyle=cream;
  photo.fillText('180 × 41 毫米     /     '+lens.notes.map(n=>tracks[rows[n]]).join('   '),56,678);
  return photo.getImageData(0,0,w,h);
}

export function isSpecimen(image:Picture) {
  // The golden rule next to the "simulated" title survives common rotations
  // and JPEG/WebP compression. Never use a filename to identify a picture.
  const {width,height,data}=image;
  if(width!==1600||height!==728)return false;
  return [0,1,2,3].some(side=>[52,62,74,88].every(y=>{
    const a=side&1?1599-60:60, b=side&2?727-y:y;
    const i=4*(b*width+a);
    return Math.abs(data[i]-239)<28&&Math.abs(data[i+1]-195)<28&&Math.abs(data[i+2]-116)<28;
  }));
}

export function measured(beat:Beat){
  if(beat.state==='unclear')return '需复查';
  return beat.marks.map(m=>tracks[m.row]).join(' + ')||'无孔';
}

export function adviceFor(beat:Beat,verdict:string){
  if(beat.state==='missing'&&verdict==='建议换带')return '别急着补孔，其他拍有错孔或多孔，建议整条重做。';
  if(verdict==='请先复查')return '有孔位不清，请调四角或重拍，核实后再返工。';
  return advice[beat.state];
}

export function recommendation(beats:Beat[]){
  if(beats.some(b=>b.state==='unclear'))return '请先复查';
  if(beats.some(b=>b.state==='off'||b.state==='extra'))return '建议换带';
  if(beats.some(b=>b.state==='missing'))return '可补打';
  return '八拍对齐';
}

export function paintImage(element:HTMLCanvasElement,picture:Picture){
  element.width=picture.width;element.height=picture.height;
  const c=element.getContext('2d')!;
  const pixels=c.createImageData(picture.width,picture.height);
  pixels.data.set(picture.data);
  c.putImageData(pixels,0,0);
}

export function paintCheck(element:HTMLCanvasElement,paper:Picture,beats:Beat[],active:number){
  const full=canvas(paper.width,paper.height);
  paintImage(full.canvas,paper);
  const left=strip.lead-strip.step/2, span=strip.step*beats.length;
  element.width=span*density*2;
  element.height=strip.width*density*2;
  const c=element.getContext('2d')!;
  c.drawImage(full.canvas,left*density,0,span*density,paper.height,0,0,element.width,element.height);
  c.scale(density*2,density*2);
  c.fillStyle='#b47b2336';
  c.fillRect(active*strip.step,0,strip.step,strip.width);
  c.lineWidth=.5;
  for(const [i,beat] of beats.entries()){
    const x=strip.step*(i+.5);
    c.strokeStyle='#117054';
    c.beginPath();c.arc(x,trackY(beat.target),1.75,0,2*Math.PI);c.stroke();
    if(beat.state==='match')continue;
    for(const mark of beat.marks){
      c.strokeStyle=mark.uncertain?amber:rust;
      c.beginPath();c.arc(mark.x-left,mark.y,1.55,0,Math.PI*2);c.stroke();
    }
  }
}

export async function savePng(element:HTMLCanvasElement,name:string){
  const blob=await new Promise<Blob|null>(resolve=>element.toBlob(resolve,'image/png'));
  if(!blob)throw Error('图片生成失败，请重试。');
  const link=document.createElement('a');
  link.download=name+'.png';link.href=URL.createObjectURL(blob);
  window.setTimeout(()=>URL.revokeObjectURL(link.href),4000);
  link.click();
}

export function report(beats:Beat[],tempo:number,simulated:boolean,adjusted:boolean,tag?:string){
  // Only the verdicts and abstract geometry leave the browser.
  const c=canvas(1200,1550);
  function text(value:string,x:number,y:number,size=29,color=ink,bold=false){
    c.fillStyle=color;
    c.font=(bold?'600 ':'')+size+'px "Microsoft YaHei",sans-serif';
    c.fillText(value,x,y);
  }
  c.fillStyle=cream;c.fillRect(0,0,1200,1550);
  c.fillStyle=ink;c.fillRect(0,0,1200,210);
  c.font='bold 56px SimSun,serif';c.fillStyle=cream;
  c.fillText('手摇八音盒 · 孔位校对单',68,94);
  text((tag?tag+' 号 · ':'')+(simulated?'模拟打孔样张':'本地图片判读'),68,158,31,'#ffdf9e',true);
  text('15 音 C 大调    /    '+tempo+' 拍/分    /    180 × 41 毫米',408,158,29,cream);
  const issues=beats.filter(b=>b.state!=='match').length;
  const verdict=recommendation(beats);
  text(verdict,68,296,42,issues?rust:ink,true);
  text('需核对 '+issues+' 拍    ·    '+(adjusted?'手动调节':'自动定位'),404,295,29);
  text('拍',82,392,27,amber,true);text('距先送端',160,392,27,amber,true);
  text('目标',342,392,27,amber,true);text('读数',462,392,27,amber,true);
  text('判读',632,392,27,amber,true);text('操作',792,392,27,amber,true);
  for(const [i,beat] of beats.entries()){
    const y=470+i*92;
    c.fillStyle=beat.state!=='match'?'#f9e1be':i%2?'#f5eed9':'#faf6e8';
    c.fillRect(64,y-54,1072,88);
    text(String(i+1),88,y);
    text((strip.lead+i*strip.step)+' mm',160,y);
    text(tracks[beat.target],348,y,29,ink,true);
    const actual=measured(beat);
    text(actual.length>9?'多孔':actual,462,y,26);
    text(verdicts[beat.state],632,y,29,beat.state==='match'?ink:rust,true);
    const repair={match:'按顺序试听',missing:(verdict==='可补打'?'补孔':'新带')+'，距下边 '+(strip.width-trackY(beat.target))+' mm',
      off:'错孔，请换新带',extra:'多余孔，请换新带',unclear:'调四角或重新拍摄'}[beat.state];
    text(verdict==='请先复查'&&beat.state!=='match'?'复核后再处理':repair,792,y,26);
  }
  c.fillStyle='#ad914c';c.fillRect(68,1210,1064,2);
  text('复做前',68,1296,35,ink,true);
  text('以左侧先进纸、低音 C4 在下为准。孔径 2 毫米，轨距 2 毫米，拍距 12 毫米。',68,1362,27);
  text('先量校准尺，和原配纸带核对。错孔、多孔请重做整条。',68,1418,27);
  text('依据照片估算八个拍位。请检查实物，再用机芯试音。',68,1485,27,amber,true);
  return c.canvas;
}
