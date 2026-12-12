import { terrain } from '../terrain.mjs';
import { BaseGame, circle, rect, txt, line, sprite, reducedMotion } from '../core.mjs';

const charts = [
  {target:12, values:[2,3,4,7,6,8]},
  {target:12, values:[-4,9,7,2,-3,8]},
  {target:18, values:[-7,14,11,5,-5,12]},
];
const coords = [[330,155],[350,475],[535,155],[535,475],[740,155],[740,475]];

function island(c, n) {
  const {x,y,owner,count} = n;
  const blue = owner === 1;
  circle(c,x,y+9,83,'#cafdf530','#deffea99');
  circle(c,x,y+8,74,'#935d45');
  circle(c,x,y,74,blue?'#7eeaff':'#ffdf93','#fff7cb');
  circle(c,x,y-4,65,blue?'#12608b':count<0?'#a74240':'#187760');
  // Twin pennants mark visited islands even without colour.
  if (blue) {
    line(c,[{x:x+35,y:y-37},{x:x+35,y:y-80}],'#503835',6);
    line(c,[{x:x+40,y:y-76},{x:x+68,y:y-71},{x:x+40,y:y-65}],'#ffda71',8);
  }
  if (count===0) sprite(c,20,x,y+8,130);
  else txt(c, String(count).replace('-', '−'),x,y,61,'#fffbe0');
}

function boat(c,x,y) {
  line(c,[{x:x-28,y},{x:x-17,y:y+12},{x:x+19,y:y+12},{x:x+30,y}],'#723e32',10);
  line(c,[{x:x-26,y},{x:x+29,y}],'#ffc35d',8);
  line(c,[{x,y:y-4},{x,y:y-53}],'#663a34',4);
  c.fillStyle='#fff8d9';
  c.beginPath();
  c.moveTo(x+4,y-52);
  c.lineTo(x+28,y-9);
  c.lineTo(x+4,y-9);
  c.fill();
  c.fillStyle='#ed7051';
  c.beginPath();
  c.moveTo(x-4,y-42);
  c.lineTo(x-4,y-9);
  c.lineTo(x-24,y-9);
  c.fill();
}

export class Conquest extends BaseGame {
  constructor(ui) {
    super(ui);
    this.stage = 0;
    this.loadStage();
  }

  loadStage() {
    const chart = charts[this.stage];
    this.target = chart.target;
    this.nodes = [{x:121,y:314,owner:1,count:0}];
    // Rotating the later charts gives repeat players a new route with the same solutions.
    const offset = this.stage ? Math.floor(Math.random()*coords.length) : 0;
    coords.forEach(([x,y],i) => this.nodes.push({x,y,owner:0,count:chart.values[(i+offset)%coords.length]}));
    this.path = [this.nodes[0]];
    this.info();
  }

  get total() { return this.path.reduce((sum,n)=>sum+n.count,0); }

  info() {
    if (this.ui.relay) {
      this.hud([['蓝岛',this.path.length+' / 3'],['可选数字','2、3']]);
      this.controls([]);
      return;
    }
    this.hud([['海域',(this.stage+1)+' / 3'],['目标',this.target],['合计',this.total],['已选',this.path.length-1+' / 3']]);
    this.controls([{id:'undo',icon:'↶',label:'撤回上一步',disabled:this.path.length===1}]);
  }

  action(id) {
    if (this.frozen || this.ui.relay || this.path.length===1 || id!=='undo') return;
    this.path.pop().owner=0;
    this.info();
    this.sfx('place');
  }

  onPointer(type,x,y) {
    if (this.frozen) return;
    if (type==='cancel') {
      this.pointer.down=false;
      this.dragStart=null;
      return;
    }
    const start=this.dragStart;
    super.onPointer(type,x,y);
    if (type!=='up' || !start) return;
    const node=this.nodes.find(n=>Math.hypot(x-n.x,y-n.y)<84);
    if (!node || Math.hypot(start.x-node.x,start.y-node.y)>=84) return;
    if (node.owner) return this.toast('这座岛已经升旗了');
    if (this.ui.relay && node.count>3) return this.toast('先点数字 2 和 3 的小岛');
    node.owner=1;
    this.path.push(node);
    this.sfx('collect');
    this.emit(node.x,node.y,'#ffdc74',16,165);
    this.info();
    if (this.ui.relay || this.path.length<4) return;
    const formula=this.path.slice(1).map((n,i)=>n.count<0?' − '+(-n.count):(i?' + ':'')+n.count).join('').trim()+' = '+this.total;
    if (this.total!==this.target) return this.finish(false, formula+'。目标是 '+this.target+'，选最后一座前先算还差多少。');
    this.score+=500;
    if (this.stage===charts.length-1) return this.finish(true,formula+'。三片海域都已点亮！');
    this.choices('航线点亮',formula,[{icon:'⚑',label:'驶入下一片海域',desc:'红色小岛会减去对应数字'}],()=>{
      this.stage++;
      this.loadStage();
    });
  }

  draw(c) {
    terrain(this,c,'sea');
    if (this.path.length>1) {
      line(c,this.path,'#04436499',16);
      line(c,this.path,'#ffed93',7,[13,13]);
    }
    this.nodes.forEach(n=>island(c,n));
    const last=this.path.at(-1);
    boat(c,last.x+72,last.y+58+(reducedMotion()?0:4*Math.sin(this.time*3)));
    rect(c,242,268,669,84,38,'#06384eef','#9be9e5');
    const route=this.path.slice(1).map(n=>n.count<0?'('+n.count+')':n.count);
    while (route.length<3) route.push('□');
    const caption=this.ui.relay?'点 2 和 3，让三座岛升旗':route.join(' + ')+'  =  '+this.target;
    txt(c,caption,576,310,this.ui.relay?40:46,'#fff5be');
    this.effects(c);
  }
}
