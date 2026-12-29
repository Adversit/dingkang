import {box, dot, fill, halo, plate, randomStream, spark, stroke, tau, wash} from '../stories/ink.mjs';
import {dial, drift, litGlass, metal, ring, smooth, windowClip} from './optics.mjs';

function iris(c){
  dot(c,0,0,93,'#030b20');
  dot(c,0,0,86,halo(c,0,0,86,'#482426','#fb9b3e'));
  const r=randomStream(2606);
  c.save();
  for(let i=0;i<260;i++){
    c.rotate(tau/260);
    const inner=29+r()*29;
    stroke(c,'M0 '+inner+' Q3 59 1 '+(73+r()*10),i%3?'#ffda7caf':'#562b26b0',.6+2*r());
  }
  c.restore();
  ring(c,0,0,85,'#ffe391',3);
  ring(c,0,0,76,'#ffebadab',1);
}

function tide(c,t,u,disc){
  box(c,-260,-260,520,520,wash(c,-260,200,'#035775','#124765','#0f2f52','#156083','#459fa4'));
  for(let i=0;i<31;i++){
    c.save();
    c.translate(Math.sin(i+t*.8)*17,-239+i*15);
    c.scale(1,.72+.34*Math.cos(t+i));
    stroke(c,'M-270 -41 C-70 -141 60 70 270 -43',i%3?'#bcf4de18':'#62edf132',1+i%8);
    c.restore();
  }
  c.save();c.translate(210-245*smooth(u*1.7),-20+22*Math.cos(t));
  c.rotate(-.18);c.scale(1+u*.37,1+u*.37);
  stroke(c,'M-293 -67 C-148 -19 -104 -153 11 -127 C121 -102 126 -22 338 -64','#172e4d',21);
  stroke(c,'M-310 -73 C-139 -27 -99 -158 11 -132 C125 -108 126 -28 348 -70','#4cbbb8',5);
  for(let i=0;i<5;i++){
    stroke(c,'M-206 '+(44+i*8)+' Q-33 '+(172+i*8)+' 180 '+(62+i*9),i%2?'#283659':'#70ccd676',3);
  }
  const blink=Math.pow(Math.max(0,1-Math.abs(u-.67)*8),1.35);
  const lid=1-.974*smooth(blink);
  const shape=new Path2D('M-140 4 Q-83 '+(-158*lid)+' 0 '+(-100*lid)+' Q68 '+(-95*lid)+' 132 -1 Q15 '+(200*lid)+' -140 4Z');
  stroke(c,shape,'#092035',16);stroke(c,shape,'#78c1b4',4);
  c.save();c.clip(shape);
  box(c,-150,-150,300,300,wash(c,-90,96,'#142448','#472945','#ffe4a5','#eda456'));
  c.translate(39-52*smooth((u-.21)*4)+9*smooth((u-.75)*5),2);
  disc(c);
  dot(c,0,0,51-12*smooth((u-.42)*6),'#020f23');
  dot(c,-28,-30,18,'#feffdc');
  dot(c,-15,-46,6,'#ffffe8');
  dot(c,41,25,7,'#ffffd6c1');
  c.restore();c.restore();
  for(let i=0;i<27;i++){
    const y=260-(t*(29+i%7*7)+i*236.97)%521;
    const x=Math.sin(i*11+t*.58)*(165+i%9*6);
    ring(c,x,y,2+i%9,'#bff6e881',1.2);
    dot(c,x-2,y-3,1.7,'#f6f8ce');
  }
}

function surround(c){
  const bronze=metal(c,248);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    box(c,0,-840,810,1680,wash(c,-496,430,'#092947','#196970','#0c3551','#081f31'));
    for(let i=0;i<12;i++){
      const k=230+i*49;
      stroke(c,'M'+k+' -685 L'+k+' -212 L'+(k+57)+' 0 L'+k+' 212 V720','#447e7f',1.5);
    }
    for(const k of [0,8,21,319,328])box(c,k,-830,3,1660,bronze);
    stroke(c,'M20 -345 Q60 -300 95 -303 L296 -180 V182 L18 358','#d5ad63',3);
    c.restore();
  }
  dot(c,0,12,287,'#020d1c66');
  dot(c,0,0,278,bronze);dot(c,0,0,265,'#132336');
  ring(c,0,0,259,'#cf9b59',2.4);dial(c,252,168,7,'#ffcd73');
  ring(c,0,0,227,bronze,14);ring(c,0,0,218,'#38191d',5);
  for(let i=0;i<8;i++){
    c.save();c.rotate((i+.5)*tau/8);
    dot(c,0,-244,9,'#412727');dot(c,0,-246,8,bronze);
    stroke(c,'M-4 -247L3 -244','#333340',2);
    c.restore();
  }
  fill(c,'M-62 -251L-49 -288H49L62 -251Z',bronze);
  box(c,-42,-284,84,31,'#271821');
  c.fillStyle='#ffdd87';c.textAlign='center';c.font='bold 26px Georgia,serif';
  c.fillText('902',0,-260);
}

export function ninthFloor(ratio){
  const brass=plate(surround,ratio,[-730,-804,1460,1608]);
  const disc=plate(iris,ratio*1.4,[-96,-96,192,192]);
  return (c,t,u)=>{
    brass(c);
    c.save();windowClip(c,217);
    tide(c,t,u,disc);
    c.restore();litGlass(c,216,t);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      c.translate(240*smooth((u+.015)*5.6),0);
      const bronze=metal(c,202);
      box(c,-2,-760,730,1520,wash(c,-524,521,'#0c2032','#21465b','#238088','#123452','#041129'));
      for(const x of [1,5,19,178,194]){
        box(c,x,-760,x===5?6:2,1520,bronze);
      }
      fill(c,'M23 0L172 -167V167Z','#071b36ae');
      stroke(c,'M24 0L171 -169V169Z M39 0L161 -142V142Z',bronze,2);
      for(let i=0;i<5;i++)stroke(c,'M54 0L149 '+(i*48-96),bronze,2);
      dot(c,106,0,25,bronze);dot(c,106,0,20,'#002943');
      spark(c,106,0,13,'#ffcd71');
      c.restore();
    }
    drift(c,t,'#aafffa5a');
  };
}
