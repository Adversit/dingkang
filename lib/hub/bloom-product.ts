/** The luminous trail, eight-note phrase and portrait are local to one performance. */
export const printSize = {width: 1440, height: 1920};
export const pitches = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26, 784, 880];
export const palettes = [
  {name:'月蓝', sky:'#475dcb', glow:'#83edff', ink:'#ffdfa5', shade:'#05091d'},
  {name:'绯霞', sky:'#8c245f', glow:'#ff9492', ink:'#ffe2cb', shade:'#21091c'},
  {name:'青岚', sky:'#005359', glow:'#70f7c4', ink:'#d9ffe3', shade:'#03171a'},
  {name:'琥珀', sky:'#8c3917', glow:'#ffad3e', ink:'#ffe3a9', shade:'#1c0c15'},
] as const;

export type BloomPoint = {x:number; y:number; move:boolean};
export type BloomDraft = {title:string; time:string; venue:string; palette:number; artOnly:boolean};

export function addLight(points:BloomPoint[], x:number, y:number, move:boolean) {
  const last=points.at(-1);
  if (last && !move && Math.hypot(last.x-x,last.y-y)<.022) return;
  if (points.length===160) points.shift();
  points.push({x,y,move});
}

export function lightPath(points:BloomPoint[], width=1000, height=1000) {
  return points.map(({x,y,move},i)=>{
    const a=Math.round((1+x)*width/2), b=Math.round((1-y)*height/2);
    if (!i||move) return 'M'+a+' '+b+'l.1 .1';
    const next=points[i+1];
    if (!next||next.move) return 'L'+a+' '+b;
    const cx=Math.round(a/2+(1+next.x)*width/4), cy=Math.round(b/2+(1-next.y)*height/4);
    return 'Q'+a+' '+b+' '+cx+' '+cy;
  }).join('');
}

// Use the same world scale as the live wings, shrinking only to clear the inscription.
export function projectLights(points:BloomPoint[], w:number, h:number) {
  let scale=(printSize.width/1100)/Math.min(w/1100,h/870);
  for (const {x,y} of points) {
    scale=Math.min(scale,1192/Math.max(1,Math.abs(x)*w),938/Math.max(1,Math.abs(y)*h));
  }
  return points.map(({x,y,move})=>({x:x*w*scale/1192,y:y*h*scale/938,move}));
}

export function scoreStars(notes:number[]) {
  return notes.map((note,i)=>({x:342+i*108,y:1769-note*11}));
}

export function pitch({x,y}:Pick<BloomPoint,'x'|'y'>) {
  return Math.round((y+1)*4+(x+1)/2);
}

export function phrase(points:BloomPoint[]) {
  const motif=[0,2,4,3,5,7,4,2];
  if (!points.length) return motif;
  if (points.length===1) {
    const root=pitch(points[0]);
    return motif.map(step=>9-Math.abs(9-root-step));
  }
  return motif.map((_,i)=>pitch(points[Math.round((points.length-1)*i/7)]));
}

/** The local cover already contains the complete wings. Extend just the outer sky. */
export async function posterFrame(ctx:CanvasRenderingContext2D) {
  const image=new Image();
  image.src='/assets/hub/bloom.webp';
  await image.decode();
  const w=1728, h=w*image.naturalHeight/image.naturalWidth;
  const x=(printSize.width-w)/2, y=(printSize.height-h)/2;
  ctx.save();
  ctx.drawImage(image,x,y,w,h);
  const sky=ctx.createLinearGradient(0,0,0,printSize.height);
  sky.addColorStop(0,'#110d30');
  sky.addColorStop(.22,'#050b23');
  sky.addColorStop(.28,'#050b2300');
  sky.addColorStop(.73,'#06092000');
  sky.addColorStop(.78,'#060920');
  sky.addColorStop(1,'#1b1230');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,printSize.width,printSize.height);
  ctx.fillStyle='#b6dfff';
  for(let i=1;i<=330;i++) {
    const px=(i*791.731+37*Math.cos(i))%printSize.width;
    const offset=(i*129.54+24*Math.sin(i))%476;
    const py=i%2 ? offset : printSize.height-offset;
    ctx.globalAlpha=.18+.51*Math.sin(i*23)**2;
    if (i%43===0) star(ctx,px,py,5);
    else {
      ctx.beginPath();
      ctx.arc(px,py,.45+i%5*.28,0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.restore();
}

type Surface = CanvasRenderingContext2D;

function star(ctx:Surface,x:number,y:number,r:number) {
  ctx.beginPath();
  ctx.moveTo(x-r,y);
  ctx.quadraticCurveTo(x,y,x,y-r*1.42);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.quadraticCurveTo(x,y,x,y+r*1.42);
  ctx.quadraticCurveTo(x,y,x-r,y);
  ctx.fill();
}

function filigree(ctx:Surface, ink:string) {
  ctx.save();
  ctx.strokeStyle=ink;
  ctx.fillStyle=ink;
  ctx.lineWidth=2;
  ctx.globalAlpha=.54;
  ctx.beginPath();
  ctx.roundRect(49,49,1342,1822,78);
  ctx.stroke();
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    ctx.save();
    ctx.translate(720,960);
    ctx.scale(sx,sy);
    ctx.translate(-720,-960);
    ctx.beginPath();
    ctx.moveTo(71,320);
    ctx.quadraticCurveTo(66,74,235,71);
    ctx.bezierCurveTo(170,84,116,99,124,145);
    ctx.quadraticCurveTo(137,170,164,127);
    ctx.bezierCurveTo(132,153,102,120,105,99);
    ctx.quadraticCurveTo(131,77,194,71);
    ctx.stroke();
    ctx.globalAlpha=.9;
    star(ctx,98,108,15);
    star(ctx,71,323,6);
    ctx.restore();
  }
  ctx.restore();
}

function paintTrail(ctx:Surface,points:BloomPoint[],color:string) {
  if (!points.length) return;
  ctx.save();
  ctx.translate(124,486);
  const path=new Path2D(lightPath(points,1192,938));
  ctx.globalCompositeOperation='lighter';
  ctx.strokeStyle=color;
  ctx.lineJoin=ctx.lineCap='round';
  ctx.shadowColor=color;
  ctx.shadowBlur=18;
  ctx.globalAlpha=.41;
  ctx.lineWidth=4.6;
  ctx.stroke(path);
  ctx.globalAlpha=.83;
  ctx.strokeStyle='#fff';
  ctx.lineWidth=1.5;
  ctx.stroke(path);
  ctx.fillStyle='#fff8ce';
  for (const [i,p] of points.entries()) {
    const x=(1+p.x)*596, y=(1-p.y)*469;
    if (p.move || i===points.length-1 || i%9===0) star(ctx,x,y,i%2 ? 8 : 12);
    for (let j=0;j<3;j++) {
      const a=i*4.5+j*13, r=14+j*12;
      ctx.beginPath();
      ctx.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,1.8-j*.45,0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function paintScore(ctx:Surface,notes:number[],color:string) {
  ctx.save();
  ctx.strokeStyle=color;
  ctx.fillStyle=color;
  ctx.lineWidth=2;
  ctx.beginPath();
  const stars=scoreStars(notes);
  stars.forEach(({x,y})=>ctx.lineTo(x,y));
  ctx.globalAlpha=.65;
  ctx.stroke();
  ctx.globalAlpha=1;
  ctx.shadowBlur=22;
  ctx.shadowColor=color;
  stars.forEach(({x,y},i)=>star(ctx,x,y,10+(i%3)*2));
  ctx.restore();
}

export function titleLines(title:string, measure:(t:string)=>number) {
  if (measure(title)<=1160) return [title];
  const center=title.length/2;
  const boundaries=Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(title),s=>s.index);
  const cut=boundaries.filter(i=>Math.abs(i-center)<=title.length*.18 && !/[，。！？：；、,.!?]/u.test(title[i]))
    .sort((a,b)=>Math.abs(a-center)-Math.abs(b-center))[0];
  if (cut) return [title.slice(0,cut).trim(),title.slice(cut).trim()];
  const glyphs=Array.from(new Intl.Segmenter('zh').segment(title),s=>s.segment);
  if (glyphs.length<2) return [title];
  const half=Math.ceil(glyphs.length/2);
  return [glyphs.slice(0,half).join(''),glyphs.slice(half).join('')];
}

function inscription(ctx:Surface,draft:BloomDraft,ink:string) {
  const title=draft.title.trim();
  const details=[draft.time.trim(),draft.venue.trim()].filter(Boolean);
  if (!title&&!details.length) return;
  const serif='Georgia,"Songti SC","STSong","SimSun",serif';
  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=ctx.strokeStyle=ink;
  ctx.font='bold 40px '+serif;
  ctx.fillText('邀  请  函',720,152);
  for (const side of [-1,1]) {
    ctx.beginPath();
    ctx.moveTo(720+side*127,151);
    ctx.lineTo(720+side*307,151);
    ctx.lineWidth=2;
    ctx.stroke();
    star(ctx,720+side*323,151,13);
  }
  ctx.shadowColor='#010317bf';
  ctx.shadowBlur=15;
  ctx.fillStyle='#fff9e7';
  ctx.font='bold 112px '+serif;
  const lines=titleLines(title,t=>ctx.measureText(t).width);
  if (lines.length===2) ctx.font='bold 88px '+serif;
  lines.forEach((line,i)=>ctx.fillText(line,720,314+(i-(lines.length-1)/2)*109,1160));
  if (details.length) {
    ctx.fillStyle='#fff8dc';
    ctx.font='600 56px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(details[0],720,details.length===2?1498:1536,1180);
    if (details.length===2) {
      ctx.fillStyle=ink;
      ctx.font='48px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText(details[1],720,1587,1180);
    }
  }
  ctx.restore();
}

/** This same full-size canvas is visible in the editor and is sent to the PNG encoder. */
export function paintInvitation(ctx:Surface, art:HTMLCanvasElement, points:BloomPoint[], notes:number[], draft:BloomDraft) {
  const {width,height}=printSize;
  const {sky,glow,ink,shade}=palettes[draft.palette];
  ctx.save();
  ctx.drawImage(art,0,0);
  if (draft.palette!==0) {
    const tint=ctx.createLinearGradient(100,60,1120,1860);
    tint.addColorStop(0,sky);
    tint.addColorStop(.58,glow);
    tint.addColorStop(1,sky);
    ctx.fillStyle=tint;
    ctx.globalCompositeOperation='color';
    ctx.globalAlpha=.8;
    ctx.fillRect(0,0,width,height);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;
  }
  const dark=ctx.createLinearGradient(0,0,0,height);
  dark.addColorStop(0,shade+'e0');
  dark.addColorStop(.15,shade+'67');
  dark.addColorStop(.31,shade+'00');
  dark.addColorStop(.66,shade+'00');
  dark.addColorStop(.79,shade+'b3');
  dark.addColorStop(1,shade+'f2');
  ctx.fillStyle=dark;
  ctx.fillRect(0,0,width,height);
  paintTrail(ctx,points,glow);
  filigree(ctx,ink);
  if (!draft.artOnly) inscription(ctx,draft,ink);
  paintScore(ctx,notes,ink);
  ctx.restore();
}
