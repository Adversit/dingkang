import { BaseGame, circle, line, rect, reducedMotion, txt } from '../core.mjs';
import { terrain } from '../terrain.mjs';

const names = ['左铃', '中铃', '右铃'];
const marks = ['◆', '✦', '●'];
const paints = ['#7ae6cc', '#ffcf62', '#fda2ac'];

function bell(c, {x,y,dead}, index, active, progress, perfect) {
  const color = dead ? '#a8b1b0' : paints[index];
  line(c, [{x,y:0},{x,y:y-80}], '#5f4037', 8);
  if (active) {
    circle(c,x,y,115,'#fff5b648','#fff4c9');
    if (!reducedMotion()) circle(c,x,y,143-progress*38,'transparent','#fffde3');
    if (perfect) circle(c,x,y,111,'#fffac78c','#fff');
  }
  circle(c,x,y-81,20,'#86452f','#ffd479');
  circle(c,x,y-81,10,'#ffda86');
  line(c,[{x,y:y+64},{x,y:y+112}],'#703638',9);
  circle(c,x,y+110,15,'#ffc879','#733b31');
  const g=c.createLinearGradient(x-83,y,x+83,y);
  g.addColorStop(0,'#9e5034');
  g.addColorStop(.26,'#fff4ab');
  g.addColorStop(.58,color);
  g.addColorStop(1,'#984732');
  c.beginPath();
  c.moveTo(x-85,y+52);
  c.bezierCurveTo(x-51,y+10,x-94,y-74,x,y-74);
  c.bezierCurveTo(x+94,y-74,x+51,y+10,x+85,y+52);
  c.fillStyle=g;
  c.fill();
  rect(c,x-90,y+43,180,23,12,'#8a4436','#5a3030');
  rect(c,x-88,y+43,176,12,6,color);
  circle(c,x,y-6,39,active?'#512d33':'#69423b','#fff0be');
  txt(c,dead?'✓':marks[index],x,y-6,49,active?'#fffbc8':color);
  if (active) {
    rect(c,x-61,y-159,122,47,22,'#49334a');
    txt(c,perfect?'合拍':'敲我',x,y-136,32,'#fff4b1');
  }
}

export class Archery extends BaseGame {
  constructor(ui) {
    super(ui);
    this.targets=[200,480,760].map(x=>({x,y:310,dead:false}));
    this.target=1;
    this.hearts=3;
    this.ready=true;
    this.started=false;
    this.elapsed=0;
    this.hits=0;
    this.combo=0;
    this.info();
  }

  get period() { return [2.4,1.95,1.55][Math.min(2,Math.floor(this.hits/4))]; }
  get perfect() { return this.started && Math.abs(this.elapsed/this.period-.75)<=.12; }

  info() {
    if (this.ui.relay) {
      this.hud([['响铃',this.hits+' / 3']]);
      this.controls([{id:'bell',label:'点下一只铃',disabled:!this.ready}]);
      return;
    }
    this.hud([['节拍',this.hits+' / 12'],['余心', '♥'.repeat(this.hearts)||'0'],['连击',this.combo],['得分',this.score]]);
    this.controls(names.map((label,i)=>({id:String(i),label:marks[i]+' '+label,selected:i===this.target})));
  }

  onPointer(type,x,y) {
    if (type!=='down' || this.frozen) return;
    const index=this.targets.findIndex(t=>Math.hypot(x-t.x,y-t.y)<=122);
    if (index>=0) this.strike(index);
  }

  action(id) {
    if (this.frozen) return;
    if (this.ui.relay && id==='bell') {
      const i=this.targets.findIndex(t=>!t.dead);
      if(i>=0)this.strike(i);
    } else if (/^[012]$/.test(id)) this.strike(+id);
  }

  miss(message) {
    this.elapsed=0;
    this.combo=0;
    this.hearts--;
    this.sfx('hurt');
    this.flash=.2;
    this.info();
    if (!this.hearts) this.finish(false,'敲对了 '+this.hits+' 拍。看到「敲我」就能点，不必等到合拍。');
    else this.toast(message+'，再试这一拍');
  }

  strike(i) {
    const t=this.targets[i];
    if (t.dead) return;
    if (this.ui.relay) {
      t.dead=true;
      this.ready=++this.hits<3;
    } else {
      if (i!==this.target) {
        this.started=true;
        return this.miss('敲错了铃');
      }
      const bonus=this.perfect;
      this.started=true;
      this.hits++;
      this.combo++;
      this.score+=100+(bonus?80:0)+this.combo*5;
      this.elapsed=0;
      if (bonus) this.toast('正合拍！额外 +80 分');
      if (this.hits<12) this.target=(i+1+Math.floor(Math.random()*2))%3;
    }
    this.sfx(['place','collect','upgrade'][i]);
    this.emit(t.x,t.y,paints[i],18,165);
    this.info();
    if (!this.ui.relay && this.hits===12) this.finish(true,'三段风铃曲全部奏响！还剩 '+this.hearts+' 颗心。');
  }

  update(dt) {
    if (this.frozen) return;
    if (this.ui.relay) return this.tick(dt);
    if (!this.started) return;
    this.tick(dt);
    this.elapsed+=dt;
    if (this.elapsed>=this.period) this.miss('错过了这一拍');
  }

  draw(c) {
    terrain(this,c,'sunset');
    const relay=this.ui.relay;
    const progress=this.elapsed/this.period;
    this.targets.forEach((t,i)=>bell(c,t,i,!relay&&i===this.target,progress,this.perfect));
    rect(c,138,18,684,65,28,'#332940f2');
    const guide=relay?'点亮三只铃':!this.started?'先敲中间的星铃':this.perfect?'现在敲，合拍 +80':'敲亮铃 · 光圈重合有加分';
    txt(c,guide,480,51,38,'#fff4cd');
    if (!relay) {
      rect(c,149,488,662,90,36,'#132541e0');
      for(let i=0;i<12;i++) {
        const x=198+i*48+Math.floor(i/4)*18;
        circle(c,x,517,i===this.hits?15:11,i<this.hits?'#ffdd74':i===this.hits?'#fff':'#53607b');
      }
      rect(c,190,546,580,12,6,'#524b60');
      rect(c,190,546,580*(1-progress),12,6,this.perfect?'#ffda66':'#7ae6cc');
    }
    this.effects(c);
  }
}
