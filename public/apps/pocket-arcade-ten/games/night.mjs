import {BaseGame,clamp,dist,circle,line,rect,txt,reducedMotion} from '../core.mjs';
import {chartNames,panorama,glow,glint,melody,colors,marks,kite} from '../art.mjs';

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

function star(c,{x,y,lit,note}) {
  const tone=lit?'#a0ffe1':colors[note];
  if (!lit) glow(c,x,y,100,'#ffce57c9');
  circle(c,x,y,54,lit?'#1c4059':'#342349',tone);
  c.beginPath();
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5-Math.PI/2,r=j%2?27:46;
    c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
  }
  c.closePath();c.fillStyle=lit?'#7de7cf':'#ffe280';c.fill();
  if(lit)line(c,[{x:x-12,y},{x:x-2,y:y+9},{x:x+14,y:y-9}],'#153956',6);
  else txt(c,marks[note],x,y+3,33,'#4f3352');
}

export class Night extends BaseGame {
  constructor(ui) {
    super(ui);
    this.p={x:480,y:310};
    this.hp=3;
    this.collected=0;
    this.started=false;
    this.immune=0;
    this.phrase=[];
    this.nextChart();
    this.info();
  }

  nextChart() {
    const index=this.collected/4;
    this.chart=this.ui.order?.[index] ?? index;
    this.stars=charts[this.chart].map(([x,y],i)=>({x,y,lit:false,note:(i+this.chart+1)%3}));
    this.shades=shades.slice(0,index+1).map(([x,y])=>({x,y}));
    this.beacon=this.stars.reduce((a,b)=>dist(a,this.p)<dist(b,this.p)?a:b);
    this.charged=true;
    this.ice=0;
    this.immune=Math.max(this.immune,1);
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
    this.started=true;
    this.pointer.x=clamp(x,42,918);
    this.pointer.y=clamp(y,72,568);
    // The outlined star is wider than the collection radius. Aim a tap
    // at its centre, while keeping the free steering of a held finger.
    this.target=null;
    if(type==='up') {
      const point=this.stars.find(s=>!s.lit&&dist(s,this.pointer)<=68)??this.pointer;
      this.target={x:point.x,y:point.y};
    }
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
      this.phrase.push(point.note);
      this.emit(point.x,point.y,'#ffe591',22,160);
      this.sfx(['place','collect','upgrade'][point.note]);
      if(this.collected===12) {
        this.score+=this.hp*100+Math.max(0,Math.ceil(45-this.time))*10;
        this.info();
        return this.finish(true,'三幅星座都亮了！余下 '+this.hp+' 颗心。');
      }
      if(this.collected%4===0) {
        const heal=this.hp<3;
        if(heal)this.hp++;
        this.nextChart();
        this.toast(heal?'星图点亮！恢复 1 颗心，冻结已充能':'星图点亮！冻结已充能，又来了一只夜影');
        break;
      }
    }
    for(const [i,s] of this.shades.entries()) {
      if(this.ice>0)break;
      approach(s,this.p,(80+i*10)*dt);
      if(this.immune>0||dist(s,this.p)>51)continue;
      this.hp--;
      this.flash=.2;
      this.sfx('hurt');
      this.immune=2;
      s.x=this.p.x<480?870:90;
      s.y=this.p.y<310?502:112;
    }
    this.info();
    if(!this.hp)return this.finish(false,'夜影追上了你。快被围住时，点月光新星冻住它们。');
    if(this.time>=45)this.finish(false,'时间到了，还差 '+(12-this.collected)+' 颗星。试试先收集相邻的星。');
  }

  draw(c) {
    panorama(c,this,1);
    melody(c,this.phrase,this.collected);
    for (const [i,a] of this.stars.entries()) {
      const b=this.stars[(i+1)%4],lit=a.lit&&b.lit;
      line(c,[a,b],lit?'#a6ffea':'#f8eaff78',lit?7:4,lit?[]:[10,12]);
    }
    if(!this.started) {
      const {x,y}=this.beacon;
      line(c,[this.p,this.beacon],'#fff7cd',6,[4,17]);
      const r=72+(reducedMotion()?0:Math.sin(this.time*4)*7);
      circle(c,x,y,r,'#fff3bc1c','#fff1a5');
      glint(c,x,y-r,15,'#fff9bf');
    }
    for(const pt of this.stars)star(c,pt);
    const destination=this.pointer.down?this.pointer:this.target;
    if(destination) {
      line(c,[this.p,destination],'#dbfff5',5,[6,10]);
      circle(c,destination.x,destination.y,19,'#cbfeff22','#baf7ff');
    }
    for(const s of this.shades) {
      const x=s.x,y=s.y+(reducedMotion()||this.ice?0:Math.sin(this.time*4)*4);
      glow(c,x,y,82,this.ice?'#84ddfcad':'#ff567b97');
      circle(c,x,y,46,this.ice?'#84ddfc66':'#fb77a630',this.ice?'#c5f4ff':'#f97499');
      for(const dx of [-27,27])circle(c,x+dx,y+7,17,'#23142f');
      circle(c,x,y,35,'#23142f');
      for(const sign of [-1,1]) line(c,[{x:x+sign*19,y:y-7},{x:x+sign*7,y:y+2}],this.ice?'#aeedff':'#ff657f',8);
      if(this.ice)glint(c,x,y+15,13,'#beefff');
    }
    if(this.immune>0&&this.started)circle(c,this.p.x,this.p.y,54,'#a4ebff12','#a4ebff');
    kite(c,this.p.x,this.p.y);
    rect(c,200,635,560,80,40,'#101134b0');
    const label=!this.started?'点一颗星出发':this.ice?'夜影冻结 '+Math.ceil(this.ice)+' 秒':chartNames[this.chart]+'  '+(Math.floor(Math.min(11,this.collected)/4)+1)+' / 3';
    txt(c,label,480,678,44,'#fff3c3');
    this.effects(c);
  }
}
