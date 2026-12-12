import type {ShortDefinition, ShortHost, ShortRound} from './types';

type Point = {x: number; y: number};
type Reef = Point & {radius: number};
const ports = [{x:60,y:350}, {x:300,y:70}, {x:60,y:70}, {x:300,y:350}];
const tau = Math.PI * 2;

// Project the circle onto the leg and return the first contact, in chart pixels.
function contact(start: Point, ux: number, uy: number, center: Point, radius: number) {
  const x = center.x - start.x, y = center.y - start.y;
  const across = x*uy - y*ux;
  const along = x*ux + y*uy;
  if (along < 0 || Math.abs(across) > radius) return Infinity;
  return along - Math.sqrt(radius*radius - across*across);
}

function create(host: ShortHost): ShortRound {
  const reefs: Reef[] = [[180,70,30],[60,210,32],[180,210,40],[300,210,32],[180,350,30]]
    .map(([x,y,radius]) => ({x:x+host.random()*20-10, y:y+host.random()*20-10, radius}));
  let delivered = 0, hull = 3, ship = ports[0];
  let wake = [ship], held = false, time = 0;
  let message = '从邮船起划';
  let struck: Reef | undefined;

  function sail(x: number, y: number) {
    x = Math.max(22, Math.min(338, x));
    y = Math.max(22, Math.min(398, y));
    const distance = Math.hypot(x-ship.x,y-ship.y);
    if (!distance) return;
    const ux = (x-ship.x)/distance, uy = (y-ship.y)/distance;
    const target = ports[delivered+1];
    const arrival = contact(ship,ux,uy,target,32);
    let nearest = Infinity;
    let obstacle: Reef | undefined;
    for (const reef of reefs) {
      const hit = contact(ship,ux,uy,reef,reef.radius);
      if (hit < nearest) { nearest = hit; obstacle = reef; }
    }
    if (obstacle && nearest <= distance && nearest <= arrival) {
      struck = obstacle;
      hull--;
      message = '触礁，重新起航';
      ship = ports[delivered];
      host.chime(55,50,43);
      if (!hull) round.result = {won:false,text:`邮船需要修理。已送达 ${delivered} 封，绕开红圈再试一次。`};
    } else if (arrival <= distance) {
      ship = target;
      delivered++;
      round.score += 100 + hull*10;
      if (delivered === 3) {
        message = '送信完成';
        round.result = {won:true,text:hull === 3 ? '三封信全部送达，邮船完好无损！' : '三座灯塔都收到了信！'};
        host.chime(69,73,76,81,85);
      } else {
        message = '已送达，再起划';
        host.chime(69,76,81);
      }
    } else {
      message = '';
      ship = {x,y};
      const last = wake[wake.length-1];
      if (Math.hypot(last.x-x,last.y-y) >= 4) {
        wake.push(ship);
        if (wake.length > 120) wake.shift();
      }
      return;
    }
    wake = [ship];
    held = false;
  }

  const round: ShortRound = {
    score: 0,
    get status() {
      return `送信 ${delivered}/3 · 船体 ${hull}/3` + (message ? ' · '+message : '');
    },
    pointer(type,x,y) {
      if (round.result) return;
      if (type === 'cancel' || x < 0 || x >= 360 || y < 0 || y >= 420) {
        held = false;
        return;
      }
      if (type === 'down') {
        held = Math.hypot(x-ship.x,y-ship.y) <= 32;
        if (held) {
          struck = undefined;
          message = '驶向亮灯处';
          host.chime(64,69);
        }
        return;
      }
      if (!held) return;
      sail(x,y);
      if (type === 'up') held = false;
    },
    key(key) {
      if (round.result || held) return;
      const step = {ArrowRight:[20,0], ArrowLeft:[-20,0], ArrowUp:[0,-20], ArrowDown:[0,20]}[key];
      if (!step) return;
      struck = undefined;
      sail(ship.x+step[0],ship.y+step[1]);
    },
    tick(dt) {
      if (!round.result && !host.reducedMotion) time += dt;
    },
    draw(c) {
      const t = host.reducedMotion ? 0 : time;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      water(c,t);
      ports.forEach((p,i) => {
        if (ship !== p) island(c,p,i === delivered+1,t);
      });
      for (const reef of reefs) rocks(c,reef,reef === struck);
      c.beginPath();
      for (const p of wake) c.lineTo(p.x,p.y);
      c.lineTo(ship.x,ship.y);
      stroke(c,'#09566788',6);
      c.setLineDash([3,7]);
      stroke(c,'#fff1b0',3);
      c.setLineDash([]);
      boat(c,ship,held,ship !== ports[delivered],t);
      c.restore();
    },
  };
  return round;
}

type Paint = CanvasRenderingContext2D;

function stroke(c: Paint, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function oval(c: Paint, x: number, y: number, rx: number, ry: number, color: string) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,tau);
  c.fillStyle = color;
  c.fill();
}

function shape(c: Paint, color: string, ...coords: number[]) {
  c.beginPath();
  for (let i=0; i<coords.length; i+=2) c.lineTo(coords[i],coords[i+1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function water(c: Paint,t: number) {
  const sea = c.createLinearGradient(52,0,290,420);
  sea.addColorStop(0,'#93e1cb');
  sea.addColorStop(.38,'#38b3b4');
  sea.addColorStop(.76,'#167e94');
  sea.addColorStop(1,'#155971');
  c.fillStyle = sea;
  c.fillRect(0,0,360,420);
  for (let i=0; i<11; i++) {
    const y = i*49 - 35;
    c.beginPath();
    c.moveTo(-10,y);
    c.bezierCurveTo(120,y+90,205,y-93,370,y+17);
    stroke(c,'#e7fcec0d',19);
    stroke(c,'#dcfff433',1);
  }
  for (let i=0; i<91; i++) {
    const x = (i*137)%360 + Math.sin(i+t*.8)*4, y = (i*53)%420;
    const w = 3 + (i%8);
    c.beginPath();
    c.moveTo(x-w,y);
    c.quadraticCurveTo(x-w/2,y+3,x,y);
    c.quadraticCurveTo(x+w/2,y+3,x+w,y);
    stroke(c,i%3 ? '#dcfff440' : '#06687938',1.5);
  }
  for (const [x,y,w] of [[104,29,10],[122,20,6],[113,42,5]]) {
    c.beginPath();
    c.moveTo(x-w,y);
    c.quadraticCurveTo(x-3,y-2,x,y+4);
    c.quadraticCurveTo(x+3,y-2,x+w,y);
    stroke(c,'#17667799',3);
    stroke(c,'#fffce0',1.5);
  }
  for (let i=0; i<16; i++) {
    const x = i*107%345+6, y = i*67%400+8;
    const size = 2.4+Math.sin(t*2+i*7)*1.6;
    shape(c,'#ffffd7bd',x,y-size*1.6,x+1,y-1,x+size,y,x+1,y+1,x,y+size*1.6,x-1,y+1,x-size,y,x-1,y-1);
  }
  // Compass rose along the southern margin.
  c.save();
  c.translate(94,393);
  c.beginPath(); c.arc(0,0,13,0,tau); stroke(c,'#e3f4db91',1);
  for (let i=0; i<4; i++) {
    shape(c,'#fff2bdba',0,-20,-4,0,0,0);
    shape(c,'#104f62ba',0,-20,4,0,0,0);
    c.rotate(Math.PI/2);
  }
  c.restore();
}

function rocks(c: Paint,reef: Reef,hit: boolean) {
  c.save();
  c.translate(reef.x,reef.y);
  const r = reef.radius;
  oval(c,0,0,r,r,hit ? '#fa7350ad':'#0f455b94');
  stroke(c,'#5d3747',3);
  c.setLineDash([5,5]);
  stroke(c,'#ff9371',3);
  c.setLineDash([]);
  c.scale((reef.x<100 || reef.y>300 ? -1:1)*r/32,r/32);
  oval(c,0,7,24,11,'#a2e1dc');
  oval(c,0,6,22,10,'#264858');
  shape(c,'#25384f',-19,8,-11,-12,-4,-22,5,-18,16,1,20,8,8,14,-9,12);
  shape(c,'#6d8792',-19,8,-11,-12,-4,-22,0,-10,-6,7);
  shape(c,'#425c72',0,-10,5,-18,16,1,8,9);
  shape(c,'#bed6d0',-11,-12,-4,-22,5,-18,0,-15,-4,-17);
  shape(c,'#40576b',-8,13,1,0,7,-1,13,12,3,15);
  shape(c,'#8296a0',-8,13,1,0,7,-1,0,10);
  oval(c,18,-8,3,2,'#aecac4');
  oval(c,-13,16,4,1.5,'#ecfff4');
  if (reef.x > 240 || reef.y < 120) {
    shape(c,'#20384b',6,9,14,-9,21,-10,24,5,15,13);
    shape(c,'#79919b',6,9,14,-9,21,-10,13,5);
  }
  c.restore();
}

function island(c: Paint,p: Point,lit: boolean,t: number) {
  c.save();
  c.translate(p.x,p.y);
  if (lit) {
    const glow = c.createRadialGradient(0,-15,6,0,-15,60);
    glow.addColorStop(0,'#fff7a2dd');
    glow.addColorStop(1,'#ffdb6500');
    c.fillStyle = glow;
    c.fillRect(-60,-75,120,120);
    c.beginPath();
    c.arc(0,0,34+Math.sin(t*3)*2,0,tau);
    stroke(c,'#fff4a5',3);
  }
  oval(c,0,8,32,19,'#a5ead7aa');
  oval(c,0,7,27,16,'#fff3c5');
  oval(c,0,5,25,14,'#e9b777');
  oval(c,0,2,23,12,'#84bd67');
  for (const x of [-15,14]) {
    oval(c,x,-2,8,9,'#227965');
    oval(c,x-1,-5,6,6,'#59a965');
    oval(c,x-3,-8,3,2,'#b4d967');
  }
  shape(c,'#295368',-8,9,-6,-14,6,-14,9,9);
  shape(c,'#fff4d7',-7,7,-5,-14,4,-14,6,7);
  shape(c,'#d5553f',-6,-7,5,-7,6,-1,-6,-1);
  c.fillStyle = '#253f51'; c.fillRect(-2,2,4,6);
  c.fillRect(-7,-24,14,10);
  c.fillStyle = lit ? '#fff882':'#98c7c8'; c.fillRect(-5,-23,10,7);
  shape(c,'#b83b32',-10,-24,0,-33,10,-24);
  if (lit) {
    const sign = p.x>180 ? -1:1;
    c.scale(sign,1);
    shape(c,'#fff8bd77',4,-22,85,-43,85,4,4,-16);
    oval(c,0,-20,4,4,'#fffde0');
    shape(c,'#fffbee',-15,-57,15,-57,15,-37,-15,-37);
    stroke(c,'#925737',2);
    c.beginPath(); c.moveTo(-14,-56); c.lineTo(0,-45); c.lineTo(14,-56);
    stroke(c,'#bd6842',2);
    oval(c,0,-45,3,3,'#dc5040');
  }
  c.restore();
}

function boat(c: Paint,p: Point,held: boolean,afloat: boolean,t: number) {
  c.save();
  c.translate(p.x,p.y);
  if (afloat) c.scale(.65,.65);
  oval(c,0,0,30,30,'#054d65');
  stroke(c,held ? '#ffcf69':'#fffdfa',3);
  c.translate(0,Math.sin(t*2.6)*1.4);
  oval(c,0,14,22,4,'#a5f0e5');
  shape(c,'#863c2e',-22,5,23,5,14,15,-13,15);
  shape(c,'#f29a4f',-22,5,23,5,18,10,-18,10);
  c.fillStyle = '#764635'; c.fillRect(-2,-23,3,29);
  shape(c,'#ff6845',0,-24,15,-20,0,-16);
  shape(c,'#fffcdd',-4,-18,-4,3,-20,3);
  shape(c,'#ffd171',-4,-18,-4,3,-11,3);
  shape(c,'#fff7d5',3,-14,19,3,3,3);
  shape(c,'#ff7254',3,-8,9,-8,14,-3,3,-3);
  c.restore();
}

export default {
  title:'灯塔邮航',
  instruction:'拖船或按方向键，绕开红圈给亮灯的岛送信。',
  accent:'#096274', background:'#e3f7f1', bpm:94,
  melody:[69,73,76,0,78,76,71,68,66,69,73,78,76,71,69,0],
  create,
} satisfies ShortDefinition;
