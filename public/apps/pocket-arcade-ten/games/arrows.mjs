import {Puzzle, COLORS, copy, random} from './puzzle.mjs';
import {rect,circle,txt,line,reducedMotion} from '../core.mjs';

const DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1]];

// The nearest occupied cell on this ray either joins the convoy or stops it.
function nearest(board, id, sign) {
  const a=board[id], [dx,dy]=DIRECTIONS[a.dir];
  let best=Infinity, found=-1;
  board.forEach((b,i)=>{
    if(b.removed || (dx ? a.y!==b.y : a.x!==b.x))return;
    const distance=((b.x-a.x)*dx+(b.y-a.y)*dy)*sign;
    if(distance>0 && distance<best) {best=distance;found=i}
  });
  return found;
}

export function arrowClear(board,id) {
  return Boolean(board[id] && !board[id].removed && nearest(board,id,1)<0);
}

export function convoy(board,id) {
  if(!arrowClear(board,id))return [];
  const group=[id];
  let next=nearest(board,id,-1);
  while(next>=0 && board[next].dir===board[id].dir) {
    group.push(next);
    next=nearest(board,next,-1);
  }
  return group;
}

function longest(board) {
  let best=[];
  for(let i=0;i<board.length;i++) {
    const group=convoy(board,i);
    if(group.length>best.length)best=group;
  }
  return best;
}

export function arrowLevel(level) {
  const n=Math.min(6,4+level), r=random(902+level*93);
  const board=Array.from({length:n*n},(_,i)=>({x:i%n,y:Math.floor(i/n),dir:0,removed:false}));
  const pending=new Set(board.map((_,i)=>i));
  while(pending.size) {
    const options=[];
    for(const i of pending)for(let dir=0;dir<4;dir++) {
      board[i].dir=dir;
      if(arrowClear(board,i))options.push([i,dir]);
    }
    const [i,dir]=options[Math.floor(r()*options.length)];
    board[i].dir=dir;
    board[i].removed=true;
    pending.delete(i);
  }
  board.forEach(a=>a.removed=false);
  return board;
}

export class Arrows extends Puzzle {
  constructor(ui){super(ui);this.load();this.refresh()}
  load() {
    this.completed=this.usedHint=false;
    this.board=arrowLevel(this.stage);
    this.moves=0;
    this.history=[];
    this.hint=this.blocker=this.cursor=-1;
    this.flying=[];
    const plan=copy(this.board);
    this.opening=longest(plan);
    this.target=0;
    for(let group=this.opening;group.length;group=longest(plan)) {
      for(const id of group)plan[id].removed=true;
      this.target++;
    }
  }
  par(){return this.target}
  restore(board) {
    this.board=board;
    this.blocker=-1;
    this.flying=[];
    this.particles=[];
  }
  refresh() {
    this.hud([['关卡',`${this.stage+1} / 6`],['已出逃',`${this.board.filter(a=>a.removed).length} / ${this.board.length}`],['步数',this.moves+' / '+this.target]]);
    this.controls([{id:'undo',icon:'↶',label:'撤销一步',disabled:!this.history.length},
      {id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}]);
  }
  applyHint() {
    const l=this.layout(),a=this.board[this.hint];
    this.tap(l.x+(a.x+.5)*l.size,l.y+(a.y+.5)*l.size);
  }
  showHint() {
    const group=longest(this.board);
    this.blocker=-1;
    this.hint=group[0]??-1;
    if(group.length)this.toast('点金框箭头，这一步能带走 '+group.length+' 枚');
  }
 navigate(key) {
  const l=this.layout();
  if (key === 'Enter' || key === ' ') {
    if(this.cursor>=0) {
      const cell=this.board[this.cursor];
      this.tap(l.x+(cell.x+.5)*l.size,l.y+(cell.y+.5)*l.size);
    }
    return;
  }
  const dir={ArrowRight:0,ArrowLeft:1,ArrowDown:2,ArrowUp:3}[key];
  if(dir===undefined)return;
  if(this.cursor<0){this.cursor=this.board.findIndex(a=>!a.removed);return}
  const {x,y}=this.board[this.cursor], [dx,dy]=DIRECTIONS[dir];
  this.cursor=((y+dy+l.n)%l.n)*l.n+(x+dx+l.n)%l.n;
 }

  layout() {
    const n=Math.min(6,4+this.stage),size=[98,82,72][n-4];
    return {n,size,x:480-n*size/2,y:320-n*size/2};
  }
  onPointer(type,x,y) {
    if(this.done||this.frozen||this.completed)return;
    super.onPointer(type==='cancel'?'up':type,x,y);
    if(type!=='down')return;
    const l=this.layout(),gx=Math.floor((x-l.x)/l.size),gy=Math.floor((y-l.y)/l.size);
    if(gx<0||gy<0||gx>=l.n||gy>=l.n)return;
    const id=gy*l.n+gx;
    if(this.board[id].removed)return;
    this.moves++;
    this.hint=-1;
    this.blocker=nearest(this.board,id,1);
    if(this.blocker!==-1) {
      this.sfx('place');
      this.toast('红框挡住了出口，先为它让路');
      this.refresh();
      return;
    }
    const group=convoy(this.board,id);
    this.history.push(copy(this.board));
    for(const i of group) {
      const a=this.board[i];
      a.removed=true;
      const px=l.x+(a.x+.5)*l.size,py=l.y+(a.y+.5)*l.size;
      if(!reducedMotion())this.flying.push({...a,px,py,life:.5});
      this.emit(px,py,COLORS[a.dir],6);
    }
    this.sfx(group.length>1?'upgrade':'collect');
    if(group.length>1)this.toast('顺风同行，一步送走 '+group.length+' 枚');
    this.refresh();
    if(this.board.every(a=>a.removed))this.next();
  }
  update(dt) {
    super.update(dt);
    for(const a of this.flying) {
      a.px+=DIRECTIONS[a.dir][0]*950*dt;
      a.py+=DIRECTIONS[a.dir][1]*950*dt;
      a.life-=dt;
    }
    this.flying=this.flying.filter(a=>a.life>0);
  }
  tile(c,a,x,y,size) {
    const color=COLORS[a.dir];
    c.save();
    c.translate(x,y);
    c.scale(size/72,size/72);
    rect(c,-30,-26,60,60,15,'#080e23');
    rect(c,-30,-30,60,60,15,'#162941',color);
    c.rotate([0,Math.PI,Math.PI/2,-Math.PI/2][a.dir]);
    c.beginPath();
    c.moveTo(24,0);c.lineTo(-20,-20);c.lineTo(-11,0);c.lineTo(-20,20);c.closePath();
    c.fillStyle=color;c.fill();
    c.beginPath();
    c.moveTo(24,0);c.lineTo(-20,-20);c.lineTo(-11,0);c.closePath();
    c.fillStyle='#ffffff88';c.fill();
    line(c,[{x:-11,y:0},{x:14,y:0}],'#223955',2);
    c.restore();
  }
  draw(c) {
    this.backdrop(c);
    const l=this.layout(),r=l.size/2-2;
    const guide=this.hint>=0?this.hint:!this.moves&&this.stage===0?this.opening[0]:-1;
    this.board.forEach((a,i)=>{
      const x=l.x+(a.x+.5)*l.size,y=l.y+(a.y+.5)*l.size;
      if(a.removed)circle(c,x,y,4,'#6f9aa9');
      else this.tile(c,a,x,y,l.size);
      if(this.cursor===i)rect(c,x-r,y-r,r*2,r*2,15,'#ffffff26','#fff');
      if(i===guide||i===this.blocker) {
        const ink=i===guide?'#ffe282':'#ff776b';
        rect(c,x-r,y-r,r*2,r*2,15,ink+'36',ink);
        rect(c,x-r+3,y-r+3,r*2-6,r*2-6,14,'transparent',ink);
      }
    });
    if(guide>=0&&this.stage===0)txt(c,'点金框，带走同向队伍',480,98,24,'#ffe282');
    for(const a of this.flying) {
      c.globalAlpha=Math.min(1,a.life*3);
      this.tile(c,a,a.px,a.py,l.size);
    }
    c.globalAlpha=1;
    this.effects(c);
  }
}
