import { BaseGame, circle, rect, txt, line, sprite, shadow, reducedMotion } from '../core.mjs';
import { terrain } from '../terrain.mjs';

const centers = [330, 630];
const gates = [
  [10, '×', 1.5], [12, '−', 5], [16, '×', 1.5], [9, '−', 11],
  [25, '×', 1.5], [18, '−', 16], [32, '×', 1.5], [13, '−', 21],
  [40, '×', 1.5], [15, '−', 25],
];

function result(n, {op, val}) {
  if (op === '×') return Math.floor(n * val);
  return op === '+' ? n + val : n - val;
}

export class Runner extends BaseGame {
  constructor(ui) {
    super(ui);
    this.started = Boolean(ui.relay);
    this.army = 12;
    this.lane = 0;
    this.p = {x: centers[0]};
    this.events = [];
    this.gateNo = 0;
    this.jump = this.jumpCD = this.chain = 0;
    this.shield = false;
    this.spawn();
    this.info();
  }

  spawn() {
    const [add, op, val] = gates[this.gateNo];
    const ops = [{op: '+', val: add}, {op, val}];
    if (Math.random() < .5) ops.reverse();
    this.events.push({kind: 'gate', ops, z: 1});
    if (this.gateNo > 0) this.events.push({kind: 'obstacle', lane: Math.random() < .5 ? 0 : 1, z: 1.44});
    this.next = 4.8;
  }

  info() {
    this.hud([['队伍', this.army + ' / ' + (this.ui.relay ? 30 : 60)], ['过门', this.gateNo + ' / 10'],
      ['连对', this.shield ? '护圈就绪' : this.chain + ' / 3'], ['得分', this.score]]);
    this.controls([{id: 'jump', label: '跃过路障', icon: '↑', disabled: this.jumpCD > 0,
      sub: this.jumpCD > 0 ? Math.ceil(this.jumpCD) + ' 秒冷却' : '上划或空格'}]);
  }

  onPointer(type, x, y) {
    if (this.frozen || (type === 'move' && !this.pointer.down)) return;
    const start = this.dragStart;
    super.onPointer(type, x, y);
    if (type === 'cancel') {
      this.pointer.down = false;
      this.dragStart = null;
      return;
    }
    if (type === 'down') this.started = true;
    if (type === 'down' || type === 'move') this.lane = x < 480 ? 0 : 1;
    if (start && start.y - y >= 70 && !start.jumped) {
      start.jumped = true;
      this.action('jump');
    }
  }

  action(id) {
    if (this.frozen || id !== 'jump' || this.jumpCD > 0) return;
    this.started = true;
    this.jump = .92;
    this.jumpCD = 2.3;
    this.sfx('dash');
    this.info();
  }

  through(ops) {
    this.gateNo++;
    const options = ops.map(op => result(this.army, op));
    const best = options[this.lane] >= options[1 - this.lane];
    const before = this.army;
    this.army = Math.max(0, Math.min(220, options[this.lane]));
    this.score += Math.max(0, this.army - before) * 5;
    this.chain = best ? this.chain + 1 : 0;
    if (this.chain === 3) {
      this.chain = 0;
      this.shield = true;
      this.score += 90;
      this.toast('连对三门！护圈可挡一次路障');
    }
    const {op, val} = ops[this.lane];
    this.feedback(before + ' ' + op + ' ' + val + ' → ' + this.army, best ? 'upgrade' : 'hit');
  }

  hurdle(lane) {
    if (lane !== this.lane || this.jump > 0) {
      this.score += 30;
      this.feedback('安全通过  +30 分', 'collect');
    } else if (this.shield) {
      this.shield = false;
      this.feedback('护圈挡住了路障', 'place');
    } else {
      const lost = Math.min(this.army, Math.max(7, Math.floor(this.army * .22)));
      this.army -= lost;
      this.flash = .28;
      this.feedback('撞上路障  −' + lost + ' 人', 'hurt');
    }
  }

  feedback(message, sound) {
    this.banner = message;
    this.until = this.time + 1.1;
    this.emit(centers[this.lane], 465, sound === 'hurt' ? '#ef7054' : '#fff19a', 16);
    this.sfx(sound);
  }

  update(dt) {
    if (this.frozen) return;
    if (this.keys.ArrowLeft || this.keys.a) { this.lane = 0; this.started = true; }
    if (this.keys.ArrowRight || this.keys.d) { this.lane = 1; this.started = true; }
    if (!this.started && !this.keys[' ']) return;
    this.tick(dt);
    this.jump = Math.max(0, this.jump - dt);
    this.jumpCD = Math.max(0, this.jumpCD - dt);
    if (this.keys[' ']) this.action('jump');
    this.p.x += (centers[this.lane] - this.p.x) * (reducedMotion() ? 1 : Math.min(1, dt * 22));
    this.next -= dt;
    if (this.next <= 0 && this.gateNo < gates.length) this.spawn();
    for (const e of this.events) {
      e.z -= dt / 3.6;
      if (e.z > 0) continue;
      if (e.kind === 'gate') this.through(e.ops);
      else this.hurdle(e.lane);
    }
    this.events = this.events.filter(e => e.z > 0);
    if (!this.army) {
      this.info();
      return this.finish(false, '队伍走散了。遇到红色路障时换道或上划跳过。');
    }
    if (this.gateNo === gates.length && !this.events.length) {
      this.score += this.army * 10;
      this.info();
      return this.finish(this.army >= 60, this.army >= 60
        ? '全队 ' + this.army + ' 人成功过桥！'
        : '还差 ' + (60 - this.army) + ' 人。连选三次人数更多的门可获得护圈。');
    }
    this.info();
  }

  draw(c) {
    terrain(this, c, 'run');
    const still = reducedMotion();
    rect(c, 161, 0, 638, 620, 0, '#855442');
    for (const [i, x] of centers.entries()) {
      rect(c, x - 148, 0, 296, 620, 0, i === this.lane ? '#ffe3a0' : '#e9b97c');
      for (let y = still ? 0 : this.time * 116 % 64; y < 620; y += 64) {
        rect(c, x - 148, y, 296, 4, 0, '#b5794860');
        for (const dx of [-134, 134]) circle(c, x + dx, y + 11, 3, '#98613d');
      }
      const post = i ? 791 : 169;
      for (let y = 35; y < 620; y += 112) {
        circle(c, post, y, 17, '#8b5142');
        circle(c, post, y - 6, 15, '#ffdb99', '#874539');
        circle(c, post, y - 6, 8, '#d49157');
      }
    }
    line(c, [{x:185,y:460},{x:775,y:460}], '#6d3b33', 6, [14,12]);
    for (const e of this.events) {
      if (e.z > 1) continue;
      const y = 460 - 313 * e.z;
      if (e.kind === 'gate') {
        for (const [i, {op, val}] of e.ops.entries()) {
          const x = centers[i];
          rect(c, x - 137, y - 66, 274, 76, 16, '#603f36');
          rect(c, x - 137, y - 74, 274, 76, 16, op === '−' ? '#ac3b3d' : '#09607b', '#fff7cf');
          txt(c, op + val, x, y - 34, 52, '#fffbea');
          if (this.lane === i) {
            for (const dx of [-112,112]) circle(c, x + dx, y - 34, 10, '#ffdf5a');
          }
        }
      } else {
        const x = centers[e.lane];
        rect(c, x - 131, y - 51, 262, 61, 8, '#8e3128');
        rect(c, x - 131, y - 58, 262, 55, 8, '#e64936');
        for (let j = -110; j < 110; j += 45) {
          line(c, [{x:x+j,y:y-15},{x:x+j+24,y:y-46}], '#fff1b0', 14);
        }
      }
    }
    const x = this.p.x;
    const lift = still ? 0 : 82 * Math.sin(Math.PI * this.jump / .92);
    if (this.shield) {
      circle(c, x, 533 - lift, 82, '#8ee7ff66', '#137792');
      circle(c, x, 533 - lift, 76, '#ffffff22', '#fff');
    }
    for (let i = 0; i < Math.min(18, this.army); i++) {
      const px = x + (i % 6 - 2.5) * 33, py = 501 + Math.floor(i / 6) * 37;
      shadow(c, px, py + 19, 15);
      sprite(c, 18, px, py - lift, 54, Math.sin(this.time * 14 + i) * .055);
    }
    rect(c, x - 84, 425 - lift, 168, 52, 22, '#19344b', '#fff');
    txt(c, (this.jump ? '↑ ' : '') + this.army + ' 人', x, 452 - lift, 35, '#fff');
    const obstacle = this.events.find(e => e.kind === 'obstacle' && e.z <= 1);
    const guide = obstacle && obstacle.z < .44 ? '换道或上划跳过红栏'
      : this.time < this.until ? this.banner : this.gateNo === 0 ? '点左右，选人数更多的门'
      : '连对三门得护圈 · 目标 ' + (this.ui.relay ? 30 : 60) + ' 人';
    rect(c, 169, 4, 622, 58, 19, '#163b50');
    txt(c, guide, 480, 34, 35, '#fff6cd');
    this.effects(c);
  }
}
