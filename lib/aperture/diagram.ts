import {projection, type Display, type View} from './pose';
import {finishes, stops} from './recipe';
import {faceText} from './emblem';

type Pen=CanvasRenderingContext2D;
const tau=2*Math.PI;

function disk(c:Pen,r:number,paint:string|CanvasGradient,inside=0) {
  c.fillStyle=paint;
  c.beginPath(); c.arc(0,0,r,0,tau);
  if (inside) c.arc(0,0,inside,0,tau,true);
  c.fill('evenodd');
}
function polish(c:Pen,d:number) {
  const g=c.createLinearGradient(-d,-d*.25,d,d*.34);
  for(const [i,color] of ['#676665','#eae6d9','#88847f','#f4ebd9','#90928e'].entries()) g.addColorStop(i/4,color);
  return g;
}
function blades(c:Pen,r:number,open:number,attached:boolean) {
  const inner=.69*open;
  const face=c.createRadialGradient(0,0,.03,0,0,r);
  face.addColorStop(0,'#252c31'); face.addColorStop(.69,'#45474c'); face.addColorStop(1,'#151719');
  disk(c,r,face,inner);
  for(let i=0;i<9;i++) {
    const theta=i*tau/9;
    const tip=theta+(1.17-open*.73);
    c.strokeStyle='#111418'; c.lineWidth=.01;
    c.beginPath(); c.moveTo(Math.cos(theta)*r,Math.sin(theta)*r);
    c.quadraticCurveTo(.54*r*Math.cos(theta+.32),.54*r*Math.sin(theta+.32),
      inner*Math.cos(tip),inner*Math.sin(tip)); c.stroke();
  }
  if (attached) disk(c,inner,'#030b17');
}
function glass(c:Pen,r:number,v:View) {
  const g=c.createRadialGradient(0,0,.05,0,0,r);
  g.addColorStop(0,'#070b1488');g.addColorStop(.51,'#071f4a53');g.addColorStop(.78,'#321a5e88');
  g.addColorStop(.91,'#155e83be');g.addColorStop(1,'#040b19');
  disk(c,r,g);
  c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip();
  c.translate(.19*Math.sin(v.yaw),.08*Math.sin(v.pitch));
  const beam=c.createLinearGradient(-r,-r*.42,r,r*.27);
  beam.addColorStop(0,'#026bff00');beam.addColorStop(.31,'#619fffa0');beam.addColorStop(.53,'#c6eaff44');
  beam.addColorStop(.78,'#ff869755');beam.addColorStop(1,'#ffbc7200');
  c.strokeStyle=beam;
  for(const [radius,width,a,b] of [[.75,.028,.1,6.26],[.64,.135,3.01,4.88],[.32,.024,1.67,4.19]]) {
    c.lineWidth=width; c.beginPath(); c.arc(0,0,r*radius,a,b); c.stroke();
  }
  const x=.22*Math.cos(v.yaw), y=-.28+.16*Math.sin(v.pitch);
  const glow=c.createRadialGradient(x,y,.01,x,y,.19);
  glow.addColorStop(0,'#fffbdf'); glow.addColorStop(.17,'#ff9e52c6');glow.addColorStop(1,'#ff531300');
  c.fillStyle=glow;c.fillRect(-r,-r,2*r,2*r);
  c.restore();
}

function end(c:Pen,i:number,view:View,rear:boolean,tilt:number) {
  const metal=polish(c,1.1);
  const rim=[1.21,1.215,1.20,1.135,1.104][i];
  if(view.open>.96) {
    c.save(); c.globalCompositeOperation='destination-out';
    disk(c,.85,'#000');
    c.restore();
  }
  disk(c,rim,metal,.78);
  if(i===0&&!rear) {
    disk(c,1.165,'#0f1114',.81);
    disk(c,1.178,finishes[view.finish].shell,1.135);
    disk(c,1.13,'#434342',1.119);
    disk(c,.906,'#595855',.889);
    c.save(); c.rotate(-tilt-view.roll); c.scale(1.125/768,1.125/768); c.translate(-768,-768);
    faceText(c,view.name); c.restore();
  } else if(i===2) {
    disk(c,1.12,'#c59148',.829);
    disk(c,.987,'#302f2a',.78);
    for(let j=0;j<9;j++) {
      c.save(); c.rotate(j*tau/9); c.translate(.916,0); disk(c,.022,'#ead7a9'); c.restore();
    }
    blades(c,.81,view.iris,!view.open);
  } else {
    disk(c,.98,i===4?'#55544f':'#232423',.646);
    disk(c,.86,metal,.761);
    disk(c,.749,'#181a1e',.661);
    for(let j=0;j<6;j++) {
      c.save(); c.rotate(j*tau/6+.15); c.translate(1.034,0);
      disk(c,.048,'#2e2c29'); c.fillStyle='#afaca8'; c.fillRect(-.032,-.004,.064,.008); c.restore();
    }
    if (i===4 && rear) for(let j=0;j<9;j++) {
      c.save(); c.rotate(3.15+j*.13); c.translate(.74,0);
      disk(c,.047,'#e4aa50'); disk(c,.025,'#fff5ca'); c.restore();
    }
  }
  if (i===0 || i===3 || i===4&&!view.open) {
    const r=i===0?.825:.68;
    if (i===0 && !view.open) blades(c,r,view.iris,true);
    if(i===3 || i===4) disk(c,r,'#051019');
    glass(c,r,view);
  }
}

function barrel(c:Pen,i:number,v:View,d:number,r:number,e:number,span:number,rear:boolean,tilt:number) {
  const shell=finishes[v.finish].shell;
  const front=-d*span,back=-front;
  const skin=i===0||i===3?shell:i===4?'#bbb8ae':'#23272a';
  const mix=c.createLinearGradient(0,-r,0,r);
  ['#16161671','#ffffff54','#ffffff11','#03050722','#03050788','#ffffff28','#11111188']
    .forEach((value,j)=>mix.addColorStop(j/6,value));
  const body=new Path2D();
  body.ellipse(back,0,e*r,r,0,-Math.PI/2,Math.PI/2);
  body.ellipse(front,0,e*r,r,0,Math.PI/2,3*Math.PI/2);
  body.closePath();
  c.fillStyle=skin;c.fill(body);
  c.save();
  c.clip(body);
  const faceAt=(t:number)=>front+(back-front)*(rear?1-t:t);
  const line=(t:number,width:number,color:string)=>{
    c.beginPath(); c.ellipse(faceAt(t),0,e*r,r,0,-Math.PI/2,Math.PI/2);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  };
  for(const x of [.026,.06,.111,.9,.96]) line(x,.016,x>.07?'#161617ef':'#efefebaa');
  if(i===0 || i===3) {
    line(.77,.052,'#242424');line(.77,.024,'#eeb760');
    line(.84,.036,'#181919');
  }
  if (i===1 || i===3) {
    for(let j=0;j<71;j++) {
      const a=Math.PI*(j+.5)/71;
      const start=Math.sin(a)*e*r;
      c.lineWidth=Math.sin(a)*.023;
      c.strokeStyle=i===1?'#08080a':'#0d0f0f88';
      c.beginPath(); c.moveTo(start+faceAt(.14),r*Math.cos(a));
      c.lineTo(start+faceAt(i===1?.74:.41),r*Math.cos(a)); c.stroke();
    }
  }
  if(i===2) {
    c.font='600 .11px Arial';
    c.textAlign='center';
    for(let j=-4;j<=4;j++) {
      const index=j+Math.round(v.stop);
      if(index<0 || index>7) continue;
      const a=j*.235;
      c.save();c.translate(Math.cos(a)*e*r,Math.sin(a)*r);c.rotate(-Math.PI/2);
      c.fillStyle=j===0?'#ff8233':'#fffbe6'; c.fillText(String(stops[index]),0,.039);c.restore();
    }
  }
  c.fillStyle=mix;c.fill(body);
  if(i===0 || i===3) {
    c.save();c.translate(faceAt(.51)+e*r*.917,.394*r);disk(c,.035,'#e8551f');c.restore();
  }
  c.restore();
  if(e<.012) return;
  c.save(); c.translate(front,0); c.scale(e,1);
  end(c,i,v,rear,tilt);
  c.restore();
}

/** Vector assembly plate, usable even if WebGL or its module cannot be loaded. */
export function createDiagram(canvas:HTMLCanvasElement):Display {
  const c=canvas.getContext('2d');
  if(!c) throw Error('无法使用画布');
  let targets:{x:number;y:number;r:number;d:number;index:number}[]=[];
  const render=(v:View,w:number,h:number)=>{
    if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
    c.clearRect(0,0,w,h);
    const p=projection(v,w,h), rear=p.az<0;
    const extent=Math.hypot(p.ax,p.ay);
    const tilt=extent<.001?0:Math.atan2(rear?-p.ay:p.ay,rear?p.ax:-p.ax);
    const order=rear?[0,1,2,3,4]:[4,3,2,1,0];
    targets=order.map(index=>({...p.groups[index],index}));
    for(const {x,y,r,d,index} of targets) {
      c.save();
      c.translate(x*w,y*h); c.rotate(tilt); c.scale(1/p.scale,1/p.scale);
      barrel(c,index,v,d,r,Math.abs(p.az),extent,rear,tilt);
      if(index===v.part-1) {
        c.strokeStyle='#ff8532'; c.lineWidth=.018;
        c.beginPath(); c.ellipse(-extent*d,0,r*Math.abs(p.az),r,0,0,tau);c.stroke();
      }
      c.restore();
    }
    return p.mark;
  };
  function select(x:number,y:number) {
    const nearest=targets.reduce((best,next)=>Math.hypot(next.x-x,next.y-y)<Math.hypot(best.x-x,best.y-y)?next:best);
    return nearest.index+1;
  }
  return {render,select,dispose(){targets=[];}};
}
