import type {ShortDefinition, ShortHost, ShortRound} from './types';

const goal = 6, duration = 15, epsilon = 1e-8;
type Paint = string | CanvasGradient;

class MoonFurnace implements ShortRound {
  result?: ShortRound['result'];
  private host: ShortHost;
  private low: number;
  private high: number;
  private heat = 20;
  private elapsed = 0;
  private brewed = 0;
  private started = false;
  private firing = false;

  constructor(host: ShortHost) {
    this.host = host;
    this.low = 37 + 6 * Math.floor(host.random() * 3);
    this.high = this.low + 30;
  }

  get score() { return Math.floor(this.brewed * 10 + epsilon); }
  get status() {
    return `凝丹 ${(this.score / 10).toFixed(1)}/${goal} 秒 · 剩 ${Math.ceil(duration - this.elapsed - epsilon)} 秒`;
  }

  private ignite() {
    if (!this.started) this.host.chime(55, 62);
    this.started = this.firing = true;
  }

  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    if (this.result) return;
    if (type === 'up' || type === 'cancel' || x < 0 || x >= 360 || y < 0 || y >= 420) {
      this.firing = false;
    } else if (type === 'down') this.ignite();
  }

  key(key: string) {
    if (this.result) return;
    if (key === 'ArrowUp') this.ignite();
    if (key === 'ArrowDown') this.firing = false;
  }

  tick(dt: number) {
    if (!this.started || this.result || dt <= 0) return;
    const speed = this.firing ? 24 : -16;
    // Intersect this frame with the exact times the needle enters and exits the band.
    const enter = Math.max(0, ((this.firing ? this.low : this.high) - this.heat) / speed);
    const leave = ((this.firing ? this.high : this.low) - this.heat) / speed;
    const finish = enter + goal - this.brewed;
    const step = Math.min(dt, duration - this.elapsed, finish <= leave ? finish : Infinity);
    const previous = Math.floor(this.brewed);
    this.brewed += Math.max(0, Math.min(step, leave) - enter);
    this.heat = Math.max(0, Math.min(100, this.heat + step * speed));
    this.elapsed += step;
    const won = this.brewed >= goal - epsilon;
    if (won || this.elapsed >= duration - epsilon) {
      this.firing = false;
      this.result = {won, text: won ? '六息火候已足，月华丹出炉！' : '炉香燃尽。试着在金框两端交替按住和松手。'};
      this.host.chime(...(won ? [67, 74, 76, 81, 86] : [64, 62, 55]));
    } else if (Math.floor(this.brewed) > previous) {
      this.host.chime([67, 69, 74, 76, 79][Math.floor(this.brewed) - 1]);
    }
  }

  draw(c: CanvasRenderingContext2D) {
    const t = this.host.reducedMotion ? 0 : this.elapsed;
    const inRange = this.heat >= this.low && this.heat <= this.high;
    const gradient = (x: number, y: number, endX: number, endY: number, ...colors: string[]) => {
      const g = c.createLinearGradient(x, y, endX, endY);
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
      return g;
    };
    const fill = (paint: Paint) => { c.fillStyle = paint; c.fill(); };
    const oval = (x: number, y: number, rx: number, ry: number, paint: Paint, angle = 0) => {
      c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); fill(paint);
    };
    const box = (x: number, y: number, w: number, h: number, r: number, paint: Paint) => {
      c.beginPath(); c.roundRect(x, y, w, h, r); fill(paint);
    };
    const glow = (x: number, y: number, r: number, color: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + '00');
      oval(x, y, r, r, g);
    };

    c.save();
    box(0, 0, 360, 420, 0, gradient(0, 0, 0, 219, '#161b4c', '#535d99', '#f4abb0'));
    for (let i = 1; i <= 64; i++) {
      const r = 0.9 + 0.45 * Math.cos(t * 1.6 + i);
      oval(i * 83 % 360, i * 73 % 133, r, r, '#fff2c4ce');
    }
    glow(235, 68, 108, '#fff5cba1');
    oval(235, 68, 41, 41, '#ffefc92e');
    oval(235, 68, 36, 36, gradient(0, 32, 0, 104, '#fffce2', '#ffdfa2'));
    for (let i = 0; i < 9; i++) {
      const x = (i * 107 + 33) % 360 + 9 * Math.sin(t * 0.5 + i);
      oval(x, 43 + i * 37 % 93, 18 + i * 3, 2.4, '#ffe1d457');
    }

    // Ridges, a lantern-lit pagoda and mist along the valley.
    for (let layer = 0; layer < 3; layer++) {
      c.beginPath(); c.moveTo(0, 260);
      for (let x = 0; x <= 360; x += 4) {
        const y = 142 + 36 * layer - Math.abs(x - 180) * 0.36
          + 21 * Math.sin(x * 0.043 + layer * 2) + 5 * Math.sin(x * 0.19 + layer);
        c.lineTo(x, y);
      }
      c.lineTo(360, 260);
      fill(gradient(0, 70 + layer * 38, 0, 220, ['#5a5886', '#423f73', '#1e2551'][layer], '#282954'));
      if (layer === 0) {
        box(57, 46, 2, 112, 1, '#242550');
        for (let i = 0; i < 3; i++) {
          const y = 62 + 15 * i, w = 15 + i * 4;
          box(51 - i * 2, y, 14 + i * 4, 25, 0, '#27244d');
          for (const x of [54, 58, 62]) box(x - 1, y + 4, 2, 6, 1, '#ffc074');
          c.beginPath(); c.moveTo(58 - w, y - 3);
          c.quadraticCurveTo(49, y, 58, y - 11);
          c.quadraticCurveTo(67, y, 58 + w, y - 3);
          c.quadraticCurveTo(58, y + 7, 58 - w, y - 3); fill('#23254f');
        }
      }
      for (let i = 0; i < 5; i++) oval(i * 92, 139 + 34 * layer + 9 * Math.sin(i), 63, 4, '#d9cdf32e');
    }

    const gold = gradient(100, 0, 260, 0, '#a95529', '#ffe298', '#ffce77', '#fff5bd', '#ad582d');
    const jade = gradient(114, 0, 246, 0, '#0b3441', '#267a78', '#185258', '#0e344b', '#378884');
    oval(180, 235, 135, 12, '#0e1239');
    oval(180, 231, 118, 7, '#49466b');
    oval(180, 231, 94, 5, '#151637');
    glow(180, 212, this.firing ? 100 : 68, '#ff823bc2');
    for (let i = -4; i <= 4; i++) {
      const x = 180 + i * 11;
      const h = (this.firing ? 46 : 23) + 7 * Math.sin(i * 5 + t * 10) - Math.abs(i) * 2;
      c.beginPath(); c.moveTo(x - 10, 223);
      c.quadraticCurveTo(x - 7, 220 - h / 2, x + 5, 223 - h);
      c.quadraticCurveTo(x + 19, 227, x - 10, 223);
      fill(gradient(0, 223 - h, 0, 223, '#ff4140', '#ff9239', '#fff2a7'));
    }
    for (const side of [-1, 1]) {
      oval(180 + side * 50, 207, 8, 24, gold, -side * 0.4);
      oval(180 + side * 58, 228, 10, 4, gold);
      oval(180 + side * 72, 151, 20, 23, gold, side * 0.5);
      oval(180 + side * 73, 151, 13, 16, '#36355e', side * 0.5);
      oval(180 + side * 85, 136, 6, 6, '#ffeaa3');
    }
    oval(180, 173, 68, 41, gold);
    oval(180, 170, 69, 40, jade);
    oval(180, 138, 57, 15, '#142946');
    oval(180, 130, 55, 18, jade);
    oval(180, 131, 62, 10, gold);
    oval(180, 128, 55, 8, '#1d505b');
    oval(180, 129, 47, 15, jade);
    box(125, 140, 110, 4, 2, gold);
    oval(180, 112, 16, 4, gold);
    const gemY = 99 + Math.sin(t * 2) * 2;
    glow(180, gemY, 26, '#8affecdf');
    oval(180, gemY, 10, 10, gold);
    oval(180, gemY, 8, 8, inRange ? '#fefcc7' : '#72eed1');
    oval(177, gemY - 3, 3, 2, '#fffddb');
    for (let i = -2; i <= 2; i++) {
      const x = 180 + i * 10, y = 174 + i * i * 2;
      oval(x, y, 7, 17, gold, i * 0.61);
      oval(x, y, 5, 14, inRange ? '#fff3b7' : '#2c948b', i * 0.61);
    }
    oval(180, 193, 22, 3, gold);
    for (let i = 0; i < 12; i++) {
      const phase = (i * 0.37 + t * 0.45) % 1;
      const x = 180 + (i % 2 ? -1 : 1) * (84 + 35 * Math.sin(i * 4 + phase * 2));
      oval(x, 230 - phase * 113, 1.5, 2.5, '#ffdc88');
    }

    // The band has a raised outline so it remains legible without colour.
    box(0, 248, 360, 172, 0, gradient(0, 248, 0, 420, '#242448', '#131632'));
    box(0, 248, 360, 2, 0, gold);
    c.font = 'bold 16px "Microsoft YaHei", sans-serif';
    c.fillStyle = '#fff6e0';
    c.fillText(`炉温 ${Math.round(this.heat)}°`, 24, 276);
    c.textAlign = 'right';
    c.fillStyle = '#ffdb8b';
    c.fillText(`金框 ${this.low}°–${this.high}°`, 336, 276);
    const x = 30 + this.heat * 3;
    box(30, 292, 300, 13, 6, gradient(30, 0, 330, 0, '#48bdef', '#8cb8ce', '#fa6868'));
    box(27 + this.low * 3, 286, 96, 25, 6, '#ffdf82');
    box(30 + this.low * 3, 289, 90, 19, 4, '#9d571c');
    for (let i = 0; i <= 10; i++) box(29 + i * 30, 295, 2, 7, 1, '#20224693');
    box(x - 6, 282, 12, 33, 6, '#141a38');
    box(x - 3, 285, 6, 27, 3, '#fffbdc');
    c.textAlign = 'center';
    c.fillStyle = '#fcf7ee';
    c.fillText(inRange ? '火候正好' : this.heat < this.low ? '偏凉 · 按住升温' : '过热 · 松手降温', 180, 335);
    box(53, 348, 254, 42, 21, gold);
    box(55, 350, 250, 38, 19, this.firing ? '#953f2c' : '#155657');
    c.fillStyle = '#fffae2';
    c.font = 'bold 18px "Microsoft YaHei", sans-serif';
    c.fillText(this.firing ? '松手降温' : '按住添火', 180, 375);
    c.fillStyle = '#d8d9ec';
    c.font = '14px "Microsoft YaHei", sans-serif';
    c.fillText('键盘 ↑ 添火   ↓ 降温', 180, 410);
    c.restore();
  }
}

export default {
  title: '月华炼丹',
  instruction: '按住升温，松手降温，在金框内累计 6 秒。',
  accent: '#215e65', background: '#edf6f4', bpm: 86,
  melody: [62, 69, 74, 0, 76, 74, 69, 67, 64, 0, 67, 69, 74, 79, 76, 0],
  create(host: ShortHost) { return new MoonFurnace(host); },
} satisfies ShortDefinition;
