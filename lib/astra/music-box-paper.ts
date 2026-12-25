import {holes, release, strip} from './music-box-score';

export const reader = -21;
export const tapeMid = 10;
export const wheel = {x: 37, y: -22, radius: 22};
export const loop = strip.step * 8;

export function paperImage(notes: number[]) {
  const paper = document.createElement('canvas');
  const density = 16;
  paper.width = loop * density;
  paper.height = strip.width * density;
  const ink = paper.getContext('2d')!;
  ink.scale(density, density);
  const wash = ink.createLinearGradient(0, 0, 0, strip.width);
  wash.addColorStop(0, '#ebcfa2');
  wash.addColorStop(.07, '#fff4d7');
  wash.addColorStop(.54, '#ffedc4');
  wash.addColorStop(.96, '#f5dfb6');
  wash.addColorStop(1, '#c1a278');
  ink.fillStyle = wash;
  ink.fillRect(0, 0, loop, strip.width);
  ink.fillStyle = '#aa503c';
  for (const y of [1.3, strip.width - 1.5]) ink.fillRect(0,y,loop,.16);
  for (let row = 0; row < 15; row++) {
    ink.fillStyle = row % 7 ? '#81674660' : '#8d583b9e';
    ink.fillRect(0, strip.margin + row * strip.track - .05, loop, .1);
  }
  for (const [i, hole] of holes(notes).entries()) {
    const x = hole.x - strip.lead + strip.step / 2;
    ink.fillStyle = i % 4 ? '#a2815859' : '#a04b39ae';
    ink.fillRect(x - .06, 5, .12, 31);
    ink.fillStyle = '#5e311e';
    ink.font = 'bold 3.3px Georgia, serif';
    ink.textAlign = 'center';
    ink.fillText(String(i + 1), x, 4.5);
    ink.fillStyle = '#b4472c';
    ink.beginPath();
    ink.moveTo(x - 1.15,36.7);
    ink.lineTo(x,37.9);
    ink.lineTo(x + 1.15,36.7);
    ink.lineTo(x,39.25);
    ink.fill();
    ink.fillStyle = '#b44126';
    ink.beginPath();
    ink.arc(x,hole.y,1.62,0,Math.PI*2);
    ink.fill();
    ink.save();
    ink.globalCompositeOperation = 'destination-out';
    ink.beginPath();
    ink.arc(x,hole.y,strip.radius,0,Math.PI*2);
    ink.fill();
    ink.restore();
  }
  return paper;
}

// Where the first hole sits on the stage when the paper is at rest.
export const first = reader + release * strip.step - strip.radius;

export type Frame = {position: number; pitch: number; age: number; motion: boolean};
export type Planet = {x: number; y: number; radius: number; step: number};

export function drawPlan(c: CanvasRenderingContext2D, paper: HTMLCanvasElement, {position,pitch}: Frame, row: number) {
  const gold = c.createLinearGradient(-46, -24, 7, 39);
  for (const [i,color] of ['#8f4c22','#ffdd93','#bc8a41','#ffe7a4','#a3632d'].entries()) gold.addColorStop(i/4, color);
  function plate(x:number,y:number,w:number,h:number,r:number,color:string|CanvasGradient) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }
  function disc(x:number,y:number,r:number,color:string|CanvasGradient) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }
  plate(-64,-43,128,94,9,'#27160f');
  plate(-64,-46,128,92,9,gold);
  plate(-63,-45,126,90,8,'#0e2824');
  plate(-60,-42,120,84,7,'#1e5349');
  c.fillStyle='#071c18';
  c.fillRect(-84,-30.5,168,41);
  const left = first - strip.step * (position + .5);
  for (let i=-1; i<=1; i++) c.drawImage(paper, left + i*loop, -30.5, loop, 41);
  plate(-55,-34,34,48,2,'#18201b');
  for (let i=0; i<15; i++) plate(-52+i*.63,3.2-i*2,31-i*.63,1.5,.4,
    pitch>=0 && i===row ? '#ff7e31' : gold);
  for (const x of [-56, -21, 54]) plate(x-1.4,-34,2.8,48,1,gold);
  for (const [x,y,r,ratio] of [[-42,27,10,-2],[-24,27,7,3],[-6,27,10,-2],[11,27,6,3],[wheel.x,-wheel.y,wheel.radius,1]]) {
    c.save();
    c.translate(x,y);
    c.rotate(position * Math.PI / 2 * ratio);
    disc(0,0,r,gold);
    disc(0,0,r*.84,'#132922');
    for (let i=0; i<6; i++) {
      c.rotate(Math.PI/3);
      plate(-r*.085,0,r*.17,r*.91,r*.08,'#f3b965');
    }
    disc(0,0,r*.3,'#ffda8b');
    disc(0,0,r*.16,'#6b3921');
    if (x===wheel.x) {
      disc(16,0,6,'#fde3aa');
      disc(16,0,5,'#bd3d21');
      disc(15,-1,2.5,'#e6692c');
    }
    c.restore();
  }
}
