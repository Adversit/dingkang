import {terrain} from '../terrain.mjs';
import {BaseGame,circle,txt} from '../core.mjs';
export const COLORS=['#64d6bf','#ffbd66','#bb9af7','#f17e99','#69b9ef'];
export const copy = values => values.map(value => Array.isArray(value) ? value.slice() : {...value});
export function random(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}

export class Puzzle extends BaseGame{
 constructor(ui) {
  super(ui);
  this.stage=ui.startStage ?? 0;
  this.scored=new Set();
  this.records={};
  this.storageKey='pocket-puzzle-'+this.constructor.name;
  if (ui.relay || typeof localStorage==='undefined') return;
  const rows=JSON.parse(localStorage.getItem(this.storageKey)||'{}');
  for(let i=0;i<6;i++) {
    const r=rows?.[i];
    if (!Number.isInteger(r?.stars) || r.stars<1 || r.stars>3) continue;
    // Earlier albums can record a star rating without a best move count.
    this.records[i]=Number.isInteger(r.moves) && r.moves>0 ? r : {stars:r.stars};
  }
 }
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
  if (!this.frozen) this.toast('已帮你走一步，随时可以撤销');
 }

 openLevel(stage) {
  this.stage=stage;
  this.load();
  this.refresh();
 }
 pickLevel() {
  const levels=Array.from({length:6},(_,i)=>{
    const old=this.records[i];
    return {label:`第 ${i+1} 关`,icon:String(i+1),
      desc:old ? '★'.repeat(old.stars)+(old.moves ? ` · 最佳 ${old.moves} 步` : '') : '尚未完成'};
  });
  levels.push(this.completed ? {label:'继续下一关',desc:'前往下一关',icon:'↩'}
    : {label:'留在当前关',desc:'保留这一关的进度',icon:'↩'});
  this.choices('关卡册','独立过关且步数不超过目标可得三星。二星需在目标的 1.5 倍步数内过关。',levels,i=>{
    if (i<6) this.openLevel(i);
    else if (this.completed) this.openLevel(this.stage+1);
  });
 }
 next() {
  if (this.completed || this.done) return;
  this.completed=true;
  if (this.ui.relay) return;
  const par=this.par(), old=this.records[this.stage];
  const stars=this.moves<=par&&!this.usedHint ? 3 : this.moves<=par*1.5 ? 2 : 1;
  this.records[this.stage]={
    moves:Math.min(old?.moves??Infinity,this.moves),
    stars:Math.max(old?.stars||0,stars),
  };
  try { localStorage.setItem(this.storageKey,JSON.stringify(this.records)); }
  catch { this.toast('关卡记录暂时无法保存，本局仍可继续'); }
  if (!this.scored.has(this.stage)) {
    this.score+=Math.max(200,1200-this.moves*12);
    this.scored.add(this.stage);
  }
  this.emit(480,270,'#f6d38b',80,230);
  const count=Object.keys(this.records).length;
  const result=`${this.moves} 步 · ${'★'.repeat(stars)}`;
  if (this.stage===5) return this.finish(true,`本关 ${result} · 关卡册已完成 ${count} / 6 关`);
  this.choices('这一关，解开了',`${result} · 三星目标 ${par} 步以内且不用提示`,[
    {label:'继续下一关',desc:`第 ${this.stage+2} / 6 关`,icon:'✦'},
    {label:'重玩本关',desc:'保留最佳星级和步数',icon:'↻'},
    {label:'打开关卡册',desc:`已完成 ${count} / 6 关`,icon:'▦'}
  ],i=>{
    if (i===2) this.pickLevel();
    else this.openLevel(this.stage+Number(i===0));
  });
 }
 update(dt){this.tick(dt)}
 backdrop(c) {
  terrain(this,c,this.constructor.name==='Arrows'?'tiles':this.constructor.name==='Parking'?'garage':'bottles');
  if (this.ui.relay) return;
  for(let i=0;i<6;i++) {
    const x=370+i*44;
    circle(c,x,54,13,i===this.stage?'#ffd887':this.records[i]?'#85d7b3':'#152937','#96baad66');
    txt(c,i+1,x,55,18,i===this.stage||this.records[i]?'#133335':'#b4dbd6');
  }
  txt(c,`三星目标 · ${this.par()} 步内独立过关`,480,582,23,'#b8d2d2');
 }
 action(id) {
  if(this.done || this.frozen || this.completed) return;
  if(id==='levels') return this.pickLevel();
  if(id==='assist') return this.assist();
  if(id==='undo' && this.history.length) {
    this.restore(this.history.pop());
    this.moves--;
    this.selected=this.hint=-1;
    this.refresh();
    this.sfx('place');
  }
  if(id==='hint') {
    this.showHint();
    if(this.hint>=0)this.usedHint=true;
  }
 }
}
