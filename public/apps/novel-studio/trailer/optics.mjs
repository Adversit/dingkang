import {box, dot, fill, halo, randomStream, spark, stroke, tau} from '../stories/ink.mjs';

export const clamp=x=>Math.max(0,Math.min(1,x));
export function smooth(x){
  const u=clamp(x);
  return u*u*(3-2*u);
}

export function ring(c,x,y,r,paint,width=1){
  c.strokeStyle=paint;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
}

export function windowClip(c,r){
  c.beginPath();c.arc(0,0,r,0,tau);c.clip();
}

export function metal(c,r){
  const gradient=c.createLinearGradient(-r,-r*.55,r,r*.65);
  const colors=['#65311d','#ffc874','#fff3bf','#bc742f','#713718','#b76b28','#fce2a3','#875131','#321924'];
  colors.forEach((tint,i)=>gradient.addColorStop(i/(colors.length-1),tint));
  return gradient;
}

export function dial(c,r,ticks,step,hue){
  c.save();c.lineCap='butt';
  for(let i=0;i<ticks;i++){
    c.rotate(tau/ticks);
    const main=i%step===0;
    box(c,main?-1.3:-.5,-r,main?2.6:1,main?12:5,hue);
  }
  c.restore();
}

export function litGlass(c,r,t,cold='#b8ebff'){
  c.save();
  windowClip(c,r);
  c.translate(r*.05*Math.sin(t),0);
  c.scale(r/200,r/200);
  const edge=c.createRadialGradient(0,0,120,0,0,212);
  edge.addColorStop(0,cold+'00');edge.addColorStop(.72,cold+'12');
  edge.addColorStop(.93,cold+'8c');edge.addColorStop(1,cold+'11');
  dot(c,0,0,225,edge);
  c.rotate(-.15+.08*Math.sin(t));
  fill(c,'M-183 -56Q-146 -187 10 -190Q-124 -165 -145 -85Z','#ffffef67');
  fill(c,'M-186 -36Q-188 -16 -180 12L-148 -71Z','#ffffff91');
  stroke(c,'M-132 -130Q-53 -196 36 -182 M141 115Q110 157 47 178','#fff7eeb6',2.4);
  c.restore();
  ring(c,0,0,r,cold+'bc',2);
  const a=-.8+.24*Math.sin(t*.78),x=r*Math.cos(a),y=r*Math.sin(a);
  dot(c,x,y,60,halo(c,x,y,60,cold+'84',cold+'00'));
  spark(c,x,y,8+3*Math.cos(t*4),'#fffeed');
}

export function drift(c,t,color,spread=720){
  const r=randomStream(1033);
  for(let i=0;i<56;i++){
    const x=(r()-.5)*spread*2;
    const y=720-((r()*1440+t*(30+r()*57))%1440);
    const z=r();
    dot(c,x+Math.sin(y*.009+i)*28,y,z*z*4+.6,color);
  }
}
