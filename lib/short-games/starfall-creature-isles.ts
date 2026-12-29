import type {RescueGarden, RescueHome, ShortChapter, ShortDefinition, ShortHost, ShortRound} from './types';

const side = 6, size = 54, target = 40;
const colors = ['#3d986a','#d56635','#277fb8','#9166c4'];
const faces = ['森','焰','潮','霜'];
const instruction = '先点金框，连着 3 只就能救。长按再带一队。';
const charge = .52;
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

// Roots stay put while the inhabitants above them fall. Two linked roots
// need a single rescue spanning both ends, including any companion team.
type Garden = ShortChapter & {
  rows: string[];
  seed: number;
  moves: number;
  buds: number[];
  frozen: number[];
  pair: number[];
};
const gardens: Garden[] = [
  {
    id:'lantern',name:'花信谷',highlight:'花园',hint:'救出花苞上或旁边的伙伴，让花开放。',
    rows:['033212','300221','000131','233311','220003','133222'],
    seed:173,moves:6,buds:[1,5,10,18,21,28,33],frozen:[],pair:[],
  },{
    id:'frost',name:'霜花溪',hint:'在冰花附近救两次，先破冰，再开花。',
    rows:['221331','300311','300112','321122','003233','202221'],
    seed:230,moves:8,buds:[20],frozen:[1,7,11,24,28,34],pair:[],
  },{
    id:'twins',name:'双生湾',hint:'用同一步点亮连线两端。试试长按金框。',
    rows:['133301','100112','100312','223132','230030','330111'],
    seed:78,moves:8,buds:[],frozen:[8,22,26,30,35],pair:[12,4],
  },
];

function supplyFor(plan:Garden) {
  const tape=Array.from(plan.rows.join(''),Number);
  let seed=plan.seed;
  while(tape.length<side*side*(1+plan.moves)){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    tape.push(seed>>>30);
  }
  return tape;
}

function tended(garden:RescueGarden, group:number[]) {
  const touched=garden.buds.filter(b=>b.layers&&group.some(i=>i===b.slot||near(i,b.slot)));
  const together=touched.filter(b=>b.paired).length===2;
  return touched.filter(b=>!b.paired||together).map(b=>b.slot);
}

function openCount(garden:RescueGarden) {
  return garden.buds.filter(b=>!b.layers).length;
}

function cluster(board:number[], start:number) {
  const group = [start];
  for (const i of group) {
    for (const j of [i-1,i+1,i-side,i+side]) {
      if (board[j]===board[start] && near(i,j) && !group.includes(j)) group.push(j);
    }
  }
  return group;
}

// A bordering group can include a stranded pair or a lone companion.
// Resolve ties in reading order so every tile in the first team gives the same preview.
function neighborTeam(board:number[], team:number[]) {
  const seen=new Set(team);
  let best:number[]=[];
  for(let i=0;i<board.length;i++){
    if(seen.has(i)||!team.some(index=>near(i,index)))continue;
    const members=cluster(board,i);
    for(const index of members)seen.add(index);
    if(members.length>best.length)best=members;
  }
  return best;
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
  private charged = true;
  private press?: {team:number[]; support:number[]; age:number};
  private flights: {x:number;y:number;kind:number;age:number}[]=[];
  private supplies: number[];
  private cursor = 0;
  private recentBuds:number[]=[];

  constructor(host: ShortHost, supplies?:number[], rival?:number) {
    this.host = host;
    const plan=gardens[(host.grove??0)-1];
    this.supplies = supplies??(plan?supplyFor(plan):[]);
    this.board = Array.from({length:36},()=>this.pick());
    if(!plan)for (const i of this.suggested) this.board[i]=0;
    this.home={
      rival, turns:[], assisted:false, ring:[], visiting:-1, name:'', message:instruction,
      residents:neighbors.map(({name},i)=>({
        name, count:0, remaining:this.board.filter(v=>v===i).length, x:54+i*84, y:34,
      })),
    };
    if(plan){
      this.moves=plan.moves;
      const buds=[...plan.buds,...plan.frozen,...plan.pair].map(slot=>({
        slot,layers:plan.frozen.includes(slot)?2:1,paired:plan.pair.includes(slot),
      }));
      this.home={...this.home,garden:{name:plan.name,buds},message:plan.hint};
    }
    if (typeof Image !== 'undefined') {
      this.atlas = new Image();
      this.atlas.src = '/apps/starfall-creature-isles/assets/creature-atlas.webp';
    }
  }

  // Record only the draw order. Unused supplies are drawn lazily in the next game.
  private pick() {
    if(this.cursor===this.supplies.length)this.supplies.push(Math.floor(this.host.random()*4));
    return this.supplies[this.cursor++];
  }

  rematch():Rescue {
    return new Rescue(this.host,this.supplies.slice(),this.result?this.score:this.home.rival);
  }

  get instruction() {
    if(!this.press)return undefined;
    const {team,support,age}=this.press;
    if(this.home.ring.includes(this.path[0]))return this.home.message;
    if(team.length<3)return '这几只还凑不成一队，找找金框。';
    if(this.home.garden){
      const preview=tended(this.home.garden,age>=charge?team.concat(support):team);
      const wait=age<charge&&support.length>0;
      const effect=preview.length?'照亮 '+preview.length+' 处':'还没碰到花苞';
      return wait?effect+'，按住可多救一队。':effect+'。松手营救。';
    }
    if(!support.length)return `松手救出 ${team.length} 只，沿同类划一圈能全救。`;
    return age>=charge?
      `双星同行！松手救 ${team.length+support.length} 只，移开取消。`:
      `松手救 ${team.length} 只，按住蓄力多救 ${support.length} 只。`;
  }

  get status() {
    const {garden}=this.home;
    const counter=garden?`开花 ${openCount(garden)}/${garden.buds.length}`:`营救 ${this.rescued}/${target}`;
    const goal = counter+` · 剩 ${this.moves} 步`;
    const rival=this.home.rival;
    if(this.result&&rival!==undefined){
      const lead=this.score-rival;
      const comparison=lead===0?'同分':(lead>0?'领先 ':'落后 ')+Math.abs(lead)+' 分';
      return `${counter} · 好友 ${rival} 分 · ${comparison}`;
    }
    if(this.result&&garden)return counter+(this.moves?' · 余步 +'+this.moves*70+' 分':' · 救回 '+this.rescued+' 只');
    if (this.result) return goal+` · 围圈 ${this.home.turns.filter(turn=>turn.loop).length} 次`;
    if (this.loop) return goal+' · 围圈成功！';
    if (this.path.length>1) return goal+` · ${this.path.length} 连`;
    if(this.feedback&&this.idle<1.45)return goal+' · '+this.feedback;
    return rival===undefined?goal:goal+' · 好友 '+rival+' 分';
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
    this.flights=[];
    this.feedback='';
    this.host.chime(...neighbors[kind].call);
  }

  private refill(group:number[],garden?:RescueGarden) {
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
    let best:number[]=[],bestValue=0;
    const seen=new Set<number>();
    for (let i=0;i<36;i++) {
      if(seen.has(i)) continue;
      const g=cluster(this.board,i);
      for(const id of g) seen.add(id);
      const value=g.length+(garden&&g.length>=3?tended(garden,g).length*36:0);
      if(value>bestValue){best=g;bestValue=value;}
    }
    if(best.length<3) {
      this.board[1]=this.board[2]=this.board[0];
      best=[0,1,2];
    }
    this.suggested=best;
    this.offset=this.host.reducedMotion?0:1;
  }

  private cancel() {
    this.path=[];this.loop=false;this.press=undefined;
  }

  private selection() {
    const {path,board,home,press}=this;
    const loop=this.loop||(path.length===1&&home.ring.includes(path[0]));
    const support=press&&press.age>=charge?press.support:[];
    const group = loop ? board.flatMap((v,i)=>v===board[path[0]]?[i]:[]) :
      press ? press.team.concat(support) : path.length===1 ? cluster(board,path[0]) : path;
    return {loop,support,group};
  }

  private release() {
    if(!this.path.length)return;
    const {board,home}=this;
    const {loop,support,group}=this.selection();
    this.cancel();
    this.idle=0;
    if (group.length<3) {
      this.feedback='至少相连 3 只';
      this.host.chime(64,60);
      return;
    }
    const n=group.length;
    const kind=board[group[0]];
    const companion=support.length?{kind:board[support[0]],total:support.length}:undefined;
    if(companion)this.charged=false;
    if(loop)this.charged=true;
    this.moves--;
    this.rescued+=n;
    this.score+=n*10+Math.max(0,n-3)*5+(loop?60:0);
    this.feedback=loop?`围圈救出 ${n} 只`:companion?`同行救出 ${n} 只`:`救出 ${n} 只`;
    this.flights=[];
    if(!this.host.reducedMotion) for(const i of group) {
      this.flights.push({x:X(i),y:Y(i),kind:board[i],age:0});
      for(let j=0;j<3;j++) this.sparks.push({x:X(i),y:Y(i),angle:i+j*2.094,age:0});
    }
    let garden=home.garden,flowers=0;
    if(garden){
      this.recentBuds=tended(garden,group);
      const buds=garden.buds.map(b=>{
        if(!this.recentBuds.includes(b.slot))return b;
        if(b.layers===1)flowers++;
        return {...b,layers:b.layers-1};
      });
      garden={...garden,buds};
      this.score+=40*flowers;
      this.feedback=flowers?'开花 +'+flowers:this.recentBuds.length?'冰晶融化':'救出 '+n+' 只';
    }
    this.refill(group,garden);
    const won=garden?openCount(garden)===garden.buds.length:this.rescued>=target;
    const finished=won||!this.moves;
    const turn=flowers?{kind,total:n,loop,flowers}:{kind,total:n,loop};
    const turns=[...home.turns,companion?{...turn,companion}:turn];
    const residents=home.residents.map((r,i)=>({
      name:r.name, count:r.count+(i===kind?n-support.length:i===companion?.kind?support.length:0),
      remaining:board.filter(v=>v===i).length,
      x:finished?neighbors[i].x:r.x, y:finished?neighbors[i].y:r.y,
    }));
    const leader=residents.reduce((a,r,i)=>r.count>residents[a].count?i:a,0);
    const ready=!home.assisted&&residents.some(r=>r.count&&r.remaining>=4);
    const message=garden?this.gardenHint(garden,finished,won,ready):
      finished?'点岛上的伙伴，看看他们带回了什么。':
      ready?(this.charged?'点发光的伙伴，帮你聚成金圈。每局一次。':'点发光的伙伴聚圈，围圈可补回合救。'):
      this.charged?'点相连的 3 只，或长按合救。划一圈能救出所有同类。':
      '沿同类划一圈，救出全部同类并补回合救。';
    this.home={...home,garden,ring:[],residents,turns,message,name:garden?.name??neighbors[leader].island};
    if(finished) {
      if(garden&&won)this.score+=this.moves*70;
      this.offset=0;
      this.sparks=[];this.flights=[];
      const pairs=turns.filter(t=>'companion' in t).length;
      const story=pairs?`双星同行 ${pairs} 次`:`围圈 ${turns.filter(t=>t.loop).length} 次`;
      const text=garden?`${garden.name} · ${turns.length} 步开了 ${openCount(garden)} 朵花，救回 ${this.rescued} 只伙伴。`:
        `${turns.length} 步救回 ${this.rescued} 只伙伴，${story}。`;
      this.result={won,text};
      this.host.chime(...(won?[72,76,79,84,88,91]:[69,64,60]));
    } else if(this.recentBuds.length){
      this.host.chime(...(flowers?[72,79,84,88,91,96].slice(0,Math.min(6,3+flowers)):[84,88,84]));
    } else if(companion){
      const a=neighbors[kind].call,b=neighbors[companion.kind].call;
      this.host.chime(a[0],b[0],a[1],b[1],a[2],b[2]);
    } else this.host.chime(...(loop?[72,79,84,88,91]:neighbors[kind].call.slice(0,3)));
  }

  private gardenHint(garden:RescueGarden,finished:boolean,won:boolean,ready:boolean) {
    if(finished)return won?garden.name+'开满了花！点伙伴领礼物。':
      '还差 '+(garden.buds.length-openCount(garden))+' 朵。试试聚圈或长按合救。';
    if(garden.buds.some(b=>b.layers&&b.paired))return '两朵紫花要同时开。试试长按合救或围圈。';
    if(garden.buds.some(b=>b.layers===2))return '冰花要救两次。先融冰，再让花开放。';
    if(ready)return '救花苞旁的伙伴。点顶上发光的头像可聚圈。';
    return '救出花苞上或旁边的伙伴，让花开放。';
  }

  pointer(type:'down'|'move'|'up'|'cancel',x:number,y:number) {
    if(this.result) return;
    if(type==='cancel'){this.cancel();return;}
    this.keyboard=-1;
    const outside=x<18||x>=342||y<81||y>=405;
    const i=outside?-1:Math.floor((y-81)/size)*side+Math.floor((x-18)/size);
    if(this.press?.support.length&&i!==this.path[0]&&(
      this.press.age>=charge||outside||!this.press.team.includes(i)||!near(this.path[0],i)
    )){
      this.cancel();this.feedback='已取消合救';this.idle=0;
      return;
    }
    if(type==='up'){
      if(outside)this.cancel();
      else this.release();
      return;
    }
    if(outside)return;
    if(type==='down') {
      this.flights=[];
      this.path=[i];
      this.loop=false;
      this.offset=0;
      const team=cluster(this.board,i);
      const support=this.charged&&!this.home.ring.length&&team.length>=3?neighborTeam(this.board,team):[];
      this.press={team,support,age:0};
      this.host.chime(notes[0]);
      return;
    }
    const p=this.path, last=p[p.length-1];
    if(this.loop || !p.length || i===last || !near(i,last) || this.board[last]!==this.board[i]) return;
    this.press=undefined;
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
      if(key===' '&&this.press)this.press.age=charge;
      this.release();
      if(this.moves!==before)i=this.suggested[0];
    }
    this.keyboard=i;
  }

  tick(dt:number) {
    this.idle+=dt;
    this.visitTime+=dt;
    if(this.press?.support.length&&this.press.age<charge) {
      this.press.age+=dt;
      if(this.press.age>=charge)this.host.chime(76,84);
    }
    if(this.host.reducedMotion){this.offset=0;this.sparks=[];this.flights=[];return;}
    this.flights=this.flights.filter(f=>(f.age+=dt)<.57);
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
    const star=(x:number,y:number,r:number,fill:string)=>{
      c.beginPath();
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, radius=i%2?r*.35:r;
        c.lineTo(x+Math.sin(a)*radius,y+Math.cos(a)*radius);
      }
      c.closePath();c.fillStyle=fill;c.fill();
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
    const [top,rim,water,deep,floor]=[
      ['#80dcec','#ffeab6','#65d3cd','#08768e','#256776'],
      ['#82d08d','#fde68d','#87c667','#276862','#28675a'],
      ['#4386cf','#dfedff','#7bdcfe','#455dbc','#234067'],
      ['#4c307d','#fea89e','#967bd0','#481554','#42265f'],
    ][this.host.grove??0];
    sky.addColorStop(0,top);sky.addColorStop(.18,rim);sky.addColorStop(.19,water);sky.addColorStop(1,deep);
    c.fillStyle=sky;c.fillRect(0,0,360,420);
    circle(274,53,42,'#fff8cb77');circle(274,53,30,'#fff8cb');
    for (const x of [0,130,342]){
      circle(x,65,23,'#ffffffb0');circle(x+20,69,15,'#ffffffb0');
      circle(x-16,78,18,'#389d9f');circle(x,76,14,'#61b893');
    }
    for(let i=0;i<46;i++) box((i*103+3*this.time)%360,81+(i*37)%330,16,2,1,'#ffffff6b');
    const recent=home.turns.at(-1);
    const {press}=this;
    const progress=press?.support.length?Math.min(press.age/charge,1):0;
    for(const [i,r] of home.residents.entries()) {
      const ready=!home.assisted&&r.count>0&&r.remaining>=4;
      const glow=home.ring.length?this.board[home.ring[0]]===i:ready;
      const landed=recent?.kind===i||recent?.companion?.kind===i;
      const bounce=!this.host.reducedMotion&&landed&&this.idle<.5?Math.sin(this.idle/.5*Math.PI):0;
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
        star(x+7,y-11+lift,8,'#feaf26');
      }
    }
    box(8,68,344,350,23,'#0b415a');
    box(8,66,344,347,23,'#f8e49f');
    box(10,68,340,343,21,'#197181');
    box(13,74,334,334,18,'#114761');
    box(15,76,330,330,16,floor);
    box(18,63,324,10,5,'#11465b');
    const progressX=320*(home.garden?openCount(home.garden)/home.garden.buds.length:Math.min(1,this.rescued/target));
    if(progressX)box(20,65,progressX,6,3,'#ffd660');
    for(let i=0;i<5;i++){
      const x=20+i*80;
      circle(x,68,5.8,'#11465b');
      star(x,68,5.4,x<=20+progressX?'#ffe27c':'#82c2bf');
    }
    c.save();c.beginPath();c.roundRect(12,78,336,330,18);c.clip();
    for(let i=0;i<36;i++){
      const x=X(i),y=Y(i);
      const marked=press?.team.includes(i)||this.path.includes(i)||(this.loop&&this.board[i]===this.board[this.path[0]]);
      const support=press?.support.includes(i);
      const hint=(home.ring.length>0||this.idle>4||!this.rescued||this.feedback==='至少相连 3 只')
        &&!this.path.length&&this.suggested.includes(i);
      const rim=marked||hint?'#ffaf25':support?'#6532c0':'#f2fff6';
      box(x-25,y-22,50,50,15,'#0c4559');
      box(x-25,y-24,50,50,14,marked||hint?'#ad6221':support?'#481a99':'#78b6bd');
      box(x-25,y-25,50,48,14,rim);
      box(x-23,y-23,46,44,12,marked?'#fff2ae':['#c7efac','#ffdbc2','#b4efff','#e3d8ff'][this.board[i]]);
      box(x-16,y-22,23,2,1,'#ffffffa9');
      if(support||marked){
        c.lineWidth=3;
        c.strokeStyle=support?'#7deeff':'#fff59d';
        if(support&&progress<1)c.setLineDash([4,6]);
        c.beginPath();c.roundRect(x-23,y-23,46,44,12);c.stroke();
        c.setLineDash([]);
      }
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
      portrait(this.board[i],X(i),y-1,this.path.includes(i)?51:45);
      if(press?.support.includes(i)) {
        circle(X(i)+15,y-16,7,'#573298');
        star(X(i)+15,y-16,6,'#b5fbff');
      }
    }
    if(press?.support.length){
      const start=this.path[0],end=press.support[0];
      const x=X(start),y=Y(start),tx=X(end),ty=Y(end);
      c.lineCap='round';
      // Charge wraps the selection. When the stars meet, release confirms both teams.
      c.beginPath();c.arc(x,y,24,-Math.PI/2,Math.PI*(2*progress-.5));
      c.lineWidth=6;c.strokeStyle='#9f561e';c.stroke();
      c.lineWidth=3.5;c.strokeStyle='#ffe662';c.stroke();
      if(progress===1){
        const arc=y<150&&ty<150?40:-40;
        const midX=(x+tx)/2,midY=(y+ty)/2;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(midX,midY+arc,tx,ty);
        c.lineWidth=7;c.strokeStyle='#513589ad';c.stroke();
        c.lineWidth=4;c.strokeStyle='#72f7ff';c.stroke();
        c.lineWidth=2;c.strokeStyle='#fffddd';c.stroke();
        const t=this.host.reducedMotion ? .5 : (this.time*1.5)%1;
        star(x+(tx-x)*t,y+(ty-y)*t+2*t*(1-t)*arc,9,'#fff8b2');
        for(const i of [start,end]){
          circle(X(i),Y(i),9,i===start?'#bb7215':'#5d29b6');
          star(X(i),Y(i),8.3,i===start?'#ffefa0':'#9ffaff');
        }
      }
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
    if(this.path.length>1){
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
    if(home.garden&&this.host.drawGarden){
      const {group}=this.selection();
      this.host.drawGarden(c,{
        garden:home.garden,preview:group.length>=3?tended(home.garden,group):[],
        recent:this.recentBuds,age:this.host.reducedMotion?Infinity:this.idle,time:this.host.reducedMotion?0:this.time,
      });
    }
    for(const f of this.flights){
      const to=home.residents[f.kind],t=f.age/.57;
      const hue=recent?.companion?.kind===f.kind?'#85faff':'#ffe66c';
      for(let i=3;i>=0;i--){
        const u=Math.max(0,t-.035*i),v=1-u;
        const x=f.x*v+(to.x-13)*u+(f.x<180?1:-1)*60*u*v;
        const y=f.y*v*v+to.y*(1-v*v);
        if(i)circle(x,y,4-i,hue);
        else {
          star(x,y,9+3*Math.sin(t*Math.PI),hue);
          star(x,y,5.5,'#fffcec');
        }
      }
    }
  }
}

export default {
  title:'星屿大营救',
  chapters:[{id:'isles',name:'星屿',hint:'9 步救回 40 只伙伴'},...gardens],
  instruction,
  accent:'#145d55',background:'#e7f8ec',bpm:108,
  arrangement:'grove',
  melody:[
    72,0,79,76,0,79,81,0, 77,74,0,72,74,77,81,0,
    81,0,84,81,0,79,77,0, 74,0,71,67,0,71,72,0,
    72,76,79,0,84,0,81,79, 77,0,81,84,0,81,77,74,
    72,0,77,79,81,84,0,81, 79,0,74,0,71,74,72,0,
  ],
  create(host:ShortHost){return new Rescue(host);},
} satisfies ShortDefinition;
