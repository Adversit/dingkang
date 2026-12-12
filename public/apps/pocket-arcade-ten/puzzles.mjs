import {terrain} from './terrain.mjs';
import {BaseGame,rect,circle,txt,line} from './core.mjs';
const COLORS=['#64d6bf','#ffbd66','#bb9af7','#f17e99','#69b9ef'];
const copy = values => values.map(value => Array.isArray(value) ? value.slice() : {...value});
function random(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
export function waterLevel(level){const n=4+(level>=2?1:0),t=Array.from({length:n},(_,i)=>[i,i,i,i]).concat([[],[]]),r=random(412+level*51);for(let k=0;k<90+level*35;k++){const pairs=[];for(let a=0;a<t.length;a++){const v=t[a].at(-1);if(v===undefined||(t[a].length>1&&t[a].at(-2)!==v))continue;for(let b=0;b<t.length;b++)if(a!==b&&t[b].length<4&&t[b].at(-1)!==v)pairs.push([a,b]);}if(!pairs.length)break;const [a,b]=pairs[Math.floor(r()*pairs.length)];t[b].push(t[a].pop())}return t}
export const waterSolved=t=>t.every(a=>a.length===0||a.length===4&&a.every(v=>v===a[0]));
export function canPour(tubes, from, to) {
 const source=tubes[from], target=tubes[to];
 return from!==to && Boolean(source?.length && target && target.length<4 &&
   (!target.length || source.at(-1)===target.at(-1)));
}
export function pour(t,a,b){if(!canPour(t,a,b))return null;const color=t[a].at(-1);const out=copy(t);let count=0;while(out[a].length&&out[a].at(-1)===color&&out[b].length<4){out[b].push(out[a].pop());count++}return count?out:null}
// States differing only by tube order have the same solutions. Keep the real
// indices on the queue, so the proposed move always matches the player's board.
export function waterHint(tubes) {
  const key = board => board.map(t => t.join('')).sort().join('|');
  const queue = [{board: tubes, first: null}];
  const seen = new Set([key(tubes)]);
  for (let q = 0; q < queue.length; ++q) {
    const {board, first} = queue[q];
    if (waterSolved(board)) return first;
    for (let a = 0; a < board.length; a++) {
      if (board[a].length === 4 && board[a].every(v => v === board[a][0])) continue;
      for (let b = 0; b < board.length; b++) {
        const next = pour(board, a, b);
        if (!next) continue;
        const state = key(next);
        if (seen.has(state)) continue;
        seen.add(state);
        queue.push({board: next, first: first || {from: a, to: b}});
      }
    }
  }
  return null;
}

class Puzzle extends BaseGame{
 constructor(ui){super(ui);this.stage=ui.startStage ?? 0;this.moves=0;this.totalMoves=0;this.history=[];this.selected=-1;this.hint=-1;this.lastMove=0;this.usedHint=false;this.scored=new Set();this.records={};try{const rows=JSON.parse(localStorage.getItem('pocket-puzzle-'+this.constructor.name)||'{}');for(let i=0;i<6;i++){const r=rows?.[i];if(r&&Number.isInteger(r.moves)&&r.moves>0&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=3)this.records[i]=r}}catch{}}
 hud(items) { super.hud(this.ui.relay ? items.slice(1) : items); }
 controls(items) {
  if (this.ui.relay) return super.controls(items.map(item=>item.id==='hint'?{id:'hint',icon:'✧',label:'提示'}:item));
  super.controls([...items,
    {id:'assist', icon:'✦', label:'帮我走一步', sub:'本关最高两星'},
    {id:'levels', icon:'▦', label:'关卡册', sub:'选择或重试关卡'}
  ]);
 }
 tap(x,y) {
  this.onPointer('down',x,y);
  this.onPointer('up',x,y);
 }
 assist() {
  this.showHint();
  if (this.hint < 0) return;
  this.usedHint = true;
  this.applyHint();
  this.toast('已帮你走一步，随时可以撤销');
 }

 pickLevel(){this.choices('六封解谜邀请','三星：步数不超过目标且未使用提示；二星：不超过目标的 1.5 倍。',Array.from({length:6},(_,i)=>({label:`第 ${i+1} 关`,desc:this.records[i]?`${'★'.repeat(this.records[i].stars)} · 最佳 ${this.records[i].moves} 步`:'尚未完成',icon:String(i+1)})).concat([{label:this.completed?'继续下一关':'留在当前关',desc:this.completed?'前往下一关':'保留这一关的进度',icon:'↩'}]),i=>{if(i<6){this.stage=i;this.load();this.refresh()}else if(this.completed){this.stage++;this.load();this.refresh()}})}
 par(){return this.constructor.name==='Arrows'?this.board.length:this.constructor.name==='Parking'?16+this.stage*4:35+this.stage*5}
 next(){if(this.ui.relay){this.completed=true;return}const par=this.par(),stars=this.moves<=par&&!this.usedHint?3:this.moves<=par*1.5?2:1,old=this.records[this.stage];this.records[this.stage]={moves:Math.min(old?.moves??Infinity,this.moves),stars:Math.max(old?.stars||0,stars)};try{localStorage.setItem('pocket-puzzle-'+this.constructor.name,JSON.stringify(this.records))}catch{this.toast('关卡记录暂时无法保存，本局仍可继续')}if(!this.scored.has(this.stage)){this.score+=Math.max(200,1200-this.moves*12);this.totalMoves+=this.moves;this.scored.add(this.stage)}this.emit(480,270,'#f6d38b',80,230);const count=Object.keys(this.records).length;if(this.stage===5){this.finish(true,`本关 ${this.moves} 步 · ${'★'.repeat(stars)} · 关卡册已完成 ${count} / 6 关`);return}this.completed=true;this.choices('这一关，解开了',`${this.moves} 步 · ${'★'.repeat(stars)} · 三星目标 ${par} 步以内且不用提示`,[{label:'继续下一关',desc:`第 ${this.stage+2} / 6 关`,icon:'✦'},{label:'打开关卡册',desc:`已完成 ${count} / 6 关`,icon:'▦'}],i=>{if(i===1)this.pickLevel();else{this.stage++;this.load();this.refresh()}})}
 update(dt){this.tick(dt)}
 backdrop(c) {
  terrain(this,c,this instanceof Arrows?'tiles':this instanceof Parking?'garage':'bottles');
  if (this.ui.relay) return;
  for(let i=0;i<6;i++) {
    const x=370+i*44;
    circle(c,x,54,13,i===this.stage?'#ffd887':this.records[i]?'#85d7b3':'#152937','#96baad66');
    txt(c,i+1,x,55,18,i===this.stage||this.records[i]?'#133335':'#b4dbd6');
  }
  txt(c,`三星目标 · ${this.par()} 步内独立过关`,480,582,23,'#b8d2d2');
 }
 action(id){if(this.done||this.frozen)return;if(id==='levels'){this.pickLevel();return}if(id==='assist'){this.assist();return}if(id==='undo'&&this.history.length){this.restore(this.history.pop());this.moves=Math.max(0,this.moves-1);this.selected=-1;this.hint=-1;this.refresh();this.sfx('place')}if(id==='hint'){this.showHint();if(this.hint>=0)this.usedHint=true}}
}
export class WaterSort extends Puzzle{
 constructor(ui){
  super(ui);
  if(typeof Image!=='undefined'){this.targetMark=new Image();this.targetMark.src='./assets/feedback/target.png';}
  this.load();this.refresh();
 }
 destinations(){
  if(this.selected!==this.lastSource || this.tubes!==this.lastBoard){
   this.lastSource=this.selected;this.lastBoard=this.tubes;
   this.targets=this.tubes.map((_,i)=>canPour(this.tubes,this.selected,i));
  }
  return this.targets;
 }
 load(){this.completed=false;this.usedHint=false;this.tubes=waterLevel(this.stage);this.moves=0;this.history=[];this.selected=-1;this.hint=-1;this.pourTrail=null}
 restore(state){this.tubes=state}
 positions(){const first=this.tubes.length===6?3:4;return this.tubes.map((_,i)=>{const row=i<first?0:1,count=row?this.tubes.length-first:first,index=row?i-first:i;return{x:480+(index-(count-1)/2)*160,y:row?365:165}})}
 refresh(){this.hud([['关卡',`${this.stage+1} / 6`],['倒水',this.moves],['已归色',`${this.tubes.filter(a=>a.length===4&&a.every(v=>v===a[0])).length} / ${this.tubes.length-2}`]]);this.controls([{id:'undo',icon:'↶',label:'撤销一步',disabled:!this.history.length},{id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}])}
 showHint() {
  const move = waterHint(this.tubes);
  this.hint = move?.to ?? -1;
  if (!move) return this.toast('当前局面无解，请撤销一步再试');
  this.selected = move.from;
  this.toast(`从 ${move.from+1} 号瓶倒向 ${move.to+1} 号瓶`);
 }
 applyHint() {
  const target = this.positions()[this.hint];
  this.tap(target.x, target.y);
 }
 onPointer(type,x,y){super.onPointer(type,x,y);if(type!=='down'||this.done||this.frozen)return;const i=this.positions().findIndex(p=>Math.abs(x-p.x)<69&&y>p.y-28&&y<p.y+132);if(i<0)return;if(this.selected<0){if(this.tubes[i].length)this.selected=i;return}if(i===this.selected){this.selected=-1;return}const next=pour(this.tubes,this.selected,i);if(next){this.history.push(copy(this.tubes));this.tubes=next;this.moves++;this.pourTrail={from:this.positions()[this.selected],to:this.positions()[i],life:.6};this.selected=-1;this.hint=-1;this.sfx('collect');this.emit(x,y,'#a9f5d4',14);this.refresh();if(waterSolved(this.tubes))this.next()}else{this.selected=this.tubes[i].length?i:-1;this.toast('只可倒入空瓶或同色瓶，瓶内最多四层');this.sfx('place')}}
 update(dt){super.update(dt);if(this.pourTrail)this.pourTrail.life-=dt}
 draw(c){const targets=this.destinations();this.backdrop(c);this.positions().forEach((p,i)=>{const a=this.tubes[i],raised=i===this.selected?-16:0,y=p.y+raised;rect(c,p.x-53,y-11,106,144,24,'#ffffff09',i===this.selected?'#ffe0a0':i===this.hint?'#9ef5d6':'#789aab77');c.save();c.beginPath();c.roundRect(p.x-44,y+7,88,117,17);c.clip();a.forEach((v,j)=>{const g=c.createLinearGradient(p.x-44,0,p.x+44,0);g.addColorStop(0,COLORS[v]);g.addColorStop(.65,COLORS[v]);g.addColorStop(1,COLORS[v]+'99');rect(c,p.x-44,y+124-(j+1)*29.25,88,30,1,g);line(c,[{x:p.x-40,y:y+125-(j+1)*29.25},{x:p.x+40,y:y+125-(j+1)*29.25}],'#ffffff44',1);txt(c,['●','◆','✦','▲','■'][v],p.x,y+109-j*29.25,17,'#102334')});c.restore();rect(c,p.x-36,y+10,7,108,3,'#ffffff20');rect(c,p.x-53,y-16,106,11,5,'#7d9bad99','#d3e9ed99');txt(c,String(i+1).padStart(2,'0'),p.x,y+153,22,'#effae9');
   if(targets[i]){
    rect(c,p.x-57,y-18,114,156,23,'#00000000','#a1f5dc');
    if(this.targetMark?.naturalWidth)c.drawImage(this.targetMark,p.x+25,y-28,26,26);
    else txt(c,'✓',p.x+38,y-14,22,'#a1f5dc');
   }
  });if(this.pourTrail?.life>0){const t=this.pourTrail;line(c,[{x:t.from.x,y:t.from.y-35},{x:(t.from.x+t.to.x)/2,y:112},{x:t.to.x,y:t.to.y-25}],'#e4d8a899',3,[6,6])}this.effects(c)}
}
export const PARKING_LEVELS=[
 [{x:0,y:2,len:2,h:true},{x:2,y:1,len:2,h:false},{x:4,y:0,len:3,h:false},{x:0,y:4,len:2,h:true},{x:3,y:5,len:3,h:true}],
 [{x:0,y:2,len:2,h:true},{x:2,y:0,len:3,h:false},{x:3,y:1,len:2,h:true},{x:4,y:2,len:2,h:false},{x:0,y:4,len:3,h:true},{x:5,y:3,len:3,h:false}],
 [{x:0,y:2,len:2,h:true},{x:2,y:1,len:3,h:false},{x:3,y:0,len:3,h:false},{x:4,y:2,len:3,h:false},{x:0,y:4,len:2,h:true},{x:0,y:5,len:2,h:true},{x:5,y:0,len:2,h:false}]
];
export function slide(cars,id,delta){if(!Number.isInteger(delta)||!delta||!cars[id])return null;const out=copy(cars),car=out[id],axis=car.h?'x':'y',step=Math.sign(delta);for(let k=0;k<Math.abs(delta);k++){car[axis]+=step;if(car.x<0||car.y<0||car.x+(car.h?car.len:1)>6||car.y+(car.h?1:car.len)>6)return null;for(let i=0;i<out.length;i++)if(i!==id){const b=out[i];if(car.x<b.x+(b.h?b.len:1)&&car.x+(car.h?car.len:1)>b.x&&car.y<b.y+(b.h?1:b.len)&&car.y+(car.h?1:car.len)>b.y)return null}}return out}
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
export function parkingLevel(level){let cars=copy(PARKING_LEVELS[level%3]);if(level<3)return cars;const r=random(733+level*101);for(let k=0;k<40+level*6;k++){const choices=[];for(let i=1;i<cars.length;i++)for(const d of [-1,1]){const n=slide(cars,i,d);if(n)choices.push(n)}if(choices.length)cars=choices[Math.floor(r()*choices.length)]}return cars}
export class Parking extends Puzzle{
 constructor(ui){super(ui);this.load();this.refresh()}
 load(){this.completed=false;this.usedHint=false;this.cars=parkingLevel(this.stage);this.moves=0;this.history=[];this.selected=0;this.hint=-1}
 restore(s){this.cars=s}
 refresh(){const car=this.cars[this.selected];this.hud([['街区',`${this.stage+1} / 6`],['移动',this.moves],['目标','红车驶向右侧']]);this.controls([{id:'negative',icon:car?.h?'←':'↑',label:car?.h?'向左一格':'向上一格',disabled:!car||!slide(this.cars,this.selected,-1)},{id:'positive',icon:car?.h?'→':'↓',label:car?.h?'向右一格':'向下一格',disabled:!car||!slide(this.cars,this.selected,1)},{id:'undo',icon:'↶',label:'撤销',disabled:!this.history.length},{id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}])}
 showHint(){const h=parkingHint(this.cars);if(h){this.selected=h.id;this.hint=h.id;this.hintDelta=h.delta;this.toast(`移动 ${h.id===0?'红色':h.id+1+' 号'}车，${this.cars[h.id].h?(h.delta>0?'向右':'向左'):(h.delta>0?'向下':'向上')}一格`);this.refresh()}else this.toast('再试着把红车移向出口')}
 applyHint() { this.move(this.hintDelta); }
 move(d){const next=slide(this.cars,this.selected,d);if(!next)return;this.history.push(copy(this.cars));this.cars=next;this.moves++;this.hint=-1;this.sfx('place');this.refresh();if(this.cars[0].x===4)this.next()}
 action(id){if(this.done||this.frozen)return;if(id==='negative')this.move(-1);else if(id==='positive')this.move(1);else super.action(id)}
 onPointer(type,x,y){super.onPointer(type,x,y);if(this.done||this.frozen)return;if(type==='down'){const gx=(x-270)/70,gy=(y-112)/70;const i=this.cars.findIndex(a=>gx>=a.x&&gx<a.x+(a.h?a.len:1)&&gy>=a.y&&gy<a.y+(a.h?1:a.len));if(i>=0){this.selected=i;this.start={x,y};this.refresh()}}else if(type==='up'&&this.start){const car=this.cars[this.selected],d=Math.round((car.h?x-this.start.x:y-this.start.y)/70);if(d)this.move(d);this.start=null}}
 draw(c){this.backdrop(c);rect(c,256,98,448,448,24,'#071820','#547881');for(let y=0;y<6;y++)for(let x=0;x<6;x++)rect(c,272+x*70,114+y*70,66,66,9,(x+y)%2?'#1b303b':'#203742');rect(c,695,256,94,63,12,'#294c46','#70c6a3');txt(c,'出口',741,287,19,'#b7f4d5');line(c,[{x:713,y:330},{x:756,y:330},{x:749,y:323},{x:756,y:330},{x:749,y:337}],'#70c6a3',3);this.cars.forEach((a,i)=>{const x=275+a.x*70,y=117+a.y*70,w=(a.h?a.len:1)*70-10,h=(a.h?1:a.len)*70-10,color=i===0?'#ef7383':COLORS[i%5];c.shadowColor='#00000066';c.shadowBlur=10;c.shadowOffsetY=5;rect(c,x,y,w,h,13,color,i===this.selected?'#fff3c9':'#ffffff33');c.shadowBlur=0;c.shadowOffsetY=0;rect(c,x+8,y+8,a.h?w-32:w-16,a.h?h-16:h-32,8,'#152b4755');line(c,a.h?[{x:x+8,y:y+9},{x:x+w-14,y:y+9}]:[{x:x+9,y:y+8},{x:x+9,y:y+h-14}],'#ffffff77',3);txt(c,String(i+1),x+w/2,y+h/2,28,'#fff7e3');if(i===this.selected)rect(c,x-3,y-3,w+6,h+6,16,'#ffffff00','#ffe3a9')});this.effects(c)}
}
const DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1]];
export function arrowClear(board,id){const a=board[id];if(!a||a.removed)return false;const [dx,dy]=DIRECTIONS[a.dir];return !board.some((b,j)=>j!==id&&!b.removed&&((dx&&b.y===a.y&&(b.x-a.x)*dx>0)||(dy&&b.x===a.x&&(b.y-a.y)*dy>0)))}
export function arrowLevel(level){const n=Math.min(6,4+level),board=Array.from({length:n*n},(_,i)=>({x:i%n,y:Math.floor(i/n),dir:0,removed:false})),r=random(902+level*93);const pending=new Set(board.map((_,i)=>i));while(pending.size){const options=[];for(const i of pending)for(let dir=0;dir<4;dir++){board[i].dir=dir;if(arrowClear(board,i))options.push([i,dir])}const [i,dir]=options[Math.floor(r()*options.length)];board[i].dir=dir;board[i].removed=true;pending.delete(i)}board.forEach(a=>a.removed=false);return board}
export class Arrows extends Puzzle{
 constructor(ui){super(ui);this.load();this.refresh()}
 load(){this.completed=false;this.usedHint=false;this.board=arrowLevel(this.stage);this.moves=0;this.history=[];this.hint=-1;this.flying=[];this.bump=-1;this.cursor=-1}
 restore(board){this.board=board}
 refresh(){this.hud([['关卡',`${this.stage+1} / 6`],['已脱身',`${this.board.filter(a=>a.removed).length} / ${this.board.length}`],['尝试',this.moves]]);this.controls([{id:'undo',icon:'↶',label:'撤销一步',disabled:!this.history.length},{id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}])}
 applyHint() {
  const l = this.layout(), a = this.board[this.hint];
  this.tap(l.x + (a.x + .5)*l.size, l.y + (a.y + .5)*l.size);
 }
 showHint(){this.hint=this.board.findIndex((_,i)=>arrowClear(this.board,i));this.toast('亮起的箭头前方畅通，可以先点它')}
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
 layout(){const n=Math.min(6,4+this.stage),size=72;return {n,size,x:480-n*size/2,y:320-n*size/2}}
 onPointer(type,x,y){super.onPointer(type,x,y);if(type!=='down'||this.done||this.frozen)return;const l=this.layout(),gx=Math.floor((x-l.x)/l.size),gy=Math.floor((y-l.y)/l.size);if(gx<0||gy<0||gx>=l.n||gy>=l.n)return;const id=gy*l.n+gx,a=this.board[id];if(a.removed)return;this.moves++;if(arrowClear(this.board,id)){this.history.push(copy(this.board));a.removed=true;this.flying.push({...a,px:l.x+(a.x+.5)*l.size,py:l.y+(a.y+.5)*l.size,life:.65});this.emit(x,y,COLORS[a.dir],12);this.sfx('collect');this.hint=-1}else{this.bump=id;this.shake=4;this.toast('前面还有方块，先为它让路');this.sfx('place')}this.refresh();if(this.board.every(a=>a.removed))this.next()}
 update(dt){super.update(dt);for(const a of this.flying){a.px+=DIRECTIONS[a.dir][0]*800*dt;a.py+=DIRECTIONS[a.dir][1]*800*dt;a.life-=dt}this.flying=this.flying.filter(a=>a.life>0)}
 tile(c,a,x,y,size=62,active=false){const col=COLORS[a.dir];rect(c,x-size/2,y-size/2+5,size,size,13,'#060f19aa');const g=c.createLinearGradient(x,y-size/2,x,y+size/2);g.addColorStop(0,col);g.addColorStop(1,col+'b0');rect(c,x-size/2,y-size/2,size,size,13,g,active?'#fff2bd':'#ffffff55');c.save();c.translate(x,y);c.rotate([0,Math.PI,Math.PI/2,-Math.PI/2][a.dir]);line(c,[{x:-16,y:0},{x:16,y:0},{x:7,y:-9},{x:16,y:0},{x:7,y:9}],'#163343',4);c.restore()}
 draw(c){this.backdrop(c);const l=this.layout();this.board.forEach((a,i)=>{const x=l.x+(a.x+.5)*l.size,y=l.y+(a.y+.5)*l.size;if(a.removed)circle(c,x,y,3,'#375463');else this.tile(c,a,x,y,62,this.hint===i);if(this.cursor===i)rect(c,x-34,y-34,68,68,12,'#fff0bb20','#fff997')});for(const a of this.flying){c.globalAlpha=Math.min(1,a.life*3);this.tile(c,a,a.px,a.py)}c.globalAlpha=1;this.effects(c)}
}
