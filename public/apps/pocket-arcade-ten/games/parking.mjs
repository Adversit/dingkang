import {Puzzle, COLORS, copy} from './puzzle.mjs';
import {rect,circle,txt} from '../core.mjs';

export const PARKING_LEVELS=[
 [{x:0,y:2,len:2,h:true},{x:2,y:1,len:2,h:false},{x:4,y:0,len:3,h:false},{x:0,y:4,len:2,h:true},{x:3,y:5,len:3,h:true}],
 [{x:0,y:2,len:2,h:true},{x:2,y:0,len:3,h:false},{x:3,y:1,len:2,h:true},{x:4,y:2,len:2,h:false},{x:0,y:4,len:3,h:true},{x:5,y:3,len:3,h:false}],
 [{x:0,y:2,len:2,h:true},{x:2,y:1,len:3,h:false},{x:3,y:0,len:3,h:false},{x:4,y:2,len:3,h:false},{x:0,y:4,len:2,h:true},{x:0,y:5,len:2,h:true},{x:5,y:0,len:2,h:false}]
];
export const gateOpen = cars => cars.every(car => car.bay===undefined || car.x===car.bay);

export function slide(cars,id,delta) {
  if(!Number.isInteger(delta)||!delta||!cars[id]) return null;
  const out=copy(cars), car=out[id], axis=car.h?'x':'y';
  for(let k=0;k<Math.abs(delta);k++) {
    car[axis]+=Math.sign(delta);
    if(car[axis]<0 || car[axis]+car.len>6) return null;
    if(id===0 && car.x===4 && !gateOpen(out)) return null;
    for(const b of out) {
      if(car===b) continue;
      if(car.x<b.x+(b.h?b.len:1) && b.x<car.x+(car.h?car.len:1) &&
         car.y<b.y+(b.h?1:b.len) && b.y<car.y+(car.h?1:car.len)) return null;
    }
  }
  return out;
}

export function parkingHint(cars) {
  // Car axes and lengths are fixed. A single digit per car uniquely identifies its position.
  const key = row => row.map(c => c.h ? c.x : c.y).join('');
  const queue = [[cars, null]], seen = new Set([key(cars)]);
  for(let q=0;q<queue.length;q++) {
    const [state,first] = queue[q];
    if (state[0].x === 4) return first;
    for (let id=0;id<state.length;id++) for (const delta of [-1,1]) {
      const next = slide(state,id,delta);
      if (!next) continue;
      const position = key(next);
      if (seen.has(position)) continue;
      seen.add(position);
      queue.push([next,first || {id,delta}]);
    }
  }
  return null;
}

export function parkingLevel(level) {
  const cars=copy(PARKING_LEVELS[level%3]);
  if(level===3) {
    cars[1].y=3;
    cars[2].y=1;
    cars[3].x=4;
    cars[3].bay=0;
    cars[4].x=2;
  }
  if(level===4) {
    cars[2].bay=0;
    cars[4].x=1;
    cars[5].y=2;
  }
  if(level===5) {
    cars[1].y=0;
    cars[3].y=1;
    cars[4].x=3;
    cars[5].x=2;
    cars[4].bay=cars[5].bay=0;
    cars[6].y=3;
  }
  return cars;
}

export class Parking extends Puzzle {
  constructor(ui) {
    super(ui);
    this.load();
    this.refresh();
  }
  par() { return 16+this.stage*4; }
  load() {
    this.completed=this.usedHint=false;
    this.cars=parkingLevel(this.stage);
    this.moves=0;
    this.history=[];
    this.selected=this.stage===0?1:0;
    this.hint=-1;
    this.start=null;
  }
  restore(cars) { this.cars=cars; this.start=null; }
  refresh() {
    const car=this.cars[this.selected];
    const pending=this.cars.flatMap((c,i)=>c.bay!==undefined && c.x!==c.bay?[i+1]:[]);
    this.hud([['街区',`${this.stage+1} / 6`],['移动',this.moves],['目标',pending.length?pending.join('、')+' 号入位':'红车向右出场']]);
    this.spots=[];
    if(car) {
      for(const sign of [-1,1]) {
        for(let d=sign;slide(this.cars,this.selected,d);d+=sign) {
          const shift=d>0?d+car.len-1:d;
          this.spots.push({x:car.x+(car.h?shift:0),y:car.y+(car.h?0:shift),d});
        }
      }
    }
    this.controls([
      {id:'negative',icon:car?.h?'←':'↑',label:car?.h?'向左一格':'向上一格',disabled:!this.spots.some(p=>p.d<0)},
      {id:'positive',icon:car?.h?'→':'↓',label:car?.h?'向右一格':'向下一格',disabled:!this.spots.some(p=>p.d>0)},
      {id:'undo',icon:'↶',label:'撤销',disabled:!this.history.length},
      {id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}
    ]);
  }
  showHint() {
    const hint=parkingHint(this.cars);
    if(!hint) return this.toast('请撤销一步后再试');
    this.selected=this.hint=hint.id;
    this.hintDelta=hint.delta;
    this.toast('点金色箭头移动 '+(hint.id+1)+' 号车');
    this.refresh();
  }
  applyHint() { this.move(this.hintDelta); }
  move(d) {
    const next=slide(this.cars,this.selected,d);
    if(!next) return;
    const opened=!gateOpen(this.cars)&&gateOpen(next);
    this.history.push(this.cars);
    this.cars=next;
    this.moves++;
    this.hint=-1;
    this.sfx(opened?'upgrade':'place');
    this.refresh();
    if(opened) this.toast('车位已对齐，红车可以出场了');
    if(this.cars[0].x===4) this.next();
  }
  action(id) {
    if(this.done || this.frozen || this.completed) return;
    this.start=null;
    if(id==='negative') this.move(-1);
    else if(id==='positive') this.move(1);
    else super.action(id);
  }
  onPointer(type,x,y) {
    if(type==='cancel') {
      super.onPointer('up',x,y);
      this.start=null;
      return;
    }
    if(this.frozen||this.done||this.completed) return;
    super.onPointer(type,x,y);
    if(type==='down') {
      const gx=Math.floor((x-270)/70),gy=Math.floor((y-112)/70);
      const spot=this.spots.find(p=>p.x===gx && p.y===gy);
      if(spot) {
        super.onPointer('up',x,y);
        return this.move(spot.d);
      }
      const i=this.cars.findIndex(a=>gx>=a.x&&gx<a.x+(a.h?a.len:1)&&gy>=a.y&&gy<a.y+(a.h?1:a.len));
      if(i<0) return;
      this.selected=i;
      this.hint=-1;
      this.start={x,y,d:0};
      this.refresh();
      if(!this.spots.length) this.toast(i===0&&!gateOpen(this.cars)?'先让指定车停进金色车位':'先移开挡路的车辆');
    } else if(this.start) {
      const car=this.cars[this.selected];
      const delta=Math.round((car.h?x-this.start.x:y-this.start.y)/70);
      const far=this.spots.filter(p=>p.d*delta>0 && Math.abs(p.d)<=Math.abs(delta)).at(-1);
      this.start.d=far?.d??0;
      if(type==='up') {
        this.start=null;
        if(far) this.move(far.d);
      }
    }
  }

  draw(c) {
    this.backdrop(c);
    rect(c,256,98,448,448,24,'#0d1e2c','#72949d');
    for(let y=0;y<6;y++) for(let x=0;x<6;x++) {
      rect(c,272+x*70,114+y*70,66,66,9,y===2?'#28504e':(x+y)%2?'#1e3641':'#243e4c');
    }
    const open=gateOpen(this.cars);
    rect(c,695,256,94,63,12,open?'#286348':'#6b4326',open?'#8de9b4':'#ffda76');
    txt(c,open?'出口':'锁定',742,287,30,'#fff6de');
    this.cars.forEach((a,i)=>{
      if(a.bay===undefined || a.x===a.bay) return;
      const x=270+a.bay*70,y=112+a.y*70;
      rect(c,x+3,y+3,a.len*70-6,64,10,'#765632','#ffe393');
      for(let j=0;j<a.len;j++)txt(c,i+1,x+35+j*70,y+35,30,'#ffe596');
    });
    const car=this.cars[this.selected];
    for(const p of this.spots) {
      const x=305+p.x*70,y=147+p.y*70;
      const lit=this.hint===this.selected&&this.hintDelta===p.d;
      circle(c,x,y,26,lit?'#ffcd44':'#a1eeee');
      txt(c,car.h?(p.d>0?'→':'←'):(p.d>0?'↓':'↑'),x,y,37,'#193740');
    }
    this.cars.forEach((a,i)=>{
      const selected=i===this.selected;
      const d=selected && this.start?this.start.d:0;
      const x=305+70*(a.x+(a.h?d+(a.len-1)/2:0));
      const y=147+70*(a.y+(a.h?0:d+(a.len-1)/2));
      const r=a.len*35-6;
      c.save();
      c.translate(x,y);
      if(!a.h)c.rotate(Math.PI/2);
      for(const u of [-1,1])for(const v of [-1,1])rect(c,u*(r-23)-11,v*27-6,22,12,4,'#0b1624');
      rect(c,-r,-28,r*2,56,14,i===0?'#ff655d':COLORS[i%5],a.bay!==undefined?'#ffce4e':'#ffffff80');
      rect(c,-r+17,-22,r*2-34,44,10,'#173043');
      for(const v of [-1,1])rect(c,r-10,v*17-5,7,10,3,'#fff7c8');
      if(selected)rect(c,-r-4,-32,r*2+8,64,16,'#ffffff0b','#fffcd7');
      if(!a.h)c.rotate(-Math.PI/2);
      txt(c,a.x===a.bay?'✓ '+(i+1):i+1,0,0,32,a.bay!==undefined?'#ffda77':'#ffffff');
      c.restore();
    });
    this.effects(c);
  }
}
