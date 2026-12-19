import {circle,rect,line,txt,reducedMotion} from './core.mjs';

// The playable 960×620 area sits between two 128-pixel margins for the score.
export const chartNames=['星舟','菱光','飞羽'];
export const margin=128;
export const stageHeight=620+2*margin;
export const colors=['#7befd8','#ffd97d','#ffa6c4'];
export const marks=['◆','✦','●'];

export function oval(c,x,y,rx,ry,fill,stroke) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  c.fillStyle=fill;c.fill();
  if (stroke) {c.lineWidth=3;c.strokeStyle=stroke;c.stroke();}
}

export function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

export function glint(c,x,y,r,color) {
  c.beginPath();
  c.moveTo(x,y-r);
  c.quadraticCurveTo(x+1,y-1,x+r*.8,y);
  c.quadraticCurveTo(x+1,y+1,x,y+r);
  c.quadraticCurveTo(x-1,y+1,x-r*.8,y);
  c.quadraticCurveTo(x-1,y-1,x,y-r);
  c.fillStyle=color;
  c.fill();
}

function scenery(c,chapter) {
  const schemes=[
    ['#112e56','#265d80','#ecc794','#185975','#071d45'],
    ['#110f37','#473c84','#e6a7aa','#253466','#101237'],
    ['#21143c','#864974','#ffd888','#944d66','#251b42'],
  ];
  const [dark,sky,light,sea,deep]=schemes[chapter];
  const horizon=chapter===0?38:chapter===2?435:507;
  const g=c.createLinearGradient(0,-margin,0,horizon);
  g.addColorStop(0,dark);g.addColorStop(.61,sky);g.addColorStop(1,light);
  c.fillStyle=g;c.fillRect(0,-margin,960,horizon+margin);
  const x=chapter===0?684:chapter===1?650:475;
  const y=chapter===0?-25:chapter===1?98:184;
  glow(c,x,y,chapter===2?480:296,'#ffcb9177');
  circle(c,x,y,chapter===2?137:68,'#ffebb6');
  if(chapter===1) circle(c,x+23,y-21,61,'#463976');
  for(let j=0;j<3;j++) {
    c.beginPath();
    c.moveTo(0,horizon);
    for(let i=0;i<=960;i+=20) {
      const a=i/960;
      c.lineTo(i,horizon-16-(Math.cos(i*.061+j*20)*9+Math.cos(i*.02+j*11)*29+Math.abs(.5-a)*238)*(3-j)/3);
    }
    c.lineTo(960,horizon);c.closePath();
    c.fillStyle=[dark+'70',dark+'bf',dark][j];c.fill();
  }
  const water=c.createLinearGradient(0,horizon,0,620+margin);
  water.addColorStop(0,light);
  water.addColorStop(chapter===0 ? .08 : .23,sea);
  water.addColorStop(1,deep);
  c.fillStyle=water;
  c.fillRect(0,horizon,960,620+margin-horizon);
  for(let i=0;i<190;i++) {
    const y=horizon+(i*173)%(620+margin-horizon);
    const x=(i*313+12)%960;
    const w=(i%19)*3+4;
    rect(c,x-w,y,w*2,2+i%4,3,i%3?'#cdeeff32':'#cdeeff17');
  }
  for(let i=0;i<240;i++) {
    const x=(i*253+Math.sin(i*48)*64+92)%960,y=(i*131+Math.cos(i*23)*72+91)%(horizon+margin)-margin;
    circle(c,x,y,1+i%3*.75,'#ffffff85');
  }
  for (let j=0;j<18;j++) {
    const px=(j*151+31)%960,py=horizon+(j*241+23)%(620+margin-horizon);
    glint(c,px,py,j%4+5,'#dfedff8f');
  }
}

export function panorama(c,game,chapter) {
  if(!game.background) {
    const layer=document.createElement('canvas');
    layer.width=960;layer.height=stageHeight;
    const bg=layer.getContext('2d');
    bg.translate(0,margin);
    scenery(bg,chapter);
    game.background=layer;
  }
  c.drawImage(game.background,0,-margin);
  if(reducedMotion())return;
  for(let i=0;i<17;i++) {
    const x=(i*163+18)%960, y=(i*241+23)%stageHeight-margin;
    glint(c,x,y,7+Math.sin(game.time*2+i*2.42)*5,'#fff7ce');
  }
}

export function melody(c,notes,completed,active=-1) {
  rect(c,38,-108,884,87,43,'#081433bf','#ffe5a452');
  for(let i=0;i<12;i++) {
    const x=107+i*63+Math.floor(i/4)*26;
    const ink=colors[notes[i]];
    if (i===active) {
      circle(c,x,-65,28,'#ffeba9','#fff9d8');
      txt(c,marks[notes[i]],x,-65,36,'#122144');
    } else if (ink) {
      circle(c,x,-65,22,i<completed?ink:'#0a1c3c',ink);
      txt(c,marks[notes[i]],x,-65,31,i<completed?'#152346':ink);
    } else {
      circle(c,x,-65,9,'#87a1ba');
    }
  }
}

export function kite(c,x,y) {
  line(c,[{x,y:y+27},{x:x+1,y:y+41}],'#f89b46',5);
  rect(c,x-15,y+35,30,6,3,'#ffe08f');
  for(const k of [-7,0,7])rect(c,x+k-1,y+39,3,15,1,'#ff7450');
  glow(c,x,y,96,'#ffce5899');
  const paper=c.createLinearGradient(x-35,0,x+35,0);
  paper.addColorStop(0,'#ab2f2a');paper.addColorStop(.45,'#ffcf68');
  paper.addColorStop(.72,'#ff893d');paper.addColorStop(1,'#9e2a2a');
  oval(c,x,y,35,39,paper,'#ffedaa');
  oval(c,x,y,16,36,'#fff08e88','#ffffbd');
  for(const dy of [-37,33])rect(c,x-18,y+dy,36,7,3,'#812823','#ffc260');
  glint(c,x-6,y-6,12,'#fff6bf');
}
