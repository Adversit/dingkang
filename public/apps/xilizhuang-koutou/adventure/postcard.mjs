import {district} from './land.mjs';
import {endings} from './story.mjs';

// Called immediately after the draw, before the GPU's drawing buffer is cleared.
export function keepsake(source,journey,choice){
  const image=document.createElement('canvas');
  const w=image.width=source.width;
  const band=Math.round(Math.min(source.height*.205,w*.232));
  const h=image.height=source.height+band;
  const ctx=image.getContext('2d',{alpha:false});
  ctx.drawImage(source,0,0);
  const label=choice===null?district(journey.z):endings[choice].title;
  const serif=' "STKaiti","KaiTi","STSong","SimSun",serif';
  const left=Math.min(.072*w,.532*band);
  ctx.fillStyle='#fff6dc';
  ctx.fillRect(0,h-band,w,band);
  ctx.fillStyle='#2e4138';ctx.textBaseline='middle';
  ctx.font='bold '+band*.34+'px'+serif;
  ctx.fillText(label,left,h-.62*band,w-left-band*1.25);
  ctx.font='500 '+band*.176+'px'+serif;
  ctx.fillStyle='#825337';
  ctx.fillText('行唐　西李庄村 · 口头镇',left,h-.246*band,w-left-band*1.25);
  ctx.save();ctx.translate(w-left-.334*band,h-.501*band);ctx.rotate(-.086);
  const r=.321*band;
  ctx.fillStyle='#aa331a';ctx.fillRect(-r,-r,2*r,2*r);
  ctx.strokeStyle='#ffddb0';ctx.lineWidth=.035*r;
  ctx.strokeRect(-r*.88,-r*.88,1.76*r,1.76*r);
  ctx.fillStyle='#fff3c3';ctx.textAlign='center';
  ctx.font='bold '+r*.774+'px'+serif;
  for(const [i,text] of [...'枣铃赶集'].entries()){
    ctx.fillText(text,(i%2?1:-1)*r*.397,(i<2?-1:1)*r*.397);
  }
  ctx.restore();
  image.setAttribute('aria-label',label+' · 旅照');
  return image;
}
export function downloadImage(image){
  return new Promise((resolve,reject)=>{
    image.toBlob(file=>{
      if(!file){reject(Error('浏览器未能保存图片，请重新拍一张。'));return;}
      const anchor=document.createElement('a');
      anchor.href=URL.createObjectURL(file);
      anchor.download='枣铃赶集-'+image.getAttribute('aria-label').split(' · ')[0]+'.png';
      anchor.click();
      setTimeout(()=>URL.revokeObjectURL(anchor.href),1800);
      resolve(anchor.download);
    },'image/png');
  });
}
