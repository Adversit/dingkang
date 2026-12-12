import {Garden, Carrot, Frontline} from './defense.mjs';
import {Potato, Night} from './survival.mjs';
import {Runner, Merge, Bricks, Conquest, Archery} from './arcade.mjs';
import {Arrows, Parking} from './puzzles.mjs';
import {circle, line, txt, rect, sprite, reducedMotion} from './core.mjs';
import {terrain} from './terrain.mjs';

// A run samples one layout puzzle, one moving challenge, and a precision finish.
// A fresh rotation exposes every variation in four runs, even after a loss.
const groups = [
  ['garden','carrot','merge','conquest'],
  ['frontline','potato','night','runner'],
  ['arrows','bricks','parking','archery'],
];

export function routeAt(n) {
  const block = Math.floor(n / 4);
  return groups.map((group,i) => group[(n + (i===0 ? 0 : i===1 ? block : Math.floor(block/4))) % 4]);
}

export function relayRecord(saved) {
  const count = n => Number.isSafeInteger(n) && n>0 ? n : 0;
  return {
    attempts:count(saved?.attempts), clears:count(saved?.clears), best:count(saved?.best),
    fastest:Number.isFinite(saved?.fastest) && saved.fastest > 0 ? saved.fastest : null,
  };
}

export class Relay {
  constructor(route) {
    this.route = route;
    this.index = 0;
    this.score = 0;
    this.left = 30;
    this.elapsed = 0;
    this.state = 'play';
  }
  get task() { return tasks[this.route[this.index]]; }
  tick(dt,game) {
    if (this.state !== 'play') return;
    this.elapsed += Math.min(dt,this.left);
    this.left = Math.max(0,this.left-dt);
    if (this.task.done(game)) {
      this.score += 300 + Math.round(this.left*10);
      this.state = this.index === this.route.length-1 ? 'won' : 'next';
    } else if (this.left===0 || game.done) this.state='lost';
  }
  advance() {
    if (this.state !== 'next') return;
    this.index++;
    this.left=30 + Math.min(10,Math.floor(this.left));
    this.state='play';
  }
  settle(record) {
    const result = relayRecord(record);
    result.best = Math.max(this.score, result.best);
    if (this.state==='won') {
      result.clears++;
      result.fastest = Math.min(result.fastest || Infinity, Math.round(this.elapsed*10)/10);
    }
    return result;
  }
}

const beds = [
  {label:'向阳花',price:50}, {label:'种子炮',price:100},
  {label:'铁栗盾',price:75}, {label:'冰晶花',price:150}
];

// Unlike the survival garden, each row is one item on a fixed price order.
class Harvest extends Garden {
  constructor(ui) {
    super(ui);
    this.sun=400;
    this.wave=1;
    this.info();
  }
  info() {
    this.hud([['剩余阳光',this.sun],['已种行数',this.plants.length+' / 5']]);
    this.controls(beds.map((plant,index)=>({
      id:String(index),label:plant.label,sub:plant.price+' 阳光',selected:this.selected===index,
    })));
  }
  action(id) { if (beds[id]) {this.selected=+id;this.info()} }
  onPointer(type,x,y) {
    this.pointer.down=type==='down';
    if (type!=='down'||x<100||x>=860||y<85||y>=565) return;
    const row=Math.floor((y-85)/96);
    const old=this.plants.find(p=>p.row===row);
    if (old) {
      this.sun+=beds[old.kind].price;
      this.plants.splice(this.plants.indexOf(old),1);
    }
    if (old?.kind!==this.selected) {
      if (this.sun>=beds[this.selected].price) {
        const col=Math.floor((x-100)/95);
        this.plants.push({x:147.5+col*95,y:133+row*96,row,col,kind:this.selected});
        this.sun-=beds[this.selected].price;
      } else this.toast('阳光不够，点已种的同类植物可以收回');
    }
    this.sfx('place');
    this.info();
  }
  update(dt) { this.tick(dt); }
  draw(c) {
    terrain(this,c,0);
    for(let row=0;row<5;row++) {
      const p=this.plants.find(a=>a.row===row), y=133+96*row;
      if (p) {
        rect(c,101,y-46,758,92,7,'#054a4259','#fff3b4');
        sprite(c,p.kind,p.x,y+5,95);
      }
      circle(c,46,y,35,'#473b2a','#ffce78');
      txt(c,p ? beds[p.kind].price : '+',46,y,27,'#ffdc88');
    }
  }
}

const lanterns = [[135,255],[160,420],[380,275],[385,525],[615,105],[620,340],[620,520],[850,320],[855,130]];
const paths = [[0,1],[0,2],[1,3],[2,3],[2,4],[2,5],[3,6],[4,5],[4,8],[5,6],[5,7],[6,7],[7,8]];
class SnowTrail extends Carrot {
  constructor(ui) {
    super(ui);
    this.trail=[0];
    this.info();
  }
  info() {
    if (!this.trail) return;
    this.hud([['点亮雪灯',this.trail.length+' / 9']]);
    this.controls([{id:'undo',label:'退一步',disabled:this.trail.length===1},{id:'reset',label:'清空线路'}]);
  }
  action(id) {
    if (id==='reset') this.trail=[0];
    else if(this.trail.length>1) this.trail.pop();
    this.info();
  }
  onPointer(type,x,y) {
    this.pointer.down=type!=='up';
    if (type==='up') return;
    const i=lanterns.findIndex(([lx,ly])=>Math.hypot(x-lx,y-ly)<57);
    const prev=this.trail.at(-1);
    if (i<0||i===prev) return;
    if (this.trail.at(-2)===i && type==='down') return this.action('undo');
    if (this.trail.includes(i)||!paths.some(pair=>pair.includes(prev)&&pair.includes(i))) {
      if(type==='down') this.toast('沿亮点之间的线走，不能重复经过');
      return;
    }
    this.trail.push(i);
    this.sfx('collect');
    this.info();
  }
  update(dt) { this.tick(dt); }
  draw(c) {
    terrain(this,c,'snow');
    const xy=i=>({x:lanterns[i][0],y:lanterns[i][1]});
    for(const pair of paths) line(c,pair.map(xy),'#386582bb',8,[10,14]);
    line(c,this.trail.map(xy),'#fff3a7',14);
    lanterns.forEach(([x,y],i)=>{
      const lit=this.trail.includes(i);
      circle(c,x,y,44,lit?'#705233':'#23455c',lit?'#ffe89a':'#d3edff');
      if(i===this.trail.at(-1)) sprite(c,6,x,y+6,94);
      else if(lit) sprite(c,22,x,y+5,65);
      else txt(c,'✧',x,y,42,'#c5f3ff');
    });
  }
}

class LanternCatch extends Frontline {
  constructor(ui) {
    super(ui);
    this.collected=0;
    this.lights=[];
    this.dropIn=.3;
    this.info();
  }
  info() {this.hud([['接住月灯',(this.collected||0)+' / 5']]);this.controls([])}
  onPointer(type,x,y) {
    super.onPointer(type,x,y);
    this.p.x=Math.max(48,Math.min(912,x));
  }
  update(dt) {
    this.tick(dt);
    if(this.keys.ArrowLeft||this.keys.a) this.p.x=Math.max(48,this.p.x-530*dt);
    if(this.keys.ArrowRight||this.keys.d) this.p.x=Math.min(912,this.p.x+530*dt);
    this.dropIn-=dt;
    if(this.dropIn<=0) {
      this.dropIn=1.45;
      const x=100+Math.random()*760;
      this.lights.push({x,y:10,speed:180+15*this.collected});
    }
    for(const drop of this.lights) {
      drop.y+=dt*drop.speed;
      if (Math.abs(drop.y-this.p.y)<58&&Math.abs(drop.x-this.p.x)<74) {
        drop.y=700;
        this.collected++;
        this.sfx('collect');
        this.emit(this.p.x,this.p.y-72,'#ffff92',24);
        this.info();
      }
    }
    this.lights=this.lights.filter(d=>d.y<650);
  }
  draw(c) {
    super.draw(c);
    for(const l of this.lights) {
      circle(c,l.x,l.y,38,'#ffdc7166','#ffdf99');
      sprite(c,22,l.x,l.y+7,64);
    }
  }
}

// The trail changes after each pickup, keeping the next destination visible.
function beacon(game,c,x,y,n) {
  const r = reducedMotion()?35:36+Math.sin(game.time*4)*3;
  circle(c,x,y,r+9,'#ffdf6b42');
  circle(c,x,y,r,'#ffe891','#ffeebb');
  txt(c,n,x,y,32,'#633918');
}
const route = [[-260,-90],[124,-162],[274,110],[-168,152],[0,0]];
class Courier extends Night {
  constructor(ui) {
    super(ui);
    Object.assign(this.p,{x:480,y:310});
    this.camera={x:0,y:0};
    this.collected=0;
    this.info();
  }
  info(){this.hud([['点亮月印',(this.collected||0)+' / 5']]);this.controls([])}
  update(dt) {
    this.tick(dt);
    if(this.pointer.down) {
      const dx=this.pointer.x-this.p.x,dy=this.pointer.y-this.p.y;
      const stride=Math.min(1,dt*276/(Math.hypot(dx,dy)||1));
      this.p.x+=dx*stride;
      this.p.y+=dy*stride;
    } else this.movePlayer(this.p,dt,236);
    this.p.x=Math.min(905,Math.max(55,this.p.x));
    this.p.y=Math.min(556,Math.max(60,this.p.y));
    this.camera={x:0,y:0};
    const [dx,dy]=route[this.collected];
    if (Math.hypot(this.p.x-480-dx,this.p.y-310-dy)<56) {
      this.collected++;
      this.sfx('collect');
      this.emit(this.p.x,this.p.y,'#ffdf9e',15);
      this.info();
    }
  }
  draw(c) {
    super.draw(c);
    const target=route[this.collected];
    if (!target) return;
    const [dx,dy]=target,x=480+dx,y=310+dy;
    line(c,[this.p,{x,y}],'#f9ee84a1',3,[9,8]);
    beacon(this,c,x,y,this.collected+1);
  }
}
class Forager extends Potato {
  constructor(ui) {
    super(ui);
    this.coins=route.map(([dx,dy])=>({x:480+dx,y:310+dy}));
    this.coins.pop();
    this.info();
  }
  info(){this.hud([['收集星币',Math.floor(this.cash/3)+' / 4']]);this.controls([{id:'dash',label:'翻滚',disabled:this.dash>0}])}
  update(dt) {
    super.update(dt);
    // This is one collection round. Everyday expedition shops stay in the campaign.
    this.waveTime=0;
  }
}

class Targets extends Archery {
  onPointer(type,x,y) {
    this.pointer.down=type!=='up';
    if (type!=='up'||!this.ready) return;
    // Snap the short challenge to the closest visible bell. The full game
    // retains free dragging, wind, skill choices and moving targets.
    const bell=this.targets.filter(t=>!t.dead).sort((a,b)=>
      Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    if(!bell || Math.hypot(bell.x-x,bell.y-y)>88) return this.toast('轻点圆形铃铛');
    this.ring(bell);
  }
  ring(bell) {
    this.pierce=true;
    const travel=1.08;
    this.aim={x:this.origin.x+(bell.x-this.origin.x-this.wind*travel**2/2)/travel/1.2,
      y:this.origin.y+(bell.y-this.origin.y-170*travel**2)/travel/1.2};
    this.shoot();
  }
  info(){this.hud([['响铃',this.hits+' / 3']]);this.controls([{id:'bell',label:'点下一只铃',disabled:!this.ready}])}
  action(id){
    const bell=this.targets.find(t=>!t.dead);
    if(id==='bell'&&bell&&this.ready)this.ring(bell);
  }
  draw(c) {
    super.draw(c);
    this.targets.forEach((t,i)=>{
      if (!t.dead) {
        circle(c,t.x,t.y,42,'#8a4c27','#ffd272');
        beacon(this,c,t.x,t.y,i+1);
      }
    });
  }
}

class SparkBricks extends Bricks {
  constructor(ui) {
    super(ui);
    this.blocks=Array.from({length:9},(_,i)=>({
      x:120+i*90, y:i%2?210:155, w:80,h:50,hp:1,max:1,kind:'brick',
    }));
    this.ballCount=4;
    this.broken=0;
    this.info();
  }
  info() {
    this.hud([['打碎晶石',(this.broken||0)+' / 4']]);
    this.controls([{id:'shoot',label:'发射',disabled:this.firing},{id:'recall',label:'提前召回',disabled:!this.firing}]);
  }
  endRound() {
    this.firing=false;
    this.launchX=this.nextX??this.launchX;
    this.info();
  }
  update(dt) {
    super.update(dt);
    this.broken=9-this.blocks.length;
  }
}

export const tasks = {
  garden: {
    title:'花田账本',goal:'每行种一株，正好用完 400 阳光。选卡再点草地，同类再点可收回。',
    play:Harvest,done:g=>g.plants.length===5&&g.sun===0,
  },
  carrot: {
    title:'雪灯一笔连',goal:'从萝卜出发，沿线依次点亮九盏灯。每盏只能经过一次。',
    play:SnowTrail,done:g=>g.trail.length===9,
  },
  merge: {
    title:'双星升阶',goal:'点两座同级哨塔可合成。凑够四座一级塔，把它们合成一座三级塔。',
    play:Merge,done:g=>g.turrets.some(t=>t?.lv>=3),
  },
  conquest: {
    title:'三岛连心',goal:'点数字较小的浅色城堡派出蓝队。让三座岛都归蓝队。',
    play:Conquest,done:g=>g.nodes.filter(n=>n.owner===1).length>=3,
  },
  frontline:{
    title:'星雨接灯',goal:'在画面上左右滑动，让机器人接住五盏落灯。',
    play:LanternCatch,done:g=>g.collected>=5,
  },
  potato:{
    title:'林间拾星',goal:'按住并拖动摇杆，靠近并收集四枚星币。伙伴会自动保护你。',
    play:Forager,done:g=>g.cash>=12,
  },
  night:{
    title:'月印巡游',goal:'按住光点引导法师前进，跟随虚线依次点亮五枚月印。',
    play:Courier,done:g=>g.collected>=5,
  },
  runner:{
    title:'集结三十人',goal:'左右滑动，选择人数增长更多的门，让队伍达到 30 人。',
    play:Runner,done:g=>g.army>=30,
  },
  arrows:{
    title:'灯阵寻路',goal:'点前方没有阻挡的箭头，送走全部方块。',
    play:Arrows,done:g=>g.board.every(a=>a.removed),
  },
  bricks:{
    title:'弹珠摘星',goal:'轻点瞄准并发射，打碎四块晶石。失手时可以提前召回。',
    play:SparkBricks,done:g=>g.broken>=4,
  },
  parking:{
    title:'街市疏通',goal:'沿车身拖动腾出道路，把红车移动到右边的出口。',
    play:Parking,done:g=>g.cars[0].x===4,
  },
  archery:{
    title:'暮色三响',goal:'逐个轻点山谷里的三只金铃，送出最后一束光。',
    play:Targets,done:g=>g.hits>=3,
  },
};
