import {feelings} from './letter-paper';

type Ink = CanvasRenderingContext2D;
type Point = [number, number];

// From midnight blue through the last light on the water. Only the selected
// mood and calendar day take part in painting, never the words on the page.
const palettes = [
  ['#0e1937','#315686','#da9083','#ffcf85','#454977','#233958','#102640','#ffc674'],
  ['#433560','#c76469','#ffa75a','#ffdf97','#975361','#642f49','#35223a','#ffdd84'],
  ['#0a2537','#186179','#83bcaf','#fff2bb','#3a7979','#185061','#072d40','#e8df9e'],
  ['#241f47','#655479','#bf827b','#f6c985','#634967','#383655','#1a203c','#efb176'],
  ['#0b243a','#314965','#7896a4','#dbc8ab','#335265','#1c3956','#0e233a','#fed28b'],
  ['#281d43','#664f84','#d18491','#ffce8c','#734b74','#47345d','#241e41','#ffac7c'],
];

function wash(c: Ink, y0: number, y1: number, ...colors: string[]) {
  const g = c.createLinearGradient(0,y0,0,y1);
  colors.forEach((color,i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function dot(c: Ink, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, angle = 0) {
  c.beginPath();
  c.ellipse(x,y,w,h,angle,0,2*Math.PI);
  c.fillStyle = fill;
  c.fill();
}

function light(c: Ink, x: number, y: number, r: number, color: string) {
  const glow = c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color+'d9');
  glow.addColorStop(.24,color+'59');
  glow.addColorStop(1,color+'00');
  c.fillStyle = glow;
  c.fillRect(x-r,y-r,2*r,2*r);
}

function shape(c: Ink, path: string, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.fill(new Path2D(path));
}

function line(c: Ink, path: string, color: string, width: number) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(path));
}

function kitten(c: Ink, x: number, scale: number, awake: boolean) {
  c.save();
  c.translate(x,790);
  c.scale(scale,scale);
  const fur = wash(c,-211,28,'#ffdd91','#e79547','#a34c2c');
  dot(c,-22,14,205,25,'#1b101e9c');
  // Curled tail and back, lit from the hanging lantern.
  shape(c,'M-180 -14C-220 -124 -135 -211 -48 -161Q100 -159 83 -8Q-7 37 -165 4Z',fur);
  line(c,'M-186 -43C-199 -114 -140 -197 -56 -163','#ffe1a0',6);
  shape(c,'M-150 -146Q-140 -113 -102 -105L-118 -127L-86 -110Q-102 -137 -111 -164Z','#ae502c');
  line(c,'M-173 -128Q-164 -94 -133 -85M-188 -96Q-185 -78 -165 -69','#af5632',10);
  dot(c,23,-57,84,77,wash(c,-138,5,'#c98352','#ffe7b6'));
  for(const paw of [18,93]){
    dot(c,paw,1,39,18,'#ffe7ba');
    line(c,'M'+paw+' -3q4 3 4 15m11 -17q4 3 4 14','#be825d',3);
  }
  line(c,'M-160 -55C-207 18 -80 15 -34 -17','#8c432f',49);
  line(c,'M-160 -60C-207 13 -80 10 -34 -22','#ea9146',47);
  line(c,'M-89 -23L-81 -42M-128 -25L-122 -44M-153 -57L-145 -46','#b5542b',13);
  line(c,'M-57 -14L-34 -22','#ffe7af',47);
  // A blue silk collar with a small brass bell.
  line(c,'M-47 -103Q6 -75 99 -100','#172934',28);
  line(c,'M-47 -106Q6 -78 99 -103','#247179',21);
  dot(c,56,-76,16,17,'#8d4922');
  dot(c,57,-79,15,16,wash(c,-94,-61,'#fff1a5','#d8832e'));
  line(c,'M47 -80H67M57 -74V-64','#8f4c27',2);
  dot(c,57,-73,3,3,'#7e472d');

  c.translate(35,-168);
  c.rotate(-.08);
  const ears='M-101 -20Q-114 -121 -95 -132Q-84 -137 -33 -87Q3 -96 37 -88Q77 -129 91 -127Q107 -119 95 -19Z';
  shape(c,ears,'#ed9c4d');
  line(c,ears,'#ffdf8b',5);
  shape(c,'M-89 -37Q-96 -99 -88 -110L-47 -70M82 -38Q93 -97 83 -105L51 -74','#a94e3b');
  shape(c,'M-83 -45L-84 -84L-62 -63M79 -55L81 -85L61 -64','#f59877');
  const face='M-105 -21C-86 -113 80 -113 99 -21L110 1L100 -1L108 19Q94 75 6 78Q-89 78 -109 13L-103 8L-116 4Z';
  shape(c,face,wash(c,-94,71,'#ffd273','#f4a351','#ec9f5b'));
  line(c,'M-103 -18Q-85 -91 -5 -89','#ffeeb5',4);
  shape(c,'M-34 -80Q-32 -55 -7 -39L-15 -83M-1 -87Q-1 -42 12 -32L21 -85M36 -82L27 -51Q46 -62 51 -74','#b4532a');
  shape(c,'M-102 -10L-66 2L-110 8M-92 37L-65 21L-104 23M101 -9L78 3L101 10M98 27L80 18L89 39','#b8532d');
  shape(c,'M-90 38Q-73 61 -7 18Q17 -4 34 18Q71 47 91 39Q70 77 8 78Q-56 77 -90 38','#fff0c8');
  for(const eye of [-30,52]){
    if(awake){
      dot(c,eye,-7,10,14,'#352131');
      dot(c,eye-3,-12,3,4,'#fff4ce');
    } else line(c,'M'+(eye-16)+' -9q15 16 32 -2','#54272e',5);
    dot(c,eye,13,15,7,'#e67e51');
  }
  shape(c,'M3 19Q11 14 20 19Q17 26 12 26Q6 25 3 19','#793c36');
  line(c,'M12 25Q9 37 -3 32M12 25Q16 36 27 32','#673634',3);
  line(c,'M-37 21Q-93 6 -141 15M-38 28Q-93 23 -136 41M62 21Q106 9 137 13M60 29Q108 22 141 38','#ffe4a9',2.2);
  c.restore();
}

function lantern(c: Ink, x: number, y: number, size: number) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  line(c,'M0 -300V-87M-22 -77L0 -106L22 -77','#211c2c',5);
  light(c,0,0,245,'#ffa43d');
  line(c,'M0 71V124','#7d3320',6);
  shape(c,'M-6 129L-14 172Q-4 180 12 171L5 130Z','#cc5530');
  dot(c,0,124,8,10,'#ffd268');
  for(const dy of [-76,71]){
    c.fillStyle='#522227'; c.fillRect(-36,dy-10,72,16);
    c.fillStyle='#fab148';c.fillRect(-36,dy,72,3);
  }
  dot(c,0,-3,73,83,wash(c,-90,80,'#b93920','#ff9434','#ffeb7a','#ffad32','#b73b20'));
  for (let k=-6;k<=6;k++){
    const r=Math.sqrt(1-(k/7)**2)*71;
    line(c,'M'+(-r)+' '+(k*11.5-5)+'q'+r+' 10 '+(2*r)+' 0','#a03c2089',2);
  }
  line(c,'M-30 -77C-79 -56 -78 41 -30 69M30 -77C79 -56 78 41 30 69','#ac431c8c',3);
  light(c,-4,-3,107,'#ffed82');
  light(c,-8,-3,57,'#fff8be');
  c.restore();
}

function cabin(c: Ink, x: number, y: number, size: number) {
  c.save();c.translate(x,y);c.scale(size,size);
  c.fillStyle='#35243a'; c.fillRect(-35,-29,81,29);
  shape(c,'M-43 -25L-16 -62H27L56 -25Z','#142032');
  shape(c,'M-34 -26L-16 -52L5 -27V0H-34Z','#814534');
  line(c,'M-43 -25L-16 -62H27M-16 -62L14 -26H54','#c48151',3);
  c.fillStyle='#ffdd7a'; c.fillRect(-24,-23,17,20);
  c.fillRect(16,-21,9,12);c.fillRect(29,-21,9,12);
  line(c,'M-16 -24V-3M-24 -13H-8','#542732',2);
  light(c,-15,-14,47,'#ff9f3d');light(c,20,-17,38,'#ffae46');
  c.restore();
}

// Scale by height so the portrait leaf and the phone's wide crop share one horizon.
export function paintWindow(c: Ink, day: string, mood: string, rain = false) {
  const {width, height} = c.canvas;
  const w = width * 1000 / height;
  c.setTransform(height/1000,0,0,height/1000,0,0);
  c.lineCap = c.lineJoin = 'round';
  const index=feelings.findIndex(label=>label===mood)+1;
  const [top,sky,dusk,haze,ridge,middle,near,sun]=palettes[index];
  let seed = Number(day.replaceAll('-','')) + index*1109;
  const rnd = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296;
  const moon = w*.58 + 45*rnd();
  c.fillStyle=wash(c,0,536,top,sky,dusk,haze);c.fillRect(0,0,w,550);
  for(let i=0;i<440;i++){
    const x=rnd()*w,y=rnd()*413,r=.7+rnd()**6*3.2;
    dot(c,x,y,r,r,'#fff4c1a8');
    if(r>3.4){
      light(c,x,y,15,'#ffe09a');
      line(c,'M'+x+' '+(y-8)+'v16m-6 -8h12','#fff2bb',1.6);
    }
  }
  light(c,moon,223,279,sun);
  light(c,moon,223,145,'#fff4a1');
  dot(c,moon,223,75,75,wash(c,148,298,'#ffffda','#ffe69e'));
  for(let i=0;i<96;i++) {
    const x=rnd()*w, y=211+rnd()*230;
    dot(c,x,y,16+rnd()*156,1+rnd()*9,'#fff6c224',-.058);
  }
  for(let i=0;i<4;i++){
    const x=moon-155-i*39,y=292+rnd()*59;
    line(c,'M'+x+' '+y+'q12 -3 22 7q6 -11 17 -10',middle,2.3);
  }
  function pine(x:number,y:number,h:number,color:string) {
    c.fillStyle=color;c.fillRect(x-h*.018,y-h,h*.035,h);
    c.beginPath();
    for(const side of [-1,1]){
      for(let j=0;j<10;j++){
        const level=side===1?j:9-j;
        const base=y-h+level*h*.096;
        const spread=h*.022*level*(.65+.43*rnd());
        c.lineTo(x+side*spread*(side===1?.46:1),base);
        c.lineTo(x+side*spread*(side===1?1:.46),base+side*h*.035);
      }
    }
    c.fill();
  }
  for (let j=0;j<4;j++){
    const offset=rnd()*7;
    const profile:Point[]=[];
    for(let x=0;x<w+4;x+=4){
      const d=Math.abs(moon-x);
      const y=438+32*j-Math.min(237,d*(.43-.1*j))+Math.sin(x*.019+offset)*22+12*Math.sin(x*.035-offset)+rnd()*6;
      profile.push([x,y]);
    }
    c.fillStyle=wash(c,330,523,[ridge,middle,middle,near][j],j===0?dusk:j===3?near:ridge);
    c.beginPath();c.moveTo(0,544);
    for(const [x,y] of profile)c.lineTo(x,y);
    c.lineTo(w,544);c.fill();
    if(j>1)for(const [x,y] of profile)pine(x,y+6,8+rnd()*(j===2?20:48),j===3?near:middle);
  }
  c.fillStyle=wash(c,530,778,ridge,middle,near);c.fillRect(0,530,w,300);
  c.fillStyle=wash(c,530,735,haze+'ac',dusk+'44',near+'22');c.fillRect(0,530,w,201);
  c.save();c.beginPath();c.rect(0,530,w,280);c.clip();
  light(c,moon,521,281,sun);
  for(let i=0;i<1800;i++){
    const d=rnd(),x=i%3?rnd()*w:moon+(rnd()-.5)*(d*170+87);
    c.fillStyle=i%3?(i%5?near+'4b':'#ffdb9f61'):'#fff3b9db';
    c.fillRect(x,530+240*d,4+rnd()*(18+47*d),1+rnd()*2);
  }
  c.restore();
  for(let i=0;i<6;i++){
    const x=w*.72+61*i,y=536-i*5;
    pine(x-24,y+5,76+rnd()*122,near);
    cabin(c,x,y,.49+rnd()*.47);
    for(let j=0;j<18;j++) {
      c.fillStyle='#ffd36e94';
      c.fillRect(x-18+rnd()*36,548+rnd()*80,4+rnd()*12,1.5);
    }
  }
  shape(c,'M'+(.67*w)+' 545L'+w+' 492V561Z',near);
  for(let j=0;j<42;j++){
    const x=w*rnd()*.25;
    pine(x,563,52+rnd()*152+(w*.25-x)*.48,near);
  }
  shape(c,'M0 489L'+w*.32+' 569L0 580Z',near);
  if(index===4 || rain) {
    // Rain is independent of the seed used by the trees and windowsill.
    const landscape = seed;
    for(let j=0;j<630;j++) {
      line(c,'M'+rnd()*w+' '+rnd()*727+'l-6 16','#c9f0ff58',1.7);
    }
    seed = landscape;
  }
  // Vines, lantern, windowsill and a resting companion in the foreground.
  for(const side of [-1,1]){
    c.save();if(side===1){c.translate(w,0);c.scale(-1,1);}
    line(c,'M-50 322C-16 110 9 15 267 -27',near,28);
    line(c,'M0 142Q68 66 158 84M-19 175Q55 214 58 345M-43 138Q18 330 130 292',near,7);
    for(let i=0;i<185;i++){
      const t=rnd(),x=t*t*(side===1?215:285),y=(1-t)**4*360 + rnd()*147-90;
      dot(c,x,y,14+17*rnd(),5+6*rnd(),i%7?near:'#375252',rnd()*3);
    }
    c.restore();
  }
  const zoom=Math.min(1.31,w/774);
  lantern(c,w*.226,217,zoom);
  for(const right of [true,false]){
    c.save();if(right){c.translate(w,0);c.scale(-1,1);}
    for(let i=0;i<31;i++){
      const x=rnd()*143,y=713-rnd()**1.6*272;
      line(c,'M-30 790Q'+(x*.3)+' '+(y+16)+' '+x+' '+y,near,3);
      dot(c,x,y,13+rnd()*28,7+rnd()*8,i%4?near:'#263e43',-rnd()*1.4);
      if(i%4===1)dot(c,x+9,y-8,4,6,'#cf8447');
    }
    c.restore();
  }
  c.fillStyle=wash(c,735,1000,'#d08a47','#87402c','#361d21','#170f20');c.fillRect(0,735,w,265);
  c.fillStyle='#ffc87b';c.fillRect(0,735,w,5);
  for(let i=0;i<323;i++){
    c.fillStyle=i%3?'#34202947':'#ffce823b';
    c.fillRect(rnd()*w,744+rnd()*240,12+rnd()*113,1+rnd()*3);
  }
  light(c,w*.243,756,191,'#fa983c');
  // A little ceramic cup with a gold lip.
  c.save();c.translate(w*.761,792);c.scale(zoom,zoom);
  dot(c,0,0,96,13,'#39232c99');
  line(c,'M46 -74Q101 -88 81 -46Q76 -33 43 -27','#153241',12);
  shape(c,'M-53 -90Q-51 -18 -29 -6Q2 3 31 -6Q52 -28 53 -90Z',wash(c,-87,-4,'#4c8784','#20525c','#10293a'));
  dot(c,0,-90,53,13,'#ffce8d');
  dot(c,0,-90,48,10,'#673624');
  line(c,'M-36 -80Q-34 -41 -26 -32','#fbcb7d',3);
  line(c,'M-22 -107C-62 -163 2 -158 -17 -209M2 -112C-35 -150 37 -174 9 -231','#fff7d376',5);
  c.restore();
  kitten(c,w*.37,zoom,index===1);
  // Fine paper grain, sampled once at the screen's drawing resolution.
  const bitmap=c.getImageData(0,0,width,height);
  for(let i=0;i<bitmap.data.length;i+=4){
    const delta=(rnd()-.5)*14;
    for(let j=0;j<3;j++)bitmap.data[i+j]+=delta;
  }
  c.putImageData(bitmap,0,0);
}
