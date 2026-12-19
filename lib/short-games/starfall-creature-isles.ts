import type {ShortDefinition, ShortHost, ShortRound} from './types';

const side = 6, size = 54, target = 40;
const colors = ['#3d986a','#d56635','#277fb8','#9166c4'];
const faces = ['森','焰','潮','霜'];
const crops = [[0,0,333,289],[333,0,314,287],[646,0,311,289],[657,619,296,304]];
const notes = [72,76,79,81,84,88,91,93];
const X = (i:number) => 45 + i%side * size;
const Y = (i:number) => 108 + Math.floor(i/side) * size;
const near = (i:number,j:number) => Math.abs(i%side-j%side)+Math.abs(Math.floor(i/side)-Math.floor(j/side))===1;

function cluster(board:number[], start:number) {
  const group = [start];
  for (const i of group) {
    for (const j of [i-1,i+1,i-side,i+side]) {
      if (board[j]===board[start] && near(i,j) && !group.includes(j)) group.push(j);
    }
  }
  return group;
}

class Rescue implements ShortRound {
  score = 0;
  result?: ShortRound['result'];
  moves = 9;
  rescued = 0;
  board: number[];
  private host: ShortHost;
  private atlas?: HTMLImageElement;
  private path: number[] = [];
  private loop = false;
  private suggested = [7,8,14,13];
  private keyboard = -1;
  private rescuedKind = 0;
  private time = 0;
  private idle = 6;
  private fall = new Array<number>(36).fill(0);
  private sparks: {x:number;y:number;angle:number;age:number}[] = [];
  private feedback = '';
  private offset = 0;

  constructor(host: ShortHost) {
    this.host = host;
    this.board = Array.from({length:36},()=>this.pick());
    for (const i of this.suggested) this.board[i]=0;
    if (typeof Image !== 'undefined') {
      this.atlas = new Image();
      this.atlas.src = '/apps/starfall-creature-isles/assets/creature-atlas.webp';
    }
  }

  private pick() {return Math.floor(this.host.random()*4);}
  get status() {
    const goal = `营救 ${this.rescued}/${target} · 剩 ${this.moves} 步`;
    if (this.loop) return goal+' · 围圈成功！';
    if (this.path.length>1) return goal+` · ${this.path.length} 连`;
    return this.feedback && this.idle<1.45 ? goal+' · '+this.feedback : goal;
  }

  private refill(group:number[]) {
    const removed = new Set(group);
    for (let x=0;x<side;x++) {
      let bottom = x+30;
      for (let i=bottom;i>=0;i-=side) {
        if (removed.has(i)) continue;
        this.board[bottom] = this.board[i];
        this.fall[bottom] = (bottom-i)/side;
        bottom -= side;
      }
      const gaps = Math.floor(bottom/side)+1;
      for (let i=bottom;i>=0;i-=side) {
        this.board[i]=this.pick();
        this.fall[i]=gaps;
      }
    }
    let best:number[]=[];
    const seen=new Set<number>();
    for (let i=0;i<36;i++) {
      if(seen.has(i)) continue;
      const g=cluster(this.board,i);
      for(const id of g) seen.add(id);
      if(g.length>best.length) best=g;
    }
    if(best.length<3) {
      this.board[1]=this.board[2]=this.board[0];
      best=[0,1,2];
    }
    this.suggested=best;
    this.offset=this.host.reducedMotion?0:1;
  }

  private release() {
    const {path,loop,board}=this;
    this.path=[];
    this.loop=false;
    if(!path.length) return;
    const group = loop ? board.flatMap((v,i)=>v===board[path[0]]?[i]:[]) :
      path.length===1 ? cluster(board,path[0]) : path;
    this.idle=0;
    if (group.length<3) {
      this.feedback='至少相连 3 只';
      this.host.chime(64,60);
      return;
    }
    const n=group.length;
    this.rescuedKind=board[group[0]];
    this.moves--;
    this.rescued+=n;
    this.score+=n*10+Math.max(0,n-3)*5+(loop?60:0);
    this.feedback=loop?`围圈救出 ${n} 只`:`救出 ${n} 只`;
    if(!this.host.reducedMotion) for(const i of group) {
      for(let j=0;j<3;j++) this.sparks.push({x:X(i),y:Y(i),angle:i+j*2.094,age:0});
    }
    this.refill(group);
    const won=this.rescued>=target;
    if(won || !this.moves) {
      this.offset=0;
      this.sparks=[];
      this.result={won,text:won?`伙伴们回到岛上了！共救出 ${this.rescued} 只。`:`还差 ${target-this.rescued} 只，试试划一个闭环。`};
      this.host.chime(...(won?[72,76,79,84,88,91]:[69,64,60]));
    } else this.host.chime(...(loop?[72,79,84,88,91]:[76,81,84]));
  }

  pointer(type:'down'|'move'|'up'|'cancel',x:number,y:number) {
    if(this.result) return;
    this.keyboard=-1;
    if(type==='cancel'){this.path=[];this.loop=false;return;}
    if(type==='up'){this.release();return;}
    if(x<18 || x>=342 || y<81 || y>=405) return;
    const i=Math.floor((y-81)/size)*side+Math.floor((x-18)/size);
    if(type==='down') {
      this.path=[i];
      this.loop=false;
      this.offset=0;
      this.host.chime(notes[0]);
      return;
    }
    const p=this.path, last=p[p.length-1];
    if(this.loop || !p.length || i===last || !near(i,last) || this.board[last]!==this.board[i]) return;
    if(i===p[p.length-2]) { p.pop(); return; }
    if(i===p[0] && p.length>=4) this.loop=true;
    else if(!p.includes(i)) p.push(i);
    else return;
    this.host.chime(notes[(p.length-1)%notes.length]);
  }

  key(key:string) {
    if(this.result) return;
    let i=this.keyboard<0?this.suggested[0]:this.keyboard;
    const next = i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-6,ArrowDown:6}[key]??0);
    if(next>=0 && next<36 && near(i,next)) i=next;
    if(key==='Enter' || key===' '){
      this.pointer('down',X(i),Y(i));
      this.release();
    }
    this.keyboard=i;
  }

  tick(dt:number) {
    this.idle+=dt;
    if(this.host.reducedMotion){this.offset=0;this.sparks=[];return;}
    this.time+=dt;
    this.offset=Math.max(0,this.offset-dt*3.5);
    this.sparks=this.sparks.filter(s=>(s.age+=dt)<.5);
  }

  draw(c:CanvasRenderingContext2D){
    const box=(x:number,y:number,w:number,h:number,r:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
    };
    const circle=(x:number,y:number,r:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    };
    const portrait=(t:number,x:number,y:number,w:number)=>{
      if(this.atlas?.complete && this.atlas.naturalWidth){
        const [sx,sy,sw,sh]=crops[t];
        const h=w*sh/sw;
        c.drawImage(this.atlas,sx,sy,sw,sh,x-w/2,y-h/2,w,h);
      }else{
        circle(x,y,w*.39,colors[t]);
        c.fillStyle='white';c.font='bold 18px sans-serif';c.fillText(faces[t],x,y+6);
      }
    };
    c.textAlign='center';
    const sky=c.createLinearGradient(0,0,0,420);
    sky.addColorStop(0,'#80dcec');sky.addColorStop(.18,'#ffeab6');sky.addColorStop(.19,'#65d3cd');sky.addColorStop(1,'#08768e');
    c.fillStyle=sky;c.fillRect(0,0,360,420);
    circle(274,53,42,'#fff8cb77');circle(274,53,30,'#fff8cb');
    for (const x of [0,130,342]){
      circle(x,65,23,'#ffffffb0');circle(x+20,69,15,'#ffffffb0');
      circle(x-16,78,18,'#389d9f');circle(x,76,14,'#61b893');
    }
    for(let i=0;i<46;i++) box((i*103+3*this.time)%360,81+(i*37)%330,16,2,1,'#ffffff6b');
    circle(66,70,50,'#468f63');circle(66,67,50,'#8fcd72');
    const bounce=!this.host.reducedMotion&&this.idle<.32?Math.sin(this.idle/.32*Math.PI):0;
    portrait(this.rescuedKind,69,40+Math.sin(this.time*2)*2-6*bounce,83+10*bounce);
    box(119,24,210,42,21,'#11505b');
    box(129,50,190,6,3,'#477779');
    box(129,50,190*Math.min(1,this.rescued/target),6,3,'#f8cd61');
    c.font='bold 15px sans-serif';c.fillStyle='#fff6df';
    const task=this.result?'用 '+(9-this.moves)+' 步救出 '+this.rescued+' 只伙伴':
      this.rescued?'还有 '+(target-this.rescued)+' 只伙伴等你营救':'从金框里的伙伴开始';
    c.fillText(this.loop?'松手救出所有同类':task,224,43);
    box(9,78,342,339,22,'#075669');
    box(9,73,342,339,22,'#248987');
    c.save();c.beginPath();c.roundRect(12,78,336,330,18);c.clip();
    for(let i=0;i<36;i++){
      const x=X(i),y=Y(i);
      const marked=this.path.includes(i) || (this.loop && this.board[i]===this.board[this.path[0]]);
      const hint=this.idle>4 && !this.path.length && this.suggested.includes(i);
      box(x-25,y-22,50,50,14,'#115e66');
      box(x-25,y-25,50,50,14,marked?'#ffce47':hint?'#fff098':'#e8ffef');
      box(x-23,y-23,46,46,12,marked?'#fff2ae':['#c7efac','#ffdbc2','#b4efff','#e3d8ff'][this.board[i]]);
      if(hint || this.keyboard===i){
        c.lineWidth=3;c.strokeStyle=this.keyboard===i?'#023143':'#ffc445';
        c.beginPath();c.roundRect(x-24,y-24,48,48,13);c.stroke();
        if(hint&&!this.rescued&&!this.host.reducedMotion) {
          const a=(this.time*1.1+i)%1;
          circle(x-16+a*32,y-23,3.2,'#fff8a0');
        }
      }
    }
    for(let i=0;i<36;i++) {
      const y=Y(i)-size*this.fall[i]*this.offset**2;
      portrait(this.board[i],X(i),y,this.path.includes(i)?50:45);
    }
    if(this.path.length){
      c.beginPath();
      for(const i of this.path)c.lineTo(X(i),Y(i));
      if(this.loop)c.closePath();
      c.lineJoin=c.lineCap='round';
      c.lineWidth=8;c.strokeStyle='#84420096';c.stroke();
      c.lineWidth=5;c.strokeStyle='#ffdd54';c.stroke();
      for(const i of this.path)circle(X(i),Y(i),4,'white');
    }
    for(const s of this.sparks){
      const r=s.age*92;
      const x=s.x+Math.cos(s.angle)*r, y=s.y+Math.sin(s.angle)*r-55*s.age;
      const a=6*(1-2*s.age);
      circle(x,y,a,'#ffca40');circle(x,y,a*.63,'#fffede');
    }
    c.restore();
  }
}

export default {
  title:'星屿大营救',
  instruction:'点一组相连的同伴，至少 3 只。划一圈能救出所有同类。',
  accent:'#145d55',background:'#e7f8ec',bpm:108,
  arrangement:'grove',
  melody:[
    72,76,79,0,81,79,76,0, 74,77,81,84,79,76,74,0,
    77,81,84,0,88,84,81,0, 79,83,86,0,84,79,72,0,
  ],
  create(host:ShortHost){return new Rescue(host);},
} satisfies ShortDefinition;
