import type {ShortDefinition, ShortRound} from './types';

const width=1080;
const height=1440;
export const frameWidth=936;
export const frameHeight=1092;

// Repaint the finished board at print resolution. The transparent 3D layer is
// composited immediately, before the browser can clear its drawing buffer.
export function resultCard(game:ShortDefinition,round:ShortRound,layer:HTMLCanvasElement|null) {
  if(!round.result)throw new Error('请先完成这一局');
  const page=document.createElement('canvas');
  page.width=width;page.height=height;
  // This print surface is immediately read back for PNG. A CPU raster also
  // keeps translucent sea gradients stable across repeated exports.
  const c=page.getContext('2d',{willReadFrequently:true});
  if(!c)throw new Error('当前浏览器无法生成图片');
  c.fillStyle='#fff8e4';
  c.fillRect(0,0,width,height);
  c.beginPath();c.roundRect(28,28,width-56,height-56,34);
  c.strokeStyle=game.accent;c.lineWidth=4;c.stroke();

  c.fillStyle=game.accent;
  c.font='900 65px "Microsoft YaHei",system-ui,sans-serif';
  c.fillText(game.title,72,120);
  c.font='bold 53px "Microsoft YaHei",system-ui,sans-serif';
  c.textAlign='right';
  c.fillText(round.score+' 分',1008,114);
  c.save();
  c.translate(72,158);
  c.beginPath();c.roundRect(0,0,frameWidth,frameHeight,28);c.clip();
  c.scale(frameWidth/360,frameHeight/420);
  round.draw(c,true);
  if(layer?.dataset.modelReady==='true') c.drawImage(layer,0,0,360,420);
  c.restore();
  c.textAlign='left';
  c.fillStyle=game.accent;
  c.font='800 46px "Microsoft YaHei",system-ui,sans-serif';
  c.fillText(round.result.won?'挑战成功':'本局结束',72,1322);
  c.font='500 37px "Microsoft YaHei",system-ui,sans-serif';
  c.fillStyle='#244647';
  c.fillText(round.result.text,72,1379,frameWidth);
  return page;
}

export function downloadBlob(blob:Blob,filename:string) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download=filename;
  try {
    link.click();
  } finally {
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
}

export function downloadCard(card:HTMLCanvasElement,filename:string,signal:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    card.toBlob(blob=>{
      if(signal.aborted)return resolve();
      if(!blob)return reject(new Error('无法生成纪念卡，请重试。'));
      try {
        downloadBlob(blob,filename);
      } catch(error) {
        reject(error);
        return;
      }
      resolve();
    },'image/png');
  });
}
