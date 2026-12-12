import type {ShortDefinition, ShortHost, ShortRound} from './types';

const x = (cell: number) => 52 + cell % 5 * 64;
const y = (cell: number) => 108 + Math.floor(cell / 5) * 64;
const distance = (a: number, b: number) => (Math.abs(x(a)-x(b)) + Math.abs(y(a)-y(b))) / 64;
const directions: Record<string, number> = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-5, ArrowDown:5};
const limit = 11;

class StarFlag implements ShortRound {
  private host: ShortHost;
  private pawn: number;
  private flag: number;
  private goal: number;
  private walls: number[];
  private history: {pawn:number; flag:number}[] = [];
  private slide = 0;
  private blocked = false;
  result?: ShortRound['result'];

  constructor(host: ShortHost) {
    this.host = host;
    const orientation = Math.floor(host.random()*8);
    const place = (cell: number) => {
      let col = cell%5, row = Math.floor(cell/5);
      if (orientation >= 4) col = 4-col;
      for (let i=0; i<orientation%4; i++) [col,row] = [4-row,col];
      return row*5+col;
    };
    this.pawn = place(22);
    this.flag = place(17);
    this.goal = place(8);
    this.walls = [0,4,10,13,19,23].map(place);
  }

  get score() {
    const progress = Math.max(0,3-distance(this.flag,this.goal));
    return progress*50 + (this.result?.won ? (limit-this.history.length)*10 : 0);
  }

  get status() {
    return `剩 ${limit-this.history.length} 步 · 红旗距星格 ${distance(this.flag,this.goal)} 格`;
  }

  private open(from:number, cell:number) {
    return cell>=0 && cell<25 && distance(from,cell)===1 && !this.walls.includes(cell);
  }

  private legal(to:number) {
    return this.open(this.pawn,to) && (to!==this.flag || this.open(to,to+to-this.pawn));
  }

  private move(to:number) {
    if (!this.legal(to)) {
      this.blocked = true;
      this.host.chime(55,51);
      return;
    }
    this.blocked = false;
    this.history.push({pawn:this.pawn,flag:this.flag});
    const push = to===this.flag;
    if (push) this.flag += to-this.pawn;
    this.pawn = to;
    const won = this.flag===this.goal;
    if (won || this.history.length===limit) {
      this.result = {won,text:won ? `红旗占领星格！用了 ${this.history.length} 步。` : '步数用完了。试着绕到旗后再推。'};
      this.host.chime(...(won ? [65,69,72,77,84] : [65,60,57]));
    } else this.host.chime(...(push ? [72,77,81] : [65,69]));
    this.slide = this.result || this.host.reducedMotion ? 0 : 1;
  }

  private undo() {
    const old = this.history.pop();
    if (!old) return;
    this.pawn = old.pawn;
    this.flag = old.flag;
    this.blocked = false;
    this.slide = 0;
    this.host.chime(72,65);
  }

  pointer(type:'down'|'move'|'up'|'cancel',px:number,py:number) {
    if (this.result || type!=='down') return;
    if (px>=248 && px<344 && py>=9 && py<57) return this.undo();
    if (px<20 || px>=340 || py<76 || py>=396) return;
    const to = Math.floor((px-20)/64)+5*Math.floor((py-76)/64);
    if (distance(this.pawn,to)===1) this.move(to);
  }

  key(key:string) {
    if (this.result) return;
    if (key==='Enter') this.undo();
    if (Object.hasOwn(directions,key)) this.move(this.pawn+directions[key]);
  }

  tick(dt:number) {
    this.slide = this.host.reducedMotion ? 0 : Math.max(0,this.slide-dt*7);
  }

  draw(c:CanvasRenderingContext2D) {
    c.save();
    const box = (a:number,b:number,w:number,h:number,r:number,color:string) => {
      c.beginPath(); c.roundRect(a,b,w,h,r); c.fillStyle=color; c.fill();
    };
    const oval = (a:number,b:number,w:number,h:number,color:string) => {
      c.beginPath(); c.ellipse(a,b,w,h,0,0,Math.PI*2); c.fillStyle=color; c.fill();
    };
    const poly = (color:string,...points:number[]) => {
      c.beginPath();
      for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
      c.closePath(); c.fillStyle=color; c.fill();
    };
    const star = (a:number,b:number,r:number,color:string) => {
      const points:number[]=[];
      for (let i=0;i<10;i++) {
        const length = i%2 ? r*.51 : r;
        points.push(a+length*Math.sin(i*Math.PI/5), b-length*Math.cos(i*Math.PI/5));
      }
      poly(color,...points);
    };
    const sky = c.createLinearGradient(0,0,320,420);
    sky.addColorStop(0,'#302964'); sky.addColorStop(1,'#216e84');
    c.fillStyle=sky; c.fillRect(0,0,360,420);
    for(let i=0;i<44;i++) oval(i*73%360,i*37%420,1.4,1.4,'#93c7f5');
    const edge = [0,4].includes(this.flag%5) || this.flag<5 || this.flag>=20;
    box(14,10,223,46,20,'#181e4e');
    star(38,33,13,'#ffcd4e');
    c.font='bold 16px sans-serif'; c.textAlign='center'; c.fillStyle='#fff5d6';
    c.fillText(edge?'旗已靠边，点撤回':this.blocked?'前方不通，换一格':'绕到旗后，推向星格',137,39);
    box(248,13,96,44,15,'#122653');
    box(248,9,96,44,15,this.history.length?'#f9e6ac':'#486089');
    c.fillStyle=this.history.length?'#3e2e56':'#daecff';
    c.fillText('撤回一步',296,37);

    box(9,70,342,344,22,'#141d47');
    box(9,63,342,344,22,'#799fb4');
    box(12,65,336,339,20,'#25355d');
    for (let i=0;i<25;i++) {
      const a=x(i), b=y(i);
      const wall=this.walls.includes(i), goal=i===this.goal, active=!this.result && this.legal(i);
      box(a-30,b-27,60,60,12,wall?'#24264e':goal?'#b97025':active?'#168f97':'#88a3c2');
      box(a-30,b-31,60,59,12,wall?'#525587':goal?'#ffce55':active?'#6cf1dc':i%2?'#c6dbeb':'#dbeef5');
      if (wall) {
        box(a-25,b-34,50,54,10,'#373960');
        box(a-25,b-36,50,49,10,'#8588b3');
        box(a-22,b-33,44,43,8,'#696e9f');
        poly('#535684',a,b-26,a+14,b-12,a,b+2,a-14,b-12);
        poly('#aaaad1',a,b-26,a+14,b-12,a,b-15,a-14,b-12);
      }
      if (active) {
        box(a-26,b-27,52,51,10,goal?'#ffd66c':'#c2fff2');
        if (i!==this.flag && !goal) {
          c.save(); c.translate(a,b-2); c.rotate(Math.atan2(b-y(this.pawn),a-x(this.pawn)));
          poly('#007275',-9,-6,1,-6,1,-13,15,0,1,13,1,6,-9,6); c.restore();
        }
      }
      if (goal) {
        star(a,b,25,'#ad5e14'); star(a,b-3,22,'#fffbe4'); star(a,b-3,14,'#ffae19');
      }
    }
    const old=this.history[this.history.length-1];
    const t=this.slide**2;
    const fx=x(this.flag)+(old?x(old.flag)-x(this.flag):0)*t;
    const fy=y(this.flag)+(old?y(old.flag)-y(this.flag):0)*t;
    oval(fx,fy+17,23,8,'#4436524a');
    oval(fx,fy+14,20,9,'#9e2846'); oval(fx,fy+10,20,9,'#ff645b');
    oval(fx,fy+9,13,5,'#ffd193');
    box(fx-9,fy-26,6,38,3,'#602844'); box(fx-8,fy-26,2,35,1,'#ffe2af');
    poly('#b42651',fx-4,fy-23,fx+26,fy-23,fx+20,fy-12,fx+26,fy-1,fx-4,fy-1);
    poly('#ff4d4c',fx-4,fy-24,fx+25,fy-24,fx+17,fy-14,fx+22,fy-6,fx-4,fy-6);
    star(fx+7,fy-15,7,'#fff8dd'); oval(fx-6,fy-27,4,4,'#ffae24');

    const px=x(this.pawn)+(old?x(old.pawn)-x(this.pawn):0)*t;
    const py=y(this.pawn)+(old?y(old.pawn)-y(this.pawn):0)*t;
    oval(px,py+17,24,9,'#15396f4f');
    oval(px,py+12,22,11,'#112b76'); oval(px,py+8,22,11,'#3376df');
    oval(px,py+6,17,8,'#93f2ff');
    oval(px,py-5,17,20,'#13479f'); oval(px,py-8,16,17,'#2591ea');
    oval(px-3,py-12,12,12,'#47c5fc'); oval(px-7,py-16,5,4,'#e5ffff');
    c.restore();
  }
}

export default {
  title:'星格推旗',
  instruction:'点蓝棋旁的亮格，把红旗推到星格。',
  accent:'#334497', background:'#eef3ff', bpm:102,
  melody:[65,69,72,77,76,72,69,0,62,65,69,74,72,67,65,0],
  create(host:ShortHost) {return new StarFlag(host);}
} satisfies ShortDefinition;
