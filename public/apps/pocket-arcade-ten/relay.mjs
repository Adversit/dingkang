import {chartNames} from './art.mjs';
import {Conquest} from './games/conquest.mjs';
import {Night} from './games/night.mjs';
import {Archery} from './games/archery.mjs';

export const chapters = [
  {id:'conquest',name:'数字群岛',seconds:20,hint:'点选或连划三座岛，凑出目标数。'},
  {id:'night',name:'追星海湾',seconds:45,hint:'一笔连星，松手出发。也可按 1 到 4 连星。'},
  {id:'archery',name:'林间风铃',seconds:25,hint:'点亮着的铃，光标进金区再点有和声。'},
];
export {chartNames} from './art.mjs';

// Each table has at least two solutions. Its position and sum change on a new run.
export function chartFor(seed) {
  const offset=seed%6;
  const shift=Math.floor(seed/6)%3;
  const values=[1,4,6,2,5,3].map(v=>v+shift);
  return {target:10+shift*3,values:values.slice(offset).concat(values.slice(0,offset))};
}

export function chartOrder(numbers) {
  const increasing=[...numbers].sort((a,b)=>a-b);
  return numbers.map(value=>increasing.indexOf(value));
}

export function relayRecord(saved) {
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  return {
    attempts:count(saved?.attempts),clears:count(saved?.clears),best:count(saved?.best),
    fastest:Number.isFinite(saved?.fastest)&&saved.fastest>0?saved.fastest:null,
  };
}

export class Relay {
  constructor({practice,seed=Math.floor(Math.random()*18),sound,toast,cue}={}) {
    this.index=practice?chapters.findIndex(c=>c.id===practice):0;
    if (this.index<0) throw Error('没有这个练习章节');
    this.practice=Boolean(practice);
    this.chart=chartFor(seed);
    this.sound=sound;
    this.cue=cue;
    this.toast=toast;
    this.completedScore=0;
    this.elapsed=0;
    this.order=[0,1,2];
    this.phrase=[];
    this.start();
  }

  get chapter() {return chapters[this.index];}
  get score() {return this.completedScore+(this.state==='play'||this.state==='lost'?this.game.score:0);}

  start() {
    this.state='play';
    this.started=false;
    this.left=this.chapter.seconds;
    this.message='';
    const ui={sound:this.sound,toast:this.toast,finish:result=>this.finish(result)};
    if (this.index===0) this.game=new Conquest({...ui,chart:this.chart});
    if (this.index===1) this.game=new Night({...ui,order:this.order});
    if (this.index===2) this.game=new Archery({...ui,phrase:this.phrase,cue:this.cue});
  }

  tick(dt) {
    if (this.state!=='play') return;
    this.started ||= this.index===0 ? this.game.path.length>1||this.game.trace.length>1 : this.game.started;
    if (!this.started) {
      this.game.update(dt);
      return;
    }
    const step=Math.min(dt,this.left);
    this.left=Math.max(0,this.left-step);
    this.elapsed+=step;
    this.game.update(step);
    if (this.state==='play'&&this.left===0) this.game.finish(false,'时间到了，重新挑战这一章。');
  }

  finish({win,score,text}) {
    if (this.state!=='play') return;
    this.message=text;
    if (!win) {
      this.state='lost';
      return;
    }
    this.completedScore+=score;
    if (this.index===0) {
      this.order=chartOrder(this.game.path.slice(1).map(n=>n.count));
      this.message+=' 星图顺序为 '+this.order.map(i=>chartNames[i]).join('、')+'。';
    }
    if (this.index===1) {
      this.phrase=this.game.phrase.slice();
      this.message='12 颗星已编成一段铃谱。';
    }
    this.state=this.practice||this.index===2?'won':'next';
  }

  advance() {
    if (this.state!=='next') return;
    this.index++;
    this.start();
  }

  retry() {
    if (this.state==='lost') this.start();
  }

  settle(saved) {
    if (this.practice||this.state!=='won') return saved;
    const record=relayRecord(saved);
    record.clears++;
    record.best=Math.max(record.best,this.completedScore);
    record.fastest=Math.min(record.fastest??Infinity,Math.max(.1,Math.round(this.elapsed*10)/10));
    this.state='recorded';
    return record;
  }
}
