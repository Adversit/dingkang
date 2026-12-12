import {terrain} from '../terrain.mjs';
import {BaseGame, dist, rect, circle, txt, line, health, sprite, shadow, reducedMotion} from '../core.mjs';

const path = [[-25,145],[270,145],[270,415],[510,415],[510,215],[745,215],[745,500],[975,500]].map(([x,y])=>({x,y}));
const nodes = [[135,255],[160,420],[380,275],[385,525],[615,105],[620,340],[620,520],[850,320],[855,130]].map(([x,y])=>({x,y}));
const rings = [{x:270,y:285},{x:745,y:360}];
const towers = [
  {name:'连弩塔',cost:80,range:180,rate:.47,damage:20,id:9,icon:'➶'},
  {name:'冰晶塔',cost:100,range:155,rate:.8,damage:15,id:7,icon:'❄'},
  {name:'轰鸣炮',cost:140,range:175,rate:1.2,damage:46,id:8,icon:'●'},
];
const radius = 145;

function snowflake(c,x,y,ready) {
  circle(c,x,y+6,43,'#14416175');
  circle(c,x,y,43,ready?'#037caf':'#62899b',ready?'#ecffff':'#bed6df');
  circle(c,x,y,37,'#ffffff12','#bfeaff');
  c.save();
  c.translate(x,y);
  for(let k=0;k<6;k++) {
    c.rotate(Math.PI/3);
    line(c,[{x:0,y:0},{x:0,y:28}],'#fff',4);
    line(c,[{x:-8,y:22},{x:0,y:14},{x:8,y:22}],'#fff',3);
  }
  c.restore();
}

export class Carrot extends BaseGame {
  constructor(ui) {
    super(ui);
    this.gold=240;
    this.lives=12;
    this.wave=0;
    this.towers=[];
    this.enemies=[];
    this.bullets=[];
    this.selected=0;
    this.node=null;
    this.remaining=0;
    this.active=false;
    this.charged=false;
    this.info();
  }

  info() {
    this.hud([['金币',this.gold],['萝卜生命',this.lives],['波次',this.wave+' / 8'],['冰阵',this.charged?'可用一次':this.active?'已释放':'待开波']]);
    const t=this.towers.find(t=>t.node===this.node);
    this.controls([
      ...(!this.towers.length?[{id:'auto',label:'快速布防',sub:'两座连弩塔 · 160 金币',icon:'✦',disabled:this.gold<160}]:[]),
      {id:'wave',label:this.active?'正在守护':'开始下一波',sub:this.active?'点雪花冰封来敌':'守住 8 波',icon:'▶',disabled:this.active},
      ...towers.map((p,i)=>({id:String(i),label:p.name,sub:p.cost+' 金币',icon:p.icon,selected:i===this.selected})),
      ...(t?[
        {id:'upgrade',label:t.lv<4?'升到 '+(t.lv+1)+' 级':'已满级',sub:t.lv<4?60*t.lv+' 金币':'',icon:'↑',disabled:t.lv>=4||this.gold<60*t.lv},
        {id:'sell',label:'出售',sub:'返还 '+Math.floor(t.spent*.7)+' 金币',icon:'↶'}
      ]:[])
    ]);
  }

  build(i,kind) {
    const def=towers[kind];
    if(this.gold<def.cost) return this.toast('金币不足，击退来敌可获得金币');
    this.gold-=def.cost;
    this.towers.push({...nodes[i],node:i,kind,lv:1,spent:def.cost,timer:0});
    this.sfx('place');
    this.emit(nodes[i].x,nodes[i].y,'#dcf5f2');
  }

  action(id) {
    if(this.frozen) return;
    const t=this.towers.find(t=>t.node===this.node);
    if(id==='auto') {
      if(this.towers.length||this.gold<160) return;
      this.build(2,0);
      this.build(5,0);
      this.node=null;
    } else if(id==='wave') {
      if(this.active||this.wave>=8) return;
      this.wave++;
      this.remaining=5+this.wave;
      this.active=this.charged=true;
      this.spawnTimer=.3;
      this.node=null;
      this.toast('第 '+this.wave+' 波 · 点亮起的雪花，冻住三只可得 30 金币');
    } else if(id==='upgrade') {
      if(!t||t.lv>=4||this.gold<60*t.lv) return;
      this.gold-=60*t.lv;
      t.spent+=60*t.lv;
      t.lv++;
      this.emit(t.x,t.y,'#ffe399');
      this.sfx('upgrade');
    } else if(id==='sell') {
      if(!t) return;
      this.gold+=Math.floor(t.spent*.7);
      this.towers.splice(this.towers.indexOf(t),1);
      this.node=null;
      this.sfx('collect');
    } else if(['0','1','2'].includes(id)) {
      this.selected=+id;
      this.node=null;
    }
    this.info();
  }

  freeze(ring) {
    if(!this.charged) return this.toast(this.active?'本波冰阵已用完':'开波后可用一次冰阵');
    const caught=this.enemies.filter(e=>dist(e,ring)<=radius);
    if(!caught.length) return this.toast('等敌人靠近雪花再点，机会还在');
    for(const e of caught) {
      e.ice=2.6;
      this.damage(e,24);
    }
    this.charged=false;
    if(caught.length>=3) this.gold+=30;
    this.sfx('upgrade');
    this.emit(ring.x,ring.y,'#ecffff',45,260);
    this.toast('冻住 '+caught.length+' 只'+(caught.length>=3?' · +30 金币':''));
    this.info();
  }

  onPointer(type,x,y) {
    if(this.frozen) return;
    super.onPointer(type,x,y);
    if(type!=='down') return;
    const ring=rings.find(n=>dist(n,{x,y})<55);
    if(ring) return this.freeze(ring);
    const i=nodes.findIndex(n=>dist(n,{x,y})<54);
    this.node=i<0?null:i;
    if(i>=0&&!this.towers.some(t=>t.node===i)) this.build(i,this.selected);
    this.info();
  }

  advance(dt) {
    if(this.remaining>0) {
      this.spawnTimer-=dt;
      if(this.spawnTimer<=0) {
        this.spawnTimer=.68;
        this.remaining--;
        const kind=this.wave>=4&&this.remaining%5===0?2:this.remaining%4===1?1:0;
        const hp=44+this.wave*11+(kind===2?85:0);
        this.enemies.push({...path[0],seg:0,hp,max:hp,speed:[136,180,110][kind],kind,ice:0,slow:0});
      }
    }
    for(const e of this.enemies) {
      if(e.ice>0) {
        e.ice-=dt;
        continue;
      }
      e.slow=Math.max(0,e.slow-dt);
      const to=path[e.seg+1], d=dist(e,to), step=e.speed*(e.slow>0?.45:1)*dt;
      if(d<=step) {
        e.x=to.x;
        e.y=to.y;
        if(++e.seg===path.length-1) {
          e.dead=true;
          this.lives=Math.max(0,this.lives-(e.kind===2?2:1));
          this.flash=.3;
          this.sfx('hurt');
        }
      } else {
        e.x+=(to.x-e.x)/d*step;
        e.y+=(to.y-e.y)/d*step;
      }
    }
  }

  defend(dt) {
    for(const t of this.towers) {
      t.timer-=dt;
      if(t.timer>0) continue;
      const def=towers[t.kind];
      const target=this.enemies.filter(e=>!e.dead&&dist(e,t)<def.range+t.lv*12).sort((a,b)=>
        b.seg-a.seg || dist(a,path[a.seg+1])-dist(b,path[b.seg+1]))[0];
      if(!target) continue;
      t.timer=def.rate/(1+(t.lv-1)*.2);
      this.bullets.push({x:t.x,y:t.y-20,target,kind:t.kind,damage:def.damage*(1+(t.lv-1)*.65)});
      this.sfx('shoot',.15);
    }
    this.bullets=this.bullets.filter(b=>{
      if(b.target.dead) return false;
      const d=dist(b,b.target);
      if(d>18) {
        b.x+=(b.target.x-b.x)/d*510*dt;
        b.y+=(b.target.y-b.y)/d*510*dt;
        return true;
      }
      this.damage(b.target,b.damage);
      if(b.kind===1) b.target.slow=2;
      if(b.kind===2) {
        for(const e of this.enemies) if(e!==b.target&&!e.dead&&dist(e,b.target)<110) this.damage(e,b.damage*.65);
        this.emit(b.target.x,b.target.y,'#ffc47c',15,130);
        this.sfx('explosion',.35);
      }
      return false;
    });
  }

  update(dt) {
    if(this.frozen) return;
    this.tick(dt);
    if(!this.active) return;
    const gold=this.gold, lives=this.lives;
    this.advance(dt);
    this.defend(dt);
    this.enemies=this.enemies.filter(e=>{
      if(e.dead) return false;
      if(e.hp>0) return true;
      e.dead=true;
      this.gold+=13+e.kind*5;
      this.score+=20+e.kind*15;
      this.emit(e.x,e.y,'#bce9ed');
      return false;
    });
    if(this.lives<=0) {
      this.info();
      return this.finish(false,'萝卜在第 '+this.wave+' 波失守。试试快速布防，把冰阵留给扎堆的敌人。');
    }
    if(!this.remaining&&!this.enemies.length) {
      this.active=this.charged=false;
      this.bullets=[];
      this.gold+=45;
      if(this.wave===8) {
        this.score+=this.lives*100;
        this.info();
        return this.finish(true,'八波守护成功！萝卜剩余 '+this.lives+' 点生命。');
      }
      this.sfx('collect');
      this.toast('本波结束 · +45 金币，点塔升级或开始下一波');
    }
    if(this.gold!==gold || this.lives!==lives) this.info();
  }

  draw(c) {
    terrain(this,c,'snow');
    line(c,path,'#6f9aa9',86);
    line(c,path,'#e3f8ff',70);
    line(c,path,'#98cbdc',5,[14,22]);
    for(const ring of rings) {
      const available=this.charged ? this.enemies.filter(e=>dist(e,ring)<=radius).length : 0;
      if(available) {
        circle(c,ring.x,ring.y,radius,'#007eb221','#1aa4cb');
        const side=ring===rings[0]?-1:1;
        rect(c,ring.x+side*80-37,ring.y+35,74,42,16,available>=3?'#73512a':'#174263');
        txt(c,available+' 只',ring.x+side*80,ring.y+56,26,'#ffefa1');
      }
      snowflake(c,ring.x,ring.y,available);
    }
    nodes.forEach((n,i)=>{
      const empty=!this.towers.some(t=>t.node===i);
      circle(c,n.x,n.y+6,47,'#51879a');
      circle(c,n.x,n.y,47,'#d9f4fc','#f4ffff');
      if(empty) {
        circle(c,n.x,n.y,36,'#c0e4ef','#89bed1');
        txt(c,'+',n.x,n.y,48,'#275a79');
      }
    });
    for(const t of this.towers) {
      if(t.node===this.node) circle(c,t.x,t.y,towers[t.kind].range+t.lv*12,'#40c4e521','#207999');
      shadow(c,t.x,t.y+18);
      sprite(c,towers[t.kind].id,t.x,t.y+1,99);
      rect(c,t.x-30,t.y+33,60,29,12,'#234359');
      txt(c,t.lv+' 级',t.x,t.y+47,21,'#fff1aa');
    }
    for(const e of this.enemies) {
      sprite(c,e.kind===2?16:e.kind===1?14:5,e.x,e.y+7,e.kind===2?84:65,e.ice>0||reducedMotion()?0:Math.sin(this.time*6)*.06);
      if(e.ice>0) rect(c,e.x-34,e.y-34,68,68,16,'#68daff69','#e0ffff');
      health(c,e.x,e.y-34,e.hp,e.max,48,'#a054a8');
    }
    for(const b of this.bullets) circle(c,b.x,b.y,b.kind===2?10:6,['#e9b348','#5be4ff','#dc9862'][b.kind]);
    sprite(c,6,912,507,97);
    const prompt=this.active?(this.charged?'点雪花冰封来敌':'冰阵下波恢复'):this.towers.length?'点开始下一波':'点 ＋ 建塔或快速布防';
    rect(c,28,28,360,58,24,'#194365');
    txt(c,prompt,208,57,30,'#fff4bc');
    this.effects(c);
  }
}
