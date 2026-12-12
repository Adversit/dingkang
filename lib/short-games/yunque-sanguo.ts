import type { ShortDefinition, ShortHost, ShortRound } from './types';

const drums = [
  { x: 180, y: 130, name: '风', arrow: '↑', key: 'ArrowUp', note: 74, color: '#205880', rim: '#52d2ff' },
  { x: 77, y: 231, name: '林', arrow: '←', key: 'ArrowLeft', note: 62, color: '#176251', rim: '#6bffd5' },
  { x: 283, y: 231, name: '火', arrow: '→', key: 'ArrowRight', note: 69, color: '#9e3324', rim: '#ff8654' },
  { x: 180, y: 332, name: '山', arrow: '↓', key: 'ArrowDown', note: 57, color: '#5c3c78', rim: '#d5a3ff' },
];
const beat = 0.78;
type Phase = 'ready' | 'show' | 'play' | 'next' | 'retry';

class DrumOrder implements ShortRound {
  score = 0;
  result?: ShortRound['result'];
  private host: ShortHost;
  private phase: Phase = 'ready';
  private order: number[] = [];
  private index = 0;
  private secondChance = true;
  private pressed = -1;
  private elapsed = 0;
  private time = 0;
  private echo = -1;
  private echoTime = 0;

  constructor(host: ShortHost) {
    this.host = host;
  }

  private get lit() {
    if (this.phase === 'show') return this.elapsed < 0.56 ? this.order[this.index] : -1;
    if (this.pressed >= 0) return this.pressed;
    return this.echoTime > 0 ? this.echo : -1;
  }

  private get cue() {
    if (this.result) return this.result.won ? '四令齐鸣' : '复奏失误';
    switch (this.phase) {
      case 'ready': return '轻点画面听令';
      case 'next': return '正确 · 再加一拍';
      case 'retry': return '敲错了 · 再听一次';
      case 'play': return '轮到你击鼓';
      case 'show': {
        const drum = drums[this.lit];
        return drum ? `看灯 · ${drum.name} ${drum.arrow}` : '看灯';
      }
    }
  }

  get status() {
    if (this.phase === 'ready') return '共 4 令 · 可错 1 次';
    const count = this.index + Number(this.phase === 'show');
    const progress = this.phase === 'play' || this.phase === 'show' ? ` ${count}/${this.order.length}` : '';
    return `第 ${this.order.length - 1}/4 令 · ${this.cue}${progress}`;
  }

  private start() {
    this.order = [this.pick(), this.pick()];
    this.phase = 'show';
    this.host.chime(drums[this.order[0]].note);
  }

  private pick() {
    return Math.floor(this.host.random() * drums.length);
  }

  tick(dt: number) {
    if (this.result || this.phase === 'ready') return;
    if (!this.host.reducedMotion) this.time += dt;
    this.echoTime = Math.max(0, this.echoTime - dt);
    if (this.phase === 'play') return;
    this.elapsed += dt;
    while (this.elapsed >= beat) {
      this.elapsed -= beat;
      if (this.phase === 'show') {
        this.index++;
        if (this.index === this.order.length) {
          this.phase = 'play';
          this.index = 0;
          return;
        }
      } else {
        this.phase = 'show';
      }
      this.host.chime(drums[this.order[this.index]].note);
    }
  }

  private strike(id: number) {
    this.echo = id;
    this.echoTime = 0.22;
    const expected = this.order[this.index];
    if (id !== expected) {
      this.host.chime(50, 45);
      if (!this.secondChance) {
        this.result = { won: false, text: `第 ${this.index + 1} 拍应敲“${drums[expected].name}”，两次失误，本局结束。` };
        return;
      }
      this.secondChance = false;
      this.phase = 'retry';
    } else {
      this.index++;
      this.host.chime(drums[id].note);
      if (this.index < this.order.length) return;
      this.score += this.order.length * 10;
      if (this.order.length === 5) {
        this.result = { won: true, text: '四道军令全部奏对，城门大开！' };
        this.host.chime(62, 69, 74, 81);
        return;
      }
      this.order.push(this.pick());
      this.phase = 'next';
    }
    this.index = this.elapsed = 0;
  }

  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    if (this.result) return;
    if (type === 'cancel' || x < 0 || x >= 360 || y < 0 || y >= 420) {
      this.pressed = -1;
      return;
    }
    if (this.phase === 'ready' && type === 'down') return this.start();
    if (this.phase !== 'play') return;
    const id = drums.findIndex(d => ((x - d.x) / 65) ** 2 + ((y - d.y) / 60) ** 2 <= 1);
    if (type === 'down') {
      this.pressed = id;
    } else if (type === 'up' || this.pressed !== id) {
      const hit = type === 'up' && id >= 0 && id === this.pressed;
      this.pressed = -1;
      if (hit) this.strike(id);
    }
  }

  key(key: string) {
    if (this.result) return;
    const id = drums.findIndex(d => d.key === key);
    if (this.phase === 'ready' && (id >= 0 || key === 'Enter' || key === ' ')) this.start();
    else if (this.phase === 'play' && id >= 0) {
      this.pressed = -1;
      this.strike(id);
    }
  }

  draw(c: CanvasRenderingContext2D) {
    c.save();
    const time = this.host.reducedMotion ? 0 : this.time;
    drawFortress(c, time);
    for (let i = 0; i < drums.length; i++) drawDrum(c, drums[i], i === this.lit, time);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const playing = this.phase === 'play';
    c.fillStyle = playing ? '#065548' : '#3d2030';
    c.strokeStyle = '#ffd782';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(79, 9, 202, 52, 11);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff4d0';
    c.font = 'bold 18px "Microsoft YaHei", sans-serif';
    c.fillText(this.cue, 180, 28);
    const n = this.order.length || 2;
    for (let i = 0; i < n; i++) {
      const filled = i < this.index || (this.phase === 'show' && i === this.index);
      c.fillStyle = filled ? '#ffda70' : '#fff0d74d';
      c.beginPath();
      c.roundRect(180 + (i - n / 2) * 24 + 2, 45, 20, 6, 3);
      c.fill();
    }
    c.translate(180, 232);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#6a2533';
    c.beginPath();
    c.roundRect(-24, -24, 48, 48, 7);
    c.fill();
    c.stroke();
    c.rotate(-Math.PI / 4);
    c.fillStyle = '#ffe3a2';
    c.font = 'bold 22px KaiTi, serif';
    c.fillText(this.phase === 'ready' ? '令' : playing ? '击' : '听', 0, 0);
    c.restore();
  }
}

function disk(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function drawFortress(c: CanvasRenderingContext2D, time: number) {
  const sky = c.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, '#462c58');
  sky.addColorStop(0.26, '#f58e5c');
  sky.addColorStop(0.41, '#ffd384');
  sky.addColorStop(0.47, '#341f36');
  sky.addColorStop(1, '#13182e');
  c.fillStyle = sky;
  c.fillRect(0, 0, 360, 420);
  disk(c, 76, 87, 46, '#ffcf7d44');
  disk(c, 76, 87, 33, '#ffe797');
  for (let i = 0; i < 13; i++) {
    c.fillStyle = '#ffe3ad55';
    c.fillRect((i * 97 + 3 * time) % 410 - 50, 29 + (i * 23) % 91, 27 + i * 3, 2);
  }
  for (const side of [0, 360]) {
    c.save();
    c.translate(side, 0);
    c.scale(side ? -1 : 1, 1);
    c.fillStyle = '#8d465e';
    c.beginPath();
    c.moveTo(0, 114);
    c.lineTo(31, 129);
    c.lineTo(59, 105);
    c.lineTo(98, 132);
    c.lineTo(157, 91);
    c.lineTo(206, 178);
    c.lineTo(0, 178);
    c.fill();
    c.fillStyle = '#341f36';
    c.fillRect(0, 155, 181, 44);
    for (let i = 0; i < 10; i++) c.fillRect(19 * i, 147, 12, 10);
    // Twin watchtowers with upturned tiled eaves.
    for (let i = 0; i < 2; i++) {
      const y = 114 + i * 24;
      const w = 31 + i * 11;
      c.fillStyle = '#462338';
      c.fillRect(83 - w / 2, y, w, 17);
      c.fillStyle = '#ffb84e';
      for (let j = -1; j <= 1; j++) c.fillRect(81 + j * 9, y + 4, 4, 8);
      c.fillStyle = '#241e36';
      c.beginPath();
      c.moveTo(83 - w, y - 5);
      c.quadraticCurveTo(68, y - 1, 83, y - 20);
      c.quadraticCurveTo(98, y - 1, 83 + w, y - 5);
      c.lineTo(83 + w - 7, y + 2);
      c.lineTo(90 - w, y + 2);
      c.fill();
    }
    c.fillStyle = '#472039';
    c.fillRect(14, 18, 4, 143);
    disk(c, 16, 17, 5, '#ffd88c');
    const tip = 34 + Math.sin(time * 2) * 3;
    c.fillStyle = '#aa2536';
    c.strokeStyle = '#ffb954';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18, 24);
    c.bezierCurveTo(36, 16, 48, 36, 68, tip);
    c.lineTo(54, 49);
    c.lineTo(67, tip + 36);
    c.bezierCurveTo(48, 75, 34, 55, 18, 62);
    c.closePath();
    c.fill();
    c.stroke();
    disk(c, 34, 43, 9, '#ffcf66');
    disk(c, 34, 43, 5, '#8f2b37');
    c.restore();
  }
  c.strokeStyle = '#ffbc6522';
  c.lineWidth = 1;
  for (const r of [97, 151, 158, 164, 191]) {
    c.beginPath();
    c.arc(180, 232, r, 0, Math.PI * 2);
    c.stroke();
  }
  for (let i = 0; i < 38; i++) {
    const x = (i * 109) % 358 + Math.sin(i + time) * 4;
    const y = 420 - (i * 37 + 10 * time) % 242;
    disk(c, x, y, i % 3 === 0 ? 2 : 1, '#ffb94d9e');
  }
  for (const side of [0, 360]) {
    c.save();
    c.translate(side, 420);
    c.scale(side ? -1 : 1, 1);
    for (let i = 0; i < 2; i++) {
      c.fillStyle = i ? '#1b2240' : '#3c3150';
      c.strokeStyle = '#efb46599';
      c.beginPath();
      c.moveTo(-12, -70);
      c.bezierCurveTo(31, -92, 51, -60, 44, -43);
      c.bezierCurveTo(63, -56, 93, -42, 89, -20);
      c.quadraticCurveTo(122, -28, 147, 5);
      c.lineTo(-12, 5);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(16, -55, 15, 0, Math.PI * 1.75);
      c.arc(21, -55, 10, Math.PI * 1.75, Math.PI * 0.25, true);
      c.stroke();
      c.translate(8, 28);
    }
    c.restore();
  }
}

function drawDrum(c: CanvasRenderingContext2D, drum: typeof drums[number], lit: boolean, time: number) {
  c.save();
  c.translate(drum.x, drum.y);
  c.scale(1, 0.86);
  if (lit) {
    const glow = c.createRadialGradient(0, 0, 56, 0, 0, 85);
    glow.addColorStop(0, drum.rim);
    glow.addColorStop(1, drum.rim + '00');
    disk(c, 0, 0, 85, glow);
    disk(c, 0, 0, 65 + Math.sin(time * 13) * 2, '#fff7ad');
  }
  disk(c, 0, 17, 60, '#100e23aa');
  disk(c, 0, 13, 60, '#bd7338');
  disk(c, 0, 10, 60, '#581b28');
  for (let i = -4; i <= 4; i++) {
    const x = 12 * i;
    c.fillStyle = '#d47c46';
    c.fillRect(x, Math.sqrt(58 ** 2 - x ** 2), 3, 10);
  }
  disk(c, 0, 0, 61, '#41192b');
  disk(c, 0, 0, 59, lit ? '#fffbea' : '#fabf5f');
  disk(c, 0, 0, 56, drum.color);
  for (let i = 0; i < 24; i++) {
    const x = Math.cos(i * Math.PI / 12) * 51;
    const y = Math.sin(i * Math.PI / 12) * 51;
    disk(c, x, y + 1, 2.5, '#371927');
    disk(c, x, y, 2, '#ffe187');
  }
  const skin = c.createRadialGradient(-9, -14, 6, 0, 0, 46);
  skin.addColorStop(0, lit ? '#fffde3' : '#fff3ce');
  skin.addColorStop(0.83, lit ? '#ffdc54' : '#f4cc90');
  skin.addColorStop(1, lit ? '#ff9b24' : '#b36f42');
  disk(c, 0, 0, 46, skin);
  c.scale(1, 1 / 0.86);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = drum.color;
  c.font = 'bold 36px KaiTi, serif';
  c.fillText(drum.name, 0, -8);
  c.font = 'bold 21px "Microsoft YaHei", sans-serif';
  c.fillText(drum.arrow, 0, 20);
  c.restore();
}

export default {
  title: '风林火山令',
  instruction: '记住亮灯顺序，轮到你时依次点鼓或按方向键。',
  accent: '#8b2738',
  background: '#fff1d7',
  bpm: 96,
  melody: [50, 0, 57, 62, 0, 65, 62, 0, 53, 57, 0, 60, 57, 0, 50, 0],
  create(host: ShortHost) { return new DrumOrder(host); },
} satisfies ShortDefinition;
