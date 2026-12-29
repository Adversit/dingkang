import { box, dot, fill, grain, halo, mountain, plate, randomStream, spark, stroke, swifts, wash } from './ink.mjs';

function leaves(c,seed,x,y,density,s=1) {
  const random=randomStream(seed);
  c.save(); c.translate(x,y); c.scale(s,s);
  for (let i=0;i<density;i++) {
    const a=random()*6.283;
    const dx=Math.cos(a)*random()*120,dy=Math.sin(a)*random()*62;
    c.save();
    c.translate(dx,dy); c.rotate(a-.8);
    c.scale(.55+random()*.72,.51+random()*.72);
    const hue=['#262e24','#3b4630','#70602b','#a07826','#614e22','#40281f'][i%6];
    fill(c,'M0 0Q-31 18 -48 -8Q-12 -21 0 0',hue);
    stroke(c,'M-3 0L-39 -6','#e4ac557d',1);
    c.restore();
    if(i%6===0) {
      stroke(c,'M'+dx+' '+dy+'l-4 24','#482C20',1.5);
      dot(c,dx-5,dy+33,9,halo(c,dx-7,dy+28,14,'#ffad3e','#b21c0b'),13);
      dot(c,dx-7,dy+26,2,'#ffea8d',3);
    }
  }
  c.restore();
}

function town(c) {
  const r=randomStream(968);
  box(c,-80,-150,1060,1600,wash(c,-86,1040,'#2f1625','#873327','#db6235','#ffb54b','#fdd47d','#bd4a23'));
  dot(c,401,509,394,halo(c,402,509,398,'#fff9ae','#ffbf5400'));
  dot(c,405,527,237,wash(c,368,812,'#fff9cb','#ffe294'));
  for(let i=0;i<63;i++){
    const x=(i*358.7)%1235-104,y=390+r()*271;
    stroke(c,'M'+x+' '+y+'q91 2 170 -2','#ffeb9557',.4+r()*5);
  }
  mountain(c,23,615,'#e1863c',98,true);
  mountain(c,12,663,'#c76737',123,true);
  mountain(c,19,717,'#953933',96,true);
  for(let j=0;j<3;j++){
    for(let i=0;i<17;i++) {
      c.save();
      const x=i*72+r()*34-53,y=754+j*125+r()*71;
      c.translate(x,y); c.scale(1+j*.42,1+j*.43);
      const pigment=['#682d28','#572828','#372129'][j];
      box(c,-43,0,84,93,i%3===0?'#bd4b25':'#dfa160');
      box(c,23,0,22,83,pigment);
      fill(c,'M-70 1L-29 -34H21L65 1L52 8Q-8 1 -65 8Z',pigment);
      for(let k=0;k<11;k++)stroke(c,'M'+(k*12-67)+' 3l'+(43-8*k)+' -35','#fbdb973d',2.7);
      box(c,-32,33,22,52,pigment);
      box(c,0,23,21,21,pigment);
      box(c,1,24,19,19,'#ffda73');
      stroke(c,'M10 23V44M1 33H22',pigment,2);
      if (i%3===1){
        stroke(c,'M-39 4v39','#462122',1.5);
        dot(c,-39,28,8,'#ef441f',11);
        box(c,-44,17,10,2,'#f9b549');
      }
      c.restore();
    }
  }
  grain(c,352);
}

function tree(c) {
  // Counterweight: the oldest limb grows up the right edge of the plate.
  fill(c,'M1011 1069Q794 760 830 572Q843 487 795 431L657 363 494 380 375 301 250 293 373 280 504 349 640 316 749 337 699 227 552 166 732 201 816 340 869 384 914 265 933 8 1023 -127Z',wash(c,235,1052,'#52201a','#352123','#211822'));
  stroke(c,'M972 961Q807 615 866 523T768 342L652 246','#864526',11);
  stroke(c,'M937 1015Q771 657 850 503Q844 432 740 385L631 351L484 370','#b94924',6);
  stroke(c,'M777 341L582 285L431 313 M843 467L717 472L661 507 M703 353L514 265L352 127','#452220',13);
  stroke(c,'M711 356L558 260L343 229 M396 295L277 365L111 382','#693721',7);
  leaves(c,17,389,196,87,1.1);
  leaves(c,33,257,307,133,.85);
  leaves(c,16,95,390,55,.68);
  leaves(c,23,688,177,149,1.32);
  leaves(c,12,810,306,97,.92);
  leaves(c,18,578,247,132,.8);
  leaves(c,5,931,527,95,.8);
  leaves(c,79,23,817,192,1.36);
  fill(c,'M-58 983Q181 927 465 1015Q758 1060 1010 882V1490H-58Z',wash(c,961,1220,'#402422','#291725'));
  grain(c,470);
}

function brass(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  const gold=wash(c,-6,11,'#391b1a','#ffcd72','#b45316','#531829');
  stroke(c,'M-7 -30L-7 7M5 -30V6','#401a13',6);
  fill(c,'M-126 -8Q-92 75 10 65C63 64 110 41 126 -8Z',wash(c,-8,77,'#ffb333','#9e441c','#4b211c','#e1a24c'));
  stroke(c,'M-122 -7Q-72 87 15 55Q60 51 103 11','#fbd47e',3);
  dot(c,0,-7,126,gold,13);
  dot(c,0,-7,117,'#9b4018',8);
  for(let i=0;i<32;i++){
    const xx=Math.sin(i*34.5)*Math.min(36+i*3,100);
    const yy=-34+i*.8;
    const gradient=halo(c,xx-4,yy-3,13,'#f78425',i%2?'#962115':'#a52c0a');
    dot(c,xx,yy,11,gradient,9.5);dot(c,xx-5,yy-4,2.3,'#ffe896');
  }
  for(const end of [-118,0,115]) stroke(c,'M0 -211 L'+end+' -6','#4e2418',2.6);
  c.restore();
}

function balance(c,t,lift) {
  const sway=Math.sin(t*1.18)*.025 + lift*.113;
  const angle=-.18+sway;
  const x=355+Math.sin(t*.63)*6;
  stroke(c,'M329 267L'+x+' 476L369 275','#4e2216',5);
  c.save();
  c.translate(x,476); c.rotate(angle);
  const pole='M-158 -12L400 -7L400 6L-158 10Z';
  fill(c,pole,wash(c,-12,10,'#592116','#9c3f1a','#461e17','#3c1e1a'));
  stroke(c,pole,'#663217',2);
  box(c,353,-9,49,18,wash(c,-10,10,'#642714','#fecd63','#8c3913','#4d2012'));
  for(let i=1;i<27;i++){
    dot(c,13*i,-2,i%5===0?3.6:1.9,'#ffde82');
    if(i%5===0)dot(c,13*i+4,3,1.5,'#f3af57');
  }
  dot(c,0,0,11,'#6c2913'); dot(c,0,0,5,'#ffcb56');
  box(c,-159,-13,42,26,wash(c,-10,10,'#5c2111','#ffd457','#92290e','#582316'));
  c.translate(228,1); c.rotate(-angle-sway*.86);
  stroke(c,'M0 -10L-4 74L2 85L7 91L14 80L9 -10Z','#762613',3);
  fill(c,'M0 66Q21 62 22 85L43 140Q9 154 -40 142L-25 93Q-23 68 0 66Z',
    wash(c,66,155,'#d36a20','#653621','#38211a','#241923'));
  stroke(c,'M-24 93L-33 136 M-8 91L-16 128','#b55a2f',4);
  stroke(c,'M-34 137Q6 148 36 137','#ffce65',2);
  dot(c,1,77,7,'#ffd47e');
  c.restore();
  const px=x-135*Math.cos(angle),py=476-135*Math.sin(angle);
  dot(c,px,py,8,'#39221a');
  const theta=sway*.59;
  brass(c,px-211*Math.sin(theta),py+211*Math.cos(theta),theta);
}

export function scaleScene(ratio){
  const village=plate(town,ratio);
  const bough=plate(tree,ratio);
  return (c,{t,x,y,pulse,lift,chapter})=>{
    village(c,-5*x,-6*y);
    swifts(c,t,615+35*Math.sin(chapter*2),612,'#783e2b');
    c.save();
    c.translate(16*x,13*y);
    bough(c);
    balance(c,t,lift);
    c.restore();
    dot(c,292,377,140,halo(c,292,377,140,'#fff4b484','#ffad3000'));
    spark(c,291,375,9+5*Math.sin(t*1.27),'#ffef9a');
    for(let i=0;i<38;i++){
      const z=(t*(.055+i%6*.007)+i*.24237)%1;
      const dx=758-596*z+Math.sin(t*.88+i)*87+(i%9-4)*70 + 63*x;
      const dy=180+z*1030+pulse*154;
      c.save();c.translate(dx,dy);c.rotate(Math.sin(i+t)*2);
      c.scale(Math.cos(i+t)*.76,.38+Math.sin(i*6)*.25);
      fill(c,'M0 0Q-23 22 -42 -3Q-15 -12 0 0',i%3?'#d65521':'#f9ab16');
      c.restore();
    }
  };
}
