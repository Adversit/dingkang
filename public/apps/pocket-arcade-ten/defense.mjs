import {terrain} from './terrain.mjs';
import{BaseGame,clamp,rnd,dist,rect,circle,txt,line,health,sprite,shadow,reducedMotion}from'./core.mjs';
const PLANTS=[{name:'向阳花',cost:50,id:0,desc:'每 7 秒 +25 阳光',hp:100},{name:'种子炮',cost:100,id:1,desc:'单体远程',hp:150},{name:'铁栗盾',cost:75,id:2,desc:'600 耐久',hp:600},{name:'冰晶花',cost:150,id:3,desc:'减速攻击',hp:130},{name:'爆椒',cost:125,id:4,desc:'引爆周围',hp:1}];
const seasons = ['春 · 花田','夏 · 萤野','秋 · 丰收','冬 · 初雪'];

export class Garden extends BaseGame {
  constructor(ui) {
    super(ui);
    this.sun = 225;
    this.plants = [];
    this.enemies = [];
    this.bullets = [];
    this.suns = [];
    this.selected = 1;
    this.wave = 0;
    this.remaining = 0;
    this.nextWave = 8;
    this.sunTimer = 2;
    this.gates = [1,1,1,1,1];
    this.cooldowns = PLANTS.map(()=>0);
    this.season = 0;
    this.sunYield = 25;
    this.power = 1;
    this.harvest = false;
    this.info();
  }
  info() {
    this.controls([
      {id:'suggest', icon:'✦', label:'帮我种一株', sub:'按阳光和各行缺口安排'},
      ...PLANTS.map((p,i)=>({
        id:String(i), label:p.name, sub:`☀ ${p.cost} · ${i===0?`每 7 秒 +${this.sunYield}`:p.desc}`,
        icon:['☀','✿','⬡','❄','✹'][i], selected:this.selected===i, disabled:this.cooldowns[i]>0
      })),
      {id:'shovel',label:'移除',sub:'返还一半阳光',icon:'⌫',selected:this.selected===5}
    ]);
    this.hud([['☀ 阳光',this.sun],['进攻波次',`${this.wave} / 8`],['应急防线',this.gates.reduce((a,b)=>a+b,0)],['得分',this.score]]);
  }
  action(id) {
    if (this.done || this.frozen) return;
    if (id === 'suggest') return this.suggest();
    this.selected = id === 'shovel' ? 5 : +id;
    this.info();
  }
  suggest() {
    // Rank real openings by lane urgency and available resources. Use the
    // same planting transaction as a manual move, including its cooldown.
    const options = [];
    for (let row=0;row<5;row++) {
      const lane = this.plants.filter(p=>p.row===row);
      const incoming = this.enemies.filter(e=>e.row===row);
      const distance = Math.min(960,...incoming.map(e=>e.x));
      const urgency = incoming.length*4 + (960-distance)/95 + (this.gates[row]?0:4);
      const shots = lane.filter(p=>p.kind===1||p.kind===3).length;
      const add = (kind,priority,cols) => {
        if (PLANTS[kind].cost>this.sun || this.cooldowns[kind]>0) return;
        const col = cols.find(n=>!lane.some(p=>p.col===n) && (kind===4 || 147+n*95<distance+42));
        if (col !== undefined) options.push({kind,priority,row,col});
      };
      if (incoming.length && (distance<355 || incoming.length>=4)) {
        const near = clamp(Math.round((distance-147)/95),0,7);
        add(4,100+urgency,[near,near+1,near-1].filter(n=>n>=0&&n<=7));
      }
      if (!lane.some(p=>p.kind===0)) add(0,18-urgency,[0,1]);
      if (!shots) add(1,12+urgency*3,[1,2,0,3]);
      if (!lane.some(p=>p.kind===2)) add(2,5+urgency,[5,4,3]);
      if (!lane.some(p=>p.kind===3)) add(3,7+urgency,[2,3,1]);
      if (shots) add(1,4+urgency-shots,[3,4,2,1]);
    }
    const best=options.sort((a,b)=>b.priority-a.priority)[0];
    if (!best) return this.toast(this.sun<50?'等阳光积累到 50 再试':'暂时没有合适的位置，可手动选卡种植');
    this.plant(best.row,best.col,best.kind);
    this.toast(`第 ${best.row+1} 行种下${PLANTS[best.kind].name}`);
  }
  plant(row,col,kind) {
    const old = this.plants.find(p=>p.col===col&&p.row===row);
    if (kind===5) {
      if (old) {
        this.sun += Math.floor(PLANTS[old.kind].cost/2);
        this.plants.splice(this.plants.indexOf(old),1);
        this.sfx('place');
        this.info();
      }
      return;
    }
    const def = PLANTS[kind];
    if (old) return this.toast('这里已经有植物了');
    if (this.cooldowns[kind]>0) return this.toast('这张卡正在冷却');
    if (this.sun<def.cost) return this.toast(`还差 ${def.cost-this.sun} 阳光`);
    this.sun -= def.cost;
    this.cooldowns[kind] = kind===4 ? 9 : 1;
    const plant = {x:147.5+col*95,y:133+row*96,col,row,kind,hp:def.hp,max:def.hp,timer:kind===0?5:.5};
    this.plants.push(plant);
    this.emit(plant.x,plant.y,'#9deaad');
    this.sfx('place');
    this.info();
  }
  onPointer(type,x,y) {
    super.onPointer(type,x,y);
    if (type!=='down' || this.done || this.frozen) return;
    const sun = this.suns.find(s=>Math.hypot(x-s.x,y-s.y)<38);
    if (sun) {
      this.sun+=25;
      this.suns.splice(this.suns.indexOf(sun),1);
      this.sfx('collect');
      this.info();
      return;
    }
    const col=Math.floor((x-100)/95), row=Math.floor((y-85)/96);
    if (col>=0 && col<8 && row>=0 && row<5) this.plant(row,col,this.selected);
  }
  newWave() {
    this.wave++;
    this.remaining=4+this.wave*2;
    this.nextWave=24;
    this.spawnTimer=.4;

    const season=Math.floor((this.wave-1)/2);
    if (season===this.season) return this.toast(this.wave===8?'最后一波，守住庭院':'新的一波来了');
    this.season=season;
    this.info();
    const choices=[
      {label:'日照延长',desc:'每株向阳花每轮多产 10 阳光',icon:'☀',apply:()=>this.sunYield+=10},
      {label:'金色花粉',desc:'种子炮和冰晶花伤害增加 30%',icon:'✦',apply:()=>this.power*=1.3},
      this.harvest
        ? {label:'补修栅栏',desc:'补齐五条应急防线，另获 75 阳光',icon:'⬡',apply:()=>{this.gates.fill(1);this.sun+=75}}
        : {label:'蜜蜂来访',desc:'自动拾取额外阳光，立即获得 100 阳光',icon:'✿',apply:()=>{this.harvest=true;this.sun+=100+25*this.suns.length;this.suns=[]}}
    ];
    this.choices(seasons[season],`第 ${this.wave} 波即将到来，选择一项持续到本局结束的能力。`,choices,i=>{
      choices[i].apply();
      this.info();
      this.sfx('upgrade');
    });
  }
 update(dt){this.tick(dt);this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.sunTimer-=dt;if(this.sunTimer<=0){this.sunTimer=4.5;this.sun+=25;this.popup('+25 ☀',60,65);if(Math.random()<.4){if(this.harvest)this.sun+=25;else this.suns.push({x:rnd(160,780),y:rnd(110,500),t:7})}}this.nextWave-=dt;if(this.wave===0&&this.nextWave<0||this.wave<8&&this.remaining===0&&(this.nextWave<0||this.enemies.length===0&&this.time>8))this.newWave();if(this.frozen)return;if(this.remaining>0){this.spawnTimer-=dt;if(this.spawnTimer<=0){this.spawnTimer=Math.max(.6,2-this.wave*.1);this.remaining--;let row=Math.floor(rnd(0,5)),kind=this.wave>5&&Math.random()<.2?2:this.wave>2&&Math.random()<.3?1:0;let hp=[80,180,500][kind]+this.wave*9;this.enemies.push({x:970+rnd(0,35),y:133+row*96,row,hp,max:hp,speed:[18,12,9][kind]+this.wave*.8,kind,slow:0,flash:0})}}
 for(const p of this.plants){p.timer-=dt;if(p.kind===0&&p.timer<=0){p.timer=7;this.sun+=this.sunYield;this.popup('+'+this.sunYield,p.x,p.y-40,'#ffe281');this.emit(p.x,p.y,'#ffe58e',4,40)}else if(p.kind===4&&p.timer<=0){for(const e of this.enemies)if(dist(e,p)<165)this.damage(e,420);p.hp=0;this.emit(p.x,p.y,'#ff876a',40,240);this.shake=6;this.sfx('explosion')}else if((p.kind===1||p.kind===3)&&p.timer<=0&&this.enemies.some(e=>e.row===p.row&&e.x>p.x)){p.timer=p.kind===1?1.1:1.8;this.bullets.push({x:p.x+25,y:p.y-6,row:p.row,ice:p.kind===3,damage:Math.round((p.kind===1?29:21)*this.power)});this.sfx('shoot',.2)}}
 for(const b of this.bullets){b.x+=360*dt;let e=this.enemies.find(e=>e.row===b.row&&Math.abs(e.x-b.x)<24);if(e){this.damage(e,b.damage);if(b.ice)e.slow=2.5;b.dead=true;this.sfx('hit',.4)}}this.bullets=this.bullets.filter(b=>!b.dead&&b.x<1000);
 for(const e of this.enemies){if(e.hp<=0)continue;e.slow=Math.max(0,e.slow-dt);e.flash=Math.max(0,e.flash-dt);let p=this.plants.find(p=>p.row===e.row&&Math.abs(p.x-e.x)<43);if(p){p.hp-=24*dt;e.x+=0}else e.x-=e.speed*(e.slow>0?.45:1)*dt;if(e.x<60){if(this.gates[e.row]){this.gates[e.row]=0;for(const z of this.enemies.filter(z=>z.row===e.row))z.hp=0;this.emit(70,e.y,'#fff39c',40,300);this.sfx('explosion');this.toast('应急草车清空了这一行')}else return this.finish(false,'庭院被突破。先铺经济，再补齐每条防线。')}}
 this.plants=this.plants.filter(p=>p.hp>0);this.enemies=this.enemies.filter(e=>{if(e.hp<=0){this.score+=20+e.kind*20;this.sun+=e.kind===2?40:5;this.emit(e.x,e.y,'#c69bed',12);return false}return true});this.suns=this.suns.filter(s=>(s.t-=dt)>0);if(this.wave===8&&this.remaining===0&&this.enemies.length===0){this.score+=this.gates.reduce((a,b)=>a+b,0)*100;return this.finish(true,'八波进攻全部击退，花园安然无恙！')}this.info()}
 draw(c) {
  terrain(this,c,this.season);
  rect(c,260,10,440,50,19,'#4a382dec','#facf7e');
  txt(c,`${seasons[this.season]}  ·  ${this.wave?'第 '+this.wave+' 波':'准备 '+Math.ceil(this.nextWave)+' 秒'}`,480,36,27,'#fff2bb');
  for(let r=0;r<5;r++) {
    const y=133+r*96;
    ovalGate(c,y,this.gates[r]);
  }
  if (!this.plants.length && this.wave===0 && this.selected!==5) {
    rect(c,101,86,93,94,9,'#fff27a56','#fff2a2');
    sprite(c,this.selected,148,142,85,0,false,.67);
    rect(c,205,105,308,53,15,'#263b27ea');
    txt(c,`← 点击种下${PLANTS[this.selected].name}`,359,132,27,'#fff0ae');
  }
  for(const p of this.plants){shadow(c,p.x,p.y+21);sprite(c,PLANTS[p.kind].id,p.x,p.y+6,90+(reducedMotion()?0:Math.sin(this.time*3+p.col)*2));if(p.hp<p.max)health(c,p.x,p.y+39,p.hp,p.max)}for(const e of this.enemies){shadow(c,e.x,e.y+23,25+e.kind*6);sprite(c,e.kind===2?16:5,e.x,e.y+8,78+e.kind*19,Math.sin(this.time*5+e.row)*.045);if(e.slow>0){circle(c,e.x,e.y+26,30,'#71e7ff33')}health(c,e.x,e.y-43-e.kind*6,e.hp,e.max,48,'#e9a0ca')}for(const b of this.bullets){circle(c,b.x,b.y,8,b.ice?'#b8f7ff':'#d2f36d','#efffc1');circle(c,b.x-8,b.y,5,'#e3fdb044')}for(const s of this.suns){circle(c,s.x,s.y,27,'#fed35c','#fff3b8');txt(c,'☀',s.x,s.y,36,'#fff4ae')}this.effects(c)}
}

function ovalGate(c,y,active) {
  shadow(c,45,y+28,35);
  circle(c,45,y,32,active?'#835339':'#526557',active?'#f8d66f':'#afbd9c');
  if(active) sprite(c,22,45,y+5,59);
  else txt(c,'×',45,y,30,'#c3d9bf');
}
const PATH=[{x:-25,y:145},{x:270,y:145},{x:270,y:415},{x:510,y:415},{x:510,y:215},{x:745,y:215},{x:745,y:500},{x:975,y:500}];const NODES=[{x:135,y:255},{x:160,y:420},{x:380,y:275},{x:385,y:525},{x:615,y:105},{x:620,y:340},{x:620,y:520},{x:850,y:320},{x:855,y:130}];const TOWERS=[{name:'连弩塔',cost:80,range:180,rate:.6,damage:20,id:9},{name:'冰晶塔',cost:100,range:155,rate:1.1,damage:12,id:7},{name:'轰鸣炮',cost:140,range:175,rate:1.7,damage:42,id:8}];
export class Carrot extends BaseGame{
 constructor(ui){super(ui);this.gold=240;this.lives=12;this.wave=0;this.towers=[];this.enemies=[];this.bullets=[];this.selected=0;this.node=null;this.remaining=0;this.active=false;this.info()}
 info(){this.hud([['金币',this.gold],['萝卜生命',this.lives],['波次',`${this.wave} / 8`],['得分',this.score]]);let t=this.towers.find(t=>t.node===this.node);this.controls([...(this.towers.length?[]:[{id:'auto',label:'快速布防',sub:'两座连弩塔 · 160 金币',icon:'✦',disabled:this.gold<160}]),...TOWERS.map((p,i)=>({id:''+i,label:p.name,sub:`${p.cost} 金币`,icon:['➶','❄','●'][i],selected:i===this.selected})),...(t?[{id:'upgrade',label:`升级 Lv.${t.lv+1}`,sub:t.lv<4?`${60*t.lv} 金币`:'已满级',icon:'↑',disabled:t.lv>=4},{id:'sell',label:'出售',sub:`返还 ${Math.floor(t.spent*.7)} 金币`,icon:'↶'}]:[]),{id:'wave',label:this.active?'战斗中':'开始下一波',sub:this.wave===0?'先建防御塔':'击败 8 波获胜',icon:'▶',disabled:this.active}])}
 action(id){
  if(id==='auto'){
    if(this.towers.length||this.gold<160)return;
    this.selected=0;
    for(const i of [2,5]) {
      this.onPointer('down',NODES[i].x,NODES[i].y);
      this.onPointer('up',NODES[i].x,NODES[i].y);
    }
    this.node=null;
    this.info();
    return;
  }
  if(id==='wave'){if(!this.active&&this.wave<8){this.wave++;this.remaining=7+this.wave*2;this.active=true;this.spawnTimer=.3;this.toast(`第 ${this.wave} 波出发`);this.info()}return}let t=this.towers.find(t=>t.node===this.node);if(id==='upgrade'){if(t&&t.lv<4&&this.gold>=60*t.lv){this.gold-=60*t.lv;t.spent+=60*t.lv;t.lv++;this.emit(t.x,t.y,'#ffe399');this.sfx('upgrade')}else this.toast('金币不足');this.info();return}if(id==='sell'){if(t){this.gold+=Math.floor(t.spent*.7);this.towers=this.towers.filter(a=>a!==t);this.node=null;this.sfx('collect')}this.info();return}this.selected=+id;this.node=null;this.info()}
 onPointer(type,x,y){super.onPointer(type,x,y);if(type!=='down')return;let i=NODES.findIndex(n=>Math.hypot(n.x-x,n.y-y)<45);if(i<0){this.node=null;return}this.node=i;let t=this.towers.find(t=>t.node===i);if(!t){let d=TOWERS[this.selected];if(this.gold<d.cost)return this.toast('金币不足');this.gold-=d.cost;this.towers.push({...NODES[i],node:i,kind:this.selected,lv:1,spent:d.cost,timer:0});this.sfx('place');this.emit(x,y,'#dcf5f2')}this.info()}
 update(dt){this.tick(dt);if(this.active&&this.remaining>0){this.spawnTimer-=dt;if(this.spawnTimer<=0){this.spawnTimer=.8;this.remaining--;let kind=this.wave>=4&&Math.random()<.2?2:Math.random()<.25?1:0,hp=65+this.wave*27+(kind===2?120:0);this.enemies.push({x:-30,y:145,seg:0,hp,max:hp,speed:kind===1?72:kind===2?30:44,kind,slow:0,flash:0})}}for(const e of this.enemies){e.slow=Math.max(0,e.slow-dt);let to=PATH[e.seg+1],d=dist(e,to),speed=e.speed*(e.slow>0?.45:1);if(d<speed*dt+1){e.x=to.x;e.y=to.y;e.seg++;if(e.seg>=PATH.length-1){e.dead=true;this.lives-=e.kind===2?2:1;this.flash=.3;this.sfx('hurt')}}else{e.x+=(to.x-e.x)/d*speed*dt;e.y+=(to.y-e.y)/d*speed*dt}}
 for(const t of this.towers){t.timer-=dt;let def=TOWERS[t.kind],target=this.enemies.filter(e=>!e.dead&&dist(e,t)<def.range+t.lv*12).sort((a,b)=>b.seg-a.seg)[0];if(t.timer<=0&&target){t.timer=def.rate/(1+(t.lv-1)*.2);this.bullets.push({x:t.x,y:t.y-20,target,kind:t.kind,damage:def.damage*(1+(t.lv-1)*.65)});this.sfx('shoot',.15)}}for(const b of this.bullets){let d=dist(b,b.target);if(d<18||b.target.dead){if(!b.target.dead){this.damage(b.target,b.damage);if(b.kind===1)b.target.slow=2;if(b.kind===2){for(const e of this.enemies)if(e!==b.target&&dist(e,b.target)<65)this.damage(e,b.damage*.65);this.emit(b.target.x,b.target.y,'#ffc47c',15,130);this.sfx('explosion',.35)}}b.dead=true}else{b.x+=(b.target.x-b.x)/d*390*dt;b.y+=(b.target.y-b.y)/d*390*dt}}this.bullets=this.bullets.filter(b=>!b.dead);this.enemies=this.enemies.filter(e=>{if(e.hp<=0){e.dead=true;this.gold+=13+e.kind*5;this.score+=20+e.kind*15;this.emit(e.x,e.y,'#bce9ed');return false}return !e.dead});if(this.lives<=0)return this.finish(false,'萝卜被吃掉了。用冰晶塔减速，轰鸣炮清理扎堆的敌人。');if(this.active&&this.remaining===0&&this.enemies.length===0){this.active=false;this.gold+=45;this.sfx('collect');this.toast('本波结束 · +45 金币，可升级防御');if(this.wave===8){this.score+=this.lives*100;return this.finish(true,'萝卜保住了！八波路线防御成功。')}}this.info()}
 draw(c){terrain(this,c,'snow');line(c,PATH,'#6f9aa9',82);line(c,PATH,'#e3edf0',67);line(c,PATH,'#cadde2',3,[10,17]);for(let i=0;i<NODES.length;i++){let n=NODES[i],t=this.towers.find(t=>t.node===i);circle(c,n.x,n.y+5,44,'#51879a');circle(c,n.x,n.y,44,'#d9f4fc','#f4ffff');if(!t){txt(c,'+',n.x,n.y,40,'#3f7991');}}for(const t of this.towers){if(t.node===this.node){circle(c,t.x,t.y,TOWERS[t.kind].range+t.lv*12,'#40c4e521','#80e5f3aa')}shadow(c,t.x,t.y+18);sprite(c,TOWERS[t.kind].id,t.x,t.y+1,99);rect(c,t.x-23,t.y+39,46,21,8,'#2c5b73');txt(c,'Lv.'+t.lv,t.x,t.y+49,12,'#eaf8ed')}for(const e of this.enemies){sprite(c,e.kind===2?16:e.kind===1?14:5,e.x,e.y+7,e.kind===2?84:65,Math.sin(this.time*6)*.06);health(c,e.x,e.y-30,e.hp,e.max,42,'#a874bb')}for(const b of this.bullets)circle(c,b.x,b.y,b.kind===2?9:5,['#e9b348','#5be4ff','#dc9862'][b.kind]);sprite(c,6,912,507,97);rect(c,5,67,98,38,12,'#3c667b');txt(c,'入口 →',54,87,22,'#ecf7ff');this.effects(c)}
}
export class Frontline extends BaseGame{
 constructor(ui){super(ui);this.p={x:480,y:537,hp:100,max:100};this.enemies=[];this.bullets=[];this.drops=[];this.spawnTimer=1;this.fire=0;this.damageValue=24;this.rate=.26;this.shots=1;this.barrier=100;this.wave=1;this.kills=0;this.nextBuff=10;this.pulse=0;this.info()}
 info(){this.hud([['防线耐久',Math.max(0,Math.ceil(this.barrier))],['进攻',`${this.wave} / 6`],['击退',this.kills],['枪械',`${this.shots} 弹道 / ${this.damageValue} 伤害`]]);this.controls([{id:'pulse',label:'震荡清场',sub:this.pulse>0?`${Math.ceil(this.pulse)} 秒冷却`:'冷却 18 秒 · 空格',icon:'✺',disabled:this.pulse>0},{id:'repair',label:'修复防线',sub:'消耗 200 得分 · +30',icon:'✚',disabled:this.score<200}])}
 action(id){if(id==='pulse'&&this.pulse<=0){for(const e of this.enemies){this.damage(e,100);e.y-=65}this.pulse=18;this.shake=7;this.emit(this.p.x,470,'#86ecff',50,400);this.sfx('explosion')}if(id==='repair'&&this.score>=200){this.score-=200;this.barrier=Math.min(100,this.barrier+30);this.sfx('upgrade')}this.info()}
 buff(){const choices=[{label:'穿透弹匣',desc:'伤害 +14',icon:'➶',fn:()=>this.damageValue+=14},{label:'并联枪管',desc:'弹道 +1（最多 5）',icon:'⋔',fn:()=>this.shots=Math.min(5,this.shots+1)},{label:'过载扳机',desc:'射速提升 20%',icon:'ϟ',fn:()=>this.rate*=.8},{label:'战地维修',desc:'防线恢复 35',icon:'✚',fn:()=>this.barrier=Math.min(100,this.barrier+35)}];let pool=choices.sort(()=>Math.random()-.5).slice(0,3);this.choices('战术补给已到达','选一个增益，构筑你的火力防线',pool,i=>{pool[i].fn();this.sfx('upgrade');this.info()})}
 update(dt){this.tick(dt);if(this.keys[' ']&&this.pulse<=0)this.action('pulse');this.pulse=Math.max(0,this.pulse-dt);if(this.pointer.down)this.p.x=clamp(this.pointer.x,60,900);if(this.keys.a||this.keys.ArrowLeft)this.p.x-=370*dt;if(this.keys.d||this.keys.ArrowRight)this.p.x+=370*dt;this.p.x=clamp(this.p.x,45,915);this.wave=Math.min(6,1+Math.floor(this.time/22));this.spawnTimer-=dt;if(this.spawnTimer<=0&&this.time<132){this.spawnTimer=Math.max(.26,1.1-this.wave*.11);let kind=Math.random()<.15?2:Math.random()<.3?1:0,hp=45+this.wave*12+kind*40;this.enemies.push({x:rnd(55,905),y:-35,hp,max:hp,speed:28+this.wave*4+(kind===1?30:0),kind})}this.fire-=dt;if(this.fire<=0){this.fire=this.rate;for(let i=0;i<this.shots;i++)this.bullets.push({x:this.p.x+(i-(this.shots-1)/2)*15,y:510,vx:(i-(this.shots-1)/2)*30,vy:-630});this.sfx('shoot',.18)}for(const e of this.enemies){e.y+=e.speed*dt;if(e.y>463){e.dead=true;this.barrier-=e.kind===2?15:7;this.flash=.3;this.emit(e.x,470,'#ff8b77');this.sfx('hurt')}}for(const b of this.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;let e=this.enemies.find(e=>!e.dead&&dist(b,e)<27+e.kind*4);if(e){this.damage(e,this.damageValue);b.dead=true}}this.bullets=this.bullets.filter(b=>!b.dead&&b.y>-25);this.enemies=this.enemies.filter(e=>{if(e.hp<=0){this.kills++;this.score+=25;this.emit(e.x,e.y,'#fcbb89');if(this.kills%5===0)this.drops.push({x:e.x,y:e.y,kind:this.kills%10===0?'buff':'repair'});return false}return !e.dead});for(const d of this.drops){d.y+=125*dt;if(d.y>500&&Math.abs(d.x-this.p.x)<45){d.dead=true;if(d.kind==='buff'){this.nextBuff+=10;this.buff()}else{this.barrier=Math.min(100,this.barrier+8);this.popup('+8 修复',d.x,470)}this.sfx('collect')}if(d.y>620)d.dead=true}this.drops=this.drops.filter(d=>!d.dead);if(this.barrier<=0)return this.finish(false,'防线失守。左右移动接住补给，让火力覆盖敌人。');if(this.time>=132&&this.enemies.length===0){this.score+=Math.floor(this.barrier)*10;return this.finish(true,'六轮攻势全部瓦解，阵线依旧闪耀！')}this.info()}
 draw(c){terrain(this,c,'dusk');for(let y=0;y<460;y+=95){line(c,[{x:0,y:y+(this.time*20)%95},{x:960,y:y+(this.time*20)%95}],'#ffdba208',2)}rect(c,0,474,960,146,0,'#233d51');line(c,[{x:0,y:477},{x:960,y:477}],'#5bdbef',4);line(c,[{x:0,y:482},{x:960,y:482}],'#7deff744',12);for(let x=25;x<960;x+=50)line(c,[{x,y:606},{x:x+20,y:589}],'#a1e1dd28',4);for(const e of this.enemies){shadow(c,e.x,e.y+23);sprite(c,e.kind===2?16:11,e.x,e.y+10,70+e.kind*10,Math.sin(this.time*5)*.035);health(c,e.x,e.y-30,e.hp,e.max,38,'#eea486')}for(const b of this.bullets){line(c,[{x:b.x,y:b.y+13},{x:b.x,y:b.y}],'#97f3ff',5);circle(c,b.x,b.y,4,'#edffff')}for(const d of this.drops){circle(c,d.x,d.y,24,d.kind==='buff'?'#f6d375':'#95e2d2','#fff3b3');txt(c,d.kind==='buff'?'✦':'+',d.x,d.y,28,'#263d46')}shadow(c,this.p.x,this.p.y+26);sprite(c,10,this.p.x,this.p.y+6,100);this.effects(c)}
}
