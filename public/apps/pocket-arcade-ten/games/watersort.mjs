import {Puzzle, COLORS, copy, random} from './puzzle.mjs';
import {rect,circle,txt,line,reducedMotion} from '../core.mjs';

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
 par(){ return [10,15,12,8,10,7][this.stage]; }
 load(){
  this.completed=false;
  this.usedHint=false;
  this.tubes=waterLevel(this.stage);
  this.moves=0;
  this.history=[];
  this.selected=this.hint=-1;
  this.charged=true;
  this.pourTrail=null;
 }
 restore({tubes,charged}){
  this.tubes=tubes;
  this.charged=charged;
  this.pourTrail=null;
 }
 positions(){
  const first=this.tubes.length===6?3:4;
  return this.tubes.map((_,i)=>{
   const lower=i>=first, count=lower?this.tubes.length-first:first;
   return {x:480+((lower?i-first:i)-(count-1)/2)*160,y:lower?365:165};
  });
 }
 resonance(to){
  if(!this.charged || !this.tubes[to]?.length || this.tubes[to].length>2)return null;
  const sources=[];
  let tubes=this.tubes;
  for(let i=0;i<tubes.length && tubes[to].length<4;i++){
   const next=pour(tubes,i,to);
   if(next){sources.push(i);tubes=next}
  }
  return sources.length>=2?{tubes,sources}:null;
 }
 refresh(){
  const ready=this.resonance(this.selected);
  const sealed=this.tubes.filter(a=>a.length===4 && a.every(v=>v===a[0])).length;
  this.hud([['关卡',`${this.stage+1} / 6`],['步数',this.moves+' / '+this.par()],['已归色',sealed+' / '+(this.tubes.length-2)]]);
  this.controls([
   {id:'resonate',icon:'✦',label:'共鸣',sub:!this.charged?'本关已使用':ready?'吸入 '+ready.sources.length+' 瓶顶色':'选瓶汇入同色',disabled:!ready},
   {id:'undo',icon:'↶',label:'撤销一步',disabled:!this.history.length},
   {id:'hint',icon:'✧',label:'提示',sub:'本关最高两星'}
  ]);
 }
 action(id){
  if(this.done || this.frozen || this.completed)return;
  if(id!=='resonate')return super.action(id);
  const move=this.resonance(this.selected);
  if(move)this.commit(move.tubes,move.sources,this.selected);
 }
 showHint(){
  const move=waterHint(this.tubes);
  this.hint=move?.to??-1;
  if(!move)return this.toast('当前局面无解，请撤销一步再试');
  this.selected=move.from;
  this.refresh();
  this.toast(`从 ${move.from+1} 号瓶倒向 ${move.to+1} 号瓶`);
 }
 applyHint(){
  const target=this.positions()[this.hint];
  this.tap(target.x,target.y);
 }
 commit(tubes,sources,to){
  this.history.push({tubes:this.tubes,charged:this.charged});
  this.tubes=tubes;
  this.moves++;
  const pos=this.positions(),target=pos[to];
  this.pourTrail={sources:sources.map(i=>pos[i]),target,life:.55,color:COLORS[tubes[to].at(-1)]};
  if(sources.length>1){
   this.charged=false;
   this.toast(`共鸣成功，${sources.length} 瓶合为一步`);
  }
  this.selected=this.hint=-1;
  this.sfx(sources.length>1?'upgrade':'collect');
  this.emit(target.x,target.y+35,this.pourTrail.color,18);
  this.refresh();
  if(waterSolved(this.tubes))this.next();
 }
 onPointer(type,x,y){
  super.onPointer(type,x,y);
  if(type!=='down'||this.done||this.frozen||this.completed)return;
  const i=this.positions().findIndex(p=>Math.abs(x-p.x)<69 && y>p.y-30 && y<p.y+160);
  if(i<0)return;
  if(this.selected>=0 && this.selected!==i){
   const next=pour(this.tubes,this.selected,i);
   if(next)return this.commit(next,[this.selected],i);
   this.toast('已换瓶，请倒入空瓶或顶色相同的瓶子');
  }
  this.hint=-1;
  this.selected=i===this.selected || !this.tubes[i].length?-1:i;
  this.refresh();
  if(this.selected>=0)this.sfx('place',.45);
 }
 update(dt){
  super.update(dt);
  if(this.pourTrail)this.pourTrail.life-=dt;
 }
 draw(c){
  const targets=this.destinations(),pos=this.positions();
  this.backdrop(c);
  const lead=this.stage===0 && !this.moves && this.selected<0;
  const resonance=this.resonance(this.selected);
  const guide=lead?'先点 1 号瓶，汇集两瓶顶色':resonance?'点「共鸣」汇入发光的瓶子':this.selected>=0?'点带勾的瓶子倒入':this.charged?'每关可共鸣一次 · 选瓶汇入同色':'已共鸣 · 点瓶子再点同色或空瓶';
  txt(c,guide,480,99,26,'#fff1bb');
  pos.forEach(({x,y},i)=>{
   const layers=this.tubes[i],active=i===this.selected;
   const sealed=layers.length===4 && layers.every(v=>v===layers[0]);
   const color=COLORS[layers.at(-1)];
   const marked=active || (lead&&i===0);
   const glow=marked?'#ffda84':i===this.hint?'#fff':resonance?.sources.includes(i)?'#f0bdff':targets[i]?'#a2ffe0':null;
   if(active)y-=7;
   if(glow)rect(c,x-62,y-24,124,164,31,glow+'24',glow);
   rect(c,x-54,y-12,108,145,25,'#b7ebff15',glow || '#85bbcc');
   c.save();
   c.beginPath();c.roundRect(x-47,y+2,94,124,19);c.clip();
   layers.forEach((v,j)=>{
    const top=y+126-(j+1)*31;
    const g=c.createLinearGradient(x-47,0,x+47,0);
    g.addColorStop(0,COLORS[v]+'aa');g.addColorStop(.5,COLORS[v]);g.addColorStop(1,COLORS[v]+'b0');
    rect(c,x-47,top,94,32,0,g);
    line(c,[{x:x-47,y:top},{x:x+47,y:top}],'#ffffff70',2);
    txt(c,['●','◆','✦','▲','■'][v],x,top+16,23,'#102334');
   });
   rect(c,x-39,y+6,8,107,4,'#ffffff40');
   c.restore();
   rect(c,x-57,y-16,114,13,6,sealed?color:'#4f7f96',glow || '#aeccde');
   if(sealed){
    circle(c,x,y-10,18,'#153942',color);
    txt(c,'✦',x,y-9,24,color);
   }
   txt(c,String(i+1),x,y+155,25,glow || '#effae9');
   if(targets[i]){
    circle(c,x+46,y-10,20,'#123d41','#a1f5dc');
    if(this.targetMark?.naturalWidth)c.drawImage(this.targetMark,x+32,y-24,28,28);
    else txt(c,'✓',x+46,y-10,26,'#a1f5dc');
   }
  });
  const t=this.pourTrail;
  if(t?.life>0 && !reducedMotion())for(const p of t.sources){
   c.beginPath();
   c.moveTo(p.x,p.y-12);
   c.quadraticCurveTo((p.x+t.target.x)/2,Math.min(p.y,t.target.y)-80,t.target.x,t.target.y-12);
   c.strokeStyle=t.color;
   c.lineWidth=6*t.life/.55;
   c.stroke();
  }
  this.effects(c);
 }
}
