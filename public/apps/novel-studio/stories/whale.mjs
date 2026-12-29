import { box, dot, fill, grain, halo, plate, randomStream, spark, stars, stroke, wash } from './ink.mjs';

function skyline(c,random,y,depth,light,shade) {
  for (let x=-72;x<985;) {
    const w=(10+random()*29)*depth;
    const roof=y-(20+random()**2*82)*depth;
    box(c,x,roof,w,220*depth,light);
    box(c,x+w*.64,roof,w*.37,221*depth,shade);
    if (random()>.34) box(c,x+w*.14,roof-w*.25,w*.56,w*.32,light);
    if (random()>.72) {
      box(c,x+.36*w,roof-w,.8,w,shade);
      dot(c,x+.36*w,roof-w,1.7,'#ffe7bb');
    }
    for (let k=roof+6;k<y+32;k+=8*depth) {
      for(let j=0;j<Math.floor(w/depth/6);j++) {
        if (random()>.64) box(c,x+depth*(2+j*6),k,depth*3,depth*4,random()>.3?'#ffdf94d9':'#ff8853');
      }
    }
    x+=w+.75*depth;
  }
}

function distant(c) {
  const random=randomStream(1987);
  box(c,-80,-150,1060,1550,wash(c,-80,850,'#081e36','#0a395e','#0a6486','#33a7b2','#ffbd84','#fc8552'));
  dot(c,240,649,505,halo(c,240,649,505,'#fffcdcd4','#fdd36900'));
  stars(c,2026,543,620);
  for(let i=0;i<28;i++){
    c.save();
    c.translate(random()*1150-120,330+random()*370);
    c.scale(.26+random()*1.6,random()*.7+.09);
    fill(c,'M-236 2Q-140 -5 -118 -3Q-74 -20 -48 -9Q-14 -44 21 -24Q49 -26 64 -11Q89 -15 113 -8L208 2Z',i%3?'#fff0cd56':'#c5f4ff36');
    c.restore();
  }
  dot(c,270,615,165,wash(c,440,760,'#fffeed','#fff5bc','#ffce86'));
  for(let i=0;i<23;i++){
    const h=510+random()*195;
    const x=random()*1000-150;
    stroke(c,'M'+x+' '+h+' q80 -4 '+(60+random()*320)+' 2','#ffefcd82',.5+random()*2.5);
  }
  fill(c,'M-66 664Q130 640 215 683Q344 654 493 668Q656 620 781 665T975 660V840H-66Z','#de8369');
  skyline(c,random,736,.79,'#ac6070','#965872');
  skyline(c,random,795,1.12,'#634763','#3e4860');
  box(c,-80,797,1060,648,wash(c,784,1290,'#f6ad73','#437799','#12415e','#082136'));
  for(let i=0;i<1300;i++){
    const x=random()*1050-63, y=796+random()**1.8*490;
    const lit=Math.abs(x-283)<random()*(120+(y-800)*.24);
    box(c,x,y,4+random()**2*75,random()*2.1,lit?'#ffdc9490':'#243a624f');
  }
  stroke(c,'M-85 378 C360 290 529 750 1030 312','#d8f9f235',1.4);
  stroke(c,'M-80 494C433 631 748 217 970 274','#eafbff99',1.1);
  grain(c,986);
}

function apartment(c,seed,x,y,width,color) {
  const random=randomStream(seed);
  box(c,x,y,width,750,color);
  box(c,x+8,y-20,width*.54,26,color);
  for (let i=0;i<6;i++) {
    const left=x+random()*width;
    box(c,left,y-33,1.5,46,color);
    box(c,left-6,y-30,17,2,color);
  }
  for (let row=0;row<12;row++) {
    const top=y+14+row*46;
    for(let i=0;i<Math.floor(width/33);i++) {
      const left=x+9+33*i;
      const hue=['#226477','#ffc677','#326f7a','#e57a4b','#255167'][Math.floor(random()*5)];
      box(c,left,top,22,30,hue);
      box(c,left+13,top,2,30,color);
      box(c,left,top+9,22,2,color);
      if (random()>.45){
        box(c,left,top+18,22,12,color+'cc');
        box(c,left-5,top+15,32,2,color);
      }
    }
  }
}

function near(c) {
  fill(c,'M-75 955Q455 807.5 985 834V865Q455 838 -75 996Z','#143c55');
  for(const x of [186,398,666,871]){
    box(c,x,854+Math.max(390-x,0)*.18,13,370,'#173f57');
  }
  // The bend of Route 67.
  stroke(c,'M-75 936Q455 788.5 985 815','#153e51',4);
  for (let x=0;x<980;x+=16) {
    const y=811+.000155*(823-x)**2;
    box(c,x,y,2,23,'#153e51');
  }
  apartment(c,97,-32,702,159,'#123e56');
  apartment(c,62,83,919,115,'#0e344a');
  apartment(c,29,716,894,94,'#12445a');
  apartment(c,68,786,634,179,'#11344f');
  apartment(c,110,-70,842,139,'#10283f');
  apartment(c,653,859,777,119,'#0a293e');
  box(c,740,662,6,280,'#1b384d');
  stroke(c,'M719 669 L773 660 M729 652 L753 651','#1e3950',4);
  for(let i=0;i<4;i++) {
    const y=654+i*7;
    stroke(c,'M-117 '+(385+22*i)+'Q230 '+(785+i*48)+' 744 '+y+' L1024 '+(722-i*20),'#1d3e59bc',i%2?1.1:1.8);
  }
  fill(c,'M-100 1060Q90 970 283 1022Q390 1012 544 989L1040 925V1500H-100Z',wash(c,935,1350,'#0d354965','#0a2537','#061828'));
  grain(c,26);
}

function bus(c,t) {
  const x=106+685*((t*.033+.38)%1);
  c.save();
  c.translate(x,827+.000155*(823-x)**2);
  c.rotate(.00031*(x-823));
  dot(c,31,-20,78,halo(c,31,-20,78,'#ffd38099','#ffaa6200'));
  for(const i of [-32,33]) dot(c,i,-3,7,'#10263b');
  fill(c,'M-49 -4V-33Q-49 -39 -41 -39H38L49 -29V-4Z','#d94e28');
  box(c,-45,-33,84,17,'#ffde8a');
  box(c,-43,-31,17,10,'#293750');
  for (let i=-23;i<40;i+=10) {
    box(c,i,-33,1.8,20,'#a34541');
    dot(c,i+4,-20,2.7,'#995349');
  }
  stroke(c,'M-40 -11H46','#ffefa1',2);
  c.font='bold 9px monospace'; c.fillStyle='#ffecae';
  c.fillText('67',-39,-23);
  dot(c,47,-10,4,'#fff5ba');
  c.restore();
}

const body='M-339 -21 C-344 -63 -263 -100 -163 -110 Q-43 -131 76 -78 C128 -58 172 -77 181 -87 Q184 -70 168 -51 C218 -29 292 3 359 -27 Q370 -20 364 -4 C306 42 257 11 135 57 C56 86 -60 127 -166 105 C-295 79 -340 8 -339 -21Z';
const fin='M-73 23C-85 64 -126 73 -105 94C-63 136 10 175 89 177Q119 178 102 167C49 137 3 88 -11 57C-22 32 -48 18 -73 23Z';

function cetacean(c) {
  stroke(c,body,'#d1f6eb',5);
  fill(c,body,wash(c,-118,93,'#6eded9','#2384a4','#0d507f','#0a2850','#0d2244'));
  c.save();
  c.clip(new Path2D(body));
  const r=randomStream(2060);
  for(let i=0;i<2100;i++) {
    const x=r()*722-346,y=r()*252-119;
    dot(c,x,y,r()*4,r()>.35?'#244d702f':'#5ad9eb24');
  }
  for(let i=0;i<23;i++) {
    const x=r()*735-375;
    stroke(c,'M'+x+' -91 q18 11 49 10t30 3','#b2ffef57',r()*2);
  }
  // Bright ventral pleats and the uninterrupted line of the lower jaw.
  const jaw='M-343 -21 Q-283 20 -198 26 C-150 34 -130 82 9 70 Q97 61 182 39 Q-107 196 -285 70Z';
  fill(c,jaw,wash(c,6,135,'#ffedc3','#93d3d6','#61afc0','#257da7'));
  c.save();
  c.clip(new Path2D(jaw));
  for(let i=0;i<14;i++) {
    stroke(c,'M'+(-346+i*13)+' '+(-9+i*3.3)+' Q'+(-173+i*13)+' '+(191-i*9)+' '+(66+i*8)+' '+(107-i*5),'#163e668c',1.7);
  }
  c.restore();
  stroke(c,'M-334 -17Q-274 19 -205 25Q-187 26 -188 17','#0b203c',5);
  stroke(c,'M-334 -13Q-274 23 -207 28','#fff2bacc',2.4);
  for(let i=0;i<181;i++) {
    const x=r()*665-343, y=-89+r()*117;
    if(i%11===0) spark(c,x,y,r()*6+2,'#fddca1');
    else dot(c,x,y,r()*1.8+.5,i%2?'#ffdd8b':'#97f0ed');
  }
  const constellation='M-183 -31L-130 -58L-101 -31L-36 -74L24 -32L86 -20L109 1L190 -22';
  stroke(c,constellation,'#f8e0a579',1.2);
  for(const [x,y] of [[-183,-31],[-130,-58],[-101,-31],[-36,-74],[24,-32],[86,-20],[109,1],[190,-22]]) {
    dot(c,x,y,21,halo(c,x,y,21,'#feeeb176','#ffeeb100'));
    spark(c,x,y,5.5,'#fff5b6');
  }
  dot(c,-160,17,20,halo(c,-160,17,20,'#60ddec88','#60ddec00'));
  dot(c,-160,17,9,'#ffcf85');
  dot(c,-160,15.5,7.5,'#0b1c32');
  dot(c,-163,13,2.7,'#ffffd4');
  stroke(c,'M-171 12Q-165 5 -153 7','#9ff0e9',1.65);
  c.restore();
}

function fish(c,x,y,scale,angle) {
  c.save();
  c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
  fill(c,'M-9 0Q-5 -5 6 -1L11 -4L10 0L11 4L6 1Q-5 6 -9 0','#ffe4aa');
  dot(c,-5,-.4,.85,'#955663');
  c.restore();
}

export function whaleScene(ratio) {
  const city=plate(distant,ratio);
  const front=plate(near,ratio,[-65,345,1030,1070]);
  const creature=plate(cetacean,ratio,[-356,-145,738,297]);
  return (c,{t,x,y,lift,pulse,chapter})=>{
    const f=t*.7+chapter*.64;
    city(c,-x*5,-y*5);
    bus(c,t);
    for(let i=0;i<26;i++) {
      const a=1.48+i*.157+t*.15;
      fish(c,411+365*Math.sin(a),466+155*Math.cos(a)+Math.sin(i*12.5+t*1.8)*23,.43+i%7*.11,-Math.atan2(155*Math.sin(a),365*Math.cos(a))+Math.PI);
    }
    c.save();
    c.translate(416+Math.sin(f*.4)*24+x*19,499+Math.cos(f)*17+17*y-23*lift);
    c.rotate(.188+Math.sin(f*.85)*.06-.062*lift);
    c.scale(.906,.906);
    c.save();
    c.translate(350,-12);
    c.rotate(Math.sin(f*1.5)*.18);
    const tail='M-11 -8C39 -78 64 -73 111 -125 C108 -63 100 -20 37 9 Q100 60 90 104 C57 68 9 72 -11 15Z';
    fill(c,tail,wash(c,-132,105,'#5ccfcf','#126795','#123359','#92e1df'));
    stroke(c,'M-11 -8C39 -78 64 -73 111 -125Q81 -49 29 -11','#a1f5e8',2.8);
    for(let i=1;i<8;i++) stroke(c,'M12 11Q48 '+(i*3)+' 87 '+(91-i*3),'#60d5df7a',1);
    c.restore();
    creature(c);
    c.translate(-69,30);
    c.rotate(.09*Math.sin(f*1.5)-.16*lift);
    c.translate(69,-30);
    fill(c,fin,wash(c,35,187,'#0e3764','#095180','#137b9b','#d4f5dc'));
    stroke(c,'M-73 23C-85 64 -126 73 -105 94C-63 136 10 175 89 177','#c4fdef',2.45);
    for(let i=0;i<6;i++) stroke(c,'M'+(-83+9*i)+' 77 Q-27 '+(153-6*i)+' 93 172','#9df4e54d',1.4);
    if (chapter<4) {
      stroke(c,'M-44 128C-62 131 -71 111 -62 97C-47 78 -35 81 -25 87','#fa9590',10);
      dot(c,-51,89,5.7,'#ffdf84');
    }
    c.restore();
    front(c,27*x,16*y);
    for(let i=0;i<48;i++){
      const z=(t*(.02+(i%6)*.003)+i*.67631)%1;
      const bx=45+(i*859%830)+Math.sin(t*.53+i*3.6)*16+x*52;
      const by=837-z*632;
      const size=1+(i%7);
      c.globalAlpha=.27*Math.sin(z*Math.PI);
      dot(c,bx,by,size,'#9cffff50');
      c.strokeStyle='#e1fff5';
      c.beginPath();
      c.arc(bx,by,size,0,Math.PI*1.69);
      c.stroke();
      dot(c,bx-.35*size,by-.46*size,.2*size,'#fffbea');
    }
    c.globalAlpha=1;
    if(pulse>0){
      for(let i=0;i<22;i++) {
        const a=i*2.81;
        const radius=(1.11-pulse)*(230+(i%4)*75);
        c.globalAlpha=pulse;
        fish(c,430+Math.cos(a)*radius,485+Math.sin(a)*radius*.68,1.3,Math.PI+a);
      }
      c.globalAlpha=1;
    }
  };
}
