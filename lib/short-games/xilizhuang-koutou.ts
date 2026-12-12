import type { ShortDefinition, ShortHost, ShortRound } from './types';

const goal = 8;
const lanes = [52, 116, 180, 244, 308];
const flight = 1.95;
type Drop = { fruit: number; burr: number | null; landing: number };

class Harvest implements ShortRound {
  score = 0;
  result?: ShortRound['result'];
  private host: ShortHost;
  private basket = 180;
  private dragging = false;
  private time = 0;
  private collected = 0;
  private streak = 0;
  private turn = 0;
  private drops: Drop[] = [];
  private feedback = '';
  private feedbackX = 0;

  constructor(host: ShortHost) {
    this.host = host;
    let lane = 1, landing = 1.6;
    for (let i = 0; i < 12; i++) {
      if (i) lane = (lane + 1 + Math.floor(host.random() * 4)) % lanes.length;
      const burr = i >= 2 && i % 3 !== 1 ? lanes[(lane + 2) % lanes.length] : null;
      this.drops.push({ fruit: lanes[lane], burr, landing });
      landing += 1.4 - i * .04;
    }
  }

  get status() {
    return `柿子 ${this.collected}/${goal} · 还剩 ${this.drops.length - this.turn} 趟`;
  }

  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    if (this.result) return;
    if (type === 'up' || type === 'cancel' || x < 0 || x > 360 || y < 0 || y > 420) {
      this.dragging = false;
      return;
    }
    if (type === 'down') this.dragging = true;
    if (this.dragging) this.basket = Math.max(48, Math.min(312, x));
  }

  key(key: string) {
    if (this.result) return;
    if (key === 'ArrowLeft') this.basket = Math.max(48, this.basket - 64);
    if (key === 'ArrowRight') this.basket = Math.min(312, this.basket + 64);
  }

  tick(dt: number) {
    if (this.result) return;
    this.time += dt;
    while (this.turn < this.drops.length && this.time >= this.drops[this.turn].landing) {
      const { fruit, burr } = this.drops[this.turn++];
      const caught = Math.abs(this.basket - fruit) <= 40;
      const prick = burr !== null && Math.abs(this.basket - burr) <= 40;
      this.feedbackX = caught ? fruit : prick ? burr : this.basket;
      if (caught) {
        this.collected++;
        this.streak++;
        this.score += 10 + (this.streak - 1) * 2;
        this.feedback = this.streak === 1 ? '柿子 +1' : `${this.streak} 连击！`;
      } else {
        this.streak = 0;
        this.feedback = prick ? '刺球！' : '漏接';
        if (prick && this.collected > 0) {
          this.collected--;
          this.feedback = '柿子 −1';
        }
      }
      const won = this.collected === goal;
      if (won || this.turn === this.drops.length) {
        this.result = {
          won, text: won ? '装满一篮红柿子，赶上口头集啦！' : `收了 ${this.collected} 个，还差 ${goal - this.collected} 个就满篮了。`,
        };
        this.host.chime(...(won ? [69, 74, 76, 81, 86] : [69, 64, 62]));
        return;
      }
      this.host.chime(...(caught ? [74, [76, 78, 81, 83][Math.min(3, this.streak - 1)]] : prick ? [52, 45] : [62]));
    }
  }

  draw(c: CanvasRenderingContext2D) {
    c.save();
    const oval = (x: number, y: number, rx: number, ry: number, color: string, a = 0) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
      c.fill();
    };
    const box = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
    const fruit = (x: number, y: number, scale: number) => {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      oval(0, 0, 22, 19, '#fff9d9');
      oval(0, 0, 19, 16, '#9c301e');
      oval(0, -2, 17, 14, '#ec4124');
      oval(-2, -4, 14, 10, '#ff7b21');
      oval(-9, -5, 4, 2, '#ffe8a2', -.6);
      box(-2, -22, 4, 10, '#603821', 2);
      for (const side of [-1, 1]) {
        oval(side * 6, -15, 8, 3, '#315733', side * -.35);
        oval(side * 4, -12, 6, 2.7, '#699434', side * .5);
      }
      c.restore();
    };

    // The ridge and the striped market stalls sit behind the playable orchard.
    const sky = c.createLinearGradient(0, 0, 0, 330);
    sky.addColorStop(0, '#75c9c3');
    sky.addColorStop(.57, '#ffe8b3');
    sky.addColorStop(1, '#ffbd76');
    c.fillStyle = sky;
    c.fillRect(0, 0, 360, 420);
    oval(256, 115, 49, 49, '#ffefb37a');
    oval(256, 115, 36, 36, '#fff7c6');
    for (const start of [44, 194, 352]) {
      const x = start + (this.host.reducedMotion ? 0 : 14 * Math.sin(this.time * .28));
      oval(x, 142, 50, 7, '#fff7dc');
      oval(x - 12, 138, 22, 11, '#fff7dc');
    }
    for (let i = 0; i < 5; i++) {
      oval(100 * i, 255, 100, 63 + (i % 3) * 17, '#84b1a0', i % 2 ? .25 : -.25);
    }
    for (let i = 0; i < 8; i++) {
      oval(i * 58, 290, 68, 55 + i % 3 * 12, '#548b79');
    }
    for (let i = 0; i < 7; i++) {
      const x = i * 58 - 12, eave = 257 + (i * 7) % 15;
      box(x, eave, 42, 296 - eave, i % 2 ? '#e8b57d' : '#ffe2ab');
      box(x, eave, 42, 6, '#a96a4b72');
      box(x + 7, eave + 9, 10, 11, '#89604a');
      box(x + 11, eave + 9, 2, 11, '#e5ad79');
      box(x + 7, eave + 13, 10, 2, '#e5ad79');
      box(x + 23, 275, 12, 21, '#915a41');
      box(x + 22, 275, 14, 3, '#b4492d');
      box(x - 4, eave - 9, 50, 12, '#514e49', 3);
      box(x + 2, eave - 15, 38, 8, '#706355', 3);
      for (let j = 0; j < 9; j++) box(x + j * 5, eave - 9, 3, 9, '#776f5c', 1);
      oval(x + 49, 282, 9, 16, '#54763c');
      oval(x + 51, 276, 7, 11, '#97ab47');
    }
    box(0, 296, 360, 124, '#f6c483');
    for (let i = 0; i < 55; i++) {
      oval(i * 89 % 360, 300 + i * 53 % 120, 3 + i % 9, 1.8, i % 2 ? '#e7a369' : '#ffde9d');
    }
    for (const x of [-20, 280]) {
      oval(x + 49, 328, 54, 7, '#98462555');
      for (const post of [x + 11, x + 83]) box(post, 258, 5, 71, '#834630');
      box(x + 9, 276, 79, 27, '#7b3f2a');
      for (let i = 0; i < 7; i++) box(x + i * 14, 258, 14, 23, i % 2 ? '#ffe6a7' : '#bd4a33', 5);
      box(x, 254, 98, 7, '#a83f29', 3);
      box(x + 4, 254, 90, 2, '#ffb659', 1);
      box(x + 6, 304, 87, 24, '#af5b35', 3);
      for (let i = 0; i < 8; i++) {
        if (i < 7) oval(x + 19 + i * 10, 294, 6, 6, '#ca7028');
        oval(x + 14 + i * 10, 301, 6, 6, i % 2 ? '#ed852d' : '#ffbc36');
        box(x + 13 + i * 10, 315, 3, 10, '#d57941', 1);
      }
      box(x + 3, 306, 92, 7, '#ec9747', 3);
    }
    // A canopy of overlapping leaves frames the open drop lanes.
    for (let i = 0; i <= 10; i++) {
      const x = i * 36, y = 7 + Math.cos(i * 1.2) * 9;
      oval(x, y, 45, 36, '#244f3b');
      oval(x - 8, y - 10, 38, 35, '#457449');
      for (let j = 0; j < 3; j++) {
        oval(x + j * 11, y + j * 7, 12, 5, j === 1 ? '#a2b842' : '#68983e', (i + j) % 2 ? .6 : -.6);
      }
    }
    c.textAlign = 'center';
    box(141, 9, 78, 32, '#643525', 6);
    box(144, 11, 72, 27, '#a73d25', 4);
    c.fillStyle = '#fff4c4';
    c.font = 'bold 17px sans-serif';
    c.fillText('口头集', 180, 31);

    const x = this.basket;
    oval(x, 395, 48, 9, '#91452b66');
    oval(x, 354, 46, 13, '#743f24');
    oval(x, 354, 42, 9, '#a16030');
    for (let i = 0; i < this.collected; i++) {
      fruit(x - 26 + (i % 4) * 17, 352 - Math.floor(i / 4) * 11, .48);
    }
    box(x - 39, 357, 78, 37, '#803b1f', 15);
    for (let row = 0; row < 4; row++) {
      const width = 78 - row * 3;
      const left = x - width / 2, top = 361 + row * 7;
      box(left, top, width, 6, '#df8b34', 3);
      for (let j = 0; j < 7; j++) {
        box(left + 2 + j * 9 + row % 2 * 5, top, 7, 5, '#ffcf69', 2);
      }
    }
    box(x - 46, 353, 92, 13, '#8a411e', 6);
    box(x - 44, 354, 88, 8, '#ffc75a', 4);
    for (const dx of [-32, 26]) box(x + dx, 353, 6, 12, '#a94329', 2);

    for (let i = this.turn; i < this.drops.length; i++) {
      const drop = this.drops[i];
      const progress = 1 - (drop.landing - this.time) / flight;
      if (progress < 0) break;
      const y = 57 + 282 * (.54 * progress + .46 * progress * progress);
      oval(drop.fruit, 350, 10 + progress * 9, 3, '#8c441858');
      fruit(drop.fruit, y, 1);
      if (drop.burr !== null) {
        c.save();
        c.translate(drop.burr, y);
        c.beginPath();
        for (let j = 0; j < 20; j++) {
          const angle = j * Math.PI / 10, r = j % 2 ? 14 : 22;
          c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        }
        c.closePath();
        c.fillStyle = '#442946';
        c.strokeStyle = '#fff5ca';
        c.lineWidth = 3;
        c.stroke();
        c.fill();
        c.beginPath();
        c.moveTo(-5, -5); c.lineTo(5, 5);
        c.moveTo(5, -5); c.lineTo(-5, 5);
        c.lineWidth = 4;
        c.stroke();
        c.restore();
      }
    }
    if (this.turn) {
      const age = this.time - this.drops[this.turn - 1].landing;
      if (age < .64) {
        const y = this.host.reducedMotion ? 308 : 312 - age * 34;
        box(this.feedbackX - 44, y - 20, 88, 27, '#492b27', 12);
        c.fillStyle = '#ffefbe';
        c.fillText(this.feedback, this.feedbackX, y);
      }
    }
    c.restore();
  }
}

export default {
  title: '赶集接柿子',
  instruction: '左右滑动竹篮接满 8 个红柿子，躲开刺球。',
  accent: '#a33720', background: '#fff3da', bpm: 116,
  melody: [62, 66, 69, 71, 74, 71, 69, 0, 66, 69, 64, 66, 62, 59, 62, 0],
  create(host: ShortHost) { return new Harvest(host); },
} satisfies ShortDefinition;
