import type { Glaze, Recipe } from './recipe';

export type Brush = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
export const width = 2048;
export const height = 1024;
const full = 2 * Math.PI;
const ore = '#efbc63';
const lightGold = '#ffde8d';

export function canvas(w = width, h = height) {
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const brush = sheet.getContext('2d');
  if (!brush) throw new Error('浏览器没有提供绘图功能。');
  brush.lineCap = 'round';
  brush.lineJoin = 'round';
  return brush;
}

function gradient(c: Brush, top: number, bottom: number, ...paints: string[]) {
  const result = c.createLinearGradient(0, top, 0, bottom);
  paints.forEach((color, i) => result.addColorStop(i / (paints.length - 1), color));
  return result;
}

function path(c: Brush, path: string, fill?: Ink, line?: Ink, thickness = 2) {
  const p = new Path2D(path);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (line) { c.strokeStyle = line; c.lineWidth = thickness; c.stroke(p); }
}

function oval(c: Brush, paint: Ink, x: number, y: number, w: number, h = w, tilt = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, tilt, 0, full);
  c.fillStyle = paint;
  c.fill();
}

function mill(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// The dark trailing tips, red crown, legs and flight feathers are painted separately.
function crane(c: Brush, x: number, y: number, s: number, roll: number, facing: number) {
  c.save();
  c.translate(x, y);
  c.scale(s * facing, s);
  c.rotate(roll);
  const ink = '#0d2240';
  const white = '#fff9df';
  const line = '#cba356';
  const brush = gradient(c, -165, 28, '#efdfb0', '#fefcde', '#aecfcd');
  path(c, 'M-36 7Q-103 23 -184 37L-169 39M-137 29L-182 32M-33 6Q-112 23 -177 47L-161 47', undefined, line, 3);
  path(c, 'M-49 7C-174 -80 -116 -201 -184 -244Q-134 -230 -117 -176Q-118 -210 -141 -226Q-60 -195 -44 -133Q-27 -111 28 1Z', ink, line, 2);
  path(c, 'M7 -6Q-70 44 -114 12L-76 8Q-110 -10 -126 -24L-67 -11Q-104 -84 -110 -132Q-66 -53 7 -6', white, line);
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(6 - 6 * i, -4 - 2 * i);
    c.rotate((4 - i) * .075);
    const length = 151 + 19 * Math.sin(.42 * i) + (i > 6 ? 20 : 0);
    path(c, 'M0 14Q3 -68 -73 -' + length + ' Q-88 -106 -36 -13Z', brush, line, 1.8);
    path(c, 'M-22 -24Q-53 -74 -72 -' + length, undefined, '#5c8a91a8', 1.25);
    c.restore();
  }
  path(c, 'M-81 10Q-37 -33 26 -15Q66 3 96 -13Q121 -25 151 -10L133 2Q120 -5 97 2Q54 40 -16 33Q-61 22 -81 10Z', white, line, 2.6);
  path(c, 'M-39 22Q16 16 84 1Q98 -15 135 -13L133 0Q103 -10 78 14Q28 36 -39 22Z', ink);
  path(c, 'M133 -12L206 -4L138 -3Z', ore);
  oval(c, '#dc412a', 128, -17, 19, 6, .12);
  oval(c, ink, 136, -10, 3.4);
  path(c, 'M-28 5C-45 103 -132 111 -186 97Q-98 197 24 44L35 9Q2 -10 -28 5Z', ink, line);
  for (let i = 0; i < 11; i++) {
    c.save();
    c.translate(19 - 5 * i, 11 - i);
    c.rotate(i * .095 - .14);
    const l = 135 - .6 * i * i;
    path(c, 'M17 4Q18 72 -64 ' + l + 'Q-32 55 -27 -2Z', white, line, 1.7);
    c.restore();
  }
  path(c, 'M-68 13Q-9 -19 33 6C12 59 -29 49 -63 67Q-21 22 -68 13Z', white, line);
  for (let i = 0; i < 5; i++) {
    c.translate(-8, 3);
    path(c, 'M10 9 Q2 23 -23 24', undefined, line, 1.4);
  }
  c.restore();
}

function cloud(c: Brush, x: number, y: number, scale: number, color: string) {
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  for (let i = 0; i < 3; i++) {
    path(c, 'M-118 0H113Q139 -7 127 -24C122 -35 97 -30 109 -15M81 -12H-65Q-86 -13 -84 -34C-81 -66 -31 -57 -43 -35C-50 -26 -65 -34 -55 -42M-30 -24C-35 -90 59 -83 49 -40C46 -23 15 -21 12 -40C10 -54 31 -57 29 -40M51 -24C65 -60 94 -54 99 -39M-96 -19H-164M-53 13H55', undefined, color, 2.6);
    c.translate(4,5);
    c.globalAlpha *= .43;
  }
  c.restore();
}

// Each ridge is periodic around the cylinder, with a second set of contour lines in the valleys.
function ridges(c: Brush, rows: string[][], top: number, depth: number, hue: string) {
  const random = mill(728);
  rows.forEach(([tint, base], i) => {
    const ridge = (x:number) => {
      const t = x / width * full;
      return top + depth * (.176 * i + .13 * Math.sin(4 * t + i) + .074 * Math.sin(9 * t + i * 2.4)
        + .031 * Math.cos(19 * t + i * 2) + .018 * Math.sin(27 * t + i));
    };
    c.beginPath();
    c.moveTo(0, height);
    for (let x = 0; x <= width; x += 4) c.lineTo(x, ridge(x));
    c.lineTo(width, height);
    c.fillStyle = gradient(c, top + (i * .165 - .14) * depth, top + (i * .13 + .4) * depth, tint, base);
    c.fill();
    for (let j = 0; j < 18; j++) {
      c.beginPath();
      const gap = j * (3 + j * .16);
      for (let x = 0; x <= width; x += 4) {
        const y = ridge(x) + gap * (1 + .28 * Math.sin(x * full / 256 + i * 4));
        c.lineTo(x, y);
      }
      c.lineWidth = j ? 1.25 : 3.5;
      c.strokeStyle = hue;
      c.globalAlpha = j ? .06 + .25 * random() : .95;
      c.stroke();
    }
    c.globalAlpha = 1;
    if (i === 0) return;
    for (let n = 0; n < 90; n++) {
      const x = 32 + random() * (width - 64);
      const y = ridge(x);
      if (y > 831) continue;
      const h = 5 + random() * 32;
      c.fillStyle = base;
      c.beginPath();
      c.moveTo(x, y - h);
      for (let k = 1; k < 4; k++) {
        c.lineTo(x - h * k * .055, y - h * (1 - k * .39));
        c.lineTo(x - h * k * .019, y - h * (1 - k * .39));
      }
      for (let k = 3; k > 0; k--) {
        c.lineTo(x + h * k * .05, y - h * (1 - k * .39));
        c.lineTo(x + h * k * .014, y - h * (1 - k * .32));
      }
      c.fill();
    }
  });
}

function flock(c: Brush, x: number, y: number) {
  const rand = mill(157);
  c.fillStyle = gradient(c,0,970,'#040e29','#102857','#135591','#102750','#041531');
  c.fillRect(0,0,width,height);
  for (let i = 0; i < 1150; i++) {
    const size = rand();
    c.globalAlpha = .32 + rand() * .66;
    oval(c, lightGold, width * rand(), 781 * rand(), .5 + 2.6 * size ** 6);
  }
  c.globalAlpha = 1;
  for (const center of [465, 1124, 1786]) {
    const dx = center + (x - 50) * .9, dy = 328 + (y - 50) * .96;
    c.save();
    c.translate(dx,dy);
    const sun = c.createRadialGradient(0,0,65,0,0,230);
    sun.addColorStop(0,'#df893849');
    sun.addColorStop(1,'#df893800');
    oval(c,sun,0,0,230);
    oval(c,gradient(c,-110,116,'#ffe9a0','#f3bc58','#cc6239'),0,0,117);
    c.strokeStyle = lightGold;
    for (const r of [117,125,148,158]) {
      c.beginPath();
      c.arc(0,0,r,0,full);
      c.lineWidth = r === 125 ? 3 : 1.2;
      c.stroke();
    }
    for (let i = 0; i < 64; i++) {
      c.rotate(full / 64);
      oval(c,lightGold,139,0,i % 4 ? 2.4 : 7,1.5);
    }
    c.restore();
    cloud(c, dx + 48, dy + 113, .95, '#ffe3a7');
    cloud(c, dx - 324, dy + 244, 1, ore);
    cloud(c, dx - 210, dy - 111, .69, ore);
  }
  ridges(c,[['#638395','#073955'],['#419297','#095068'],['#196978','#052c52'],['#163a5f','#111d3d']],642,375,ore);
  for (let i = 0; i < 3; i++) {
    const center = 360 + 644 * i;
    crane(c,center,464 + (i === 1 ? -17 : 36),1.05,-.21,i === 1 ? 1 : -1);
    crane(c,center + 184,612,.62,-.39,1);
  }
}

function blossom(c: Brush, x: number, y: number, size: number, twist: number) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  c.rotate(twist);
  const dark = '#103974';
  for (let j = 0; j < 3; j++) {
    const flower = gradient(c,-125,0,'#134386','#4282ac','#d1e7e9','#477ea4');
    for (let petal = 0; petal < 9; petal++) {
      c.rotate(full / 9);
      path(c, 'M0 0C-19 -23 -84 -64 -46 -104Q-37 -114 -24 -99Q-18 -119 2 -123Q19 -120 24 -101Q32 -105 47 -91C61 -63 28 -32 0 0', flower, '#f2f4ea', 2.6);
      path(c, 'M0 -14Q-13 -51 -19 -91M-2 -37Q-24 -49 -37 -84M8 -8Q0 -45 4 -104M10 -18Q12 -49 26 -85M17 -39Q30 -56 41 -79',undefined,'#16407b99',2.3);
    }
    c.scale(.66,.66);
    c.rotate(.315);
  }
  oval(c,dark,0,0,56);
  for (let i = 0; i < 19; i++) {
    c.rotate(full / 19);
    oval(c,ore,0,58,6,14);
  }
  oval(c,lightGold,0,0,22);
  c.restore();
}

function leaf(c: Brush, x: number, y: number, roll: number, size: number) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  c.rotate(roll);
  path(c,'M0 0Q-29 -15 -44 -57Q-54 -111 14 -151Q49 -111 47 -73Q49 -28 0 0Z',gradient(c,-150,0,'#154782','#5b8eb0','#0c3c74'),'#ebf3eb',3);
  path(c, 'M1 -5Q-16 -78 14 -147M0 -36L-37 -68M0 -60L-35 -94M2 -58L38 -85M1 -34L37 -62M2 -80L36 -104',undefined,'#e4eee6',2.7);
  c.restore();
}

function porcelain(c: Brush, x:number, y:number) {
  c.fillStyle = gradient(c,0,height,'#b6d0d4','#f4f7ef','#fff9e9','#e7efe7','#b6d6dd');
  c.fillRect(0,0,width,height);
  const ink = '#134781';
  for (let i = -1; i < 4; i++) {
    c.save();
    c.translate(width / 3 * i + (x - 50) * 1.7, (y - 50) * .87);
    path(c,'M-320 550 Q-270 95 62 350 C183 462 -49 565 13 387 M-55 451C80 490 37 908 407 718 C760 525 548 266 362 426 Q242 539 340 603 C388 643 435 536 364 539Q317 551 357 584 M81 634Q121 455 271 493Q189 396 235 280Q258 197 326 245Q380 317 288 322 M193 752Q423 709 489 493',undefined,ink,11);
    for (const [x0,y0,a,s] of [[89,574,-.3,1.23],[78,646,1.2,1.15],[87,689,-1.74,1.3],[159,752,2.84,.72],[308,735,-1.02,.94],[431,623,-.34,1.1],[468,553,.67,.92],[516,490,.14,1.22],[276,316,1.3,.96],[208,362,-.74,1.08],[22,381,-.1,.96],[66,389,1.67,.7]]) {
      leaf(c,x0,y0,a,s);
    }
    blossom(c,150,390,1.17,.3);
    blossom(c,330,568,1.28,-.17);
    blossom(c,522,673,.72,.44);
    blossom(c,439,260,.57,.55);
    c.restore();
  }
}

function carp(c:Brush,x:number,y:number,scale:number,tilt:number,dark:boolean) {
  c.save();
  c.translate(x,y);
  c.rotate(tilt);
  c.scale(scale,scale);
  const skin = gradient(c,-125,174,...(dark ? ['#153e48','#23535a','#dd8561','#ffd5af'] : ['#c04327','#ec754f','#ffd089','#e27745']));
  const edge = dark ? '#ffcf85' : '#ffebbd';
  const fin = gradient(c, -45, 140, '#dc6334','#fff3ca','#e4a659');
  path(c,'M8 116C56 168 165 81 151 198Q112 162 62 176Q129 221 92 278Q82 213 26 191Q-11 159 8 116Z',fin,edge,3);
  path(c,'M-10 -26 Q-113 -50 -113 69Q-50 65 -22 19M38 -23 Q110 -56 127 28Q77 32 53 14',fin,edge,3);
  for(let j=0;j<6;j++){
    path(c,'M13 147Q56 '+(193-10*j)+' 133 '+(175-j*2)+'M25 177Q'+(83+j*5)+' 206 92 246M-35 -11 Q-60 '+(-18+j*12)+' -106 '+(44+3*j),undefined,'#89421c',1.7);
  }
  const bodyPath = 'M21 161C31 70 122 -38 8 -136C-74 -152 -78 4 -25 95Q-22 136 21 161Z';
  path(c,bodyPath,skin,edge,3);
  c.save();
  c.clip(new Path2D(bodyPath));
  if(!dark){
    path(c,'M-68 -164L20 -154 Q-49 -123 -4 -90Q-26 -78 -53 -85Z M-77 -49 Q15 -80 9 -39Q31 13 72 -9Q26 46 -66 14Z M-76 52 Q-39 71 12 43Q28 88 -16 96L-62 107Z', '#fff1c8');
  }
  for(let i=0; i<15; i++){
    for(let j=0;j<7;j++){
      const x0 = j * 20 - 68 + (i%2)*10;
      const y0 = (i-5)*14;
      path(c,'M'+x0+' '+y0+'q10 17 20 0',undefined,edge,1.8);
    }
  }
  c.restore();
  path(c,'M-52 -75Q-18 -50 43 -78M0 -66C-16 -14 52 39 17 109M-3 -129Q-57 -151 -36 -192M12 -127Q64 -146 55 -192',undefined,edge,3);
  for(const [x0,y0] of [[-34,-107],[36,-103]]) {
    oval(c,'#fff5ba',x0,y0,10);
    oval(c,'#0d3543',x0,y0,6);
    oval(c,'#fff',x0-2,y0-3,2);
  }
  c.restore();
}

function stream(c:Brush,x:number,y:number) {
  c.fillStyle = gradient(c,0,height,'#065355','#62c1ae','#b9e6ca','#509e94','#064d55');
  c.fillRect(0,0,width,height);
  for(let r=0;r<13;r++) {
    for(let k=0;k<4;k++){
      c.beginPath();
      for(let i=0;i<=width;i+=4) {
        const t=full*i/width;
        c.lineTo(i,230+r*46+k*6+62*Math.sin(3*t+r*.42)+12*Math.sin(t*9+r*.45));
      }
      c.strokeStyle = k === 0 ? '#ffedaf' : '#147a7885';
      c.lineWidth = k === 0 ? 3.25 : 1.4;
      c.stroke();
    }
  }
  for(let i=0;i<3;i++){
    const center=width*(i+.5)/3 + (x-50)*1.2;
    const base=466+(y-50)*1.45;
    for(const offset of [-1,1]){
      c.save();
      c.translate(center+203*offset,base+144*offset);
      c.fillStyle = gradient(c,-102,120,'#216a64','#073d48');
      c.beginPath();
      c.moveTo(0,0);
      c.ellipse(0,0,132,116,0,.55,full-.25);
      c.closePath();
      c.fill();
      c.strokeStyle=lightGold;
      c.lineWidth=3;
      c.stroke();
      for(let k=0;k<14;k++) {
        const a=k*.38+.56;
        c.beginPath();
        c.moveTo(0,0);
        c.quadraticCurveTo(29*Math.cos(a+.48),32*Math.sin(a+.48),130*Math.cos(a),114*Math.sin(a));
        c.strokeStyle='#ffffff73';c.lineWidth=1.5;c.stroke();
      }
      for(let n=0;n<11;n++){
        c.rotate(full/11);
        oval(c,'#fff5cb',10,120,15,43,.014);
      }
      c.restore();
    }
    carp(c,center-77,base+89,1.03,.58,false);
    carp(c,center+123,base-60,.83,Math.PI+.6,true);
  }
}
function band(c:Brush, y:number, color:string, h:number) {
  c.fillStyle=color;
  c.fillRect(0,y,width,h);
}

function collars(c:Brush,glaze:Glaze,bottom:number,top:number) {
  const trim=glaze==='snow'?'#164877':ore;
  const satin=glaze==='midnight'?'#061a38':glaze==='jade'?'#185052':'#f0f5ed';
  band(c,0,satin,top);
  band(c,bottom,satin,height-bottom);
  for(const [y,sign] of [[top,-1],[bottom,1]]){
    c.save();
    c.translate(0,y);c.scale(1,sign);
    band(c,-8,trim,7);
    band(c,1,lightGold,3);
    band(c,12,trim,2);
    for(let i=0;i<64;i++) {
      path(c, 'M0 17Q1 35 16 45Q31 35 32 17Q14 21 0 17M16 31L19 27L16 24L13 27Z',undefined,trim,2);
      c.translate(32,0);
    }
    band(c,47,trim,2);
    band(c,55,trim,6);
    c.restore();
  }
  band(c,0,ore,16);
  band(c,16,lightGold,3);
  band(c,26,trim,4);
  band(c,height-28,ore,19);
  band(c,height-35,lightGold,3);
}

export function pattern({glaze,shape,lens}:Recipe) {
  const c=canvas();
  // Move the scene towards the wide, low belly of a pear vase and away from a bowl's foot.
  c.save();
  if(shape==='pear'){ c.translate(0,276);c.scale(1,.827); }
  if(shape==='bowl'){ c.translate(0,-104);c.scale(1,1.027); }
  ({midnight:flock,snow:porcelain,jade:stream})[glaze](c,lens.x,lens.y);
  c.restore();
  const top=shape==='pear'?314:shape==='bowl'?86:157;
  const bottom=shape==='bowl'?814:shape==='pear'?930:878;
  collars(c,glaze,bottom,top);
  if(shape==='pear'){
    for(let i=0;i<32;i++) {
      c.save();
      c.translate(i*64,0);
      path(c,'M0 248Q32 157 31 54Q32 157 64 248Q32 208 0 248ZM31 183L31 228',undefined,glaze==='snow'?'#21578c':ore,3);
      c.restore();
    }
  }
  // Tiny flecks stay fixed as the vessel is tuned. White glazes keep a fine cobalt grain.
  const random=mill(1996);
  for(let i=0;i<17500;i++){
    c.fillStyle=i%2?'#0017333d':'#fff4ce47';
    c.fillRect(random()*width, random()*height, 1+random()*1.6,1+random()*.8);
  }
  return c.canvas;
}

// Eight inlaid notes repeat either side of the vessel. Updating them touches only a slim band.
export function inscription(c:Brush,recipe:Recipe) {
  c.save();
  const top=recipe.shape==='bowl'?814:recipe.shape==='pear'?930:878;
  const trim=recipe.glaze==='snow'?'#10386a':lightGold;
  const color=recipe.glaze==='snow'?'#ebf1ed':recipe.glaze==='jade'?'#185052':'#061a38';
  c.translate(0,top);
  band(c,15,color,31);
  for (let i=0;i<32;i++) {
    const pitch=recipe.lens.notes[i%8];
    const y=41-pitch*3;
    const next=41-recipe.lens.notes[(i+1)%8]*3;
    path(c,'M0 '+y+'L64 '+next,undefined,trim,1.8);
    oval(c,color,0,y,7);
    oval(c,trim,0,y,5);
    c.translate(64,0);
  }
  oval(c,trim,0,41-recipe.lens.notes[0]*3,5);
  c.restore();
}
