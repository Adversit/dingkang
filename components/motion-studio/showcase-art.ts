import type {Clip} from './project';

export const tau=2*Math.PI;
export function ease(from:number,to:number,t:number){
  const p=Math.max(0,Math.min(1,(t-from)/(to-from)));
  return p*p*(3-2*p);
}

// The dial is printed only once. Its raised bezel, compass needle and pivot are separate meshes.
export function dial(){
  const face=document.createElement('canvas');
  face.width=face.height=1024;
  const c=face.getContext('2d')!;
  c.translate(512,512);
  const ring=(x:number,y:number,r:number,color:string,line=1)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=line;c.stroke();
  };
  const enamel=c.createRadialGradient(-171,-330,10,0,0,550);
  enamel.addColorStop(0,'#267870');enamel.addColorStop(.63,'#0d4144');enamel.addColorStop(1,'#041d27');
  c.fillStyle=enamel;c.fillRect(-512,-512,1024,1024);
  for(let i=0;i<1850;i++){
    const theta=i*2.39996323,r=480*Math.sqrt(i/1850);
    c.fillStyle=i%33?'#ace0d126':'#fff4c8ac';
    c.beginPath();c.arc(Math.cos(theta)*r,Math.sin(theta)*r,i%33?1:2.7,0,tau);c.fill();
  }
  for(const r of [88,109,181,252,301,311,369,382,432,467,480])ring(0,0,r,'#fdd38a99',r===369?3:1.8);
  c.save();
  for(let i=0;i<30;i++){
    c.rotate(tau/30);ring(97,0,196,'#51a99d4f',1.4);
  }
  c.restore();
  for(let i=0;i<120;i++){
    c.save();c.rotate(tau*i/120);
    const big=i%10===0,mid=i%5===0;
    c.fillStyle=big?'#ffe4a1':mid?'#e2b866':'#a99965';
    const len=big?40:mid?28:14;
    c.fillRect(big?-4:-1.35,-466,big?8:2.7,len);
    if(big){
      c.fillStyle='#ffe4a1';
      c.beginPath();c.moveTo(0,-419);c.lineTo(-6,-407);c.lineTo(0,-395);c.lineTo(6,-407);c.fill();
    }
    c.restore();
  }
  for(let i=0;i<16;i++){
    c.save();c.rotate(tau*i/16);
    const len=i%4===0?331:i%2===0?268:195;
    c.lineWidth=1.7;c.strokeStyle='#fff3bcaa';
    for(const side of [-1,1]){
      c.fillStyle=side===-1?'#ebc173':'#92542e';
      c.beginPath();c.moveTo(0,-len);c.lineTo(14*side,-93);c.lineTo(0,-84);c.closePath();c.fill();c.stroke();
    }
    c.restore();
  }
  for(let i=0;i<4;i++){
    c.save();c.rotate(i*tau/4);c.translate(0,-347);c.rotate(-i*tau/4);
    c.font='bold 33px KaiTi, serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#ffe6b2';c.fillText('北东南西'[i],0,0);c.restore();
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8,x=Math.sin(a)*337,y=Math.cos(a)*337;
    c.fillStyle='#ffe4a1';
    c.beginPath();c.arc(x,y,11,0,tau);c.fill();
    c.fillStyle='#0a3838';c.beginPath();c.ellipse(x+2,y,9*Math.abs(Math.cos(a)),10,0,0,tau);c.fill();
  }
  return face;
}

type Ctx=CanvasRenderingContext2D;

export function studio(c:Ctx,t:number,clip:Clip){
  const w=c.canvas.width,h=c.canvas.height,size=Math.min(w,h);
  const settle=ease(1.2,5.9,t);
  const x=w*(.5-(clip.portrait?0:.218)*settle);
  const y=h*(.49-(clip.portrait?.13:.056)*settle);
  const radius=size*(clip.portrait?.35:.298);
  const mood=c.createRadialGradient(x-radius*.24,y-radius*.55,0,x,y,Math.max(w,h)*.84);
  mood.addColorStop(0,'#155c58');mood.addColorStop(.46,'#052c31');mood.addColorStop(1,'#020c16');
  c.fillStyle=mood;c.fillRect(0,0,w,h);
  const shaft=c.createLinearGradient(x-size*.4,0,x+size*.24,0);
  shaft.addColorStop(0,'#b8ffdf00');shaft.addColorStop(.55,'#b8ffdf18');shaft.addColorStop(1,'#b8ffdf00');
  c.save();c.transform(1,0,-.35,1,size*.16,0);c.fillStyle=shaft;c.fillRect(0,0,2*w,h);c.restore();
  const halo=c.createRadialGradient(x,y,0,x,y,1.6*radius);
  halo.addColorStop(0,clip.accent+'44');halo.addColorStop(.78,clip.accent+'1f');halo.addColorStop(1,clip.accent+'00');
  c.fillStyle=halo;c.fillRect(0,0,w,h);
  c.save();c.translate(x,y);
  for(let i=0;i<4;i++){
    c.lineWidth=size/1050;c.strokeStyle=clip.accent+(i===0?'60':'30');
    c.beginPath();c.arc(0,0,radius*[1.29,1.35,1.55,1.57][i],0,tau);c.stroke();
  }
  c.restore();
  const floor=c.createLinearGradient(0,y+radius*.5,0,y+radius*1.85);
  floor.addColorStop(0,'#02111900');floor.addColorStop(.57,'#061a21c9');floor.addColorStop(1,'#03131b');
  c.fillStyle=floor;c.fillRect(0,0,w,h);
  c.save();c.translate(x,y+radius*1.16);c.scale(1,.14);
  const glow=c.createRadialGradient(0,0,0,0,0,radius*1.78);
  glow.addColorStop(0,'#020815');glow.addColorStop(.49,'#0e4f53');glow.addColorStop(1,'#12363600');
  c.fillStyle=glow;c.fillRect(-w,-h*2,2*w,4*h);c.restore();
  // Fine grains follow fixed paths so a seek reproduces the frame.
  for(let i=0;i<160;i++){
    const phase=i*7.31+clip.seed;
    const u=(Math.sin(phase*21.7)+1)*.5,v=(Math.sin(phase*15.1+2)+1)*.5;
    c.globalAlpha=.18+.31*Math.pow(Math.cos(phase+t*.84),6);
    c.fillStyle=clip.accent;
    c.beginPath();c.arc(w*u+Math.sin(t*.5+phase)*size*.01,h*v-size*t*.016,size*(.0006+u*.0017),0,tau);c.fill();
  }
  c.globalAlpha=1;
  return {x,y,radius};
}

export function caption(c:Ctx,t:number,clip:Clip){
  const w=c.canvas.width,h=c.canvas.height,s=Math.min(w,h);
  const show=ease(5.04,6.22,t);
  if(!show)return;
  const x=w*(clip.portrait?.5:.73),y=h*(clip.portrait?.737:.446);
  const span=w*(clip.portrait?.88:.458);
  const text=(value:string,weight:string,start:number,dy:number,altitude:number)=>{
    const fade=ease(start,start+.89,t);
    let size=altitude*s;
    const family='"Noto Serif SC","STSong","SimSun",serif';
    c.font=weight+' '+size+'px '+family;
    size*=Math.min(1,span/(c.measureText(value).width||1));
    c.font=weight+' '+size+'px '+family;
    c.globalAlpha=fade;
    c.fillText(value,x,dy+(1-fade)*s*.04);
  };
  c.textAlign='center';c.textBaseline='middle';
  const heading=c.createLinearGradient(0,y-.075*s,0,y+.075*s);
  heading.addColorStop(0,'#fffdf1');heading.addColorStop(.52,'#fff6cd');heading.addColorStop(1,'#deab60');
  c.fillStyle=heading;
  text(clip.title,'700',5.25,y,clip.portrait?.126:.108);
  c.globalAlpha=show;c.fillStyle=clip.accent;
  const l=span*.245*show;
  for(const side of [-1,1])c.fillRect(x+side*s*.025,y+s*.1,side*l,s*.00175);
  c.save();c.translate(x,y+s*.1);c.rotate(Math.PI/4);c.fillRect(-s*.008,-s*.008,s*.016,s*.016);c.restore();
  c.fillStyle='#f6e6c1';text(clip.signature,'500',5.82,y+s*.179,clip.portrait?.056:.046);
  c.globalAlpha=1;
}
