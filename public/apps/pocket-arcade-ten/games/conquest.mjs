import {BaseGame,circle,rect,txt,line,reducedMotion} from '../core.mjs';
import {chartNames,glint,glow,oval,panorama} from '../art.mjs';

const charts = [
  {target:12, values:[2,3,4,7,6,8]},
  {target:12, values:[-4,9,7,2,-3,8]},
  {target:18, values:[-7,14,11,5,-5,12]},
];
const coords=[[184,128],[184,490],[480,128],[480,490],[776,128],[776,490]];

function facet(c,ink,...coords) {
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();
  c.fillStyle=ink;
  c.fill();
}

// Small landmarks repeat on the two islands leading to the same constellation.
function landmark(c,region,t) {
  c.save();
  c.translate(-78,-17);
  if(region===chartNames[0]) {
    c.translate(0,Math.sin(t*1.9)*2);
    line(c,[{x:0,y:22},{x:0,y:-63}],'#774831',4);
    facet(c,'#ec6544',0,-63,29,-55,0,-48);
    facet(c,'#fff3ba',-4,-55,-35,4,-4,4);
    facet(c,'#f69b50',4,-41,4,4,24,4);
    facet(c,'#773f35',-39,9,31,9,16,27,-20,27);
    facet(c,'#d27c4c',-36,10,21,10,-2,18,-28,19);
    line(c,[{x:-40,y:9},{x:32,y:9}],'#ffd680',5);
  } else if(region===chartNames[1]) {
    for(const [x,y,r] of [[-24,20,13],[0,9,21],[17,20,10]]) {
      c.save();c.translate(x,y);
      facet(c,'#6248af',0,-4*r,r,-2*r,r*.63,0,-r*.8,0,-r,-2*r);
      facet(c,'#b491ff',0,-4*r,r,-2*r,0,-r,-r,-2*r);
      facet(c,'#ebaaff',0,-4*r,0,-r,-r,-2*r);
      facet(c,'#8d72e7',0,-r,-r,-2*r,-r*.8,0,0,0);
      glint(c,0,-3.75*r,6+Math.sin(t*3)*3,'#ffedff');
      c.restore();
    }
  } else {
    for(const [x,y,k] of [[-9,-42,1],[16,-78,.64]]) {
      c.save();
      c.translate(x,y);
      c.scale(k,k);
      const tip=-21+Math.sin(t*3)*9;
      c.beginPath();c.moveTo(-39,tip);
      c.quadraticCurveTo(-15,tip-5,0,-5);
      c.quadraticCurveTo(18,tip-5,39,tip);
      c.quadraticCurveTo(21,tip+6,0,11);
      c.quadraticCurveTo(-20,tip+6,-39,tip);
      c.fillStyle='#fff3d2';c.fill();
      c.restore();
    }
  }
  c.restore();
  for(const [x,y,k] of [[75,11,1],[94,18,.65]]) {
    c.save();c.translate(x,y);c.scale(k,k);
    oval(c,0,4,15,5,'#0647527d');
    facet(c,'#734233',-5,4,4,4,11,-57,5,-58);
    c.translate(8,-56);
    c.rotate(Math.sin(t*1.3+x)*.065);
    for(let i=0;i<5;i++) {
      c.rotate(1.2566);
      facet(c,['#48b778','#b2dc5b','#20896b','#4bb371','#d2eb73'][i],-2,1,14,-14,34,-6,14,-4);
    }
    c.restore();
  }
}

const onIsland=(node,x,y)=>Math.hypot((x-node.x)/111,(y-node.y)/86)<1||
  (node.region&&Math.abs(x-node.x)<58&&y-node.y>=51&&y-node.y<=104);

function island(c,{x,y,owner,count,region},sequence,t) {
  const visited=owner===1;
  c.save();c.translate(x,y);
  if (visited) glow(c,0,0,168,'#93fadbd2');
  const wave=Math.sin(t*2+x+y)*3;
  oval(c,0,27,115+wave,78+wave,'#64fffa28','#c2f5ffcd');
  oval(c,0,29,99,69,'#144c5f');
  oval(c,-2,14,101,71,'#c08559','#e3a969');
  oval(c,-2,3,99,70,visited?'#8dd9ba':'#ffc471','#ffebaf');
  oval(c,-2,-3,90,65,visited?'#328977':'#258b77');
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/5;
    oval(c,Math.cos(a)*105,Math.sin(a)*69+23,6+i%3*3,3,'#fff8b982');
  }
  if(region)landmark(c,region,t);
  const inset=c.createLinearGradient(-38,-83,32,47);
  inset.addColorStop(0,visited?'#155c62':'#1c4869');
  inset.addColorStop(1,visited?'#16827c':'#18315b');
  circle(c,0,-9,64,inset,visited?'#b9fff4':'#fff0c9');
  txt(c,String(count).replace('-','−'),0,-8,72,visited?'#eefff8':'#fff5cc');
  if(visited) {
    circle(c,67,-59,29,'#092f45','#7afbd3');
    txt(c,sequence,67,-58,36,'#bdffe5');
  }
  if(region) {
    rect(c,-58,51,116,53,24,visited?'#11493e':'#071f3e','#ffecb6');
    txt(c,region,0,79,40,'#fff5c9');
  }
  for(const [xx,yy] of [[-68,39],[52,52],[77,23]])glint(c,xx,yy,6,'#fff5be');
  c.restore();
}

export class Conquest extends BaseGame {
  constructor(ui) {
    super(ui);
    this.stage = 0;
    this.loadStage();
  }

  loadStage() {
    const chart = this.ui.chart ?? charts[this.stage];
    this.target = chart.target;
    this.nodes = [{x:94,y:310,owner:1,count:0}];
    // Rotating the later charts gives repeat players a new route with the same solutions.
    const offset = this.stage ? Math.floor(Math.random()*coords.length) : 0;
    const smallest=Math.min(...chart.values);
    coords.forEach(([x,y],i)=>{
      const count=chart.values[(i+offset)%coords.length];
      const region=this.ui.chart?chartNames[Math.floor((count-smallest)/2)]:null;
      this.nodes.push({x,y,owner:0,count,region});
    });
    this.path = [this.nodes[0]];
    this.trace=[];
    this.info();
  }

  get total() { return this.path.reduce((sum,n)=>sum+n.count,0); }
  get previewTotal() { return this.trace.reduce((sum,n)=>sum+n.count,this.total); }
  get stranded() {
    if(this.path.length+this.trace.length!==3)return false;
    const need=this.target-this.previewTotal;
    return !this.nodes.some(n=>!n.owner&&!this.trace.includes(n)&&n.count===need);
  }

  info() {
    this.hud([['海域',(this.stage+1)+' / 3'],['目标',this.target],['合计',this.total],['已选',this.path.length-1+' / 3']]);
    this.controls([{id:'undo',icon:'↶',label:'撤回上一步',disabled:this.path.length===1}]);
  }

  action(id) {
    if (this.frozen || this.trace.length || this.path.length===1 || id!=='undo') return;
    this.path.pop().owner=0;
    this.info();
    this.sfx('place');
  }

  onPointer(type,x,y) {
    if (this.frozen || (type!=='down'&&!this.pointer.down)) return;
    super.onPointer(type,x,y);
    const node=this.nodes.slice(1).find(n=>onIsland(n,x,y));
    if(type==='down') {
      this.trace=[];
      if(node?.owner)return this.toast('这座岛已经选过了');
    }
    if(type==='down'||type==='move') {
      if(!node||node.owner||node===this.trace.at(-1))return;
      if(type==='move'&&(!this.ui.chart||!this.trace.length))return;
      if(node===this.trace.at(-2)) {
        this.trace.pop();
        this.sfx('place',.45);
      } else if(this.path.length+this.trace.length<4&&!this.trace.includes(node)) {
        this.trace.push(node);
        const tone=chartNames.indexOf(node.region);
        this.sfx(['place','collect','upgrade'][tone]??'collect');
      }
      return;
    }
    // Commit a stroke atomically. Losing capture or releasing over water
    // cannot change the already accepted part of a route.
    const stroke=this.trace;
    this.trace=[];
    if(type!=='up'||!node||node!==stroke.at(-1))return;
    for(const point of stroke) {
      point.owner=1;
      this.path.push(point);
      this.emit(point.x,point.y,'#ffdc74',16,165);
    }
    this.info();
    if (this.path.length<4) return;
    const formula=this.path.slice(1).map((n,i)=>n.count<0?' − '+(-n.count):(i?' + ':'')+n.count).join('').trim()+' = '+this.total;
    if (this.total!==this.target) return this.finish(false, formula+'。目标是 '+this.target+'，选最后一座前先算还差多少。');
    this.score+=500;
    if (this.ui.chart) return this.finish(true,formula+'。航线已点亮。');
    if (this.stage===charts.length-1) return this.finish(true,formula+'。三片海域都已点亮！');
    this.choices('航线点亮',formula,[{icon:'⚑',label:'驶入下一片海域',desc:'红色小岛会减去对应数字'}],()=>{
      this.stage++;
      this.loadStage();
    });
  }

  draw(c) {
    panorama(c,this,0);
    if(this.path.length>1) {
      line(c,this.path,'#002c4bb3',20);
      line(c,this.path,'#ffefaa',7,[14,12]);
    }
    const t=reducedMotion()?0:this.time;
    const plan=this.path.concat(this.trace);
    if(this.trace.length) {
      const trail=[this.path.at(-1),...this.trace,this.pointer];
      line(c,trail,'#00304dbf',20);
      line(c,trail,'#baffee',8);
      for(const n of this.trace)glow(c,n.x,n.y,155,'#a1ffe9df');
    }
    for(const n of this.nodes.slice(1)) {
      island(c,n,plan.indexOf(n),t);
      const step=this.trace.indexOf(n);
      if(step<0)continue;
      oval(c,n.x,n.y+5,126,105,'#52ffdf16','#acffef');
      circle(c,n.x+67,n.y-59,29,'#aaffec','#eefffa');
      txt(c,this.path.length+step,n.x+67,n.y-58,36,'#10383c');
    }
    const route=plan.slice(1).map(n=>n.count<0?'('+n.count+')':n.count);
    while(route.length<3)route.push('□');
    rect(c,142,246,676,127,60,'#061b38ef','#f6d598');
    txt(c,route.join(' + ')+' = '+this.target,480,313,65,'#fff3bc');
    const remaining=this.target-this.previewTotal;
    const ready=plan.length===4;
    const guide=plan.length===1?'选三座岛':ready?(remaining?'回划换岛':'航线已点亮'):this.stranded?'换一座岛':'还差 '+remaining;
    txt(c,guide,480,-56,48,'#fff7d4');
    const footer=plan.length===1?'选岛顺序就是星图顺序':plan.slice(1).map(n=>n.region??n.count).join('   →   ');
    txt(c,footer,480,681,42,'#d1f8f0');
    this.effects(c);
  }
}
