import type {ShortDefinition, ShortHost, ShortRound} from './types';

const destinations: Record<number,string> = {0:'图书馆', 4:'教学楼', 12:'日新楼'};
const step = 66;
const X = (i:number) => 48 + (i % 5) * step;
const Y = (i:number) => 114 + Math.floor(i / 5) * step;
const adjacent = (a:number,b:number) => b>=0 && b<25 && Math.abs(X(a)-X(b))+Math.abs(Y(a)-Y(b))===step;
const directions: Record<string,number> = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5};
const ink = '#233550', milk = '#fff8d2', gold = '#ffce47';

class CampusRide implements ShortRound {
  score = 0;
  result?: ShortRound['result'];
  private host: ShortHost;
  private barriers: number[];
  private route: number[];
  private delivered = 0;
  private remaining = 20;
  private position = 22;
  private last = 22;
  private facing = 1;
  private travel = 0;
  private time = 0;
  private feedback = '';

  constructor(host:ShortHost) {
    this.host = host;
    this.barriers = host.random()<.5 ? [2,8,10,17] : [2,6,14,17];
    this.route = host.random()<.5 ? [12,0,4] : [12,4,0];
  }

  get status() {
    const prompt = this.feedback || (this.delivered===3 ? '全部送达' : '送往'+destinations[this.route[this.delivered]]);
    return `已送 ${this.delivered}/3 · 余 ${this.remaining} 步 · ${prompt}`;
  }

  private ride(to:number) {
    if (this.result || !adjacent(this.position,to)) return;
    if (this.barriers.includes(to)) {
      this.feedback = '路障，请绕行';
      this.host.chime(53,48);
      return;
    }
    this.last = this.position;
    this.position = to;
    if (X(to)!==X(this.last)) this.facing = Math.sign(X(to)-X(this.last));
    this.travel = this.host.reducedMotion ? 0 : 1;
    this.remaining--;
    const arrival = this.route[this.delivered]===to;
    if (arrival) {
      this.delivered++;
      this.score+=100;
    }
    this.feedback = arrival ? destinations[to]+'已签收' : destinations[to] ? '请按书单送达' : '';
    const won = this.delivered===3;
    if (won || this.remaining===0) {
      this.travel = 0;
      if (won) this.score += 10*this.remaining;
      this.result = {won,text:won ? `三本书全部送达！节省 ${this.remaining} 步。` : `步数用完了，还差 ${3-this.delivered} 本。试试从中间绕行。`};
      this.host.chime(...(won ? [67,71,74,79,83] : [64,60,55]));
    } else if (arrival) this.host.chime(74,79,86);
    else this.host.chime(X(this.last)===X(to) ? 67 : 71);
  }

  pointer(type:'down'|'move'|'up'|'cancel',x:number,y:number) {
    if (type!=='down') return;
    const col = Math.floor((x-15)/step), row = Math.floor((y-81)/step);
    if (col<0 || col>=5 || row<0 || row>=5) return;
    const cell=row*5+col;
    // Direction markers straddle the shared edge of two junctions.
    if (cell!==this.position) {this.ride(cell); return;}
    const dx=x-X(cell),dy=y-Y(cell);
    if (Math.abs(dx)>=20 && Math.abs(dy)<=15) this.ride(cell+Math.sign(dx));
    if (Math.abs(dy)>=20 && Math.abs(dx)<=15) this.ride(cell+5*Math.sign(dy));
  }

  key(key:string) {
    if (Object.hasOwn(directions,key)) this.ride(this.position+directions[key]);
  }

  tick(dt:number) {
    if (this.result) return;
    if (this.host.reducedMotion) {this.travel = 0; return;}
    this.time += dt;
    this.travel = Math.max(0,this.travel-dt*6);
  }

  draw(c:CanvasRenderingContext2D) {
    const rect = (x:number,y:number,w:number,h:number,color:string) => {
      c.fillStyle=color;
      c.fillRect(Math.round(x),Math.round(y),w,h);
    };
    const label = (x:number,y:number,s:string,color:string) => {
      c.fillStyle=color;
      c.fillText(s,x,y);
    };
    const tree = (x:number,y:number,amber:boolean) => {
      rect(x-8,y+6,20,5,'#68964a');
      rect(x-2,y-1,4,10,'#824932');
      rect(x-7,y-9,14,12,amber?'#bf6331':'#286549');
      rect(x-10,y-7,20,7,amber?'#dd8236':'#3d8852');
      rect(x-8,y-12,15,10,amber?'#f6a433':'#67b950');
      rect(x-4,y-15,9,9,amber?gold:'#92d258');
      rect(x-7,y-10,5,4,amber?milk:'#d4eb67');
    };
    c.save();
    c.textAlign='center';
    c.font='bold 16px sans-serif';
    // Morning skyline, clock tower and the book slip.
    rect(0,0,360,420,'#92d9ef');
    rect(284,7,26,34,'#ffe797');
    rect(280,11,34,26,'#ffe797');
    for (const x of [8,76,233,318]) {
      rect(x,22,48,5,milk);
      rect(x+11,16,21,6,milk);
    }
    for (let i=0;i<13;i++) {
      const h = 15+i*13%24;
      rect(i*30,72-h,26,h,'#68a1b4');
      for (let j=0;j<3;j++) rect(i*30+4+j*7,76-h,4,6,'#b4e4dc');
    }
    rect(10,42,93,27,'#b85a3a');
    rect(6,37,102,7,'#713f3a');
    for (let i=0;i<9;i++) rect(14+i*10,48,5,13,milk);
    rect(39,21,30,47,'#e78c51');
    for (let i=0;i<6;i++) rect(36+i*3,20-i*3,36-i*6,3,'#733d39');
    rect(44,25,20,20,ink);rect(46,27,16,16,milk);
    rect(53,29,2,7,ink);rect(54,34,5,2,ink);
    rect(0,66,360,354,'#94c958');
    for (let x=0;x<=360;x+=24) tree(x,73,x%72===0);
    rect(116,12,150,50,ink);rect(119,15,144,44,milk);
    rect(130,25,23,24,'#9a3d36');rect(133,22,20,23,'#ed6849');
    rect(136,22,3,22,'#ffb952');rect(134,42,19,4,milk);
    const target=this.route[this.delivered];
    label(207,42,target===undefined?'全部送达':'送往'+destinations[target],ink);

    // The centre of each junction is exactly one tap away from its neighbours.
    for (let i=0;i<5;i++) {
      rect(X(i)-19,95,38,306,'#597c60');
      rect(29,Y(i*5)-19,302,41,'#597c60');
    }
    for (let i=0;i<5;i++) {
      rect(X(i)-16,98,32,296,'#f2d198');
      rect(32,Y(i*5)-16,296,32,'#f2d198');
    }
    for (let i=0;i<25;i++) {
      const x=X(i),y=Y(i);
      if (i%5<4) rect(x+26,y-2,14,4,milk);
      if (i<20) rect(x-2,y+26,4,14,milk);
      if (i<20 && i%5<4) {
        tree(x+32,y+33,i%3===0);
        rect(x+22,y+42,4,3,milk);rect(x+41,y+23,4,3,'#fff470');
      }
      if (i%5===0) {tree(11,y,i%2===0);tree(348,y+10,i%2!==0);}
      if (this.barriers.includes(i)) {
        rect(x-16,y+10,35,5,'#b4926c');
        for (const dx of [-12,7]) rect(x+dx,y,5,13,ink);
        rect(x-18,y-10,36,16,ink);
        rect(x-16,y-8,32,12,milk);
        for (let j=0;j<3;j++) for(let k=0;k<4;k++) rect(x-13+j*10-k,y-8+k*3,6,3,'#df492e');
      }
      if (destinations[i] && i!==this.position && !(i===this.last && this.travel>0)) {
        const active=i===target;
        const signed=this.route.indexOf(i)<this.delivered;
        const roof=active?'#c74526':signed?'#278360':'#445e87';
        rect(x-22,y-13,44,29,ink);
        rect(x-19,y-11,38,25,active?'#ffbb54':'#d9edf0');
        rect(x-25,y-14,50,6,roof);
        for (const dx of [-15,9]) rect(x+dx,y-4,6,10,'#48729a');
        rect(x-5,y+1,10,15,roof);
        rect(x-31,y-34,62,22,ink);
        if (active) rect(x-29,y-32,58,18,gold);
        label(x,y-17,destinations[i],active?ink:milk);
        if (signed) {
          rect(x+7,y+1,18,18,'#16734d');
          for (let j=0;j<3;j++) rect(x+10+2*j,y+9+2*j,3,3,milk);
          for (let j=1;j<=4;j++) rect(x+14+2*j,y+13-2*j,3,3,milk);
        }
      }
      if (!this.result && adjacent(this.position,i) && !this.barriers.includes(i)) {
        const dx=(x-X(this.position))/step,dy=(y-Y(this.position))/step;
        const offset=this.host.reducedMotion ? 0 : Math.sin(this.time*5)*2;
        c.save();
        const distance=dy===1 && destinations[i] ? 0 : 34-offset;
        c.translate(x-dx*distance,y-dy*distance);
        c.rotate(Math.atan2(dy,dx));
        rect(-10,-10,20,20,ink);
        for (let j=0;j<4;j++) {
          rect(-5+j*3,-7+j*2,5,3,gold);
          rect(-5+j*3,4-j*2,5,3,gold);
        }
        c.restore();
      }
    }

    const t=this.travel**2;
    const x=X(this.position)*(1-t)+X(this.last)*t, y=Y(this.position)*(1-t)+Y(this.last)*t;
    c.translate(Math.round(x),Math.round(y));c.scale(this.facing,1);
    rect(-21,13,44,5,'#88683e80');
    for (const wheel of [-13,12]) {
      rect(wheel-8,2,16,11,ink);rect(wheel-5,-1,10,17,ink);
      rect(wheel-5,4,10,7,milk);rect(wheel-3,2,6,11,milk);
      rect(wheel-2,6,4,4,ink);
    }
    rect(-12,5,15,4,'#cc3e2c');rect(-4,-2,16,4,'#cc3e2c');
    rect(10,-6,3,15,ink);rect(7,-8,8,3,ink);
    rect(-9,-10,13,15,ink);rect(-7,-10,10,10,'#2478ad');
    rect(-16,-12,8,12,'#963b2e');rect(-15,-11,6,7,'#ff7842');
    rect(1,-8,10,4,'#f6a368');rect(-2,2,5,7,ink);
    rect(-8,-23,16,15,ink);rect(-2,-19,11,9,'#ffca89');
    rect(5,-18,2,4,ink);rect(-7,-26,14,5,ink);
    rect(-9,-23,19,4,gold);rect(-4,-25,9,4,gold);
    c.restore();
  }
}

export default {
  title:'校园送书骑手',
  instruction:'点相邻路口绕开路障，按顺序送完 3 本书。',
  accent:'#205a50',background:'#f2f8df',bpm:124,
  melody:[67,71,74,79,78,74,71,0,69,72,76,79,74,71,67,0],
  create(host:ShortHost){return new CampusRide(host);},
} satisfies ShortDefinition;
