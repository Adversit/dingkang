import {box,dot,fill,halo,plate,randomStream,spark,stroke,wash} from '../stories/ink.mjs';
import {drift,litGlass,metal,ring,smooth,windowClip} from './optics.mjs';

function print(c,seed,tall){
  const random=randomStream(seed);
  c.shadowColor='#2c14148a';c.shadowOffsetY=15;c.shadowBlur=11;
  box(c,-134,-145,268,320,'#fbe7b8');
  c.shadowBlur=c.shadowOffsetY=0;
  c.save();c.beginPath();c.rect(-122,-133,244,252);c.clip();
  box(c,-122,-133,244,252,wash(c,-133,109,'#8b613e','#e0c991','#764629','#2c141c'));
  dot(c,55,-76,44,'#ffebbb');
  for(let i=0;i<18;i++){
    const x=i*17-136,y=-46+random()*63;
    box(c,x,y,45,93,'#b0794d');
    fill(c,'M'+(x-5)+' '+y+' l12 -13h34l9 13z','#694027');
    box(c,x+6,y+4,7,16,'#54382a');
  }
  for(const [x,y] of (tall?[[-48,-4],[6,-28],[57,7]]:[[-47,6],[12,-15]])){
    c.save();c.translate(x,y);c.scale(1,x>20?.82:1);
    fill(c,'M-8 10 V19Q-33 24 -32 40L-37 144H35L31 40Q31 24 9 19L8 10Z','#381e1d');
    dot(c,0,0,16,'#371e1c',21);
    fill(c,'M-15 -4Q0 -2 11 -12V5L1 14H-8Z','#d69c67');
    stroke(c,'M-7 20L-1 31L8 20 M-1 31V78','#c59266',2);
    for(let i=0;i<3;i++)dot(c,1,39+i*12,1.7,'#ffdf9c');
    c.restore();
  }
  for(let i=0;i<1720;i++)dot(c,random()*246-123,random()*256-134,random()*1.4,'#f5e6b43d');
  stroke(c,'M25 -141L24 -66L27 -68L13 -3L12 96L8 123','#ffde9261',1.7);
  c.restore();
  for(let i=0;i<7;i++){
    const x=-97+random()*16+i*21;
    stroke(c,'M'+x+' 148l5 -14 l4 12 l-2 -8 l9 2 l-12 5','#713123',2);
  }
}

function desk(c){
  box(c,-810,-940,1620,1880,wash(c,-616,432,'#522234','#bd6230','#9e4325','#4e181b'));
  const r=randomStream(101);
  for(let i=0;i<470;i++){
    stroke(c,'M-780 '+(r()*1760-880)+' q260 70 565 10t553 -10t410 4',i%2?'#ffbe7427':'#51191620',.5+4*r());
  }
  for(const [x,y,a,seed] of [[247,-125,.36,1],[-171,-194,-.23,2],[-269,144,.13,3],[62,249,.49,4]]){
    c.save();c.translate(x,y);c.rotate(a);print(c,seed,seed%2);c.restore();
  }
}

const engraved='M-24 -24Q-8 -20 22 -36 M-36 0 Q-6 -6 37 -5 M-4 -24Q-3 -25 2 -17L1 36Q2 52 19 26';
function rod(c){
  const r=randomStream(602);
  box(c,-890,-72,1754,146,wash(c,-72,74,'#391020','#cf6b2b','#f2ad51','#81351c','#822c1a','#37171b','#1e0e1e'));
  for(let i=0;i<182;i++){
    const x=r()*1570-876,y=r()*138-70;
    stroke(c,'M'+x+' '+y+' q49 5 103 0t169 0',i%3?'#fec58430':'#350e1861',r()*1.8);
  }
  for(let i=-29;i<31;i++){
    const x=i*30;
    dot(c,x,-10,4,'#240f1a');dot(c,x,-11,3.3,'#ffe285');
    if(i%3===0){
      dot(c,x,9,3,'#fbba50');
      dot(c,x,23,3,'#fff1a5');
    }
  }
  const bronze=wash(c,-73,75,'#5b1b12','#cf723b','#ffefac','#e99d44','#dc7124','#762713','#330e14');
  for(const x of [-315,-91,69,320]){
    box(c,x,-75,22,153,bronze);
    box(c,x+4,-75,2,151,'#fff7bd93');
  }
  box(c,-69,-73,137,147,bronze);
  for(const x of [-61,61])for(const y of [-34,2,28]){
    dot(c,x,y,5,'#762a18');dot(c,x-.5,y-1,4.5,'#ffc962');dot(c,x-1,y-3,2,'#fff4b9');
  }
  stroke(c,engraved,'#ffe9aa',10);
  c.translate(-.8,-1.8);
  stroke(c,engraved,'#3d1011',8);
  stroke(c,engraved,'#832612',3);
}

export function loupe(ratio){
  const table=plate(desk,ratio*.77,[-785,-817,1570,1634]);
  const wood=plate(rod,ratio*1.65,[-886,-80,1772,160]);
  return (c,t,u)=>{
    const travel=smooth(u*1.93), tilt=-.27+.09*smooth(u);
    table(c);
    c.save();c.rotate(tilt);
    box(c,-725,-60,1450,161,'#39101485');
    const x=202*(1-travel);
    wood(c,x);
    c.restore();
    const dx=-172+172*travel,dy=-86+92*travel+Math.cos(t*2)*6;
    c.translate(dx,dy);
    const brass=metal(c,185);
    c.rotate(.12*Math.sin(1-u));
    dot(c,10,18,210,'#310b1382');
    c.save();c.rotate(-.78);
    box(c,-28,186,56,110,brass);
    box(c,-45,243,90,390,wash(c,243,632,'#300e17','#a43919','#34111f','#49151c'));
    box(c,-25,282,4,302,'#be602a');
    for(const y of [239,247,260,536,548])box(c,-46,y,92,7,brass);
    c.restore();
    dot(c,0,0,202,brass);
    for(let i=0;i<4;i++)ring(c,0,0,195-5*i,i%2?'#4c191a':'#fde68d',2.8);
    c.save();windowClip(c,177);
    c.rotate(-.12*Math.sin(1-u));
    c.scale(1.94,1.94);c.translate(-dx,-dy);
    table(c);
    c.rotate(tilt);wood(c,x);
    c.restore();litGlass(c,177,t,'#ffebac');
    const glow=smooth((u-.56)*5);
    c.globalAlpha=glow;
    dot(c,28,54,66,halo(c,28,54,66,'#fff59bbc','#ffc83500'));
    spark(c,28,54,14+8*Math.sin(18*u),'#fffaac');
    c.globalAlpha=1;
    drift(c,t,'#fcec9ec4');
  };
}
