import { terrain } from '../terrain.mjs';
import { BaseGame, circle, clamp, line, rect, shadow, sprite, txt } from '../core.mjs';

const track = lane => 200 + lane * 280;
const colors = ['#ffdb72', '#94ffe0', '#ffa5ce'];
const marks = ['★', '◆', '●'];
const controls = ['左轨', '中轨', '右轨'];

function lantern(c, x, y, kind) {
  const ink = colors[kind];
  circle(c, x, y, 52, ink + '24');
  rect(c, x-18, y-52, 36, 19, 9, '#ffeaac');
  rect(c, x-6, y+34, 12, 25, 6, ink);
  rect(c, x-43, y-40, 86, 82, 29, '#17253b', ink);
  rect(c, x-37, y-34, 74, 70, 23, ink);
  txt(c, marks[kind], x, y, 50, '#14263b');
}

export class Frontline extends BaseGame {
  constructor(ui) {
    super(ui);
    this.p = {x:480, y:537};
    this.lane = 1;
    this.lives = 3;
    this.streak = 0;
    this.round = 0;
    this.started = false;
    this.lamps = [];
    if (!ui.relay) this.prepare();
    this.info();
  }

  prepare() {
    this.elapsed = 0;
    this.duration = 2.4 - .05 * this.round;
    this.target = this.round ? Math.floor(Math.random()*3) : 0;
    // Alternate the correct landing so parking on one track cannot solve a run.
    const to = this.round ? (this.last + 1 + Math.floor(Math.random()*2)) % 3 : 0;
    const other = (to + 1 + Math.floor(Math.random()*2)) % 3;
    const cross = this.round >= 6 && (this.round % 2 === 0 || this.round >= 12);
    this.lamps = [
      {kind:this.target, from:cross ? other : to, to},
      {kind:(this.target + 1 + Math.floor(Math.random()*2)) % 3, from:cross ? to : other, to:other},
    ];
    this.last = to;
  }

  info() {
    this.hud([['守住',this.round+' / 18'], ['耐久',this.lives+' / 3'], ['连对',this.streak], ['得分',this.score]]);
    this.controls(controls.map((label,i)=>({label, id:String(i), selected:this.lane===i})));
  }

  select(lane) {
    if (this.started && this.lane === lane) return;
    this.started = true;
    this.lane = lane;
    this.p.x = track(lane);
    this.sfx('place', .5);
    this.info();
  }

  action(id) {
    if (!this.frozen && /^[012]$/.test(id)) this.select(+id);
  }

  onPointer(type,x,y) {
    if (this.frozen) return;
    if (type === 'cancel') return super.onPointer('up', x, y);
    if (type === 'move' && !this.pointer.down) return;
    super.onPointer(type,x,y);
    if (!this.ui.relay && type !== 'up') this.select(clamp(Math.round((x-200)/280),0,2));
  }

  resolve() {
    const caught = this.lamps.find(l=>l.to===this.lane);
    this.round++;
    if (caught?.kind === this.target) {
      this.streak++;
      this.score += 100 + 10 * this.streak;
      const repair = this.streak % 3 === 0 && this.lives < 3;
      if (repair) this.lives++;
      this.sfx(repair ? 'upgrade' : 'collect');
      this.emit(this.p.x, 460, colors[this.target], 20);
      this.message = repair ? '连对三次 · 耐久 +1' : '接住了  +' + (100 + 10*this.streak);
    } else {
      this.streak = 0;
      this.lives--;
      this.flash = .22;
      this.sfx('hurt');
      this.message = caught ? '符号不同 · 耐久 −1' : '错过落点 · 耐久 −1';
    }
    this.info();
    if (!this.lives) return this.finish(false, '第 ' + this.round + ' 轮断线了。看顶部符号，沿虚线找落点。');
    if (this.round === 18) return this.finish(true, '18 轮守线完成！剩余 ' + this.lives + ' 格耐久。');
    this.prepare();
  }

  update(dt) {
    if (this.frozen) return;
    const step = Number(Boolean(this.keys.ArrowRight || this.keys.d)) - Number(Boolean(this.keys.ArrowLeft || this.keys.a));
    if (step && step !== this.keyStep) this.select(clamp(this.lane + step,0,2));
    this.keyStep = step;
    if (!this.started) return;
    this.tick(dt);
    this.elapsed += dt;
    if (this.elapsed >= this.duration) this.resolve();
  }

  draw(c) {
    terrain(this,c,'neon');
    const relay = this.ui.relay;
    rect(c,0,0,960,620,0,'#0b14344d');
    if (!relay) {
      for (let i=0;i<3;i++) {
        const x=track(i);
        rect(c,x-126,90,252,486,34,i===this.lane?'#196a7399':'#0c1d3b91',i===this.lane?'#92fbe9':'#8498dc77');
        circle(c,x,466,39,'#081d3b','#7182b5');
      }
      const t = Math.min(1, this.elapsed/this.duration);
      for (const lamp of this.lamps) {
        line(c,[{x:track(lamp.from),y:149},{x:track(lamp.to),y:466}],colors[lamp.kind],6,[10,14]);
      }
      for (const lamp of this.lamps) {
        const x = track(lamp.from) + (track(lamp.to)-track(lamp.from))*t;
        lantern(c,x,149+317*t,lamp.kind);
      }
      rect(c,60,10,840,70,25,'#10203df5','#71c1ca');
      txt(c,'接住',147,45,36);
      txt(c,marks[this.target],244,45,46,colors[this.target]);
      const prompt = !this.started ? '点亮同形灯下方的轨道' : this.elapsed<.7 && this.message ? this.message :
        this.round>=6 ? '沿虚线找落点' : '连对三次修复一格';
      txt(c,prompt,580,45,36,'#f4f8ff');
    }
    rect(c,0,485,960,135,0,'#0a1e39d9');
    line(c,[{x:0,y:485},{x:960,y:485}],'#8ad2ec',6);
    rect(c,this.p.x-91,468,182,25,12,'#64ffe4','#eeffed');
    shadow(c,this.p.x,this.p.y+40,60);
    sprite(c,10,this.p.x,this.p.y+23,115);
    this.effects(c);
  }
}
