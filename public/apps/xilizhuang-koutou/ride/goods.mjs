import {surface} from '../fair/prints.mjs';

export const paper=['#ffe2a4','#d5f4f5','#fff0ba'];
export const color=['#b6361d','#1d5585','#a35507'];

function ellipse(c,x,y,rx,ry,tone,turn=0) {
  c.fillStyle=tone;c.beginPath();c.ellipse(x,y,rx,ry,turn,0,Math.PI*2);c.fill();
}
function block(c,tone,x,y,w,h,r=0){
  c.fillStyle=tone;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function dates(c) {
  c.strokeStyle='#74370e';c.lineWidth=5;c.lineCap='round';c.beginPath();
  c.moveTo(34,48);c.quadraticCurveTo(43,16,71,12);c.moveTo(65,53);c.lineTo(54,18);c.stroke();
  ellipse(c,37,18,19,7,'#2d7537',.44);
  ellipse(c,76,25,18,9,'#4a8236',.51);
  ellipse(c,76,22,14,4,'#94bc36',.51);
  for(const [x,y,a] of [[34,59,.45],[66,66,-.27]]){
    c.save();c.translate(x,y);c.rotate(a);
    ellipse(c,0,0,20,27,'#99221b');
    ellipse(c,-2,-4,18,23,'#d73317');
    ellipse(c,-4,-9,14,16,'#f1551a');
    ellipse(c,-7,-12,4,7,'#ffe895',.61);
    c.restore();
  }
}
function cloth(c) {
  c.save();
  c.translate(10,12);c.rotate(-.08);
  block(c,'#19345e',1,13,75,71,8);
  block(c,'#f9e9c3',7,57,65,22,5);
  block(c,'#123f73',8,10,70,62,5);
  block(c,'#2671a6',1,6,72,62,6);
  block(c,'#b6e2e2',1,58,72,3);
  for(let j=0;j<2;j++) for(let i=0;i<3;i++) {
    const u=15+i*21,v=20+j*23;
    for(let a=0;a<6;a++){
      const r=a*Math.PI/3;
      ellipse(c,u+Math.sin(r)*6,v+Math.cos(r)*6,2.95,2.82,'#fff6d2');
    }
    ellipse(c,u,v,2,2,'#ffd481');
  }
  c.restore();
}
function kite(c) {
  c.lineWidth=4;c.lineCap='round';c.strokeStyle='#ac431f';
  c.beginPath();c.moveTo(54,62);c.bezierCurveTo(72,73,34,95,21,83);c.stroke();
  for(const [x,y,tone] of [[52,77,'#17716d'],[33,88,'#bd3527']]){
    c.save();c.translate(x,y);c.rotate(-.44);block(c,tone,-7,-3,16,6,2);c.restore();
  }
  const corners=[[49,4],[87,34],[54,73],[12,36]];
  for(let i=0;i<4;i++){
    c.beginPath();c.moveTo(51,35);c.lineTo(...corners[i]);c.lineTo(...corners[(i+1)%4]);c.closePath();
    c.fillStyle=['#ee7125','#b12e1c','#ed9912','#217975'][i];c.fill();
    c.strokeStyle='#84432a';c.lineWidth=1.6;c.stroke();
  }
  ellipse(c,49,35,10,10,'#ffe277');
  ellipse(c,49,35,5,5,'#ad281e');
}
export function paintGood(c,id,x,y,size) {
  c.save();
  c.translate(x-size/2,y-size/2);
  c.scale(size/100,size/100);
  [dates,cloth,kite][id](c);
  c.restore();
}

export function token(id) {
  const canvas=surface(192),c=canvas.getContext('2d');
  for(const [r,tint] of [[96,'#fff5cb'],[88,color[id]],[80,paper[id]]])ellipse(c,96,96,r,r,tint);
  paintGood(c,id,96,96,164);
  return canvas;
}
