import {PLACES,isWhite,motifs,hasSeal} from './rules.mjs';

export function surface(w,h=w) {
  const canvas = document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  return canvas;
}

function petal(ctx,x,y,r,diamond) {
  ctx.beginPath();
  if(diamond) {
    ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.closePath();
  } else ctx.arc(x,y,r*.85,0,2*Math.PI);
  ctx.fill();
}

// A repeated negative-space pattern. Each stamped part of the cloth resists dye.
export function printCloth(ctx,mask,cols=3,rows=3,square=false) {
  const {width,height}=ctx.canvas;
  ctx.save();
  ctx.scale(width/(cols*8),height/(rows*8));
  const ink=ctx.createLinearGradient(0,0,cols*8,rows*8);
  ink.addColorStop(0,'#153a71'); ink.addColorStop(.44,'#2364a4'); ink.addColorStop(1,'#153863');
  ctx.fillStyle=ink;
  ctx.fillRect(0,0,8*cols,8*rows);
  for(let y=0;y<8*rows;y++)for(let x=0;x<8*cols;x++){
    const white=isWhite(mask,x%8,y%8);
    if(square) {
      ctx.fillStyle=white?'#fff5d9':'#356197';
      ctx.beginPath();ctx.roundRect(x+.04,y+.04,.92,.92,.12);ctx.fill();
      if(!white)continue;
    }
    ctx.fillStyle=white?(square?'#173e72':'#fff5d9'):'#e1eceb7c';
    const rx=x+.5,ry=y+.5;
    petal(ctx,rx,ry,white?.435:.085,(x+y)%2===0);
    if(white) {
      ctx.fillStyle=square?'#fff5d9':'#214d80';
      petal(ctx,rx,ry,.128,true);
      ctx.fillStyle=square?'#173e72':'#fff5d9';
      for(const dx of [-.36,.36])for(const dy of [-.36,.36])petal(ctx,rx+dx,ry+dy,.06,false);
    }
  }
  if(!square){
    ctx.strokeStyle='#e3edeeaa';ctx.lineWidth=.07;
    for(const x of [.12,.28,cols*8-.12,cols*8-.28]){
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,rows*8);ctx.stroke();
    }
  }
  ctx.restore();
}

export function makeCloth(mask) {
  const canvas=surface(512,640);
  printCloth(canvas.getContext('2d'),mask||motifs[0].mask,4,5);
  return canvas;
}

export function makeBoard(label,background='#4d2720',foreground='#ffda88',tall=false) {
  const canvas=surface(tall?128:640,tall?768:164),ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=foreground;
  for(const offset of [5,11]){
    ctx.lineWidth=offset===5?3:1.5;
    ctx.strokeRect(offset,offset,w-offset*2,h-offset*2);
  }
  ctx.fillStyle=foreground;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+(tall?83:Math.min(120,Math.floor(590/label.length)))+'px "STKaiti","KaiTi","SimSun",serif';
  if(tall)[...label].forEach((c,i)=>ctx.fillText(c,w/2,51+(h-92)/label.length*(i+.5)));
  else{
    ctx.letterSpacing='12px';
    ctx.fillText(label,w/2+5,h/2+8,w-60);
  }
  return canvas;
}

export function postcard(view,fair) {
  const portrait=view.height>view.width;
  const w=portrait?1000:1440,h=portrait?1430:1000;
  const paper=surface(w,h),ctx=paper.getContext('2d');
  ctx.fillStyle='#fff6dc';ctx.fillRect(0,0,w,h);
  ctx.save();
  const bottom=portrait?305:258,gap=36;
  const pw=w-2*gap,ph=h-bottom-gap;
  const scale=Math.max(pw/view.width,ph/view.height);
  ctx.beginPath();ctx.roundRect(gap,gap,pw,ph,8);ctx.clip();
  ctx.drawImage(view,(w-view.width*scale)/2,gap+(ph-view.height*scale)/2,view.width*scale,view.height*scale);
  ctx.restore();
  const band=surface(w,160);
  printCloth(band.getContext('2d'),fair.print||motifs[0].mask,portrait?6:9,1);
  ctx.drawImage(band,0,h-26,w,160);
  const origin=h-bottom+84;
  ctx.fillStyle='#283433';ctx.font='bold 60px "STKaiti","KaiTi","SimSun",serif';
  ctx.fillText('西李庄到口头集',52,origin);
  ctx.font='32px "Microsoft YaHei",sans-serif';ctx.fillStyle='#674932';
  ctx.fillText('河北 · 行唐县口头镇  /  '+PLACES[fair.place].title,56,origin+65);
  const start=portrait?64:w-408;
  Object.entries(PLACES).forEach(([key,place],i)=>{
    const earned=hasSeal(fair,key);
    ctx.save();ctx.translate(start+i*98+34,origin+(portrait?145:19));ctx.rotate((i%2?.05:-.08));
    ctx.lineWidth=4;ctx.fillStyle=ctx.strokeStyle=earned?'#ad3d2b':'#c3b997';
    ctx.beginPath();ctx.roundRect(-36,-36,72,72,8);ctx.stroke();
    ctx.font='bold 46px "STKaiti","KaiTi","SimSun",serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(place.seal,0,3);ctx.restore();
  });
  return paper;
}
