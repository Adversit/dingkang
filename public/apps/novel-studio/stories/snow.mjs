import { box, dot, fill, grain, halo, mountain, plate, randomStream, spark, stars, stroke, wash } from './ink.mjs';

function blueWorld(c){
  const r=randomStream(494);
  box(c,-80,-150,1060,1590,wash(c,-100,825,'#10142e','#0c1c43','#124276','#3c93b4','#deebcb','#fbc477'));
  stars(c,728,664,819);
  // Ribbons of polar light. Each band has a sharper rim facing the ice.
  for(let j=0;j<4;j++){
    c.save();
    c.translate(j*23,135+j*30);
    c.rotate(.15+j*.01);
    for(let i=0;i<61;i++) {
      const y=2.3*i;
      stroke(c,'M-105 '+(y-71)+' C160 '+(y+521)+' 476 '+(y-170)+' 1081 '+(y-91),
        'rgba(113,244,220,'+(.008+i*.00026)+')',3);
    }
    c.restore();
  }
  const x=557,y=470,radius=239;
  dot(c,x,y,401,halo(c,x,y,401,'#b1fcfff7','#9ff1ff00'));
  dot(c,x,y,radius+5,'#d0fcff');
  c.save();
  c.beginPath(); c.arc(x,y,radius,0,Math.PI*2); c.clip();
  const sea=c.createRadialGradient(697,335,16,584,443,268);
  sea.addColorStop(0,'#2cbbd2'); sea.addColorStop(.6,'#145eae'); sea.addColorStop(1,'#181946');
  box(c,302,209,514,519,sea);
  c.translate(x,y);
  c.rotate(-.24);
  // Torn ice packs, eddies and weather fronts.
  for(let i=0;i<94;i++){
    const px=r()*501-251, py=r()*500-250;
    const color=r()>.18?'#b5e5ed85':'#ecf4d8be';
    let left=px, width=23+r()*71;
    for(let j=0;j<24;j++){
      left+=r()*4-1.5; width+=r()*10-7;
      if(width<=0)break;
      if(r()>.29)box(c,left,py+j*1.8,width,r()*3,color);
    }
  }
  for(let i=0;i<212;i++){
    const q=r()*420-230, k=r()*529-249;
    stroke(c,'M'+q+' '+k+'q43 3 '+(36+r()*118)+' '+(-4-r()*31),'#d9ffff48',r()*8);
  }
  for(let i=0;i<18;i++){
    c.save(); c.translate(88,-30); c.rotate(i*.13);c.scale(1-i*.02,1-i*.014);
    stroke(c,'M-97 -35Q-53 -75 21 -27C66 11 22 32 4 12Q-5 2 3 -4','#fbffff6d',5);
    c.restore();
  }
  c.restore();
  const night=c.createRadialGradient(688,323,9,689,324,377);
  night.addColorStop(0,'#c5ffff33'); night.addColorStop(.55,'#262c6633'); night.addColorStop(1,'#010e36');
  dot(c,x,y,239,night);
  stroke(c,'M393 296Q605 121 758 341','#e7fcff22',2);
  dot(c,720,294,75,halo(c,720,294,75,'#fff9eb','#fff9eb00'));
  spark(c,720,294,32,'#fffde9');
  for(let j=0;j<12;j++) {
    c.save(); c.translate(r()*1158-202,520+j*16);
    c.scale(r()*1.55+.56,r()*.8+.21);
    fill(c,'M-86 0Q-32 -9 84 -8T244 -6L389 0Z','#f1f5fd5c'); c.restore();
  }
  mountain(c,34,676,'#9ed4dc',67);
  fill(c,'M-20 754L92 620L172 676L298 516L486 687L570 558L650 625L790 503L948 662V922H-20Z','#47719e');
  fill(c,'M40 684L92 620 172 676 298 516 486 687 570 558 650 625 790 503 954 661 810 566 773 620 782 534 670 675 590 638 571 585 527 634 482 752 403 675 357 640 313 572 326 652 295 558 239 668 218 641 174 697 104 676 91 640Z','#b5deec');
  fill(c,'M16 777L92 620 152 731 299 516 229 741 373 656 486 687 569 567 495 775 788 506 714 687 772 643 962 649V934H16Z','#3a6090');
  mountain(c,80,728,wash(c,679,882,'#33608d','#609abd'),102,true);
  mountain(c,44,794,wash(c,688,947,'#2b3967','#365b83'),148);
  grain(c,2247);
}

function bridge(c){
  // Retaining ribs below the raised rail deck.
  for(let i=-1;i<8;i++) {
    const x=i*153;
    const y=763-.105*x;
    c.save();
    c.translate(x,y); c.rotate(-.105);
    fill(c,'M0 8H165V91C142 1 20 0 14 102L9 323H-4Z','#0e2848');
    stroke(c,'M14 310V102Q24 8 110 37','#f5caba',2.5);
    c.restore();
  }
  c.save(); c.rotate(-.105);
  box(c,-180,755,1200,19,'#0c2344');
  box(c,-180,756,1200,5,'#ffe6be');
  box(c,-180,764,1200,3,'#5d6884');
  c.restore();
  mountain(c,70,892,'#182f57',133,true);
}

function tram(c,t){
  c.save();
  c.translate(392+Math.sin(t*.147-1.1)*232,720-Math.sin(t*.147-1.1)*24);
  c.rotate(-.105);
  tramBody(c);
  c.restore();
}

export function tramBody(c){
  for(const x of [-92,-76,56,79]) dot(c,x,-7,12,'#10213f');
  box(c,-151,-27,55,8,'#132745');
  for(const x of [-305,-124]) {
    c.save();
    c.translate(x,0);
    const width=x===-305?164:203;
    fill(c,'M0 -8V-64Q0 -80 18 -80H'+width+'V-8Z','#db4936');
    box(c,0,-68,width,40,'#4b2632');
    for(let j=8;j<width-15;j+=25){
      box(c,j,-62,19,29,wash(c,-65,-29,'#fff9cc','#ffbf58'));
      box(c,j,-54,19,1.6,'#b35836');
      dot(c,j+8,-42,4,'#a4432f');
      dot(c,j+7,-35,9,'#7d4139',4.9);
    }
    box(c,0,-22,width,6,'#f89e42');
    box(c,6,-82,width-6,4,'#e3f7f7');
    box(c,26,-88,52,7,'#324d62');
    c.restore();
  }
  fill(c,'M79 -8V-80H114L137 -32Q144 -9 125 -8Z','#f25f2f');
  fill(c,'M86 -66H116L131 -34H86Z','#341f35');
  fill(c,'M89 -64H114L126 -39H89Z','#ffda83');
  fill(c,'M133 -23L339 -110L367 -24L130 -15Z','#ffe3914d');
  dot(c,135,-23,96,halo(c,135,-23,96,'#ffca69bf','#ffb74200'));
  spark(c,135,-23,14,'#fffdd1');
  dot(c,135,-23,5,'#ffffff');
  stroke(c,'M-5 -88L-41 -118L8 -141 M-56 -141H33','#0e2346',3);
}

function ridge(c) {
  for(let x=-90;x<1130;x+=473){
    const y=744-.105*x;
    stroke(c,'M'+x+' '+(y+59)+'v-203l-65 60h128 M'+x+' '+(y-146)+'v-67','#0b2849',6);
    dot(c,x,y-218,23,halo(c,x,y-218,23,'#ff5421ee','#ec703200'));
    dot(c,x,y-218,4,'#ffecac');
  }
  for(let j=0;j<2;j++){
    const y=600+j*4;
    stroke(c,'M-90 '+y+' Q136 '+(y+31)+' 383 '+(y-58)+' Q641 '+(y-17)+' 856 '+(y-102)+'l184 24','#183557',1.65);
  }
  mountain(c,117,922,'#a6cbdd',151,true);
  fill(c,'M-94 857 Q148 929 525 1007L907 843L976 908L1010 1300H-100Z','#d6f4fa');
  const random=randomStream(890);
  for(let i=0;i<96;i++){
    const x=random()*976-25;
    const y=1005-random()*102-57*Math.cos(x*.008);
    const s=1+random()**3*14;
    dot(c,x,y,s,'#79a0bd80',.6*s);
    dot(c,x-3,y-5,s*.75,'#edf3f2ab',.43*s);
  }
  fill(c,'M-105 900Q96 976 317 1003L671 1143L949 897V1441H-105Z','#557ba0');
  // Two small figures on the snow ledge.
  c.save(); c.translate(257,969); c.rotate(.126);
  dot(c,4,10,62,'#587db7bb',6);
  for(let i=0;i<2;i++) {
    c.save(); c.translate(i*45,0); c.scale(i===1?.75:1,i===1?.75:1);
    stroke(c,'M-18 -60Q-29 -52 -28 -33',i?'#ff7e25':'#ec3b2a',10);
    dot(c,-28,-31,6,'#17264c');
    box(c,-13,-34,9,36,'#13284c');
    box(c,5,-34,10,36,'#13284c');
    fill(c,'M-23 -21L-20 -65Q-6 -85 16 -67L24 -22Z',i?'#de6d2e':'#d93528');
    stroke(c,'M17 -60L30 -41L44 -50',i?'#ed9f44':'#cc2e27',10);
    dot(c,0,-80,17,'#fcfded');
    dot(c,2,-82,14,'#25354f');
    dot(c,10,-86,3,'#ffdeb9');
    box(c,-13,-68,28,5,'#fff4cf');
    box(c,-20,-48,40,2,'#ffa376');
    c.restore();
  }
  c.restore();
  fill(c,'M-91 915L380 1041 615 1087 990 949V1511H-91Z',wash(c,960,1220,'#243758','#04142e'));
  grain(c,860);
}

export function snowScene(ratio){
  const hills=plate(blueWorld,ratio);
  const tracks=plate(bridge,ratio,[-65,600,1030,784]);
  const drifts=plate(ridge,ratio,[-65,371,1030,1044]);
  return (c,{t,x,y,pulse,chapter})=>{
    hills(c,-x*7,-y*6);
    const comet=(t*.08+.135*chapter+.21)%1;
    const ax=1100-1370*comet,ay=95+520*comet;
    const streak=c.createLinearGradient(ax,ay,ax+215,ay-82);
    streak.addColorStop(0,'#fff9d9'); streak.addColorStop(1,'#e3fdff00');
    stroke(c,'M'+ax+' '+ay+'l215 -82',streak,2);
    spark(c,ax,ay,6,'#fffcda');
    tracks(c);
    tram(c,t+5+chapter*1.9);
    drifts(c,17*x,15*y);
    for(let i=0;i<290;i++) {
      const z=(i%21)/21;
      const dx=(i*189.485+Math.sin(t*.67+i)*26+110*(t*.25+z*x))%1112-86;
      const dy=(i*89.838+(t+4)*(45+z*56)-pulse*z*350)%1530-155;
      dot(c,dx,dy,.65+z*z*3.4,i%2?'#fef9f1ac':'#e5feff97');
    }
    if(pulse>0){
      for(let i=0;i<17;i++) {
        const a=i*2.39;
        c.globalAlpha=pulse;
        spark(c,457+Math.cos(a)*(1.05-pulse)*430,571+Math.sin(a)*(1.05-pulse)*370,4+3*Math.sin(a*9),'#fff3c5');
      }
      c.globalAlpha=1;
    }
  };
}
