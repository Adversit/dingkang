import { BaseGame, circle, line, rect, txt, reducedMotion } from '../core.mjs';

const gems = ['#94f4ea', '#a5cdff', '#e2b1ff', '#ffacbd', '#ffc076', '#fff49c'];
const column = lane => 150 + lane * 220;
const waves = 8;
const period = 8;
const edge = 302;

function lantern(c, x, y, level) {
  const gem = gems[level - 1];
  circle(c, x, y, 37, gem + '22');
  rect(c, x - 22, y - 15, 44, 38, 8, gem);
  rect(c, x - 9, y - 14, 18, 34, 6, '#fffde6');
  line(c, [{x:x-28,y:y-15},{x,y:y-34},{x:x+28,y:y-15}], '#182946', 10);
  line(c, [{x:x-28,y:y-15},{x,y:y-34},{x:x+28,y:y-15}], gem, 5);
  rect(c, x-30, y+21, 60, 9, 4, '#132038');
  circle(c, x, y-34, 5, '#fff4bc');
}

function mist(c, x, y, hp, heavy) {
  const color = heavy ? '#ff9d90' : '#bda7ff';
  circle(c, x, y, 39, color + '28');
  for (const dx of [-21,0,21]) circle(c, x+dx, y+(dx ? 5 : -6), dx ? 17 : 24, color);
  rect(c, x-26, y-14, 52, 35, 16, '#312a54');
  txt(c, hp, x, y+4, 29, '#fff3cd');
  if (heavy) line(c, [{x:x-21,y:y-22},{x,y:y-33},{x:x+21,y:y-22}], '#ffdb82', 7);
}

export class Merge extends BaseGame {
  constructor(ui) {
    super(ui);
    this.gold = 120;
    this.base = 100;
    this.turrets = Array(12).fill(null);
    this.turrets[0] = {lv:1, timer:0};
    this.turrets[1] = {lv:1, timer:0};
    this.selected = -1;
    this.started = false;
    this.enemies = [{lane:1, y:165, hp:3, heavy:false}];
    this.spawn = 1;
    this.shots = [];
    this.info();
  }

  cell(i) {
    return {x:column(i % 4), y:365 + Math.floor(i / 4) * 101};
  }

  info() {
    this.hud([['金币', Math.floor(this.gold)], ['核心耐久', this.base],
      ['雾潮', this.ui.relay ? '合成三级' : this.wave + ' / 8'], ['得分', this.score]]);
    this.controls([
      {id:'buy', label:'购入哨塔', sub:'30 金币 · 自动放入空格', icon:'+', disabled:this.gold < 30 || this.turrets.every(Boolean)},
      {id:'sell', label:'出售选中', sub:'返还一半造价', icon:'↶', disabled:this.selected < 0}
    ]);
  }

  action(id) {
    if (this.done) return;
    if (id === 'buy') this.build(this.turrets.indexOf(null));
    if (id === 'sell' && this.selected >= 0) {
      this.gold += 15 * 2 ** (this.turrets[this.selected].lv - 1);
      this.turrets[this.selected] = null;
      this.selected = -1;
      this.sfx('collect');
      this.info();
    }
  }

  build(index) {
    if (index < 0) return this.toast('空位已满，点两座同级塔合成');
    if (this.gold < 30) return this.toast('建塔需要 30 金币');
    this.started = true;
    this.gold -= 30;
    this.turrets[index] = {lv:1, timer:0};
    this.selected = -1;
    this.sfx('place');
    this.info();
  }

  onPointer(type, x, y) {
    if (this.done) return;
    super.onPointer(type, x, y);
    if (type !== 'down') return;
    const i = this.turrets.findIndex((_, j) => {
      const p = this.cell(j);
      return Math.abs(p.x - x) < 109 && Math.abs(p.y - y) < 50;
    });
    if (i < 0) return;
    const from = this.turrets[this.selected], to = this.turrets[i];
    if (!from && !to) return this.build(i);
    this.started = true;
    if (this.selected === i) this.selected = -1;
    else if (!from || (to && (to.lv !== from.lv || to.lv === 6))) {
      this.selected = i;
      this.sfx('place', .5);
    } else {
      this.turrets[this.selected] = null;
      this.selected = -1;
      if (to) {
        this.turrets[i] = {lv:to.lv+1, timer:0};
        this.score += to.lv * 50;
        const lane = i % 4;
        this.enemies = this.enemies.filter(e => {
          if (e.lane !== lane) return true;
          this.clearMist(e);
          return false;
        });
        this.shots.push({from:i, lane, y:70, life:.35, pulse:true});
        this.sfx('upgrade');
      } else {
        this.turrets[i] = from;
        this.sfx('place');
      }
    }
    this.info();
  }

  clearMist(e) {
    this.gold += e.heavy ? 13 : 7;
    this.score += e.heavy ? 45 : 20;
    this.emit(column(e.lane), e.y, '#fff4af', 10);
  }

  update(dt) {
    if (!this.started || this.done || this.frozen) return;
    this.tick(dt);
    this.shots = this.shots.filter(s => (s.life -= dt) > 0);
    if (this.ui.relay) return;
    this.wave = Math.min(waves, 1 + Math.floor(this.time / period));
    this.gold += dt * 3;
    this.spawn -= dt;
    if (this.time < waves * period && this.spawn <= 0) {
      const heavy = this.wave >= 3 && Math.random() < .24;
      const open = [0,1,2,3].filter(lane => !this.enemies.some(e => e.lane === lane && e.y < 152));
      const choices = open.length ? open : [0,1,2,3];
      this.enemies.push({lane:choices[Math.floor(Math.random()*choices.length)], y:86, heavy,
        hp:(2 + this.wave) * (heavy ? 2 : 1)});
      this.spawn += 1.52 - this.wave * .105;
    }

    this.turrets.forEach((tower, i) => {
      if (!tower || (tower.timer -= dt) > 0) return;
      const lane = i % 4;
      // Earlier arrivals are closest to the ice, with priority for this column.
      const target = this.enemies.find(e => e.hp > 0 && e.lane === lane)
        ?? this.enemies.find(e => e.hp > 0 && Math.abs(e.lane - lane) === 1);
      if (!target) return;
      tower.timer = this.linked(i) ? .73 : 1.1;
      target.hp -= 2 ** (tower.lv - 1);
      this.shots.push({from:i, lane:target.lane, y:target.y, life:.14});
      this.sfx('shoot', .2);
    });
    this.enemies = this.enemies.filter(e => {
      if (e.hp <= 0) {
        this.clearMist(e);
        return false;
      }
      e.y += (21 + this.wave * 2) * dt;
      if (e.y < edge) return true;
      this.base = Math.max(0, this.base - (e.heavy ? 20 : 10));
      this.flash = .25;
      this.sfx('hurt');
      return false;
    });
    const won = this.time >= period * waves && !this.enemies.length && this.base > 0;
    if (won) this.score += this.base * 10;
    this.info();
    if (won) this.finish(true, '八波雾潮散去！核心剩余 ' + this.base + ' 点耐久。');
    else if (!this.base) this.finish(false, '第 ' + this.wave + ' 波雾潮越过冰堤。下次把同级塔合到雾最多的一列，整列清雾。');
  }

  linked(i) {
    return [0,4,8].some(row => row + i%4 !== i && this.turrets[row + i%4]);
  }

  draw(c) {
    this.back(c, '#242751', '#227990');
    for (let i=0; i<32; i++) {
      const tilt = Math.sin(i*.33 + (reducedMotion() ? 0 : this.time*.45));
      rect(c, i*31-5, 40, 32, 115 + tilt*44, 16, '#5effca20');
    }
    for (let lane=0; lane<4; lane++) {
      const x = column(lane);
      rect(c,x-107,64,214,235,22,'#17204a40');
      for (let j=0; j<3; j++) {
        const y = 104+j*79;
        line(c,[{x:x-19,y},{x,y:y+11},{x:x+19,y}], '#c2ffff38', 5);
      }
    }
    rect(c, 40, 297, 880, 14, 7, '#352943');
    if (this.base) rect(c, 40, 297, 8.8*this.base, 14, 7, this.base>30?'#a9f3e3':'#ff957d');
    for (const s of this.shots) {
      const p = this.cell(s.from);
      const ray = [{x:p.x,y:301},{x:column(s.lane),y:s.y}];
      line(c,ray,s.pulse?'#ffec9677':'#aefffa55',s.pulse?90:14);
      line(c,ray,'#fffbd9',s.pulse?12:4);
    }
    for (const e of this.enemies) mist(c, column(e.lane), e.y, e.hp, e.heavy);

    const chosen = this.turrets[this.selected];
    this.turrets.forEach((t,i) => {
      const {x,y} = this.cell(i);
      const match = t && (!this.started || (chosen?.lv === t.lv && t.lv < 6));
      const selected = this.selected === i;
      rect(c,x-105,y-46,210,94,20,selected?'#685984':match?'#355f76':'#1c3356');
      rect(c,x-102,y-43,204,85,17,'#0f163824',selected?'#ffffff':match?'#ffe486':'#5985a0');
      if (t) {
        lantern(c,x-40,y,t.lv);
        txt(c,t.lv,x+42,y,50,gems[t.lv-1]);
        if (this.linked(i)) txt(c,'»',x+78,y,38,'#ffde83');
      } else {
        txt(c,chosen?'移到这':'+ 30',x,y,36,chosen?'#f7f0cf':this.gold>=30?'#bbf2ff':'#879eb3');
      }
    });
    rect(c,40,4,880,56,16,'#142343');
    let hint = '点空格建塔 · 同列双塔加速 »';
    if (chosen) hint = chosen.lv===6 ? '已满级 · 点空格移动' : '点同级合成 · 清空目标列的雾';
    else if (this.ui.relay) hint = '建两座新塔，合成三级塔';
    else if (!this.started) hint = '依次点两座亮灯 · 合成清雾';
    txt(c,hint,480,32,38,'#fff3c2');
    this.effects(c);
  }
}
