import {beatAt} from './wind-song.mjs';

const tau=2*Math.PI;
const cream='#fff6ca';
const ink='#143d46';
const palettes=[
  ['#0f4356','#187c91','#92dfd7'],
  ['#7b2b28','#cd4830','#ff9170'],
];

function shape(c,fill,points){
  c.fillStyle=fill;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fill();
}
function disk(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}

function ridge(c,y,h,seed,drift,color,trees){
  const at=x=>{
    const v=(x+drift)*.008;
    return y+h*(.43*Math.cos(v*1.44+seed)+.34*Math.sin(v*2.1+seed*8)
      +.17*Math.cos(v*5+seed*10)+.05*Math.sin(v*12+seed)+.04*Math.cos(v*23));
  };
  c.beginPath();c.moveTo(-5,1280);
  for(let x=-5;x<732;x+=5)c.lineTo(x,at(x));
  c.lineTo(732,1280);c.fillStyle=color;c.fill();
  if(trees)for(let i=0;i<55;i++){
    const x=i*16-drift*.3;
    const height=(.65+.35*Math.cos(i*21))*trees,base=at(x)+11;
    shape(c,color,[x,base-height,x+height*.23,base,x-height*.23,base]);
  }
}

function village(c,time){
  c.save();
  c.translate(-time*15,0);
  for(let i=0;i<18;i++){
    const x=33+i*48;
    const y=858+29*Math.cos(i*2)+36*Math.sin(i*1.4);
    const h=30+10*Math.cos(i*9.2);
    c.fillStyle=i%3===1?'#f7c999':'#f2dfb5';
    c.fillRect(x-21,y-h,44,h);
    c.fillStyle='#af7e61';c.fillRect(x+11,y-h,13,h);
    c.fillStyle=ink;c.fillRect(x-3,y-16,8,16);c.fillRect(x-15,y-h+8,7,7);
    shape(c,ink,[x-30,y-h+2,x-16,y-h-13,x+12,y-h-13,x+30,y-h+2]);
    shape(c,'#4f6864',[x-30,y-h+2,x-16,y-h-13,x+12,y-h-13,x+5,y-h+2]);
    c.fillStyle='#e98f46';c.fillRect(x-16,y-h+9,6,5);
  }
  c.restore();
}

function sky(c,t){
  const bg=c.createLinearGradient(0,0,0,885);
  bg.addColorStop(0,'#71b6bf');bg.addColorStop(.36,'#fddeb3');
  bg.addColorStop(.7,'#ffa383');bg.addColorStop(1,'#efc697');
  c.fillStyle=bg;c.fillRect(0,0,720,1280);
  const x=470-13*t,y=517-6*t;
  const glow=c.createRadialGradient(x,y,62,x,y,310);
  glow.addColorStop(0,'#fff3a5c7');glow.addColorStop(1,'#fff4b000');
  disk(c,x,y,310,glow);disk(c,x,y,114,'#fff1b6');
  for(const r of [118,144,204]){
    c.beginPath();c.lineWidth=1.8;c.strokeStyle='#fff4cf96';c.arc(x,y,r,0,tau);c.stroke();
  }
  for(let i=0;i<9;i++){
    const y=224+39*i;
    const x=296+385*Math.sin(i*40+t*.055);
    c.fillStyle=i%3?'#fff0ca6a':'#ffefe196';
    c.beginPath();
    c.ellipse(x,y,148,4+i%4*2,.02,0,tau);
    c.ellipse(x-80,y+9,114,2+i%3*2,.006,0,tau);
    c.fill();
  }
  c.strokeStyle='#345563bb';c.lineWidth=3;
  for(let i=0;i<6;i++){
    const x=69+i*41+t*42,y=310-48*Math.sin(i)+19*Math.sin(i*.73+t);
    const wing=Math.sin(t*5-i)*6;
    c.beginPath();c.moveTo(x-13,y-4+wing);
    c.quadraticCurveTo(x-4,y-7,x,y+2);c.quadraticCurveTo(x+4,y-7,x+13,y-7+wing);c.stroke();
  }
  ridge(c,655,114,1,t*5,'#c48572');
  ridge(c,710,90,4,t*9,'#8b7672');
  ridge(c,781,83,6,t*14,'#497777',19);
  village(c,t);
  ridge(c,905,56,2,t*20,'#296067',43);
  ridge(c,984,81,5,t*34,'#123e48',62);
  const bottom=c.createLinearGradient(0,895,0,1280);
  bottom.addColorStop(0,'#0b323d00');bottom.addColorStop(.58,'#0a303b');bottom.addColorStop(1,'#092933');
  c.fillStyle=bottom;c.fillRect(0,895,720,385);
}

function swallow(c,palette,time){
  const [dark,body,tip]=palette;
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    // Flex only the spar outboard of the body.
    c.transform(1,.048*Math.cos(time*5),0,1,0,0);
    shape(c,dark,[0,-49,52,-29,112,-62,94,-14,51,18,21,22,45,95,0,53]);
    shape(c,body,[3,-39,48,-21,99,-49,82,-12,30,12,6,53]);
    shape(c,tip,[3,5,31,13,8,32,40,79,3,51]);
    shape(c,cream,[109,-60,86,-3,67,6,94,-40]);
    shape(c,cream,[75,-30,56,-11,23,-5,57,-5,78,-15]);
    shape(c,tip,[0,-33,29,-16,49,-20,9,-2]);
    c.strokeStyle='#f9c864';c.lineWidth=2;c.beginPath();c.moveTo(1,0);c.lineTo(92,-35);c.stroke();
    disk(c,41,-8,11,dark);disk(c,41,-8,8,'#ffca59');disk(c,41,-8,4,ink);
    c.restore();
  }
  shape(c,cream,[0,-55,11,-14,0,49,-11,-14]);
  shape(c,'#e79d39',[0,-55,11,-14,0,49]);
  disk(c,0,0,9,dark);disk(c,0,0,5,cream);
}

function kite(c,voice,song,t,index,beat){
  const sign=voice===0?-1:1;
  const phase=t+voice*2.37;
  const lane=song[index][voice];
  const prev=song[Math.max(0,index-1)][voice];
  const lift=prev+(lane-prev)*(.5-.5*Math.cos(Math.PI*Math.min(1,beat*1.6)));
  const x=360+sign*(140+38*Math.sin(phase*1.24))+21*Math.sin(phase*2.3);
  const y=475+voice*117-lift*66+38*Math.sin(phase*1.8);
  const accent=(song[index][2]&(1<<voice))!==0;
  const glow=(1-beat)**2;
  c.beginPath();c.strokeStyle='#fff6c8d6';c.lineWidth=2;
  c.moveTo(x,y);c.bezierCurveTo(x-sign*154,y+211,507+sign*26,824,368+sign*103,972);c.stroke();
  if(accent){
    c.strokeStyle='rgba(255,251,200,'+(.86*glow)+')';c.lineWidth=4;
    c.beginPath();c.arc(x,y,55+beat*133,0,tau);c.stroke();
    for(let i=0;i<12;i++){
      const angle=i*tau/12+phase;
      const r=70+beat*90+14*Math.cos(i*7);
      disk(c,x+r*Math.cos(angle),y+r*Math.sin(angle),4*glow,cream);
    }
  }
  c.save();
  c.translate(x,y);
  c.rotate(-sign*.19+.18*Math.sin(phase*2.8));
  const size=(voice===0?1.22:.99)+(accent ? .085 : .02)*glow;
  c.scale(size,size);
  for(const side of [-1,1]){
    const path=dist=>side*(39+dist*.14)+dist*.25*Math.sin(phase*5-dist*.066);
    c.beginPath();c.moveTo(path(0),80);
    for(let d=5;d<141;d+=5)c.lineTo(path(d),80+d);
    c.strokeStyle=palettes[voice][1];c.lineWidth=3;c.stroke();
    for(let d=20;d<142;d+=29){
      const x=path(d),y=80+d;
      shape(c,d%2?cream:palettes[voice][0],[x-10,y-6,x+10,y+4,x+9,y-5,x-9,y+5]);
    }
  }
  swallow(c,palettes[voice],phase);
  c.restore();
}

export function drawWind(c,song,t,players=0,compact=false){
  c.save();
  if(compact)c.translate(0,-292);
  const n=Math.max(0,beatAt(t));
  const beat=Math.min(1,t/.375-n);
  sky(c,t);
  kite(c,1,song,t,n,beat);
  kite(c,0,song,t,n,beat);
  if(!compact){
    c.fillStyle=ink;c.textAlign='center';
    c.font='bold 82px STKaiti,KaiTi,SimSun,serif';c.fillText('风过行唐',360,141);
    c.font='bold 32px system-ui,sans-serif';c.fillText('西李庄村    ·    口头镇',360,203);
    c.font='bold 36px system-ui,sans-serif';c.fillStyle='#ffdf96';
    c.fillText(['纸鸢同行  ·  试奏','纸鸢同行  ·  独奏','纸鸢同行  ·  合奏'][players],360,1063);
    for(let voice=0;voice<2;voice++){
      for(let i=0;i<20;i++){
        const x=72+29*i+8*Math.floor(i/5);
        const y=1129+voice*61-song[i][voice]*13;
        disk(c,x,y,i===n?12:7,i===n?cream:i<n?voice?'#ff9c70':'#7de4dc':'#507276');
      }
    }
  }
  c.restore();
}
