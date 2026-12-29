import {blur, hole, type Recipe} from './recipe';

type Pen = CanvasRenderingContext2D;
type Lamp = [x:number,y:number,color:string,size:number];
const tau = Math.PI*2;
const gold='#ffd279', peach='#ff8152', mint='#9be3e4';

export function drawing(width:number,height:number) {
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const c=canvas.getContext('2d');
  if(!c) throw Error('无法准备样片');
  return c;
}
function wash(c:Pen,y:number,h:number,...colors:string[]) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function polygon(c:Pen,color:string|CanvasGradient,...p:number[]) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath();
  c.fill();
}
function disc(c:Pen,x:number,y:number,r:number,color:string|CanvasGradient) {
  c.fillStyle=color;
  c.beginPath();
  c.arc(x,y,r,0,tau);
  c.fill();
}
function flare(c:Pen,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color+'00');
  disc(c,x,y,r,g);
}
function random() {
  let seed=417;
  return () => {
    seed=(Math.imul(seed,16807)+421)>>>0;
    return seed/4294967296;
  };
}

function coast(c:Pen, lights:Lamp[]) {
  const rand=random();
  c.fillStyle=wash(c,-48,295,'#141937','#374a79','#986e90','#ffaf82');
  c.fillRect(-48,-48,896,300);
  for(let i=0;i<120;i++) {
    const x=rand()*850, y=rand()*173;
    disc(c,x,y,.35+rand()*.8,'#fff2cf99');
  }
  flare(c,193,83,71,'#ffe3ac');
  disc(c,193,83,20,'#fff1bd');
  for(let i=0;i<85;i++) {
    const x=rand()*780-25,y=64+rand()*141;
    polygon(c,'#f8c0aa22',x,y,x+55+rand()*87,y-7,x+12,y+1);
  }
  for(let layer=0;layer<3;layer++) {
    const p=[-54,280];
    for(let x=-54;x<=872;x+=10) {
      const y=155+layer*27+Math.cos((x+80*layer)/46)*11+Math.sin(x/71)*24+rand()*8;
      p.push(x,y);
    }
    polygon(c,['#614868','#413855','#242c49'][layer],...p,865,280);
  }
  for (const [x,y,size] of [[319,82,12],[367,108,8],[337,125,6]]) {
    c.strokeStyle='#1f2e46'; c.lineWidth=2;
    c.beginPath(); c.moveTo(x-size,y-3); c.quadraticCurveTo(x-2,y-4,x,y+2);
    c.quadraticCurveTo(x+2,y-1,x+size,y-2); c.stroke();
  }
  const water=wash(c,236,214,'#38456c','#174467','#07263f','#07192c');
  c.fillStyle=water; c.fillRect(-48,237,896,216);
  for(let i=0;i<1230;i++) {
    const x=rand()*896-48,y=237+rand()*220;
    const lit=Math.abs(x-188)<(y-178)*rand()*.45;
    c.fillStyle=lit?'#ffdda76b':rand()<.5?'#f5d6e41a':'#031e3866';
    c.fillRect(x,y,rand()*(y-107)*.102,rand()*1.7+.25);
  }
  for(let i=0;i<51;i++) {
    const x=i*18-38, y=208+Math.sin(.2*i)*10-rand()*24;
    c.fillStyle=rand()>.55?'#192c48':'#151d36';
    c.fillRect(x,y,23,238-y);
    polygon(c,'#141832',x-3,y,x+8,y-10-rand()*7,x+23,y);
    for(let j=0;j<3;j++) {
      if(rand()<.26) continue;
      const wx=x+3+j*6,wy=y+5+rand()*4;
      c.fillStyle=rand()>.35?gold:peach;
      c.fillRect(wx,wy,2.5,5);
      if(rand()>.63) lights.push([wx,wy,rand()>.37?gold:mint,rand()*.42+.38]);
    }
  }

  // Warm room lights, roof, rails and a lantern lens on the far point.
  polygon(c,'#142039',425,252,470,228,510,214,533,194,594,195,655,178,708,209,803,181,856,244,856,253);
  polygon(c,'#0a192e',460,256,570,223,660,218,730,206,851,213,851,258);
  polygon(c,'#dd9668',635,189,635,163,671,153,695,167,695,190);
  polygon(c,'#822f30',628,166,667,145,700,166);
  for(const x of [646,660,674,685]) {
    c.fillStyle='#ffdda0'; c.fillRect(x,169,5,12);
  }
  const stone=c.createLinearGradient(554,0,623,0);
  ['#ffd392','#e8a670','#d08151','#7e4452','#312a45'].forEach((color,i)=>stone.addColorStop(i*.25,color));
  polygon(c,stone,557,204,575,83,610,83,626,204);
  for (let n=0;n<2;n++) {
    const y=112+n*52;
    polygon(c,'#9e3e3ccd',571-n*8,y,613+n*8,y,616+n*8,y+22,568-n*8,y+22);
    c.fillStyle='#341e32'; c.fillRect(586,y+3,8,14);
  }
  c.fillStyle='#141d2e'; c.fillRect(565,79,54,9);
  c.strokeStyle='#38263a'; c.lineWidth=2;
  c.strokeRect(567,68,50,12);
  for(let i=0;i<6;i++) c.fillRect(568+i*9.7,68,2,12);
  c.fillRect(576,50,32,29);
  c.fillRect(591,27,2,24);
  polygon(c,'#392537',569,53,592,35,615,53);
  for (let i=0;i<4;i++) {
    c.fillStyle='#ffdc83'; c.fillRect(579+i*7,54,5,20);
  }
  flare(c,592,64,48,'#ffc564');
  polygon(c,'#ffdf9a39',592,59,301,74,287,121,592,68);
  lights.push([592,64,gold,1.38],[637,177,peach,1],[680,178,gold,.82],[592,118,peach,.5],[493,230,mint,.61]);
  for(let i=0;i<21;i++) {
    const x=i*43+rand()*36;
    const hue=(i%5===0?mint:i%3===0?peach:gold);
    lights.push([x,234+rand()*11,hue,.49+rand()*.65]);
  }
  for (const [x,y,color,factor] of lights) {
    if (y<130 || factor<.7) continue;
    for(let i=0;i<35;i++) {
      c.fillStyle=color+(rand()>.51?'57':'86');
      c.fillRect(x-10+rand()*17,249+rand()*119,rand()*14,rand()*1.7+.4);
    }
  }
}

function boat(c:Pen) {
  const rand=random();
  c.save();
  c.translate(32,15);
  c.save();
  c.scale(2.2,.25);
  flare(c,92,1250,98,'#031828');
  c.restore();
  polygon(c,'#cb552b',57,246,187,274,343,229,259,314,124,310);
  polygon(c,'#913324',57,246,212,294,124,310);
  polygon(c,'#ffc069',57,246,187,274,216,292);
  polygon(c,wash(c,124,131,'#fff0c8','#ffdfa4','#ef894e'),106,262,213,129,266,257,213,292);
  polygon(c,'#ce592e',213,129,226,271,251,261);
  polygon(c,'#ffb452',213,129,235,265,292,245);
  polygon(c,'#ffdd8a',213,129,169,236,178,223);
  polygon(c,wash(c,240,70,'#fff1a6','#ffaa48','#ef4b20'),56,245,258,314,125,310);
  polygon(c,wash(c,217,100,'#ffae56','#ff6431','#d83020'),124,310,348,226,258,314);
  polygon(c,'#bb3e25',257,314,346,227,288,289);
  polygon(c,'#ffffc2',125,307,348,226,165,296);
  polygon(c,'#ffe487',57,245,170,281,172,284);
  for(let i=0;i<80;i++) {
    const x=98+rand()*206,y=315+rand()*42;
    c.fillStyle=i%3===0?'#ff8a376c':'#ffbe5d40';
    c.fillRect(x,y,rand()*22,rand()*1.7+.5);
  }
  c.restore();
}

function scatter(c:Pen,lamps:Lamp[],amount:number) {
  c.save();
  c.globalCompositeOperation='screen';
  for(const [x,y,color,size] of lamps) {
    const r=(3+amount*21)*size;
    c.globalAlpha=.48;
    flare(c,x,y,r*2.24,color);
    c.globalAlpha=.72-.29*amount;
    c.fillStyle=color; c.strokeStyle=color; c.lineWidth=1.2;
    c.beginPath();
    for(let i=0;i<9;i++) {
      const a=i*tau/9+.2;
      c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
    }
    c.closePath(); c.fill(); c.stroke();
    if (amount<.12) disc(c,x,y,2,'#fff7be');
  }
  c.restore();
}

export function harbor() {
  // The overscan prevents a dark border around a strongly blurred background.
  const background=drawing(896,496), subject=drawing(896,496), lamps:Lamp[]=[];
  background.translate(48,48); subject.translate(48,48);
  coast(background,lamps);
  boat(subject);
  const photo=drawing(800,400);
  function layer(source:Pen,amount:number) {
    photo.save();
    if (photo.filter !== undefined) {
      photo.filter=amount?'blur('+amount+'px)':'none';
      photo.drawImage(source.canvas,-48,-48);
    } else if(amount) {
      const small=drawing(Math.round(896/(1.7*amount)),Math.round(496/(1.7*amount)));
      small.drawImage(source.canvas,0,0,small.canvas.width,small.canvas.height);
      photo.drawImage(small.canvas,-48,-48,896,496);
    } else photo.drawImage(source.canvas,-48,-48);
    photo.restore();
  }
  return ({stop,focus}:Pick<Recipe,'stop'|'focus'>) => {
    layer(background,blur(stop,focus,1));
    scatter(photo,lamps,focus?0:hole(stop));
    layer(subject,blur(stop,focus,0));
    return photo.canvas;
  };
}
