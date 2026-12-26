import {flightCode} from './souvenir-qr.mjs';
import {negative} from './viewfinder-rules.mjs';

const panelWidth=960,panelHeight=540;
const paper='#fff0cd',pine='#123837',seal='#ae341c';
const serif='STKaiti,KaiTi,STSong,SimSun,serif';

export function printFrame(land,sight,stars){
  const image=document.createElement('canvas');
  image.width=panelWidth;image.height=panelHeight;
  const c=image.getContext('2d',{alpha:false});
  if(!c)throw Error('无法读取飞览画面');
  c.drawImage(land,...negative(land.width,land.height,land.clientHeight),0,0,panelWidth,panelHeight);
  return {image,sight,stars};
}

function medallion(c,x,y,r){
  c.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?r*.37:r;
    c.lineTo(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  c.closePath();c.fill();
}

export function triptych(canvas,frames){
  if(frames.length!==3)throw Error('三景尚未拍齐');
  canvas.width=1080;canvas.height=1980;
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)throw Error('无法打开三联相纸');
  c.fillStyle=paper;c.fillRect(0,0,1080,1980);
  c.lineWidth=2;c.strokeStyle='#bd8847';c.strokeRect(22,22,1036,1936);
  c.fillStyle=pine;c.textAlign='left';
  c.font='bold 69px '+serif;c.fillText('行唐寻影',61,108);
  c.fillStyle=seal;c.fillRect(363,54,86,55);
  c.fillStyle=paper;c.font='bold 29px '+serif;c.fillText('乡集',376,92);
  c.textAlign='right';c.fillStyle=pine;c.font='bold 33px '+serif;
  c.fillText('西李庄村  至  口头镇',1018,76);
  c.fillStyle='#77552e';c.font='24px system-ui,sans-serif';
  c.fillText('河北 · 行唐     /     5.32 公里',1018,113);
  frames.forEach(({image,sight,stars},i)=>{
    c.save();c.translate(60,143+i*554);
    c.drawImage(image,0,0);
    const grad=c.createLinearGradient(0,300,0,540);
    grad.addColorStop(0,'#0a243100');grad.addColorStop(1,'#061d2bed');
    c.fillStyle=grad;c.fillRect(0,300,960,240);
    c.fillStyle=paper;c.textAlign='left';c.font='bold 53px '+serif;
    c.fillText(sight.name,36,493);
    c.font='27px system-ui,sans-serif';c.fillStyle='#ffe4a9';
    c.fillText(sight.light+'   /   '+(sight.metres/1000).toFixed(2)+' km',224,491);
    for(let j=0;j<stars;j++)medallion(c,901-j*43,476,19);
    c.lineWidth=2;c.strokeStyle='#fff4d977';c.strokeRect(12,12,936,516);
    c.restore();
  });
  c.fillStyle=pine;c.font='bold 32px '+serif;c.textAlign='left';
  c.fillText('扫码一起飞览   ·   dingkang.vercel.app',61,1852);
  c.font='24px system-ui,sans-serif';
  c.fillText('三维游戏摄影  /  公开路网推算，非导航路线',61,1893);
  c.fillText('© OpenStreetMap contributors  ·  ODbL 1.0',61,1930);
  c.fillStyle='#fff';c.fillRect(857,1792,164,164);
  c.fillStyle='#102e2b';
  flightCode.forEach((row,y)=>{
    for(let x=0;x<row.length;x++)if(row[x]==='1')c.fillRect(873+x*4,1808+y*4,4,4);
  });
}
