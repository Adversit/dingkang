import { BaseGame, circle, clamp, line, norm, rect, reducedMotion, txt } from '../core.mjs';
import { terrain } from '../terrain.mjs';

const floor=540;
const speed=620;
const colors=['#186f80','#34558f','#65498e','#923d66','#a34c2d'];

function advance(ball, distance, blocks) {
  const {x,y}=ball;
  ball.x+=ball.vx*distance;
  ball.y+=ball.vy*distance;
  if(ball.x<29 || ball.x>931) {
    ball.x=clamp(ball.x,29,931);
    ball.vx*=-1;
  }
  if(ball.y<28) {ball.y=28;ball.vy=Math.abs(ball.vy)}
  for(const b of blocks) {
    if(b.hp<=0 || Math.abs(ball.x-b.x)>=b.w/2+6 || Math.abs(ball.y-b.y)>=b.h/2+6)continue;
    if(b.kind!=='ball') {
      if(Math.abs(x-b.x)>=b.w/2+6) {ball.vx*=-1;ball.x=x}
      else {ball.vy*=-1;ball.y=y}
    }
    return b;
  }
}

export class Bricks extends BaseGame {
  constructor(ui) {
    super(ui);
    this.blocks=[];
    this.balls=[];
    this.round=1;
    this.ballCount=6;
    this.damageValue=1;
    this.launchX=480;
    this.nextX=null;
    this.firing=false;
    this.aim={x:522,y:130};
    this.addRow([0,1,3,5,6,8],5,1);
    this.addRow([1,2,4,6,7,9],2,7);
    this.info();
  }

  addRow(columns,spark,pickup) {
    for(const b of this.blocks)b.y+=51;
    if(!columns) {
      const start=Math.floor(Math.random()*10);
      columns=Array.from({length:5+Math.floor(this.round/6)},(_,i)=>(start+i*3)%10);
      spark=columns[Math.floor(Math.random()*columns.length)];
      if(this.round%2===0)pickup=(spark+3)%10;
    }
    for(const col of columns) {
      const kind=col===spark?'spark':col===pickup?'ball':'brick';
      const hp=kind==='ball'?1:kind==='spark'?1+Math.floor(this.round/5):this.round+2;
      this.blocks.push({x:77+col*89,y:79,w:81,h:44,hp,kind});
    }
  }

  info() {
    this.hud([['守住底线',this.round+' / 16'],['弹珠',this.ballCount],['伤害',this.damageValue],['得分',this.score]]);
    this.controls([
      {id:'shoot',label:this.firing?'弹珠飞行中':'发射',sub:'拖动瞄准，松开发射',icon:'➶',disabled:this.firing},
      {id:'recall',label:'召回弹珠',sub:'结束本回合',icon:'↶',disabled:!this.firing},
    ]);
  }

  onPointer(type,x,y) {
    if(this.frozen || this.firing || type==='cancel') {
      this.pointer.down=false;
      this.dragStart=null;
      return;
    }
    if(type!=='down' && !this.pointer.down)return;
    super.onPointer(type,x,y);
    if(x<0 || x>960 || y<0 || y>620)return;
    this.aim={x:clamp(x,29,931),y:clamp(y,28,490)};
    if(type==='up')this.shoot();
  }

  action(id) {
    if(this.frozen)return;
    if(id==='shoot')this.shoot();
    if(id==='recall' && this.firing) {
      this.balls=[];
      this.toLaunch=0;
      this.endRound();
    }
  }

  direction() {
    const dx=this.aim.x-this.launchX;
    return norm(dx,Math.min(this.aim.y-570,-Math.abs(dx)*.2));
  }

  preview() {
    const n=this.direction();
    const probe={x:this.launchX,y:570,vx:n.x,vy:n.y};
    const points=[{x:probe.x,y:probe.y}];
    for(let i=0;i<420;i++) {
      const {vx,vy}=probe;
      if(advance(probe,4,this.blocks) || probe.y>573)break;
      if(vx!==probe.vx || vy!==probe.vy)points.push({x:probe.x,y:probe.y});
    }
    points.push({x:probe.x,y:probe.y});
    return points;
  }

  shoot() {
    if(this.frozen || this.firing || !this.blocks.length)return;
    this.pointer.down=false;
    this.shot=this.direction();
    this.toLaunch=this.ballCount;
    this.launchTimer=0;
    this.firing=true;
    this.nextX=null;
    this.info();
    this.sfx('shoot');
  }

  endRound() {
    if(!this.firing)return;
    this.firing=false;
    this.launchX=this.nextX??this.launchX;
    if(this.round===16)return this.finish(true,'守住了十六回合，遗迹的晶灯重新亮起！');
    this.round++;
    this.addRow();
    if(this.blocks.some(b=>b.kind!=='ball' && b.y+b.h/2>=floor))
      return this.finish(false,'晶石越过底线。瞄准最低一排的金色雷纹，击碎它就能震伤整排。');
    this.blocks=this.blocks.filter(b=>b.y+b.h/2<floor);
    this.info();
    if(![5,9,13].includes(this.round))return;
    this.choices('遗迹宝箱','选择一项祝福，继续守住底线',[
      {label:'弹珠集群',desc:'永久增加 3 颗弹珠',icon:'●'},
      {label:'重击宝石',desc:'每次碰撞伤害 +1',icon:'◆'},
      {label:'紧急清扫',desc:'清除最底下两行晶石',icon:'✹'},
    ],i=>{
      if(i===0)this.ballCount+=3;
      if(i===1)this.damageValue++;
      if(i===2) {
        const lowest=Math.max(...this.blocks.map(b=>b.y));
        this.blocks=this.blocks.filter(b=>b.y<lowest-51);
        if(!this.blocks.length)this.addRow();
      }
      this.sfx('upgrade');
      this.info();
    });
  }

  hit(b) {
    if(b.kind==='ball') {
      b.hp=0;
      this.ballCount++;
      this.popup('+1 弹珠',b.x,b.y,'#d4ffe6');
      this.sfx('collect');
      return;
    }
    b.hp-=this.damageValue;
    this.score+=5;
    if(b.kind==='spark' && b.hp<=0) {
      for(const other of this.blocks) {
        if(other.y===b.y && other.kind==='brick')other.hp-=3*this.damageValue;
      }
      this.popup('整排共振',b.x,b.y,'#ffe797');
      this.sfx('upgrade');
    } else this.sfx('hit',.3);
    this.emit(b.x,b.y,'#a4e5df',4,50);
  }

  update(dt) {
    if(this.frozen)return;
    this.tick(dt);
    if(!this.firing)return;
    this.launchTimer-=dt;
    if(this.toLaunch>0 && this.launchTimer<=0) {
      this.toLaunch--;
      this.launchTimer+=.065;
      this.balls.push({x:this.launchX,y:570,vx:this.shot.x,vy:this.shot.y,age:0});
    }
    const steps=Math.ceil(dt*speed/4);
    const oldScore=this.score;
    for(const ball of this.balls) {
      ball.age+=dt;
      for(let i=0;i<steps;i++) {
        const b=advance(ball,dt*speed/steps,this.blocks);
        if(b)this.hit(b);
        if((ball.y>573 && ball.vy>0) || ball.age>12) {
          this.nextX??=clamp(ball.x,40,920);
          ball.dead=true;
          break;
        }
      }
    }
    this.balls=this.balls.filter(ball=>!ball.dead);
    this.blocks=this.blocks.filter(b=>{
      if(b.hp>0)return true;
      this.score+=20;
      this.emit(b.x,b.y,'#91decf',8);
      return false;
    });
    if(!this.balls.length && !this.toLaunch)this.endRound();
    else if(oldScore!==this.score)this.info();
  }

  draw(c) {
    terrain(this,c,'crystal');
    rect(c,20,20,920,580,18,'#08283244','#79c4be88');
    line(c,[{x:30,y:floor},{x:930,y:floor}],'#ffab89',4,[14,10]);
    for(const b of this.blocks) {
      const {x,y,hp,kind,w,h}=b;
      if(kind==='ball') {
        circle(c,x,y,20,'#196250','#85ffd0');
        line(c,[{x:x-10,y},{x:x+10,y}],'#b2ffce',7);
        line(c,[{x,y:y-10},{x,y:y+10}],'#b2ffce',7);
        continue;
      }
      const spark=kind==='spark';
      const left=x-w/2,top=y-h/2;
      rect(c,left,top+4,w,h,10,'#071e35aa');
      rect(c,left,top,w,h,10,spark?'#ffce60':colors[Math.min(4,Math.floor(hp/4))],spark?'#fff1b5':'#9be1ff');
      line(c,[{x:left+5,y:top+15},{x:left+12,y:top+6},{x:x+22,y:top+6}],'#ffffff50',4);
      if(spark)line(c,[{x:x-14,y:y-14},{x:x-26,y:y+2},{x:x-11,y:y-2},{x:x-22,y:y+14}],'#75340f',5);
      txt(c,hp,x+(spark?10:0),y+2,32,spark?'#592502':'#fff');
    }
    if(!this.firing && !this.done) {
      const points=this.preview();
      line(c,points,'#fff1ad',5,[5,13]);
      const end=points.at(-1);
      circle(c,end.x,end.y,10,'#ffbd42','#fff9d9');
      circle(c,this.launchX,570,16,'#f9ab3c','#fff1a7');
      circle(c,this.launchX-4,565,5,'#fff9de');
      txt(c,'×'+this.ballCount,this.launchX>850?this.launchX-51:this.launchX+51,571,26);
      if(this.round===1 && !this.pointer.down && !this.ui.relay && this.blocks.some(b=>b.kind==='spark')) {
        rect(c,165,265,630,63,28,'#072436ef','#8cd8be');
        txt(c,'拖动瞄准，松开发射 · 雷纹震击整排',480,298,35,'#fff3b5');
      }
    }
    for(const ball of this.balls) {
      const {x,y,vx,vy}=ball;
      if(!reducedMotion())line(c,[{x:x-vx*22,y:y-vy*22},{x,y}],'#ffe59a80',8);
      circle(c,x,y,8,'#ffdf79');
      circle(c,x-2,y-2,3,'#fffdf5');
    }
    if(this.firing && this.nextX!==null)circle(c,this.nextX,578,9,'#ffdb8d');
    this.effects(c);
  }
}
