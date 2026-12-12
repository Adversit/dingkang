import {BaseGame, clamp, dist, circle, line, rect, shadow, sprite, txt, reducedMotion} from '../core.mjs';

const charts = [
  [[225,160],[704,155],[730,460],[244,469]],
  [[142,315],[420,125],[822,286],[488,508]],
  [[732,465],[482,148],[231,456],[482,371]],
];
const shades = [[845,324],[113,325],[480,530]];

function approach(p,target,step) {
  const distance=dist(p,target);
  if (distance<=step) {
    p.x=target.x;
    p.y=target.y;
    return true;
  }
  p.x+=(target.x-p.x)*step/distance;
  p.y+=(target.y-p.y)*step/distance;
  return false;
}

function star(c,x,y,lit) {
  const gold=lit?'#acffef':'#ffdf72';
  circle(c,x,y,54,lit?'#98ffe00d':'#f8c76126');
  circle(c,x,y,43,lit?'#193957':'#794e55',gold);
  c.beginPath();
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5-Math.PI/2, r=j%2?16:34;
    c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
  }
  c.closePath();
  c.fillStyle=gold;
  c.fill();
  if (lit) line(c,[{x:x-12,y},{x:x-2,y:y+9},{x:x+14,y:y-9}],'#164353',6);
}

function sky(c) {
  const glow=c.createRadialGradient(480,200,60,480,200,530);
  glow.addColorStop(0,'#5e528a');
  glow.addColorStop(.65,'#302f63');
  glow.addColorStop(1,'#131834');
  c.fillStyle=glow;
  c.fillRect(0,0,960,620);
  circle(c,480,103,88,'#ffd68a12');
  circle(c,480,103,68,'#ffebc9');
  circle(c,506,84,65,'#49467b');
  for(let row=0;row<3;row++) {
    c.beginPath();
    c.moveTo(0,620);
    for(let x=0;x<=960;x+=60) {
      c.lineTo(x,474+row*59+Math.cos(x*.024+row*3)*30-(x%120?50:0));
    }
    c.lineTo(960,620);
    c.fillStyle=['#453d73','#302e59','#1c2147'][row];
    c.fill();
  }
}

export class Night extends BaseGame {
  constructor(ui) {
    super(ui);
    this.p={x:480,y:310};
    this.hp=3;
    this.collected=0;
    this.started=false;
    this.immune=0;
    if(!ui.relay)this.nextChart();
    this.info();
  }

  nextChart() {
    const index=this.collected/4;
    this.stars=charts[index].map(([x,y])=>({x,y,lit:false}));
    this.shades=shades.slice(0,index+1).map(([x,y])=>({x,y}));
    this.charged=true;
    this.ice=0;
    this.immune=1;
  }

  info() {
    this.hud([['生命','♥'.repeat(this.hp)||'0'],['星光',this.collected+' / 12'],
      ['剩余',Math.max(0,Math.ceil(45-this.time))+' 秒'],['得分',this.score]]);
    this.controls([{id:'pulse',label:'月光新星',icon:'☾',disabled:!this.charged||!this.started,
      sub:this.charged?'冻结夜影 3 秒 · 空格':this.ice>0?'冻结中 · '+Math.ceil(this.ice)+' 秒':'点亮本幅星图后充能'}]);
  }

  onPointer(type,x,y) {
    if(this.frozen)return;
    if(type==='cancel') {
      this.pointer.down=false;
      this.dragStart=null;
      this.target=null;
      return;
    }
    if(type==='down' && (x<0||x>960||y<0||y>620))return;
    if(type!=='down'&&!this.pointer.down)return;
    super.onPointer(type,x,y);
    if(this.ui.relay)return;
    this.started=true;
    this.pointer.x=clamp(x,42,918);
    this.pointer.y=clamp(y,72,568);
    this.target=type==='up'?{x:this.pointer.x,y:this.pointer.y}:null;
  }

  action(id) {
    if(id!=='pulse'||this.frozen||!this.started||!this.charged)return;
    this.charged=false;
    this.ice=3;
    this.sfx('upgrade');
    this.emit(this.p.x,this.p.y,'#a0f8ff',35,270);
    this.info();
  }

  update(dt) {
    if(this.frozen)return;
    const keyboard=this.keys.ArrowLeft||this.keys.ArrowRight||this.keys.ArrowUp||this.keys.ArrowDown
      ||this.keys.a||this.keys.d||this.keys.w||this.keys.s;
    if(keyboard&&!this.pointer.down) {
      this.started=true;
      this.target=null;
      this.movePlayer(this.p,dt,344);
      this.p.y=clamp(this.p.y,72,568);
    }
    if(!this.started)return;
    this.tick(dt);
    if(this.keys[' ']) {
      this.action('pulse');
      this.keys[' ']=false;
    }
    const destination=this.pointer.down?this.pointer:this.target;
    if(destination&&approach(this.p,destination,dt*344))this.target=null;
    this.immune=Math.max(0,this.immune-dt);
    this.ice=Math.max(0,this.ice-dt);
    for(const point of this.stars) {
      if(point.lit||dist(point,this.p)>46)continue;
      point.lit=true;
      this.collected++;
      this.score+=100;
      this.emit(point.x,point.y,'#ffe591',22,160);
      this.sfx('collect');
      if(this.collected===12) {
        this.score+=this.hp*100+Math.max(0,Math.ceil(45-this.time))*10;
        this.info();
        return this.finish(true,'三幅星座都亮了！余下 '+this.hp+' 颗心。');
      }
      if(this.collected%4===0) {
        this.nextChart();
        this.toast('星座点亮！新星已充能，又来了一只夜影');
        break;
      }
    }
    for(const [i,s] of this.shades.entries()) {
      if(this.ice>0)break;
      approach(s,this.p,(97+i*23)*dt);
      if(this.immune>0||dist(s,this.p)>51)continue;
      this.hp--;
      this.flash=.2;
      this.sfx('hurt');
      this.immune=1.5;
      s.x=this.p.x<480?870:90;
      s.y=this.p.y<310?502:112;
    }
    this.info();
    if(!this.hp)return this.finish(false,'夜影追上了你。快被围住时，点月光新星冻住它们。');
    if(this.time>=45)this.finish(false,'时间到了，还差 '+(12-this.collected)+' 颗星。试试先收集相邻的星。');
  }

  draw(c) {
    sky(c);
    for(const pt of this.seed)circle(c,pt.x,pt.y,pt.r*.55,'#fbfaff85');
    if(!this.ui.relay) {
      const points=this.stars;
      for(const [i,a] of points.entries()) {
        const b=points[(i+1)%points.length];
        const lit=a.lit&&b.lit;
        line(c,[a,b],lit?'#a6ffea':'#e5d5f555',lit?6:3,lit?[]:[8,11]);
      }
      for(const s of points)star(c,s.x,s.y,s.lit);
      if(!this.started) {
        rect(c,252,16,456,57,26,'#131936e8');
        txt(c,'点金星出发，躲开夜影',480,44,36,'#ffefbc');
        line(c,[this.p,{x:275,y:190}],'#ffdf8a',5,[9,12]);
      }
      const destination=this.pointer.down?this.pointer:this.target;
      if(destination) {
        line(c,[this.p,destination],'#a3fff5',4,[6,10]);
        circle(c,destination.x,destination.y,19,'#cbfeff22','#baf7ff');
      }
      for(const s of this.shades) {
        const x=s.x,y=s.y+(reducedMotion()||this.ice?0:Math.sin(this.time*4)*4);
        circle(c,x,y,45,this.ice?'#84ddfc66':'#fb77a630',this.ice?'#c5f4ff':'#f97499');
        for(const dx of [-27,27])circle(c,x+dx,y+7,17,'#23142f');
        circle(c,x,y,35,'#23142f');
        for(const sign of [-1,1]) {
          line(c,[{x:x+sign*19,y:y-7},{x:x+sign*7,y:y+2}],this.ice?'#aeedff':'#ff657f',8);
        }
        if(this.ice)txt(c,'❄',x,y+19,33,'#beefff');
      }
      if(this.immune>0&&this.started)circle(c,this.p.x,this.p.y,49,'#a4ebff12','#a4ebff');
    }
    shadow(c,this.p.x,this.p.y+31,35);
    sprite(c,13,this.p.x,this.p.y+6,112);
    this.effects(c);
  }
}
