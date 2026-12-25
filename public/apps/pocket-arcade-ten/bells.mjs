import {circle,line,rect,reducedMotion,txt} from './core.mjs';
import {colors,glint,glow,marks,oval} from './art.mjs';

const enamel=[[61,202,184],[255,183,62],[243,119,157]];
const gold=[242,159,64];
const shells=[];

// A turned bell seen slightly from below. Each row gives the height, radius
// and finish of the band ending there. Only the exposed front half covers the
// mouth and moving clapper. Cache its lit facets once per glaze.
const profile=[
  [-84,9],[-81,28,1],[-74,34,1],[-70,29,1],
  [-66,43],[-60,55],[-49,66],[-45,68,1],[-42,69],
  [-34,72],[-22,74],[-3,76],[11,79],[23,84],
  [26,86,1],[30,86,1],[37,91],[42,97],[46,101,1],
  [50,102,1],[55,101,1],[59,97,1],
];

function metal(base,angle,slope) {
  const x=Math.sin(angle), z=Math.cos(angle);
  const distance=Math.hypot(1,slope);
  const sun=Math.max(0,(-.7*x+.6*slope+.45*z)/distance);
  const shine=Math.pow(Math.max(0,(-.47*x+.25*slope+.85*z)/distance),34);
  const rim=Math.pow(1-z,2.2);
  const light=.48+.64*sun+.18*Math.cos(4*angle+.5)+.32*rim;
  const reflection=185*shine+82*Math.exp(-140*(x-.81)**2)+60*rim;
  return 'rgb('+base.map((v,i)=>Math.round(v*light+reflection+[29,1,30][i]*(1-sun))).join(',')+')';
}

function shell(index) {
  const surface=document.createElement('canvas');
  surface.width=440;
  surface.height=392;
  const c=surface.getContext('2d');
  c.setTransform(2,0,0,2,220,224);
  circle(c,0,-89,16,'#7c422b','#ffc55c');
  circle(c,0,-89,9,'#341a32','#ffea9a');
  const step=Math.PI/64;
  const project=(y,r,angle)=>[r*Math.sin(angle),y-.19*r*Math.cos(angle)];
  c.lineJoin='round';
  c.lineWidth=.8;
  for(let j=1;j<profile.length;j++) {
    const [y,r,trim]=profile[j], [v,s]=profile[j-1];
    for(let k=-32;k<32;k++) {
      const a=k*step;
      c.fillStyle=c.strokeStyle=metal(trim?gold:enamel[index],a+step/2,(r-s)/(y-v));
      c.beginPath();
      c.moveTo(...project(v,s,a));
      c.lineTo(...project(v,s,a+step));
      c.lineTo(...project(y,r,a+step));
      c.lineTo(...project(y,r,a));
      c.closePath();
      c.stroke();c.fill();
    }
  }
  for(const dir of [-1,1]) {
    for(let i=0;i<6;i++) {
      const [x,y]=project(-37+i*10,72+i,dir*(.78+.18*Math.cos(i*.83)));
      circle(c,x,y,3.5,'#ffdf89','#814328');
    }
    glint(c,dir*59,-13,13,'#fff7bc');
    glint(c,dir*69,1,6,'#fff7bc');
  }
  const bezel=c.createLinearGradient(-14,-48,19,29);
  ['#fff6c1','#cb773a','#ffdb68','#ffffcc','#9a4831'].forEach((v,i)=>bezel.addColorStop(i/4,v));
  circle(c,0,-14,40,bezel,'#934525');
  circle(c,0,-14,33,'#21213d','#894441');
  circle(c,0,-14,29,'#36263e','#ffc96c');
  txt(c,marks[index],0,-14,46,colors[index]);
  glint(c,-31,-39,11,'#fff7dc');
  return surface;
}

function clapper(c,age,index) {
  oval(c,0,59,98,19,'#ffc95d','#703234');
  oval(c,0,59,87,14,'#512134','#923a2e');
  oval(c,0,56,74,10,'#2f1427');
  c.save();
  c.translate(0,43);
  if(age<1.5 && !reducedMotion())c.rotate(-.56*Math.sin(age*27)*Math.exp(-3.7*age));
  line(c,[{x:0,y:1},{x:0,y:50}],'#64322e',8);
  line(c,[{x:-1,y:1},{x:-1,y:50}],'#ffc061',3);
  circle(c,0,52,17,'#8d3827','#ffce71');
  circle(c,-1,49,14,'#ec9748');
  circle(c,-5,45,8,'#ffdc73');
  circle(c,-7,43,4,'#fffdd3');
  oval(c,0,66,7,4,colors[index]);
  c.restore();
}

export function bell(c,{x,y},index,active,progress,perfect,age) {
  const still=reducedMotion();
  c.save();
  c.translate(x,y);
  if(active) {
    glow(c,0,0,188,perfect?'#ffcb5aff':'#fff4bccf');
    circle(c,0,0,116,'#ffecad27','#fff1c4');
    const radius=still?119:142-26*Math.min(1,progress/.75);
    c.beginPath();
    c.arc(0,0,radius,0,Math.PI*2);
    c.lineWidth=perfect?12:6;
    c.strokeStyle=perfect?'#ffcf49':'#fff7e1';
    c.stroke();
    if(perfect) {
      for(const side of [-1,1])glint(c,side*117,-7,26,'#fffbd7');
    }
  }
  c.save();
  if(age<1.5 && !still) {
    c.translate(0,-y);
    c.rotate(.085*Math.sin(age*16)*Math.exp(-3*age));
    c.translate(0,y);
  }
  line(c,[{x:0,y:-y-24},{x:0,y:-90}],'#59293d',9);
  line(c,[{x:-1,y:-y-24},{x:-1,y:-90}],'#ffc176',4,[6,7]);
  for(const h of [-238,-212])circle(c,0,h,8,'#b97448','#fff1ad');
  glint(c,0,-225,18,colors[index]);
  clapper(c,age,index);
  shells[index]??=shell(index);
  c.drawImage(shells[index],-110,-112,220,196);
  c.restore();
  if(active) {
    rect(c,-78,-179,156,62,30,perfect?'#ffdc70':'#351e38',perfect?'#fff8bc':'#ffdb91');
    txt(c,perfect?'合拍':'敲我',0,-148,45,perfect?'#502737':'#fff4b1');
  }
  c.restore();
}
