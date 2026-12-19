import {BaseGame,circle,line,rect,reducedMotion,txt} from '../core.mjs';
import {panorama,glow,melody,marks,colors} from '../art.mjs';

const names = ['左铃', '中铃', '右铃'];
function bell(c, {x,y}, index, active, progress, perfect,age) {
  const color = colors[index];
  c.save();
  if(age<1.2 && !reducedMotion()) {
    c.translate(x,0);
    c.rotate(Math.sin(age*17)*.09*Math.exp(-3.4*age));
    c.translate(-x,0);
  }
  line(c, [{x,y:0},{x,y:y-80}], '#5f4037', 8);
  line(c, [{x:x-2,y:0},{x:x-2,y:y-80}], '#ffd693', 3,[5,8]);
  for (const d of [92,111]) circle(c,x,d,7,'#935244','#ffe196');
  if (active) {
    glow(c,x,y,201,'#ffde7bdf');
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
  g.addColorStop(.18,color);
  g.addColorStop(.29,'#fff5c8');
  g.addColorStop(.54,color);
  g.addColorStop(.85,'#ad6658');
  g.addColorStop(1,'#984732');
  c.beginPath();
  c.moveTo(x-85,y+52);
  c.bezierCurveTo(x-51,y+10,x-94,y-74,x,y-74);
  c.bezierCurveTo(x+94,y-74,x+51,y+10,x+85,y+52);
  c.fillStyle=g;
  c.fill();
  for (const d of [-1,1]) for(let i=0;i<3;i++) {
    circle(c,x+d*51,y-13+i*13,3,'#ffedc5');
  }
  rect(c,x-90,y+43,180,23,12,'#8a4436','#5a3030');
  rect(c,x-88,y+43,176,12,6,color);
  circle(c,x,y-6,39,active?'#512d33':'#69423b','#fff0be');
  txt(c,marks[index],x,y-6,49,active?'#fffbc8':color);
  c.restore();
  if (active) {
    rect(c,x-80,y-177,160,62,30,'#49334a');
    txt(c,perfect?'合拍':'敲我',x,y-146,43,'#fff4b1');
  }
}

export class Archery extends BaseGame {
  constructor(ui) {
    super(ui);
    this.targets=[200,480,760].map(x=>({x,y:310}));
    this.target=ui.phrase?.[0] ?? 1;
    this.played=[];
    this.struckAt=[-2,-2,-2];
    this.hearts=3;
    this.started=false;
    this.elapsed=0;
    this.hits=0;
    this.combo=0;
    this.info();
  }

  get period() { return [2.4,1.95,1.55][Math.min(2,Math.floor(this.hits/4))]; }
  get perfect() { return this.started && Math.abs(this.elapsed/this.period-.75)<=.12; }

  info() {
    this.hud([['节拍',this.hits+' / 12'],['余心', '♥'.repeat(this.hearts)||'0'],['连击',this.combo],['得分',this.score]]);
    this.controls(names.map((label,i)=>({id:String(i),label:marks[i]+' '+label,selected:i===this.target})));
  }

  onPointer(type,x,y) {
    if (type!=='down' || this.frozen) return;
    const index=this.targets.findIndex((t,i)=>Math.hypot(x-t.x,y-t.y)<=122 ||
      (i===this.target && Math.abs(x-t.x)<=80 && Math.abs(y-t.y+146)<=31));
    if (index>=0) this.strike(index);
  }

  action(id) {
    if (this.frozen) return;
    if (/^[012]$/.test(id)) this.strike(+id);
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
    if (i!==this.target) {
      this.started=true;
      return this.miss('敲错了铃');
    }
    const bonus=this.perfect;
    this.started=true;
    this.hits++;
    this.played.push(i);
    this.struckAt[i]=this.time;
    this.combo++;
    this.score+=100+(bonus?80:0)+this.combo*5;
    this.elapsed=0;
    if (bonus) this.toast('正合拍！额外 +80 分');
    if (this.hits<12) this.target=this.ui.phrase?.[this.hits] ?? (i+1+Math.floor(Math.random()*2))%3;
    this.sfx(['place','collect','upgrade'][i]);
    this.emit(t.x,t.y,colors[i],18,165);
    this.info();
    if (this.hits===12) this.finish(true,'三段风铃曲全部奏响！还剩 '+this.hearts+' 颗心。');
  }

  update(dt) {
    if (this.frozen) return;
    if (!this.started) return;
    this.tick(dt);
    this.elapsed+=dt;
    if (this.elapsed>=this.period) this.miss('错过了这一拍');
  }

  draw(c) {
    panorama(c,this,2);
    const progress=this.elapsed/this.period;
    this.targets.forEach((t,i)=>bell(c,t,i,i===this.target,progress,this.perfect,this.time-this.struckAt[i]));
    const notes=this.ui.phrase?.length?this.ui.phrase:[...this.played,this.target];
    melody(c,notes,this.hits,this.hits);
    rect(c,131,518,698,135,49,'#0b1738d1');
    const guide=this.perfect?'合拍 +80':'第 '+Math.min(12,this.hits+1)+' 拍 · '+names[this.target];
    txt(c,guide,480,570,47,'#fff2bf');
    rect(c,190,612,580,14,7,'#524b60');
    rect(c,190,612,580*(1-progress),14,7,this.perfect?'#ffda66':'#7ae6cc');
    this.effects(c);
  }
}
