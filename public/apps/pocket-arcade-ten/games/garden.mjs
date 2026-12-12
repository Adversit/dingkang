import {terrain} from '../terrain.mjs';
import{BaseGame,clamp,rnd,dist,rect,circle,txt,line,health,sprite,shadow,reducedMotion}from'../core.mjs';
const PLANTS=[{name:'向阳花',cost:50,id:0,desc:'每 7 秒 +25 阳光',hp:100},{name:'种子炮',cost:100,id:1,desc:'单体远程',hp:150},{name:'铁栗盾',cost:75,id:2,desc:'600 耐久',hp:600},{name:'冰晶花',cost:150,id:3,desc:'减速攻击',hp:130},{name:'爆椒',cost:125,id:4,desc:'引爆周围',hp:1}];
const seasons = ['春 · 花田','夏 · 萤野','秋 · 丰收','冬 · 初雪'];

export class Garden extends BaseGame {
  constructor(ui) {
    super(ui);
    this.beeRow = -1;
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
    if (this.beeRow === -1) {
      this.beeRow = row;
      this.toast('点左侧花徽让金蜂换行，产光和攻击加快，护盾自动修复');
    }
    this.emit(plant.x,plant.y,'#9deaad');
    this.sfx('place');
    this.info();
  }
  onPointer(type,x,y) {
    super.onPointer(type,x,y);
    if (type!=='down' || this.done || this.frozen) return;
    const row = Math.floor((y-85)/96);
    if (x>=0 && x<100 && row>=0 && row<5) {
      if (this.beeRow<0) return this.toast('先在草地上种一株植物，金蜂就会飞来');
      if (this.beeRow===row) return;
      this.beeRow = row;
      this.emit(48, 133+row*96, '#ffe378');
      this.sfx('upgrade');
      this.toast(`金蜂照顾第 ${row+1} 行 · 产光和攻击加快 50%，盾每秒回复 12`);
      return;
    }
    const sun = this.suns.find(s=>Math.hypot(x-s.x,y-s.y)<38);
    if (sun) {
      this.sun+=25;
      this.suns.splice(this.suns.indexOf(sun),1);
      this.sfx('collect');
      this.info();
      return;
    }
    const col=Math.floor((x-100)/95);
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
        : {label:'采光精灵',desc:'自动拾取额外阳光，立即获得 100 阳光',icon:'✿',apply:()=>{this.harvest=true;this.sun+=100+25*this.suns.length;this.suns=[]}}
    ];
    this.choices(seasons[season],`第 ${this.wave} 波即将到来，选择一项持续到本局结束的能力。`,choices,i=>{
      choices[i].apply();
      this.info();
      this.sfx('upgrade');
    });
  }
  update(dt) {
    if (this.beeRow === -1 || this.frozen) return;
    this.tick(dt);
    this.cooldowns = this.cooldowns.map(v=>Math.max(0,v-dt));
    this.sunTimer -= dt;
    if (this.sunTimer<=0) {
      this.sunTimer=4.5;
      this.sun+=25;
      this.popup('+25 ☀',60,65);
      if (Math.random()<.4) {
        if (this.harvest) this.sun+=25;
        else this.suns.push({x:rnd(160,780),y:rnd(110,500),t:7});
      }
    }
    this.nextWave -= dt;
    if (this.wave<8 && !this.remaining && (this.nextWave<=0 || (this.wave && !this.enemies.length))) {
      this.newWave();
      if (this.frozen) return;
    }
    if (this.remaining>0 && (this.spawnTimer-=dt)<=0) {
      this.spawnTimer = 2-this.wave*.1;
      this.remaining--;
      const row=Math.floor(rnd(0,5));
      const kind=this.wave>5&&Math.random()<.2 ? 2 : this.wave>2&&Math.random()<.3 ? 1 : 0;
      const hp=[80,180,500][kind]+this.wave*9;
      this.enemies.push({x:970+rnd(0,35),y:133+row*96,row,hp,max:hp,
        speed:[18,12,9][kind]+this.wave*.8,kind,slow:0,flash:0});
    }
    for (const p of this.plants) {
      const tended = p.row === this.beeRow;
      if (p.kind === 2) {
        if (tended) p.hp = Math.min(p.max, p.hp + 12*dt);
        continue;
      }
      p.timer -= dt * (tended && p.kind !== 4 ? 1.5 : 1);
      if (p.timer>0) continue;
      if (p.kind===0) {
        p.timer=7;
        this.sun+=this.sunYield;
        this.popup('+'+this.sunYield,p.x,p.y-40,'#ffe281');
        this.emit(p.x,p.y,'#ffe58e',4,40);
      } else if (p.kind===4) {
        for (const e of this.enemies) if (dist(e,p)<165) this.damage(e,420);
        p.hp=0;
        this.emit(p.x,p.y,'#ff876a',40,240);
        this.shake=6;
        this.sfx('explosion');
      } else if (this.enemies.some(e=>e.row===p.row&&e.x>p.x)) {
        p.timer=p.kind===1?1.1:1.8;
        this.bullets.push({x:p.x+25,y:p.y-6,row:p.row,ice:p.kind===3,
          damage:Math.round((p.kind===1?29:21)*this.power)});
        this.sfx('shoot',.2);
      }
    }
    for (const b of this.bullets) {
      b.x+=360*dt;
      const e=this.enemies.find(e=>e.row===b.row&&Math.abs(e.x-b.x)<24);
      if (!e) continue;
      this.damage(e,b.damage);
      if (b.ice) e.slow=2.5;
      b.dead=true;
      this.sfx('hit',.4);
    }
    this.bullets=this.bullets.filter(b=>!b.dead&&b.x<1000);
    for (const e of this.enemies) {
      if (e.hp<=0) continue;
      e.slow=Math.max(0,e.slow-dt);
      e.flash=Math.max(0,e.flash-dt);
      const p=this.plants.find(p=>p.row===e.row&&Math.abs(p.x-e.x)<43);
      if (p) p.hp-=24*dt;
      else e.x-=e.speed*(e.slow>0?.45:1)*dt;
      if (e.x>=60) continue;
      if (!this.gates[e.row]) {
        return this.finish(false,`第 ${e.row+1} 行失守。下次在这一行补种种子炮，点左侧花徽派金蜂支援。`);
      }
      this.gates[e.row]=0;
      for (const z of this.enemies) if (z.row===e.row) z.hp=0;
      this.emit(70,e.y,'#fff39c',40,300);
      this.sfx('explosion');
      this.toast('应急草车清空了这一行');
    }
    this.plants=this.plants.filter(p=>p.hp>0);
    this.enemies=this.enemies.filter(e=>{
      if (e.hp>0) return true;
      this.score+=20+e.kind*20;
      this.sun+=e.kind===2?40:5;
      this.emit(e.x,e.y,'#c69bed',12);
      return false;
    });
    this.suns=this.suns.filter(s=>(s.t-=dt)>0);
    if (this.wave===8 && !this.remaining && !this.enemies.length) {
      this.score+=this.gates.reduce((a,b)=>a+b,0)*100;
      return this.finish(true,'八波进攻全部击退，花园安然无恙！');
    }
    this.info();
  }
 draw(c) {
  terrain(this,c,this.season);
  rect(c,260,10,440,50,19,'#4a382dec','#facf7e');
  txt(c,`${seasons[this.season]}  ·  ${this.wave?'第 '+this.wave+' 波':this.beeRow<0?'种下第一株':'准备 '+Math.ceil(this.nextWave)+' 秒'}`,480,36,27,'#fff2bb');
  for(let r=0;r<5;r++) {
    const y=133+r*96;
    const tended = r === this.beeRow;
    if (tended) {
      rect(c,100,y-46,760,92,12,'#ffdc543a','#ffe786');
      line(c,[{x:105,y:y+39},{x:852,y:y+39}],'#fff19f',4,[7,13]);
    }
    gardenBadge(c,y,this.gates[r],tended,this.time);
  }
  if (this.beeRow<0 && this.selected!==5) {
    rect(c,101,86,93,94,9,'#fff27a56','#fff2a2');
    sprite(c,this.selected,148,142,85,0,false,.67);
    rect(c,205,105,308,53,15,'#263b27ea');
    txt(c,`← 点击种下${PLANTS[this.selected].name}`,359,132,27,'#fff0ae');
  }
  for(const p of this.plants){shadow(c,p.x,p.y+21);sprite(c,PLANTS[p.kind].id,p.x,p.y+6,90+(reducedMotion()?0:Math.sin(this.time*3+p.col)*2));if(p.hp<p.max)health(c,p.x,p.y+39,p.hp,p.max)}for(const e of this.enemies){shadow(c,e.x,e.y+23,25+e.kind*6);sprite(c,e.kind===2?16:5,e.x,e.y+8,78+e.kind*19,Math.sin(this.time*5+e.row)*.045);if(e.slow>0){circle(c,e.x,e.y+26,30,'#71e7ff33')}health(c,e.x,e.y-43-e.kind*6,e.hp,e.max,48,'#e9a0ca')}for(const b of this.bullets){circle(c,b.x,b.y,8,b.ice?'#b8f7ff':'#d2f36d','#efffc1');circle(c,b.x-8,b.y,5,'#e3fdb044')}for(const s of this.suns){circle(c,s.x,s.y,27,'#fed35c','#fff3b8');txt(c,'☀',s.x,s.y,36,'#fff4ae')}this.effects(c)}
}

function gardenBadge(c, y, active, tended, time) {
  const petal = active ? '#fff2aa' : '#a5b8b1';
  shadow(c,48,y+28,35);
  for (let i=0;i<8;i++) {
    const angle = i*Math.PI/4;
    circle(c,48+Math.cos(angle)*28,y+Math.sin(angle)*28,14,petal);
  }
  circle(c,48,y,27,active?'#915027':'#415b51',petal);
  if (active) sprite(c,22,48,y+5,55);
  else txt(c,'×',48,y,34,'#dae3db');
  if (!tended) return;

  const lift = reducedMotion() ? 0 : Math.sin(time*5)*4;
  c.save();
  c.translate(80,y-16+lift);
  circle(c,-8,-16,11,'#dcffff','#578080');
  circle(c,8,-16,11,'#dcffff','#578080');
  rect(c,-24,-12,48,31,15,'#ffcb34','#653319');
  line(c,[{x:-10,y:-9},{x:-10,y:16}],'#663019',7);
  line(c,[{x:1,y:-9},{x:1,y:16}],'#663019',6);
  circle(c,13,0,4,'#422514');
  c.restore();
}
