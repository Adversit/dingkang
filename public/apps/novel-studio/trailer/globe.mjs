import {box, dot, fill, halo, plate, randomStream, stars, stroke, wash} from '../stories/ink.mjs';
import {tramBody} from '../stories/snow.mjs';
import {dial, drift, litGlass, metal, ring, smooth, windowClip} from './optics.mjs';

function winter(c){
  box(c,-246,-246,492,492,wash(c,-246,206,'#14163d','#195896','#6ec9dd','#ffeeb6','#e5ffff'));
  c.save();c.translate(-340,-295);stars(c,295,376,506);c.restore();
  dot(c,70,-88,96,halo(c,70,-88,96,'#d1efffbe','#5788ee02'));
  dot(c,70,-88,68,wash(c,-149,-31,'#fffdee','#ecf1ea','#9ecce4'));
  const r=randomStream(1012);
  for(let i=0;i<40;i++){
    const angle=i*2.39;
    const dx=Math.cos(angle)*r()*52,dy=Math.sin(angle)*r()*56;
    dot(c,70+dx,-88+dy,r()*8,'#66a7db46');
  }
  for(let j=0;j<4;j++){
    c.save();c.translate(0,j*61-33);
    fill(c,'M-276 41 L-210 8 -179 -10 -146 -47 -112 -22 -95 -36 -63 -30 -15 8 36 18 104 -4 164 -60 203 -34 240 -17 315 -58V287H-274Z',
      wash(c,-56,60,'#edfff4','#6b9cc8','#344f88'));
    for(let i=0;i<64;i++){
      c.save();c.translate(r()*500-250,14+r()*14);c.scale(.2+j*.13,r()*.56+.22);
      fill(c,'M-16 18L-8 1H-14L-5 -15H-10L0 -40L10 -15L6 -15L14 1L9 1L16 18H2V28H-2V18Z',j>1?'#183661':'#4678a3');
      stroke(c,'M-10 -15 L0 -40L6 -17 M-13 1L-4 -16','#ddf7fc',2);
      c.restore();
    }
    c.restore();
  }
  c.save();c.rotate(-.105);
  for(let i=-250;i<252;i+=59){
    fill(c,'M'+i+' 58v130h9V99q21 -58 49 0V58Z','#18284e');
    box(c,i+2,68,3,138,'#5985aa');
  }
  box(c,-246,57,512,14,'#151d3b');
  box(c,-246,55,512,4,'#ffeebc');
  stroke(c,'M-250 -50 L265 -50','#162849',1.6);
  for(const x of [-162,144]){
    box(c,x,-104,5,159,'#19234d');
    stroke(c,'M'+x+' -52l23 -26m-40 0h48','#173555',3);
    dot(c,x,-88,30,halo(c,x,-88,30,'#ffb042df','#ffbf5500'));
    dot(c,x,-88,4,'#fffac8');
  }
  c.restore();
}

function flurry(c,t,u,layer){
  for(let i=0;i<124;i++){
    const speed=60+i%17*5+layer*48;
    const dy=(i*47+t*speed+u*93)%515-256;
    const dx=(i*137.86+t*25+u*136)%580-290;
    const x=dx+Math.sin(i+dy*.018)*15;
    dot(c,x,dy,.6+i%4*.46+layer*.84,layer?'#ffffffbd':'#fcffffd7');
  }
}

function ticket(c,u){
  c.save();
  c.translate(144+14*Math.sin(u*5),186+75*(1-smooth((u-.15)*3)));
  c.rotate(-.26+.08*Math.sin(u*4));
  const paper='M-122 -52 H124V-7Q106 0 124 7V52H-122V7Q-107 0 -122 -7Z';
  c.shadowColor='#10103d96';c.shadowBlur=18;c.shadowOffsetY=8;
  fill(c,paper,wash(c,-50,54,'#fff8de','#fdcf8c','#ffc265'));
  c.shadowColor='transparent';
  const ink='#882428';
  c.setLineDash([3,5]);stroke(c,'M46 -51V51',ink,2);c.setLineDash([]);
  box(c,-111,-43,148,23,ink);
  c.font='bold 16px sans-serif';c.fillStyle='#fff5ce';c.fillText('旷 野 初 雪',-88,-25);
  c.fillStyle=ink;c.font='bold 47px Georgia, serif';c.fillText('00:17',-96,25);
  c.font='bold 14px monospace';c.fillText('06',74,38);
  for(let i=0;i<19;i++)box(c,53+3*i,-42,i%3===1?1:2.4,62,ink);
  c.restore();
}

export function globe(ratio){
  const winterPlate=plate(winter,ratio,[-248,-248,496,496]);
  return (c,t,u)=>{
    box(c,-880,-870,1760,1740,wash(c,-742,320,'#010624','#164879','#072a55','#110f2c'));
    for(let i=0;i<68;i++){
      const x=630*Math.cos(i*2.23)+Math.sin(t*.72+i)*22;
      const y=580*Math.sin(i*3.82)+i*1.2;
      const r=14+i%13*3;
      dot(c,x,y,r,i%5===0?'#f7be6630':'#5ee6ff19');
      ring(c,x,y,r,'#c7ffff1c',1.5);
    }
    drift(c,t,'#fffffab0');
    const base=metal(c,213);
    dot(c,-18,262,387,'#07122bdd',53);dot(c,-18,271,332,'#294869a3',17);
    dot(c,0,0,417,halo(c,0,0,417,'#8ebfffcd','#5cc6ff00'));
    c.save();windowClip(c,244);winterPlate(c);
    flurry(c,t,u,0);
    c.save();
    c.rotate(-.105);c.translate(-388+446*smooth(u*1.66),53);
    c.scale(.72,.72);tramBody(c);c.restore();
    if(u>.44){
      const x=-183+213*smooth((u-.42)*3.6);
      const edge=c.createLinearGradient(x-36,0,x+24,0);
      edge.addColorStop(0,'#5194d300');edge.addColorStop(.42,'#f3fcff');edge.addColorStop(1,'#5194d300');
      c.save();c.beginPath();c.rect(-250,-246,x+250,492);c.clip();
      winterPlate(c);flurry(c,t,u,0);c.restore();
      box(c,x-36,-190,60,345,edge);
    }
    flurry(c,t,u,1);c.restore();
    litGlass(c,244,t);
    c.save();c.translate(0,212);c.scale(1,.175);
    dot(c,0,0,179,'#162341');ring(c,0,0,177,base,14);c.restore();
    fill(c,'M-183 213Q0 261 183 213 L210 261 Q0 303 -210 261Z',base);
    stroke(c,'M-203 250Q0 289 202 250','#63331c',5);
    c.save();c.translate(0,242);c.scale(1,.18);dial(c,201,94,2,'#ffdd9c');c.restore();
    ticket(c,u);
  };
}
