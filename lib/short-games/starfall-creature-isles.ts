import type {RescueHome, ShortDefinition, ShortHost, ShortRound} from './types';

const side = 6, size = 54, target = 40;
const colors = ['#3d986a','#d56635','#277fb8','#9166c4'];
const faces = ['森','焰','潮','霜'];
const instruction = '先点金框。相连 3 只就能救，划一圈能救出所有同类。';
const neighbors = [
  {name:'苔芽狸', x:82, y:161, island:'叶铃岛', reply:'苔芽狸挑了一片心形叶，送给你当书签。', call:[76,79,84,79]},
  {name:'焰团獾', x:261, y:172, island:'暖石湾', reply:'焰团獾抱来温石，点亮了回家的路。', call:[60,67,72,76]},
  {name:'泡沫獭', x:104, y:284, island:'拾潮屿', reply:'泡沫獭捞到一枚海螺，贴耳听听海声。', call:[72,79,76,84]},
  {name:'绒霜兔', x:254, y:280, island:'雪梨港', reply:'绒霜兔把最甜的一颗果子留给了你。', call:[84,88,91,96]},
];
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

// Minimise exchanges so a player planning the next group can still recognise it.
function gather(board:number[], kind:number) {
  let ring:number[]=[];
  let best=-1;
  for(let start=0;start<29;start++) {
    if(start%side===side-1)continue;
    const square=[start,start+1,start+7,start+6];
    const fit=square.filter(i=>board[i]===kind).length;
    if(fit>best){best=fit;ring=square;}
  }
  for(const i of ring) {
    if(board[i]===kind)continue;
    const j=board.findIndex((v,id)=>v===kind&&!ring.includes(id));
    board[j]=board[i];
    board[i]=kind;
  }
  return ring;
}

class Rescue implements ShortRound {
  home: RescueHome;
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
  private visitTime = 0;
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
    this.home={
      turns:[], assisted:false, ring:[], visiting:-1, name:'', message:instruction,
      residents:neighbors.map(({name},i)=>({
        name, count:0, remaining:this.board.filter(v=>v===i).length, x:54+i*84, y:34,
      })),
    };
    if (typeof Image !== 'undefined') {
      this.atlas = new Image();
      this.atlas.src = '/apps/starfall-creature-isles/assets/creature-atlas.webp';
    }
  }

  private pick() {return Math.floor(this.host.random()*4);}
  get status() {
    const goal = `营救 ${this.rescued}/${target} · 剩 ${this.moves} 步`;
    if (this.result) return goal+` · 围圈 ${this.home.turns.filter(turn=>turn.loop).length} 次`;
    if (this.loop) return goal+' · 围圈成功！';
    if (this.path.length>1) return goal+` · ${this.path.length} 连`;
    return this.feedback && this.idle<1.45 ? goal+' · '+this.feedback : goal;
  }

  private visit(kind:number) {
    if(this.path.length)return;
    const {home,board}=this;
    const resident=home.residents[kind];
    if(this.result) {
      this.home={...home,visiting:kind,message:resident.count?neighbors[kind].reply:
        `下次救回${resident.name}，这里就有新邻居了。`};
      this.visitTime=0;
      this.host.chime(...(resident.count?neighbors[kind].call:[72,69]));
      return;
    }
    if(home.ring.length)return;
    if(home.assisted||!resident.count||resident.remaining<4) {
      const message=home.assisted?'这局帮过忙啦。再划个圈就能救出所有同类。':
        !resident.count?`先救回${resident.name}，就能请它帮忙聚圈。`:
        `盘上还有 ${resident.remaining} 只${resident.name}，凑齐 4 只就能聚圈。`;
      this.home={...home,message};
      this.host.chime(72,69);
      return;
    }
    const ring=gather(board,kind);
    this.home={...home,assisted:true,ring,message:`点金圈里的任意一只，救出全部 ${resident.remaining} 只${resident.name}。`};
    this.suggested=ring;
    this.keyboard=ring[0];
    this.offset=0;
    this.feedback='';
    this.host.chime(...neighbors[kind].call);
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
    const {path,board,home}=this;
    const loop=this.loop||(path.length===1&&home.ring.includes(path[0]));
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
    const kind=board[group[0]];
    this.moves--;
    this.rescued+=n;
    this.score+=n*10+Math.max(0,n-3)*5+(loop?60:0);
    this.feedback=loop?`围圈救出 ${n} 只`:`救出 ${n} 只`;
    if(!this.host.reducedMotion) for(const i of group) {
      for(let j=0;j<3;j++) this.sparks.push({x:X(i),y:Y(i),angle:i+j*2.094,age:0});
    }
    this.refill(group);
    const won=this.rescued>=target;
    const finished=won||!this.moves;
    const turns=[...home.turns,{kind,total:n,loop}];
    const residents=home.residents.map((r,i)=>({
      name:r.name, count:r.count+(i===kind?n:0),
      remaining:board.filter(v=>v===i).length,
      x:finished?neighbors[i].x:r.x, y:finished?neighbors[i].y:r.y,
    }));
    const leader=residents.reduce((a,r,i)=>r.count>residents[a].count?i:a,0);
    const ready=!home.assisted&&residents.some(r=>r.count&&r.remaining>=4);
    const message=finished?'点岛上的伙伴，看看他们带回了什么。':
      ready?'点上方发光的伙伴，帮你聚成金圈。每局一次。':
      '点相连的 3 只以上同伴。划一圈能救出所有同类。';
    this.home={...home,ring:[],residents,turns,message,name:neighbors[leader].island};
    if(finished) {
      this.offset=0;
      this.sparks=[];
      this.result={won,text:`${turns.length} 步救回 ${this.rescued} 只伙伴，围圈 ${turns.filter(t=>t.loop).length} 次。`};
      this.host.chime(...(won?[72,76,79,84,88,91]:[69,64,60]));
    } else this.host.chime(...(loop?[72,79,84,88,91]:neighbors[kind].call.slice(0,3)));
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
    if(/^[1-4]$/.test(key)){this.visit(Number(key)-1);return;}
    if(this.result||this.path.length)return;
    let i=this.keyboard<0?this.suggested[0]:this.keyboard;
    const next = i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-6,ArrowDown:6}[key]??0);
    if(next>=0 && next<36 && near(i,next)) i=next;
    if(key==='Enter' || key===' '){
      const before=this.moves;
      this.pointer('down',X(i),Y(i));
      this.release();
      if(this.moves!==before)i=this.suggested[0];
    }
    this.keyboard=i;
  }

  tick(dt:number) {
    this.idle+=dt;
    this.visitTime+=dt;
    if(this.host.reducedMotion){this.offset=0;this.sparks=[];return;}
    this.time+=dt;
    this.offset=Math.max(0,this.offset-dt*3.5);
    this.sparks=this.sparks.filter(s=>(s.age+=dt)<.5);
  }

  draw(c:CanvasRenderingContext2D,snapshot=false){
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
    const {home}=this;
    if(this.result&&this.host.drawIsland) {
      this.host.drawIsland(c,{
        home,time:this.host.reducedMotion||snapshot?0:this.time,
        visitTime:this.host.reducedMotion||snapshot?Infinity:this.visitTime,
        snapshot,portrait,
      });
      return;
    }
    const sky=c.createLinearGradient(0,0,0,420);
    sky.addColorStop(0,'#80dcec');sky.addColorStop(.18,'#ffeab6');sky.addColorStop(.19,'#65d3cd');sky.addColorStop(1,'#08768e');
    c.fillStyle=sky;c.fillRect(0,0,360,420);
    circle(274,53,42,'#fff8cb77');circle(274,53,30,'#fff8cb');
    for (const x of [0,130,342]){
      circle(x,65,23,'#ffffffb0');circle(x+20,69,15,'#ffffffb0');
      circle(x-16,78,18,'#389d9f');circle(x,76,14,'#61b893');
    }
    for(let i=0;i<46;i++) box((i*103+3*this.time)%360,81+(i*37)%330,16,2,1,'#ffffff6b');
    const recent=home.turns.at(-1)?.kind;
    for(const [i,r] of home.residents.entries()) {
      const ready=!home.assisted&&r.count>0&&r.remaining>=4;
      const glow=home.ring.length?this.board[home.ring[0]]===i:ready;
      const bounce=!this.host.reducedMotion&&recent===i&&this.idle<.32?Math.sin(this.idle/.32*Math.PI):0;
      const {x,y}=r;
      const lift=glow?Math.sin(this.time*3+i)*1.6:0;
      box(x-39,y-23,78,52,17,'#12606b82');
      box(x-39,y-26,78,52,17,glow?'#f2ae2e':'#fffcda');
      box(x-36,y-23,72,46,15,glow?'#ffe794':r.count?'#f6ffea':'#def4e9');
      circle(x-13,y,20,['#b7e7a1','#ffca99','#aedfee','#d6cdfc'][i]);
      portrait(i,x-14,y-3-5*bounce+lift,47+7*bounce);
      c.fillStyle=r.count?'#154842':'#467176';
      c.font='900 17px system-ui,sans-serif';
      c.fillText(String(r.count),x+21,y+6);
      if(glow) {
        const k=lift+1;
        c.beginPath();
        c.moveTo(x+7,y-17+k);c.lineTo(x+10,y-11+k);c.lineTo(x+15,y-8+k);
        c.lineTo(x+10,y-5+k);c.lineTo(x+7,y+1+k);c.lineTo(x+4,y-5+k);
        c.lineTo(x-1,y-8+k);c.lineTo(x+4,y-11+k);c.closePath();
        c.fillStyle='#feaf26';c.fill();
      }
    }
    box(16,64,328,6,3,'#18636d');
    box(16,64,328*Math.min(1,this.rescued/target),6,3,'#ffe267');
    box(9,78,342,339,22,'#075669');
    box(9,73,342,339,22,'#248987');
    c.save();c.beginPath();c.roundRect(12,78,336,330,18);c.clip();
    for(let i=0;i<36;i++){
      const x=X(i),y=Y(i);
      const marked=this.path.includes(i) || (this.loop && this.board[i]===this.board[this.path[0]]);
      const hint=(home.ring.length>0||this.idle>4) && !this.path.length && this.suggested.includes(i);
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
    if(home.ring.length&&!this.path.length) {
      const x=X(home.ring[0])-26,y=Y(home.ring[0])-26;
      c.beginPath();c.roundRect(x,y,106,106,18);
      c.strokeStyle='#b9690e';c.lineWidth=6;c.stroke();
      c.strokeStyle='#ffdb3a';c.lineWidth=4;c.stroke();
      c.setLineDash([6,13]);c.lineDashOffset=-this.time*22;
      c.strokeStyle='#fffcdc';c.lineWidth=3;c.stroke();
      c.setLineDash([]);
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
  instruction,
  accent:'#145d55',background:'#e7f8ec',bpm:108,
  arrangement:'grove',
  melody:[
    72,76,79,0,81,79,76,0, 74,77,81,84,79,76,74,0,
    77,81,84,0,88,84,81,0, 79,83,86,0,84,79,72,0,
  ],
  create(host:ShortHost){return new Rescue(host);},
} satisfies ShortDefinition;
