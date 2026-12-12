import type {ShortDefinition, ShortHost, ShortRound} from './types';

const birdX = 82, interval = 1.6, goal = 7, aperture = 44;
const course = [164, 224, 282, 180, 124, 240, 168, 278, 222, 130];
const pitches = [69, 73, 76, 78, 81, 85, 88, 90, 92, 93];

class Flight implements ShortRound {
  score = 0;
  result?: ShortRound['result'];
  private host: ShortHost;
  private rings: number[];
  private passed: boolean[] = [];
  private hits = 0;
  private combo = 0;
  private started = false;
  private climbing = false;
  private time = 0;
  private y = 232;
  private speed = 0;

  constructor(host: ShortHost) {
    this.host = host;
    this.rings = course.map((h, i) => i < 2 ? h : h + Math.round(host.random() * 36 - 18));
  }

  get status() {
    return `穿环 ${this.hits} · 剩 ${course.length - this.passed.length} 环 · ${this.combo} 连击`;
  }

  private steer(up: boolean) {
    if (!this.started) this.host.chime(69, 76);
    this.started = true;
    this.climbing = up;
  }

  pointer(type: 'down'|'move'|'up'|'cancel', x: number, y: number) {
    if (this.result) return;
    if (type === 'up' || type === 'cancel') this.climbing = false;
    if (type === 'down' && x >= 0 && x < 360 && y >= 0 && y < 420) this.steer(true);
  }

  key(key: string) {
    if (this.result) return;
    if (key === 'ArrowUp' || key === 'ArrowDown') this.steer(key === 'ArrowUp');
    if (key === ' ' || key === 'Enter') this.steer(!this.climbing);
  }

  private cross() {
    const hit = Math.abs(this.y - this.rings[this.passed.length]) <= aperture;
    this.passed.push(hit);
    this.combo = hit ? this.combo + 1 : 0;
    if (hit) {
      this.hits++;
      this.score += 100 + 20 * (this.combo - 1);
    }
    if (this.passed.length === course.length) {
      const won = this.hits >= goal;
      this.result = {
        won, text: won ? `飞抵云港！共穿过 ${this.hits} 环。` : `还差 ${goal - this.hits} 环。让飞鸟对准金环中心。`,
      };
      this.host.chime(...(won ? [73, 76, 81, 85, 88] : [68, 64, 61]));
    } else if (hit) {
      const note = pitches[this.combo - 1];
      this.host.chime(note - 5, note);
    } else this.host.chime(62, 57);
  }

  tick(dt: number) {
    if (!this.started || this.result) return;
    const end = this.time + dt;
    // Integrate to each crossing, even when one frame spans several rings.
    while (this.time < end && !this.result) {
      const crossing = (this.passed.length + 1) * interval;
      const next = Math.min(end, crossing);
      const seconds = next - this.time;
      const target = this.climbing ? -128 : 128;
      const change = (target - this.speed) * (1 - Math.exp(-seconds * 12));
      this.y += target * seconds - change / 12;
      this.speed += change;
      if (this.y < 44 || this.y > 365) {
        this.y = Math.max(44, Math.min(365, this.y));
        this.speed = 0;
      }
      this.time = next;
      if (next === crossing) this.cross();
    }
  }

  draw(c: CanvasRenderingContext2D) {
    const motion = !this.host.reducedMotion;
    const drift = motion ? this.time : 0;
    const oval = (x:number, y:number, a:number, b:number, color:string) => {
      c.beginPath(); c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
      c.fillStyle = color; c.fill();
    };
    const poly = (color:string, ...points:number[]) => {
      c.beginPath();
      for (let i=0; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
      c.closePath(); c.fillStyle = color; c.fill();
    };
    const sparkle = (x:number, y:number, r:number, color:string) => {
      poly(color, x,y-r, x+r*.3,y-r*.26, x+r,y, x+r*.3,y+r*.26,
        x,y+r, x-r*.3,y+r*.26, x-r,y, x-r*.3,y-r*.26);
    };
    c.save();
    const sky = c.createLinearGradient(0,0,0,420);
    sky.addColorStop(0,'#374890'); sky.addColorStop(.37,'#769edb');
    sky.addColorStop(.66,'#ffc3a1'); sky.addColorStop(1,'#ffd58f');
    c.fillStyle = sky; c.fillRect(0,0,360,420);
    for (let i=1; i<=28; i++) sparkle((i*53)%360, (i*79)%145, 1+i%3, '#fff2c7bb');
    oval(284,223,80,80,'#ffd7a742'); oval(284,223,59,59,'#ffdfb16b');
    oval(284,223,43,43,'#fff5d2');
    for (let i=0; i<9; i++) {
      const x = (i*113 + 560 - drift*8)%490 - 65, y = 58 + (47*i)%221;
      oval(x,y,52,3,'#ffe6e56b'); oval(x+12,y-4,17,6,'#ffe6e56b');
    }
    for (let layer=0; layer<3; layer++) {
      const color = ['#ffe6ce','#c99ec2','#675eaa'][layer];
      for (let i=0; i<12; i++) {
        const x = (i*51+708-drift*(6+layer*6))%612 - 54;
        const y = 310+layer*47+19*Math.sin(i*5+layer);
        oval(x,y+55,50,85,color);
        oval(x+18,y+31,24,30,color);
      }
    }
    // A pair of floating windmills passes below the flight path.
    for (let i=0; i<2; i++) {
      c.save();
      c.translate((i*293 + 666 - 25*drift)%586-57, i ? 348 : 300);
      if (!i) c.scale(.66,.66);
      poly('#544c89',-51,0, -32,39, -21,31, -6,62, 12,39, 21,46, 48,0);
      poly('#826398',-6,62, 0,4, 41,1, 12,39);
      oval(-2,1,51,12,'#315676'); oval(-1,-3,50,10,'#519092');
      for (const x of [-35,-25,29,38]) oval(x,-11,8,10,'#346782');
      poly('#ffebcd',-13,-7, -8,-48, 8,-48, 13,-7);
      poly('#eba481',2,-7, 0,-48, 8,-48, 13,-7);
      poly('#cc4b52',-15,-44, 0,-63, 15,-44);
      oval(0,-14,4,7,'#484067');
      c.translate(0,-43); c.rotate(.65+drift*.9);
      for (let blade=0; blade<4; blade++) {
        poly('#844c64',-1,0, -1,-35, 1,-35, 1,0);
        poly('#fff4de',1,-10, 1,-35, 10,-34, 5,-10);
        c.rotate(Math.PI/2);
      }
      oval(0,0,4,4,'#f49e38'); c.restore();
    }

    const ring = (i:number, front:boolean) => {
      const x = birdX + ((i+1)*interval-this.time)*120;
      if (x < -32 || x > 392) return;
      const y = this.rings[i], hit = this.passed[i];
      const start = front ? -Math.PI/2 : Math.PI/2;
      if (!front) {
        oval(x,y,19,aperture, hit === false ? '#593c6880' : '#fff9ca4f');
        if (i === this.passed.length) {
          c.strokeStyle = '#353b7699'; c.lineWidth = 2; c.setLineDash([3,6]);
          c.beginPath(); c.moveTo(birdX,y); c.lineTo(x,y); c.stroke(); c.setLineDash([]);
          sparkle(x,y,10,'#884110'); sparkle(x,y,7,'#ffffe6');
        }
      }
      c.beginPath(); c.ellipse(x,y,20,aperture+5,0,start,start+Math.PI);
      c.strokeStyle = '#673d52'; c.lineWidth = 12; c.stroke();
      c.strokeStyle = hit === false ? '#97778a' : hit ? '#41e3c1' : '#ffae1f';
      c.lineWidth = 9; c.stroke();
      c.strokeStyle = '#fff2b6'; c.lineWidth = 3; c.stroke();
      if (front) {
        for (const sign of [-1,1]) {
          sparkle(x,y+sign*49,13,'#c65b1f'); sparkle(x,y+sign*49,10,'#fffba4');
        }
      }
    };
    for (let i=0; i<course.length; i++) ring(i,false);
    c.save();
    c.translate(birdX,this.y);
    if (motion) c.rotate(this.speed*.0019);
    const flap = motion ? 6*Math.sin(this.time*15) : 0;
    poly('#253866',-12,-6, -25,-24-flap, 4,-13, 10,1);
    poly('#21416a',-9,0, -39,-8, -30,3, -40,13, -9,9);
    oval(-2,2,24,16,'#263b66'); oval(-2,1,22,14,'#52c7dc');
    oval(4,6,17,9,'#fff6d8');
    poly('#d13843',6,-9, -22,-8, -40,-19, -52,-12, -44,-10, -47,-5, -39,-9, -23,-1, 6,0);
    poly('#ffe39d',20,-6, 33,-2, 20,3);
    oval(10,-5,15,15,'#263b66'); oval(10,-5,13,13,'#fff8df');
    oval(9,-7,11,10,'#ee8038'); oval(9,-7,8,8,'#223e65');
    oval(12,-10,3,3,'white'); oval(20,1,3,2,'#ffaf80');
    poly('#20436e',3,6, -19,-7-flap, -36,-5-flap, -30,3-flap, -21,11, -6,14);
    poly('#73e5f8',-3,6, -20,-4-flap, -31,-3-flap, -20,6, -8,10);
    c.restore();
    for (let i=0; i<course.length; i++) ring(i,true);

    c.textAlign = 'center'; c.font = 'bold 16px sans-serif';
    const elapsed = this.time - this.passed.length*interval;
    if (this.passed.length && elapsed < .7) {
      const y = this.y < 96 ? this.y+56 : this.y-42;
      c.fillStyle = '#242550'; c.beginPath(); c.roundRect(44,y-19,76,27,13); c.fill();
      c.fillStyle = '#fff3b1';
      c.fillText(this.combo ? '+'+(100+20*(this.combo-1)) : '漏环', birdX,y);
    }
    c.fillStyle = '#222451dc'; c.beginPath(); c.roundRect(53,380,254,32,16); c.fill();
    for (let i=0; i<course.length; i++) {
      const x = 74 + 17*i;
      oval(x,396,6,6, i === this.passed.length ? '#fff' : '#7477a6');
      if (this.passed[i]) sparkle(x,396,8,'#ffdf52');
      else if (this.passed[i] === false) {
        c.fillStyle = '#ffe4dd'; c.fillText('×',x,401);
      }
    }
    c.fillStyle = '#fff';
    c.fillText(this.started ? (this.climbing ? '↑ 升空' : '↓ 滑翔') : '按住 ↑',269,401);
    c.restore();
  }
}

export default {
  title: '飞越云环',
  instruction: '按住升空，松手滑翔，穿过 7 个金环。',
  background: '#eeefff', accent: '#3d488e', bpm: 114,
  melody: [69,73,76,81,80,76,73,0,71,74,78,83,81,76,73,0],
  create(host: ShortHost) { return new Flight(host); },
} satisfies ShortDefinition;
