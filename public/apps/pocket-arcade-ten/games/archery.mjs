import {BaseGame,circle,rect,reducedMotion,txt} from '../core.mjs';
import {panorama,glint,melody,marks,colors} from '../art.mjs';
import {beat,pulses} from '../score.mjs';
import {bell} from '../bells.mjs';

const names = ['左铃', '中铃', '右铃'];
export class Archery extends BaseGame {
  constructor(ui) {
    super(ui);
    this.targets=[200,480,760].map(x=>({x,y:310}));
    this.target=ui.phrase?.[0] ?? 1;
    this.played=[];
    this.accents=[];
    this.struckAt=[-2,-2,-2];
    this.hearts=3;
    this.started=false;
    this.elapsed=0;
    this.hits=0;
    this.combo=0;
    this.info();
  }

  get period() { return pulses(this.hits)*beat/.75; }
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
    else {
      this.ui.cue?.(this.hits,this.target);
      this.toast(message+'，再试这一拍');
    }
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
    this.accents.push(bonus);
    this.struckAt[i]=this.time;
    this.combo++;
    this.score+=100+(bonus?80:0)+this.combo*5;
    this.elapsed=0;
    if (bonus) this.toast('合拍 +80 · 和声已入谱');
    if (this.hits<12) this.target=this.ui.phrase?.[this.hits] ?? (i+1+Math.floor(Math.random()*2))%3;
    this.ui.sound?.(['place','collect','upgrade'][i],1,bonus);
    if(this.hits<12)this.ui.cue?.(this.hits,this.target);
    if(!reducedMotion())this.emit(t.x,t.y,bonus?'#ffe778':colors[i],bonus?34:18,bonus?250:165);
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
    this.accents.forEach((accent,i)=>{
      if(accent)glint(c,107+i*63+Math.floor(i/4)*26,-31,12,'#ffdc67');
    });
    rect(c,123,508,714,159,52,'#0b1738da');
    const guide=this.perfect?'合拍 +80':this.started?'第 '+Math.min(12,this.hits+1)+' 拍 · '+names[this.target]:'敲'+names[this.target]+'开始';
    txt(c,guide,480,559,47,'#fff2bf');
    rect(c,190,611,580,12,6,'#625064');
    rect(c,190+580*.63,606,580*.24,22,11,'#ffd471');
    for(let i=0;i<=pulses(this.hits);i++) {
      const x=190+580*(i*beat/this.period);
      circle(c,x,617,i===pulses(this.hits)?13:8,i*beat<=this.elapsed?'#7cf5de':'#fff6d6');
    }
    glint(c,190+580*progress,617,26,this.perfect?'#643525':'#cefffa');
    this.effects(c);
  }
}
