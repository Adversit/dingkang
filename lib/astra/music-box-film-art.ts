import type {Lens} from './instrument';
import {frameAt, type Sequence} from './music-box-film-time';
import {paperImage} from './music-box-paper';
import {musicBoxQr} from './music-box-print';
import {release,rows,strip,tones,trackY} from './music-box-score';

type Ink=CanvasRenderingContext2D;
type Paint=string|CanvasGradient;
const tau=Math.PI*2;
const metal=['#613118','#d78b32','#ffe8a1','#b56a28','#fff2bc','#be7424','#502411'];
const jade=['#040e15','#174d50','#123537','#081e23','#020f17'];
const edge='#eac888',snow='#ffedb4';
const reader=252,top=504,unit=5.48;
const slot=(beat:number)=>80+beat*80;
const height=(pitch:number)=>362-pitch*13;

function layer(w:number,h:number,scale:number) {
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
  // The encoder reads every frame. Keep these repeatedly sampled layers and
  // the output on the same raster path to avoid stalls on GPU readback.
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if(!c)throw Error('无法绘制机芯。');
  c.scale(scale,scale);
  return c;
}

function shade(c:Ink,colors:string[],x:number,y:number,w:number,h:number) {
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}

function round(c:Ink,x:number,y:number,w:number,h:number,r:number,color:Paint,stroke?:Paint) {
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=color;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke();}
}

function circle(c:Ink,x:number,y:number,r:number,color:Paint,stroke?:Paint) {
  c.beginPath();c.arc(x,y,r,0,tau);
  c.fillStyle=color;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1.3;c.stroke();}
}

function glow(c:Ink,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

function text(c:Ink,words:string,x:number,y:number,font:string,color:Paint) {
  c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=color;
  c.fillText(words,x,y);
}

function star(c:Ink,x:number,y:number,r:number,color:Paint) {
  c.fillStyle=color;c.beginPath();
  c.moveTo(x,y-r*1.45);c.quadraticCurveTo(x,y,x+r,y);
  c.quadraticCurveTo(x,y,x,y+r*1.45);c.quadraticCurveTo(x,y,x-r,y);
  c.quadraticCurveTo(x,y,x,y-r*1.45);c.fill();
}

function screw(c:Ink,x:number,y:number,r=9) {
  circle(c,x,y,r+3,'#211712','#b77836');
  circle(c,x,y,r,shade(c,metal,x-r,y-r,r*2,2*r));
  c.save();c.translate(x,y);c.rotate((x+y)%7);
  round(c,-r*.71,-1.2,1.42*r,2.8,1,'#603414');c.restore();
}

// An enamel scene behind the moving parts. Stars, mountains and engraving are
// drawn once. No pictures or state from the host page enter the scene.
function enamel(c:Ink) {
  c.fillStyle=shade(c,['#081724','#0b3b47','#288080','#f3b665'],0,16,0,444);
  c.fillRect(0,0,720,1280);
  let seed=923;
  function random(){
    seed=(seed*16807)%2147483647;
    return seed/2147483647;
  }
  for(let i=0;i<490;i++){
    const x=random()*720,y=random()*384;
    circle(c,x,y,.3+random()**4*1.8,'#fff7d087');
  }
  for(const [x,y,r] of [[102,149,7],[157,211,5],[566,157,4],[616,119,8],[501,209,7],[439,143,5]])star(c,x,y,r,snow);
  glow(c,360,194,161,'#eeb96aa0');
  for(let r=69;r<310;r+=52){
    circle(c,360,194,r,'transparent','#ffe3a13b');
  }
  c.save();c.translate(360,194);
  for(let i=0;i<96;i++){
    c.fillStyle=i%4?'#ffe8ac72':'#ffe8acbd';c.rotate(tau/96);
    c.fillRect(-.7,73,1.4,i%4===0?8:3);
  }
  c.beginPath();c.arc(0,0,56,0,tau);c.clip();
  c.fillStyle=shade(c,['#fffeda','#ffdb96','#e99b52'],-41,-55,91,110);c.fillRect(-57,-57,114,114);
  for(let i=0;i<20;i++){
    c.fillStyle=i%2?'#fff8da65':'#f9a06443';
    c.fillRect(random()*98-67,random()*114-57,random()*76,random()*3);
  }
  c.restore();
  for(let k=0;k<4;k++){
    const y=295+45*k;
    c.beginPath();c.moveTo(0,475);
    for(let x=0;x<=726;x+=6){
      const hills=Math.cos(x*.018+6.2*k)*18+Math.sin(x*.036+k)*11+random()*6;
      c.lineTo(x,y+hills+Math.sin(x/720*Math.PI)*55-14);
    }
    c.lineTo(720,486);c.closePath();
    c.fillStyle=shade(c,[['#176574','#1a5661','#0a383f','#07191c'][k],'#051a21'],0,y-20,0,139);
    c.fill();c.lineWidth=1.4;c.strokeStyle='#ffe49855';c.stroke();
  }
  // Narrow clouds are printed in gold leaf, like inlaid lines on a lid.
  for(const side of [0,1]) {
    c.save();if(side){c.translate(720,7);c.scale(-1,1);}
    c.strokeStyle='#f6ce82a0';c.lineWidth=1.4;
    for(let j=0;j<3;j++){
      const y=177+j*5;
      c.beginPath();c.moveTo(10,y);
      c.lineTo(88,y);c.bezierCurveTo(136,y,120,y+45,94,y+22);
      c.bezierCurveTo(82,y+11,107,y+7,110,y+18);
      c.moveTo(86,y+27);c.lineTo(169+14*j,y+27);c.stroke();
    }
    c.restore();
  }
  const letters='手摇八音盒';
  for(let i=0;i<5;i++)text(c,letters[i],360+(i-2)*52,74,'bold 42px "Songti SC",SimSun,serif',snow);
  for(const x of [180,540]){star(c,x,73,9,edge);circle(c,x,73,14,'transparent','#efcf9e8a');}

  c.fillStyle='#051921';c.fillRect(0,465,720,815);
  round(c,5,465,710,810,20,shade(c,jade,0,448,735,827));
  round(c,32,742,656,248,33,'#090f12','#b47a42');
  for(let i=0;i<32;i++){
    c.fillStyle='#845a3421'; c.fillRect(42,747+7*i,636,1);
  }
  const brass=shade(c,metal,0,0,720,220);
  for(const y of [456,752,987]){
    round(c,18,y,684,14,6,'#09100f');
    round(c,18,y,684,10,5,shade(c,metal,0,y,0,10));
    for(const x of [43,677])screw(c,x,y+5,6);
  }
  for(const x of [77,643])screw(c,x,955);
  round(c,35,1013,650,229,32,shade(c,jade,67,1188,633,0),brass);
  round(c,40,1018,640,219,29,'transparent','#ffe4a365');
  for(const y of [1034,1221])for(const x of [54,666])screw(c,x,y,5);
  for(let i=0;i<29000;i++){
    c.fillStyle=i%3===0?'#ffe6a91a':'#05050e1a';
    c.fillRect(random()*720,random()*1280,1.2,1.2);
  }
}

function casing(c:Ink) {
  const brass=shade(c,metal,0,0,770,1250);
  for(const [x,r] of [[7,57],[16,53],[25,46]])round(c,x,x,720-x*2,1280-x*2,r,'transparent',brass);
  for(const bottom of [false,true])for(const right of [false,true]){
    c.save();c.translate(right?720:0,bottom?1280:0);c.scale(right?-1:1,bottom?-1:1);
    c.strokeStyle=edge;c.lineWidth=2;c.beginPath();
    c.moveTo(26,124);c.quadraticCurveTo(46,50,123,26);c.stroke();
    star(c,50,50,9,edge);
    c.fillStyle='#f3c48b';
    for(const d of [73,88,105]){circle(c,d,35,2,edge);circle(c,35,d,2,edge);}
    c.restore();
  }
  // The key bed runs over the moving tape. Each blade ends on the same reading line.
  const panel=shade(c,metal,42,494,224,233);
  round(c,46,498,reader-37,239,12,'#2c1f15','#691c0d');
  round(c,46,493,reader-37,239,12,panel);
  round(c,59,503,reader-61,217,8,'#161813','#63360b');
  const silver=shade(c,['#736b53','#e6e6cf','#82877c','#fcfff3','#967851'],64,541,178,13);
  for(let i=0;i<15;i++) {
    const y=top+unit*trackY(i),x=85+i*4.7;
    round(c,x,y-3.7,reader-x,8.7,2,silver,'#513618');
    c.fillStyle='#fffdeb9c';c.fillRect(x+2,y-3.7,reader-x-3,1);
  }
  round(c,66,522,23,187,7,shade(c,metal,66,522,23,0));
  for(const y of [538,616,694])screw(c,77,y,6);
  round(c,630,483,38,270,12,'#412915',panel);
  round(c,616,492,38,246,11,shade(c,metal,616,0,38,0));
  for(const y of [498,731]){
    round(c,605,y-10,63,23,8,panel);screw(c,635,y,6);
  }
  for(const y of [490,741]){
    round(c,44,y-7,236,14,6,shade(c,metal,0,y-7,0,14));
    c.save();c.translate(reader,y);if(y>700)c.scale(1,-1);
    c.fillStyle='#bb391e';c.beginPath();c.moveTo(-11,-6);c.lineTo(11,-6);c.lineTo(0,13);
    c.closePath();c.fill();c.restore();
  }
}

// A common 5-pixel circular pitch diameter per tooth fixes centre distance and speed.
const axes=[[87,18],[197,26],[317,22],[422,20],[567,38]];
const shaft=873;
function gear(teeth:number,scale:number) {
  const r=teeth*2.5,crank=teeth===38;
  const size=2*r+32;
  const g=layer(size,size,scale);
  g.translate(size/2,size/2);
  const gold=shade(g,metal,-r,-r,2*r,1.7*r);
  g.beginPath();
  for(let i=0;i<teeth;i++) {
    for(const [phase,depth] of [[0,-4],[.19,-4],[.32,4],[.65,4],[.79,-4]]){
      const a=tau*(i+phase)/teeth;
      g.lineTo(Math.cos(a)*(r+depth),Math.sin(a)*(r+depth));
    }
  }
  g.closePath();
  for(let i=0;i<6;i++){
    const x=r*.58*Math.cos(i*tau/6),y=r*.58*Math.sin(i*tau/6);
    g.moveTo(x+r*.19,y);g.arc(x,y,r*.19,0,tau);
  }
  g.fillStyle=gold;g.fill('evenodd');g.strokeStyle='#ffde999c';g.lineWidth=1.2;g.stroke();
  circle(g,0,0,r*.82,'transparent','#7f4d18');circle(g,0,0,r*.86,'transparent',snow);
  if(crank){
    circle(g,0,0,r*.83,shade(g,jade,-56,-77,77,184),gold);
    circle(g,0,0,r*.69,'transparent',gold);
    for(let j=0;j<64;j++){
      g.rotate(tau/64);g.fillStyle='#efce82';
      g.fillRect(-1,68,2,j%4===0?8:3);
      if(j%8===0){
        g.beginPath();g.ellipse(0,39,6,22,0,0,tau);g.stroke();
        circle(g,0,58,4,gold);
      }
    }
    round(g,0,-9,66,18,8,gold);
    circle(g,60,0,24,'#371c11','#f6cf79');
    circle(g,60,0,21,gold);
    circle(g,60,0,17,shade(g,['#7c1a0c','#fe5637','#9d160e','#481008'],-2,-20,12,37));
    circle(g,52,-6,3.8,'#ffefc7');
  }
  circle(g,0,0,r*.28,'#875326','#ffe793');
  circle(g,0,0,r*.22,gold);
  screw(g,0,0,Math.max(7,r*.14));
  return {image:g.canvas,size};
}


function keyRow(c:Ink,lens:Lens,beat:number,light:number) {
  text(c,lens.tempo+' 拍 / 分',360,1055,'bold 27px Georgia,SimSun,serif',edge);
  for(const [i,n] of lens.notes.entries()){
    const x=slot(i),active=i===beat;
    const rim=shade(c,metal,x-25,1095,55,50);
    circle(c,x,1120,31,'#07120e',rim);circle(c,x,1120,27,rim);
    circle(c,x,1120,22,active?'#ffbd39':'#081e20','#6a481d');
    if(active){
      glow(c,x,1120,50+light*24,'#ff90147c');
      circle(c,x,1120,17,'#ffdf6f');circle(c,x,1120,11,'#fffbde');
    } else {
      circle(c,x,1120,17,'#204947');
      circle(c,x-5,1113,6,'#98b8a36e');
      star(c,x,1120,8,edge);
    }
    text(c,tones[n],x,1183,'bold 29px Georgia,serif',active?'#fff3bd':'#ead8ab');
  }
}

function receipt(c:Ink,lens:Lens) {
  // Keep the entire code clear of the native player controls at the foot of a phone.
  const qr=musicBoxQr(c,lens,222,751,276);
  if(qr){
    c.globalCompositeOperation='destination-over';
    round(c,214,743,292,292,9,'#fff');
    round(c,206,735,308,308,15,shade(c,metal,206,743,339,261),'#784f21');
    round(c,198,727,324,324,19,'#07201f','#c89241');
    c.globalCompositeOperation='source-over';
  }
  text(c,qr?'扫码再演奏':'照着音名再演奏',360,1086,'bold 39px SimSun,serif',snow);
  text(c,lens.notes.map(n=>tones[n]).join('   '),360,1145,'bold 32px Georgia,serif',edge);
  text(c,lens.tempo+' 拍 / 分',360,1196,'26px Georgia,SimSun,serif',snow);
  return qr;
}

export function nightMusic(canvas:HTMLCanvasElement,lens:Lens,plan:Sequence,motion:boolean) {
  const scale=canvas.width/720;
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  if(!c)throw Error('无法打开竖屏画布。');
  c.setTransform(scale,0,0,scale,0,0);
  const back=layer(720,1280,scale),bezel=layer(720,1280,scale);
  enamel(back);casing(bezel);
  const tape=paperImage(lens.notes),gears=axes.map(([,n])=>gear(n,scale));
  const end=layer(720,1280,scale);
  const qr=receipt(end,lens);
  const world=lens.notes.map((pitch,i)=>[slot(i),height(pitch)]);
  const step=strip.step*unit;
  const pitchScale=(id:number)=>top+trackY(id)*unit;

  const paint=(time:number)=>{
    const {beat,age,elapsed,ending,seconds,light}=frameAt(plan,time,motion);
    // Feed the first quarter beat through the mechanism throughout the intro.
    // Starting the gear train at the strike can stall an unprimed canvas.
    const position=motion&&beat<0?release*seconds/plan.attacks[0]:Math.min(8,elapsed+release);
    c.drawImage(back.canvas,0,0,720,1280);
    c.save();
    // The physical trailing edge, not the centre, releases the reed.
    const first=reader-(position-release+.5)*step-strip.radius*unit;
    for(let left=first-step*8;left<720;left+=step*8){
      c.drawImage(tape,left,top,step*8+.2,strip.width*unit);
    }
    c.fillStyle=shade(c,['#17090091','#15090300','#11070312','#13060200','#220d0099'],0,top,0,strip.width*unit);
    c.fillRect(0,top,720,strip.width*unit);
    c.fillStyle=shade(c,['#25090081','#220b0200','#14040100','#260901aa'],255,0,368,0);
    c.fillRect(218,top,502,strip.width*unit);
    for(const [i,[x,n]] of axes.entries()){
      const {image,size}=gears[i];
      c.save();c.translate(x,shaft);
      c.rotate(position*Math.PI/2*38/n*(i%2?-1:1)+(i%2?Math.PI/n:0));
      c.drawImage(image,-size/2,-size/2,size,size);c.restore();
    }
    c.drawImage(bezel.canvas,0,0,720,1280);
    if(beat>=0&&!ending){
      const row=rows[lens.notes[beat]];
      const y=pitchScale(row);
      glow(c,reader,y,36+light*28,'#ff88009d');
      round(c,87+row*4.7,y-4,reader-85-row*4.7,8,2,'#ff8c20');
      round(c,120+row*4.7,y-2,reader-118-row*4.7,4,2,'#fff4b7');
      star(c,reader,y,7+light*11,'#fffdea');
    }
    for(const [i,[x,y]] of world.entries()){
      if(i>0){
        const [px,py]=world[i-1];
        c.beginPath();c.moveTo(px,py);c.lineTo(x,y);c.lineWidth=i<=beat?3:1.65;
        c.strokeStyle=i<=beat?'#ffdc82':'#f9f3db88';c.stroke();
      }
      if(i<=beat){
        glow(c,x,y,26+(i===beat?light*38:0),'#ffb735c9');
        star(c,x,y,i===beat&&!ending?22:13,'#ffe696');
        circle(c,x,y,5,'#fffcea');
      }else{
        circle(c,x,y,6,'#153d43',snow);
      }
      if(i===beat&&motion&&age<.55){
        const p=age/.55;
        c.globalAlpha=1-p;
        circle(c,x,y,15+35*p,'transparent',snow);
        for(let j=0;j<12;j++){
          const a=j*2.4,d=p*(55+j%3*9);
          star(c,x+Math.cos(a)*d,y+Math.sin(a)*d+22*p*p,2+j%3,edge);
        }
        c.globalAlpha=1;
      }
    }
    if(motion){
      for(let i=0;i<34;i++){
        const x=52+(i*139+Math.sin(seconds+i)*12+632)%620;
        const y=122+(i*115+316-seconds*(3+i%4))%280;
        c.globalAlpha=.38+.26*Math.sin(i*5+seconds*(.66+i%3));
        star(c,x,y,2+i%4,snow);
      }
      c.globalAlpha=1;
    }
    if(ending){
      if(motion)c.globalAlpha=Math.min(1,(time-plan.coda)/.2);
      c.drawImage(end.canvas,0,0,720,1280);
    }else keyRow(c,lens,beat,light);
    c.restore();
  };
  return {paint,qr};
}
