import {bodyWidth, calendarLabel, feelings, paginate, textFace, type Entry, type Paper} from './letter-paper';

type Ink = CanvasRenderingContext2D;
type Point = [number, number];
const cream = '#fff8e8';
const seal = '#ad472b';

// Each wash goes from zenith to horizon, then from the far ridge to the porch.
const washes = [
  ['#191e46','#36588a','#ecac83','#535c86','#394c74','#243954','#101d31','#ffe5a9'],
  ['#644373','#d97770','#ffd58d','#bc797d','#90546a','#653b57','#2e213e','#fff1b5'],
  ['#082436','#17626d','#a5d6bc','#417e84','#2c616f','#144559','#0b2236','#fff3be'],
  ['#33354e','#9b8793','#efd5b2','#987b83','#665b72','#46445d','#202337','#ffeece'],
  ['#172639','#3f607a','#acc0be','#5b7e8f','#405c75','#2a455f','#102337','#f9e0a9'],
  ['#342545','#815c8a','#ffb99a','#945f82','#724f78','#483965','#231f3c','#ffe3b5'],
];

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function wash(c: Ink, start: number, end: number, ...colours: string[]) {
  const gradient = c.createLinearGradient(0, start, 0, end);
  colours.forEach((colour, i) => gradient.addColorStop(i / (colours.length - 1), colour));
  return gradient;
}

function form(c: Ink, points: Point[], fill: string) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function oval(c: Ink, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function glow(c: Ink, x: number, y: number, r: number, color: string) {
  const halo = c.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, color + '99');
  halo.addColorStop(.33, color + '37');
  halo.addColorStop(1, color + '00');
  c.fillStyle = halo;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function line(c: Ink, path: string, color: string, width: number) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(path));
}

function pine(c: Ink, x: number, y: number, h: number, ink: string, rnd: () => number) {
  const points: Point[] = [[x, y - h]];
  for (let i = 1; i <= 7; i++) {
    for (const sign of [-1, 1]) {
      const spread = h * (.02 + i * .019) * (.87 + .24 * rnd());
      const base = y - h + h * i * .13;
      points[sign < 0 ? 'push' : 'unshift']([x + sign * spread, base], [x + sign * spread * .44, base - h * .024]);
    }
  }
  form(c, points, ink);
  c.fillStyle = ink;
  c.fillRect(x - h * .02, y - h * .47, h * .04, h * .49);
}

function cottage(c: Ink, x: number, y: number, size: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = ink;
  c.fillRect(-34, -35, 76, 35);
  c.fillRect(21, -62, 8, 31);
  form(c, [[-43, -33], [-14, -64], [23, -64], [51, -33]], ink);
  form(c, [[-33, -33], [-14, -55], [5, -33], [5, 0], [-33, 0]], '#a25d42');
  line(c, 'M-43 -33L-14 -64H23M-14 -64L13 -33H50', '#f4be79', 2.3);
  c.fillStyle = '#ffdb82';
  c.fillRect(-23, -25, 16, 19);
  c.fillRect(18, -24, 11, 13);
  c.fillStyle = ink;
  c.fillRect(-16, -25, 2, 19);
  c.fillRect(-23, -18, 16, 2);
  glow(c, -14, -17, 54, '#ffbc46');
  c.restore();
}

function waterside(c: Ink, palette: string[], rnd: () => number) {
  const ink = palette[6];
  for (let i = 0; i < 74; i++) {
    const x = 1028 + rnd() * 495;
    pine(c, x, 365 - (x - 1028) * .13, (x - 940) * (.025 + rnd() * .25), palette[5], rnd);
  }
  form(c, [[970,379],[1155,333],[1377,287],[1500,287],[1500,375]], palette[5]);
  for (let i = 0; i < 9; i++) {
    const x = 1068 + 56 * i, y = 368 - i * 7;
    cottage(c, x, y, .4 + rnd() * .35, ink);
    if (i % 2) pine(c, x - 21, y + 2, 54 + rnd() * 40, ink, rnd);
    for (let j = 0; j < 28; j++) {
      const d = rnd();
      c.fillStyle = '#ffcc7473';
      c.fillRect(x + (rnd() - .5) * 59 * (d + .15), 380 + d * 104, 3 + rnd() * 12, 1 + rnd() * 1.7);
    }
  }
  form(c, [[975,378],[1110,361],[1500,307],[1500,396],[1130,380]], ink);
  for (let i = 0; i < 19; i++) {
    pine(c, 1370 + rnd() * 148, 346 + 26 * rnd(), 68 + 170 * rnd(), ink, rnd);
  }
}

// An original silhouette perched on the railing. The right edge catches lantern light.
function cat(c: Ink, ink: string) {
  c.save();
  c.translate(254, 439);
  c.fillStyle = ink;
  const shape = 'M-32 0Q-50 -26 -24 -72L-17 -86Q-36 -93 -32 -121L-34 -145L-12 -130Q2 -135 18 -130L34 -146L32 -118Q35 -97 17 -87Q25 -79 26 -60Q54 -21 39 0Z';
  c.fill(new Path2D(shape));
  line(c, 'M17 -130L34 -146L32 -118Q35 -97 17 -87Q25 -79 26 -60Q54 -21 39 0', '#ffbc61', 2.5);
  line(c, 'M30 -105L48 -110M30 -101L47 -99', '#fff1b6', 1.6);
  line(c, 'M-34 -101L-49 -105M-33 -95L-48 -94', ink, 2);
  line(c, 'M-19 -81Q0 -75 19 -82', '#b85132', 8);
  line(c, 'M-17 -14C-63 -7 -48 21 -34 38S-40 64 -61 53', ink, 17);
  oval(c, 17, -72, 5.5, 5.5, '#ffe199');
  c.restore();
}

function windowLight(c: Ink, ink: string, rnd: () => number) {
  form(c, [[0,0],[320,0],[270,19],[182,27],[50,149],[0,221]], ink);
  line(c, 'M-12 123Q86 42 182 63T436 -25', ink, 17);
  line(c, 'M82 -6C120 42 97 144 279 173M352 -6Q355 38 507 79M2 83Q48 212 161 241', ink, 6);
  for (const [x,y,r] of [[108,145,114],[259,34,106],[448,33,64],[138,204,46]]) {
    for (let i = 0; i < 63; i++) {
      const a = rnd() * 6.28, length = r * rnd();
      oval(c, x + Math.cos(a) * length, y + Math.sin(a) * length * .53, 10 + rnd() * 22, 4 + rnd() * 5,
        rnd() < .76 ? ink : '#344245', a + 1.1);
    }
  }
  c.save();
  c.translate(366, 196);
  glow(c, 0, 0, 167, '#ffb13a');
  c.fillStyle = ink;
  c.fillRect(-2, -220, 4, 170);
  c.fillRect(-22, -58, 44, 11);
  c.fillRect(-21, 39, 42, 11);
  c.fillStyle = wash(c, -50, 43, '#f28a39', '#fff3ac', '#ffc853', '#c75829');
  c.beginPath();c.roundRect(-33, -49, 66, 92, 19);c.fill();
  for (let i = -4; i <= 4; i++) {
    c.fillStyle = '#a84b2e86';c.fillRect(-32, i * 10 - 3, 64, 1.5);
  }
  line(c, 'M0 48V80', '#993d2b', 5);
  oval(c, 0, 88, 5, 14, '#e49645');
  glow(c, 2, -3, 72, '#ffed9b');
  c.restore();
  c.fillStyle = ink;
  c.fillRect(0, 432, 566, 19);
  c.fillRect(0, 439, 470, 76);
  form(c, [[443,439],[525,439],[662,510],[410,510]], ink);
  line(c, 'M0 432H560M298 440H396', '#dfaa59', 3);
  c.fillRect(52, 22, 25, 461);
  cat(c, ink);
  for (let i = 0; i < 210; i++) {
    const x = rnd() * 1600 - 50;
    const h = (x > 520 && x < 1060 ? 9 : 47) * rnd();
    line(c, 'M' + x + ' 512l' + (rnd() * 30 - 19) + ' -' + h, ink, 2 + rnd() * 6);
  }
}

// The picture depends only on the selected mood and day. It never reads the diary.
export function paintLake(canvas: HTMLCanvasElement, date: string, mood: string) {
  const c = canvas.getContext('2d');
  if (!c) throw Error('当前浏览器无法绘制插画。');
  canvas.width = 1500;
  canvas.height = 510;
  const preset = feelings.findIndex(label => label === mood) + 1;
  const colours = washes[preset], sun = colours[7];
  const rnd = noise(Number(date.replaceAll('-', '')) + preset * 5407);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = wash(c, 0, 317, ...colours.slice(0, 3));
  c.fillRect(0, 0, 1500, 510);
  const moon = 817 + Math.floor(rnd() * 128);
  for (let i = 0; i < 214; i++) {
    const x = 1500 * rnd(), y = 255 * rnd(), r = rnd() * (preset === 1 || preset === 4 ? 1 : 2.6);
    oval(c, x, y, r, r, '#fff6c79c');
    if (r > 2.36) {
      glow(c, x, y, 14, sun);
      line(c, 'M' + x + ' ' + (y - 6) + 'v12m-4 -6h8', cream, 1.5);
    }
  }
  glow(c, moon, 148, 210, sun);
  oval(c, moon, 148, 64, 64, sun);
  oval(c, moon, 148, 58, 58, '#fff5be77');
  for (let i = 0; i < 72; i++) {
    const x = 1570 * rnd(), y = 104 + rnd() * 194;
    oval(c, x, y, 35 + rnd() * 183, 1 + rnd() * 7, '#ffdeae26', -.045);
  }
  for (let i = 0; i < 4; i++) {
    const ridge: Point[] = [];
    const offset = rnd() * 12;
    for (let x = 0; x <= 1510; x += 5) {
      const path = Math.sin(x * .018 + offset) * 15 + Math.sin(x * .06 + offset) * 6 + rnd() * 5;
      const y = 283 + 21 * i - Math.abs(x - moon) * (.21 - .035 * i) + path;
      ridge.push([x, y]);
      if (i > 1 && y < 339) pine(c, x, y + 9, 8 + 19 * rnd(), colours[i + 2], rnd);
    }
    form(c, [...ridge, [1500, 364], [0, 364]], colours[i + 2]);
  }
  c.fillStyle = wash(c, 332, 536, colours[3], colours[1], colours[5]);
  c.fillRect(0, 326, 1500, 184);
  const shimmer = c.createRadialGradient(moon, 313, 1, moon, 313, 290);
  shimmer.addColorStop(0, sun + 'a9');shimmer.addColorStop(1, sun + '00');
  c.fillStyle = shimmer;c.fillRect(0, 326, 1500, 184);
  for (let i = 0; i < 700; i++) {
    const bright = i % 4 === 0, d = rnd();
    const x = bright ? moon + (rnd() - .5) * (108 + d * 230) : rnd() * 1500;
    c.fillStyle = bright ? sun + 'a9' : (rnd() > .5 ? '#fff1c842' : '#0c193244');
    c.fillRect(x, 326 + d * 182, 3 + 57 * rnd(), 1 + 2.4 * rnd());
  }
  waterside(c, colours, rnd);
  if (preset === 4) {
    for (let i = 0; i < 455; i++) {
      line(c, 'M' + rnd() * 1600 + ' ' + rnd() * 510 + 'l-8 21', '#ebf5fa60', 1.5);
    }
  } else {
    for (let i = 0; i < (preset === 1 ? 7 : 3); i++) {
      line(c, 'M' + (467 + i * 49) + ' ' + (114 + 83 * rnd()) + 'q14 -2 18 6q7 -11 19 -13', colours[5], 3);
    }
    if (preset === 0 || preset === 2) line(c, 'M1064 97l130 -73', '#ffe4ad9b', 2);
  }
  windowLight(c, colours[6], rnd);
  // A little tooth keeps the sky and shadows close to the finish of a woodcut.
  const grain = c.getImageData(0, 0, 1500, 510);
  const px = grain.data;
  for (let i = 0; i < px.length; i += 4) {
    const delta = 13 * (rnd() - .5);
    px[i] += delta;px[i+1] += delta;px[i+2] += delta;
  }
  c.putImageData(grain, 0, 0);
}

function sprig(c: Ink) {
  c.save();
  c.translate(1098, 1912);
  line(c, 'M0 0Q118 -18 213 -108M83 -27Q98 -71 96 -101M149 -59Q197 -39 248 -51', '#a77c47', 3);
  for (const [x, y, angle] of [[53,-30,.8],[89,-73,.92],[119,-59,-.92],[153,-88,-1.6],[171,-33,.66],[227,-43,.18],[217,-112,-.58]]) {
    oval(c, x, y, 30, 9, '#687661', angle);
  }
  for (const [x, y] of [[70,-14],[85,-18],[103,-110],[121,-121],[187,-107],[207,-91]]) {
    oval(c, x, y, 10, 11, '#c66d3c');
    oval(c, x-2, y-4, 3, 3, '#ffeeaa');
  }
  c.restore();
}

export function compose(entry: Entry) {
  const scene = document.createElement('canvas');
  paintLake(scene, entry.date, entry.mood);
  const c = scene.getContext('2d')!;
  let font = 0;
  const paper = paginate(entry.body, (glyph, size) => {
    if (size !== font) {
      c.font = size + 'px ' + textFace;
      font = size;
    }
    return c.measureText(glyph).width;
  });
  return {scene, paper};
}

export function paintSheet(entry: Entry, scene: HTMLCanvasElement, paper: Paper, index: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = 2000;
  const c = canvas.getContext('2d');
  if (!c) throw Error('当前浏览器无法生成图片。');
  c.fillStyle = wash(c, 0, 2000, '#fff3d9', '#fffbf0', '#f8eedb');
  c.fillRect(0, 0, 1500, 2000);
  c.drawImage(scene, 0, 0);
  c.fillStyle = '#b58340';
  c.fillRect(0, 510, 1500, 4);
  c.strokeStyle = '#dec38a';
  c.lineWidth = 2;
  c.strokeRect(34, 34, 1432, 1932);
  c.fillStyle = '#74422f';
  c.font = 'bold 53px ' + textFace;
  c.fillText(calendarLabel(entry.date).replace('星期', '　星期'), 124, 636, entry.mood ? 822 : bodyWidth);
  if (entry.mood) {
    c.textAlign = 'right';
    c.font = '49px ' + textFace;
    c.fillText(entry.mood, 1375, 636, 404);
    c.textAlign = 'left';
  }
  c.fillStyle = '#b18452';
  c.fillRect(124, 681, bodyWidth, 2);
  const large = paper.size > 49;
  const page = paper.pages[index];
  const count = large ? 8 : 14;
  const gap = large ? 127 : 76;
  const inset = large ? Math.floor((8 - page.length) / 3) : 0;
  for (let row = 0; row < count; row++) {
    const y = 713 + gap * (row + 1);
    c.fillStyle = '#dbcaab';
    c.fillRect(124, y, bodyWidth, 1.5);
    const words = page[row - inset];
    if (words) {
      c.fillStyle = '#322b27';
      c.font = paper.size + 'px ' + textFace;
      c.fillText(words, 124, y - 17, bodyWidth);
    }
  }
  c.fillStyle = seal;
  c.beginPath();c.roundRect(127, 1834, 103, 88, 12);c.fill();
  c.fillStyle = cream;
  c.font = 'bold 41px ' + textFace;
  c.fillText('晚灯', 138, 1892);
  if (paper.pages.length > 1) {
    c.textAlign = 'center';
    c.font = '36px Georgia,serif';
    c.fillStyle = '#8c6747';
    c.fillText((index + 1) + ' / ' + paper.pages.length, 750, 1895);
  }
  sprig(c);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(file => file ? resolve(file) : reject(Error('图片制作失败，请重试。')), 'image/png');
  });
}
