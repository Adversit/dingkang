import type {GardenView} from './types';

type Brush = CanvasRenderingContext2D;
const tau=2*Math.PI;
const pin=(i:number)=>({x:29+i%6*54,y:122+Math.floor(i/6)*54});

function oval(c:Brush,x:number,y:number,w:number,h:number,ink:string,angle=0) {
  c.fillStyle=ink;
  c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
}

function flower(c:Brush,color:string) {
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    oval(c,0,-5,3.2,5,'#fff9d1');
    oval(c,0,-4.6,2.1,4,color);
  }
  oval(c,0,0,4.2,4.2,'#ae4627');
  oval(c,0,-.7,3.5,3.5,'#ffee59');
}

function ice(c:Brush) {
  c.beginPath();
  for(let i=0;i<6;++i)c.lineTo(Math.sin(i*tau/6)*13.5,Math.cos(i*tau/6)*13.5);
  c.closePath();c.fillStyle='#208ee8';c.fill();
  c.strokeStyle='#d6ffff';c.lineWidth=1.7;c.stroke();
  c.strokeStyle='#fff';c.lineWidth=1.8;
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    c.beginPath();c.moveTo(0,0);c.lineTo(0,9.6);
    c.moveTo(-2.7,7.5);c.lineTo(0,5);c.lineTo(2.7,7.5);c.stroke();
  }
}

function bud(c:Brush,twin:boolean) {
  oval(c,0,0,11.5,11.5,twin?'#722495':'#ab2643');
  c.strokeStyle=twin?'#ffdaff':'#fff59a';c.lineWidth=1.7;c.stroke();
  for(const dir of [-1,1]){
    oval(c,dir*4.4,4.5,5,2.4,'#9eec67',-.56*dir);
    oval(c,dir*3.1,-2.5,3.8,6,twin?'#e2b3ff':'#ffae9a',.56*dir);
  }
  if(!twin)oval(c,0,-3.5,3,6,'#ffdf60');
  oval(c,0,-1,2.4,3,'#fffde3');
}

// Pin each root to the lower corner so the species and upper charge star
// stay legible even on a moving column. A bright rim previews the next move.
export function drawGarden(c:Brush,{garden,preview,recent,time,age}:GardenView) {
  const pair=garden.buds.filter(b=>b.paired&&b.layers);
  c.save();c.lineJoin=c.lineCap='round';
  if(pair.length===2){
    const [a,b]=pair.map(p=>pin(p.slot));
    const y=(a.y+b.y)/2+12;
    c.beginPath();c.moveTo(a.x,a.y);
    c.bezierCurveTo(a.x,y,a.x+22,y,a.x+42,y);
    c.lineTo(b.x-17,y);
    c.quadraticCurveTo(b.x,y,b.x,b.y);
    c.strokeStyle='#581e7f';c.lineWidth=5;c.stroke();
    c.setLineDash([6,6]);c.lineDashOffset=-time*14;
    c.strokeStyle=preview.includes(pair[0].slot)?'#fff993':'#ffd9ff';c.lineWidth=2.8;c.stroke();
    c.setLineDash([]);
  }
  for(const {slot,layers,paired} of garden.buds){
    const {x,y}=pin(slot);
    const lit=preview.includes(slot);
    const pop=recent.includes(slot)&&age<.72?Math.sin(age/.72*Math.PI):0;
    c.save();c.translate(x,y);
    if(lit||pop){
      const r=lit?20:15+pop*14;
      const halo=c.createRadialGradient(0,0,4,0,0,r);
      halo.addColorStop(0,'#ffee54');halo.addColorStop(.5,'#fff5a8df');halo.addColorStop(1,'#ffe66100');
      c.fillStyle=halo;c.fillRect(-r,-r,r*2,r*2);
      if(lit){
        oval(c,0,0,r-1,r-1,'#ffc62c96');c.lineWidth=3;c.strokeStyle='#ffffff';c.stroke();
      }
      if(pop){
        for(let i=0;i<8;i++){
          const angle=tau*i/8+age;
          const d=age*47+11;
          oval(c,Math.cos(angle)*d,Math.sin(angle)*d-age*16,pop*2.1,pop*4,i%2?'#ffffbd':'#ffa879',angle);
        }
      }
    }
    const k=(lit?1.19:layers?1:.83)+pop*.36;
    c.scale(k,k);
    oval(c,0,1.5,13.8,13.4,'#16254a');
    if(layers===2)ice(c);
    else if(layers===1)bud(c,paired);
    else flower(c,paired?'#e29dff':'#ff8057');
    c.restore();
  }
  c.restore();
}
