import type {ShortChapter, ShortDefinition, ShortHost, ShortRound} from './types';

type Point = {x: number; y: number};
type Reef = Point & {radius: number};
type Course = ShortChapter & {
  order: number[];
  reefs: [number,number,number][];
  routes: [number,number][][];
  signals: [number,number,number][];
  sea: [string,string,string,string];
  escort?: {clearance:number; limits:[number,number,number]; rest:[number,number][]};
};
type Buoy = Point & {pitch:number;lit:boolean};
const islands = [{x:60,y:350}, {x:300,y:70}, {x:60,y:70}, {x:300,y:350}];

// Routes list safe intermediate turns after a grounding. The three optional
// signals sit off the suggested lines, one per letter.
const courses: Course[] = [
  {
    id:'dawn',name:'晴帆港',hint:'拖动邮船，绕开红圈送三封信。',order:[0,1,2,3],
    reefs:[[180,70,30],[60,210,32],[180,210,40],[300,210,32],[180,350,30]],
    routes:[[[120,350],[120,130],[300,130]],[[300,130],[60,130]],[[120,70],[120,290],[300,290]]],
    signals:[],
    sea:['#93e1cb','#38b3b4','#167e94','#155971'],
  },
  {
    id:'dusk',name:'暮潮湾',hint:'顺路点亮金标，每盏多得 30 分。',order:[0,3,1,2],
    reefs:[[180,343,32],[286,206,29],[180,210,35],[60,210,30],[132,70,28]],
    routes:[[[60,270],[300,270]],[[240,350],[240,70]],[[300,130],[60,130]]],
    signals:[[120,240,69],[185,110,73],[235,170,76]],
    sea:['#ffcc97','#ce807a','#81557f','#443f6d'],
  },
  {
    id:'starlight',name:'星夜峡',hint:'穿过星峡，集齐三声船号。',order:[2,3,0,1],
    reefs:[[146,134,31],[218,244,32],[68,262,30],[288,170,29],[184,344,27]],
    routes:[[[60,190],[140,190],[140,290],[300,290]],[[300,299],[60,299]],
      [[120,350],[120,190],[220,190],[220,70]]],
    signals:[[184,186,76],[134,242,71],[251,112,73]],
    sea:['#457aaa','#285182','#163459','#101d41'],
  },
  {
    id:'mist',name:'薄雾岛',hint:'在雾气中找到穿礁的航路。',order:[3,2,1,0],
    reefs:[[170,70,34],[276,226,31],[82,183,33],[178,282,35],[182,171,24]],
    routes:[[[228,350],[228,120],[60,120]],[[60,120],[300,120]],
      [[228,70],[228,230],[122,230],[122,350]]],
    signals:[[142,220,73],[250,164,76],[66,272,81]],
    sea:['#98ddd4','#5894a0','#2b7e8b','#055557'],
  },
  {
    id:'kelp',name:'翡翠湾',highlight:'护鲸',hint:'点海面直航，碰珍珠，带小鲸去亮岛。',order:[0,3,1,2],
    reefs:[[179,342,30],[61,224,27],[190,201,29],[300,188,28],[178,75,27]],
    routes:[[[120,350],[120,265],[300,265]],[[240,350],[240,70]],[[300,134],[60,134]]],
    signals:[[120,265,69],[238,237,73],[234,134,76]],
    sea:['#8bded1','#1eaba8','#08668a','#042c50'],
    escort:{clearance:0,limits:[430,414,394],rest:[[208,273],[158,274],[148,141]]},
  },{
    id:'lanternfish',name:'胭脂港',hint:'小鲸醒来后，给礁石多留一点距离。',order:[1,0,2,3],
    reefs:[[173,88,29],[80,215,27],[216,189,30],[310,264,26],[150,331,26]],
    routes:[[[300,140],[160,140],[160,266],[60,266]],[[60,270],[140,270],[140,145],[60,145]],
      [[60,145],[145,145],[145,301],[230,301],[230,350]]],
    signals:[[167,266,73],[140,145,76],[230,301,81]],
    sea:['#f99b9b','#b46580','#714771','#251c4d'],
    escort:{clearance:7,limits:[550,470,550],rest:[[144,181],[155,230],[169,240]]},
  },{
    id:'aurora',name:'极光海',hint:'护鲸时走宽航道。走短线还能得金贝。',order:[3,2,1,0],
    reefs:[[153,94,28],[211,215,31],[81,252,26],[296,140,27],[190,348,28]],
    routes:[[[300,290],[135,290],[135,183],[60,183]],[[60,160],[223,160],[223,70]],
      [[226,70],[226,152],[254,152],[254,290],[135,290],[135,350]]],
    signals:[[130,183,76],[223,117,81],[272,267,85]],
    sea:['#65adc1','#326592','#213465','#091932'],
    escort:{clearance:12,limits:[540,468,650],rest:[[203,141],[151,167],[185,282]]},
  },
];
const whaleStart=courses.findIndex(c=>c.escort);
const tau = Math.PI * 2;
const bpm = 94;
const beat = 60 / bpm;
const coda = 5.5;

// Retain just the sampled wake of a delivered letter. Index it by distance,
// so a few large pointer moves replay at the same speed as many small ones.
function crossing(points:Point[]) {
  const distance=[0];
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    distance.push(distance[i-1]+Math.hypot(a.x-b.x,a.y-b.y));
  }
  return {points,distance};
}

// Project the circle onto the leg and return the first contact, in chart pixels.
function contact(start: Point, ux: number, uy: number, center: Point, radius: number) {
  const x = center.x - start.x, y = center.y - start.y;
  const across = x*uy - y*ux;
  const along = x*ux + y*uy;
  if (along < 0 || Math.abs(across) > radius) return Infinity;
  return along - Math.sqrt(radius*radius - across*across);
}

function create(host: ShortHost): ShortRound {
  const index=host.voyage??0;
  const course=courses[index], {escort}=course;
  const next=escort?(index+1===courses.length?whaleStart:index+1):(index+1)%whaleStart;
  const ports=course.order.map(i=>islands[i]);
  const offset=()=>index?0:host.random()*20-10;
  const reefs: Reef[]=course.reefs.map(([x,y,radius])=>({x:x+offset(), y:y+offset(),radius}));
  const buoys: Buoy[]=course.signals.map(([x,y,pitch])=>({x,y,pitch,lit:false}));
  const signals=()=>buoys.filter(b=>b.lit).length;
  let delivered = 0, hull = 3, ship = ports[0];
  const crossings: ReturnType<typeof crossing>[] = [];
  let phrase=coda;
  let wake = [ship], time = 0, heading = 2.1, splash = 0;
  let joinedAt=0;
  let grip: {start:Point; origin:Point; sailing:boolean} | undefined;
  let message = escort?'短线 +20':index?course.name:'从邮船起划';
  let struck: Reef | undefined;
  let aim:Point|undefined,pilot:Point|undefined;
  let pointMode=false;
  let sailed=0;
  const shells:boolean[]=[];
  const remaining=()=>escort&&delivered<3?Math.max(0,escort.limits[delivered]-sailed):0;
  const clearance=()=>escort&&buoys[delivered]?.lit?escort.clearance:0;
  const awards=()=>shells.filter(Boolean).length;

  function bounded(x:number,y:number) {
    return {x:Math.max(22,Math.min(338,x)),y:Math.max(22,Math.min(398,y))};
  }

  // The extra margin starts at the pearl, including when a single stroke
  // crosses it and a reef. The preview and actual sailing use the same test.
  function leg({x,y}:Point) {
    const distance = Math.hypot(x-ship.x,y-ship.y);
    if (!distance) return;
    const ux = (x-ship.x)/distance, uy = (y-ship.y)/distance;
    const target = ports[delivered+1],buoy=buoys[delivered];
    const mark=buoy&&!buoy.lit?Math.max(0,contact(ship,ux,uy,buoy,24)):0;
    const dock=contact(ship,ux,uy,target,32);
    const arrival=escort&&mark>dock?Infinity:dock;
    const joined=escort?.clearance&&mark<=distance?{x:ship.x+ux*mark,y:ship.y+uy*mark}:undefined;
    let nearest = Infinity;
    let obstacle: Reef | undefined;
    for (const reef of reefs) {
      let hit=contact(ship,ux,uy,reef,reef.radius);
      if(joined&&escort)hit=Math.min(hit,mark+contact(joined,ux,uy,reef,reef.radius+escort.clearance));
      if (hit < nearest) { nearest = hit; obstacle = reef; }
    }
    const hit=nearest<=distance&&nearest<=arrival?obstacle:undefined;
    return {x,y,distance,ux,uy,target,buoy,arrival,dock,mark,hit,nearest};
  }

  function sail(x: number, y: number) {
    const courseLine=leg(bounded(x,y));
    if(!courseLine)return;
    const {distance,ux,uy,arrival,dock,target,buoy,mark,hit}=courseLine;
    heading = Math.atan2(ux, uy / Math.sin(.86));
    if(hit) {
      if(buoy)buoy.lit=false;
      struck = hit;
      hull--;
      splash = .7;
      message = hull ? '触礁，走虚线' : '触礁，需修船';
      ship = ports[delivered];
      host.chime(55,50,43);
      if (!hull) round.result = {won:false,text:`邮船需要修理。已送达 ${delivered} 封，绕开红圈再试一次。`};
      wake=[ship];
      sailed=0;
      pilot=undefined;
      grip=undefined;
      return;
    }
    // Only intersections before docking belong to this crossing. A lost
    // crossing above never awards a signal, even on a single long swipe.
    sailed+=Math.min(distance,arrival);
    if(buoy && !buoy.lit && mark<=Math.min(distance,arrival)) {
      buoy.lit=true;
      if(escort){
        joinedAt=time;
        host.whaleSong?.(buoy.pitch);
      }
      else host.signal?.([buoy.pitch]);
    }
    if(arrival<=distance) {
      ship = target;
      struck=undefined;
      crossings.push(crossing([...wake,ship]));
      const short=escort&&sailed<=escort.limits[delivered];
      if(escort)shells.push(!!short);
      delivered++;
      sailed=0;
      splash = .9;
      heading = delivered === 1 ? -1.15 : 1.16;
      round.score += 100 + hull*10 + (buoy?.lit ? 30 : 0)+(short?20:0);
      if (delivered === 3) {
        message = escort?'金贝 '+awards()+'/3':'';
        const first=hull===3?'三封信全部送达，邮船完好无损！':'三座灯塔都收到了信！';
        const lights=signals();
        const report=lights===3?'三盏灯都亮了，船号奏齐！':`点亮 ${lights} 盏金标，三封信已送达。`;
        const log=escort?`${course.name} · 三只小鲸安全归家，收集了 ${awards()} 枚金贝。`:index?report:first;
        round.result={won:true,text:log,nextVoyage:{index:next,name:courses[next].name}};
        const chimes=[69,73,76,81,85];
        const notes=buoys.length?[...buoys.map(b=>b.lit?b.pitch:0),76,81]:chimes;
        round.voyageReplay={
          get active(){return phrase<coda;},
          finish(){phrase=coda;},
          play(){
            phrase=host.reducedMotion?coda:0;
            host.voyageSong?.(notes,beat);
            if(!lights)host.chime(...chimes);
            else if(!host.voyageSong)host.signal?.(notes);
          }
        };
        round.voyageReplay.play();
      } else {
        message = escort?(short?'金贝 +20':'小鲸已归家'):buoy?.lit?'金标 +30':'已送达，再起划';
        host.chime(69,76,81);
      }
    } else {
      message=escort?(dock<=distance&&!buoy.lit?'先碰珍珠':remaining()?'可得金贝':'继续护送'):
        buoy?.lit?'金标已亮':'';
      ship = {x:courseLine.x,y:courseLine.y};
      const last = wake[wake.length-1];
      if (Math.hypot(last.x-ship.x,last.y-ship.y) >= 4) {
        wake.push(ship);
        if (wake.length > 140) wake=wake.filter((_,i)=>i%2===0);
      }
      return;
    }
    wake = [ship];
    pilot = undefined;
    grip = undefined;
  }

  function pointTo(p:Point) {
    if(Math.hypot(p.x-ship.x,p.y-ship.y)<7)return;
    pilot=p;
    host.chime(64,69);
    if(host.reducedMotion){
      pilot=undefined;
      sail(p.x,p.y);
    }
  }

  const round: ShortRound = {
    score: 0,
    get tapSail(){return escort?undefined:pointMode;},
    toggleSail(){
      if(escort||round.result||grip)return;
      pointMode=!pointMode;
      aim=pilot=undefined;
    },
    get progress() { return delivered / 3; },
    get instruction() {
      if(aim)return leg(aim)?.hit?'红叉会触礁，移开再松手。':'松手直航，途中点水面改向。';
      if(pilot)return '直航中，点水面可改向。';
      if(escort){
        if(round.result)return course.name;
        if(!buoys[delivered].lit)return '点海面直航，先碰珍珠唤醒小鲸。';
        return escort.clearance?'带鲸去亮岛，避开外圈。':'带小鲸去亮岛，走短线得金贝。';
      }
      if(!round.result&&pointMode)return index?'点海面直航，金标 +30。':'点海面直航，绕开红圈到亮岛。';
      if(!index)return round.result?.won ? course.name : undefined;
      if(round.result)return course.name+' · 金标 '+signals()+'/3';
      if(buoys[delivered].lit)return '驶向亮岛，送达多得 30 分。';
      return '绕红圈送到亮岛，金标 +30。';
    },
    get status() {
      if(escort)return `护鲸 ${delivered}/3 · 船体 ${hull}/3 · ${message}`;
      const hint = pointMode&&message==='从邮船起划'?'点水面出发':message || (grip || round.result || pointMode ? '' : '接着拖邮船');
      return `送信 ${delivered}/3 · 船体 ${hull}/3` + (hint ? ' · '+hint : '');
    },
    pointer(type,x,y) {
      if (round.result) return;
      if (type === 'cancel' || x < 0 || x >= 360 || y < 0 || y >= 420) {
        grip = undefined;
        aim = undefined;
        return;
      }
      if (type === 'down') {
        pilot=undefined;
        const radius = ship===ports[delivered] ? 43 : 32;
        grip = Math.hypot(x-ship.x,y-ship.y) <= radius
          ? {start:{x,y},origin:ship,sailing:false} : undefined;
        aim=(escort||pointMode)&&!grip?bounded(x,y):undefined;
        return;
      }
      if(aim){
        aim=bounded(x,y);
        if(type==='up'){
          pointTo(aim);
          aim=undefined;
        }
        return;
      }
      if (!grip) return;
      const {start,origin} = grip;
      const travel = Math.hypot(x-start.x,y-start.y);
      if (!grip.sailing && travel >= 7) {
        grip.sailing = true;
        host.chime(64,69);
      }
      if (grip.sailing) {
        // A short stroke nudges from the hull, even when grabbed by the bow.
        // Blend to the fingertip for long strokes so ports remain easy to aim at.
        const offset = Math.max(0, Math.min(1, (64-travel)/48));
        sail(x+(origin.x-start.x)*offset, y+(origin.y-start.y)*offset);
      }
      if (type === 'up'){
        if((escort||pointMode)&&grip&&!grip.sailing)pointTo(bounded(x,y));
        grip=undefined;
      }
    },
    key(key) {
      if (round.result || grip || aim) return;
      const step = {ArrowRight:[20,0], ArrowLeft:[-20,0], ArrowUp:[0,-20], ArrowDown:[0,20]}[key];
      if (!step) return;
      pilot=undefined;
      sail(ship.x+step[0],ship.y+step[1]);
    },
    tick(dt) {
      if(pilot&&!round.result){
        const {x,y}=pilot;
        const distance=Math.hypot(x-ship.x,y-ship.y);
        if(host.reducedMotion||distance<=dt*270){
          pilot=undefined;
          sail(x,y);
        }else{
          const scale=dt*270/distance;
          sail(ship.x+(x-ship.x)*scale,ship.y+(y-ship.y)*scale);
        }
        if(round.result)return;
      }
      if(round.voyageReplay?.active) {
        phrase=host.reducedMotion?coda:Math.min(coda,phrase+dt/beat);
      } else if (!round.result && !host.reducedMotion) {
        time += dt;
        splash = Math.max(0, splash - dt);
      }
    },
    draw(c,snapshot=false) {
      const t = host.reducedMotion ? 0 : time;
      const finale=round.voyageReplay&&!snapshot;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      water(c,t,course.sea,index);
      const docked = ship === ports[delivered];
      const held = Boolean(grip||aim||pilot);
      const modeled = host.drawHarbor?.({ ship, ports, reefs, buoys, delivered, heading, held, docked, time: t, reducedMotion: host.reducedMotion,
        escort:escort?{clearance:clearance(),remaining:remaining(),shells:awards()}:undefined,
      },snapshot);
      const mark=buoys[delivered];
      const beaconReady=!escort||mark?.lit;
      if(escort&&host.drawWhale){
        const time=host.reducedMotion||snapshot?0:t+(round.voyageReplay?.active?phrase*beat:0);
        if(delivered===3){
          const u=(snapshot?coda:phrase)/coda;
          host.drawWhale(c,{x:80+u*113,y:260+24*Math.sin(u*3),angle:-.15,scale:1.52,time});
        }
        for(let i=0;i<delivered;i++){
          const drift=host.reducedMotion||snapshot?0:Math.sin(time*2+i*1.8)*2;
          host.drawWhale(c,{x:107+i*72,y:397+drift,angle:-.09,scale:.53,time:time+i});
          if(shells[i])shell(c,126+i*72,384,7);
        }
      }
      if(finale) {
        c.fillStyle='#051f4b66';
        c.fillRect(0,0,360,420);
        crossings.forEach((route,i)=>trace(c,route,i,phrase-i));
        ports.forEach((p,i)=>beacon(c,p,phrase-i,i===3));
        buoys.forEach((b,i)=>{
          if(b.lit)ripples(c,b,phrase-i-1,20,'#89ffdc');
        });
      } else if(round.result) {
        for (const [i,{points:route}] of crossings.entries()) {
          c.beginPath();
          for(const p of route)c.lineTo(p.x,p.y);
          stroke(c,'#0b46699e',6);
          c.setLineDash([5,6]);stroke(c,['#fff197','#fae1b9','#fffad7'][i],3.3);c.setLineDash([]);
        }
      }
      ports.forEach((p,i) => {
        if (ship===p||escort&&Math.hypot(ship.x-p.x,ship.y-p.y)<=26) return;
        const lit=i===delivered+1&&beaconReady;
        if (modeled) shore(c,p,lit,t);
        else island(c,p,lit,t);
      });
      for (const reef of reefs) {
        const extra=clearance();
        if (!modeled) rocks(c,reef,reef === struck,!!finale||!!extra);
        else if(finale||extra) {
          oval(c,reef.x,reef.y+2,reef.radius*.8,reef.radius*.62,'#02203b7f');
          stroke(c,'#c9fff5a3',1.5);
        } else {
          oval(c,reef.x,reef.y,reef.radius,reef.radius,reef===struck?'#fd563bcb':'#042c4487');
          stroke(c,'#80364d',3.4);
          c.setLineDash([5,4]);
          stroke(c,'#ffac80',2.6);
          c.setLineDash([]);
          oval(c,reef.x+4,reef.y+3,reef.radius*.78,reef.radius*.6,'#58dac68c');
          stroke(c,'#d9fff1c4',1.5);
        }
        if(escort?.clearance&&!round.result) {
          const radius=reef.radius+escort.clearance;
          oval(c,reef.x,reef.y,radius,radius,extra?'#bf3f4636':'transparent');
          if(extra)stroke(c,'#852443',5);
          c.setLineDash(extra?[7,4]:[2,5]);stroke(c,extra?'#ffb287':'#e6fff992',extra?3:1.4);c.setLineDash([]);
        }
      }
      if(struck && hull) {
        const route=course.routes[delivered];
        c.beginPath();c.moveTo(ports[delivered].x,ports[delivered].y);
        for (const [x,y] of route) c.lineTo(x,y);
        c.lineTo(ports[delivered+1].x,ports[delivered+1].y);
        c.setLineDash([4,7]);stroke(c,'#fff4ae',3.2);c.setLineDash([]);
      }
      c.beginPath();
      for (const p of wake) c.lineTo(p.x,p.y);
      c.lineTo(ship.x,ship.y);
      stroke(c,'#0d516c8a',9);
      stroke(c,'#86ffeaad',5);
      c.setLineDash([3,6]);
      stroke(c,'#fffedd',3);
      c.setLineDash([]);
      if(!docked&&!host.reducedMotion)foam(c,wake,t);
      if(escort){
        if(mark&&!mark.lit)pearl(c,mark,t);
        if(!round.result)budget(c,remaining()/escort.limits[delivered]);
        if(mark&&host.drawWhale){
          const [x,y]=escort.rest[delivered];
          const angle=Math.atan2(mark.y-y,mark.x-x);
          const whale={x,y,angle,scale:.76,time:t,waiting:!mark.lit};
          if(mark.lit){
            const tail=follower(wake,ship);
            const u=host.reducedMotion||snapshot?1:Math.min(1,(t-joinedAt)/.52);
            const a=u*u*(3-2*u),b=1-a;
            whale.x=b*b*x+2*b*a*mark.x+a*a*tail.x;
            whale.y=b*b*y+2*b*a*mark.y+a*a*tail.y;
            const turn=tail.angle-angle;
            whale.angle+=a*Math.atan2(Math.sin(turn),Math.cos(turn));
          }
          host.drawWhale(c,whale);
        }
      }else{
        if(docked&&!held&&!round.result&&!struck&&!snapshot){
          const [x,y]=course.routes[delivered][0];
          startArrow(c,ship,{x,y},t);
        }
        for(const [i,buoy] of buoys.entries()) {
          if(i===delivered || buoy.lit)drawBuoy(c,buoy,modeled===true,t);
        }
      }
      const waypoint=aim??pilot;
      if(waypoint) {
        const route=leg(waypoint);
        if(route) {
          const d=Math.min(route.distance,route.nearest,route.arrival);
          courseGuide(c,ship,{x:ship.x+route.ux*d,y:ship.y+route.uy*d},!!route.hit);
        }
      }
      if(snapshot)postmark(c,course.name,delivered,buoys,escort?shells:undefined);
      if (!modeled) boat(c,ship,held,!docked,t);
      else {
        const r = docked ? 39 : 23;
        oval(c,ship.x+3,ship.y+1,r,r,held?'#fdeb8361':'#0639525c');
        stroke(c,held?'#fff7a0':'#f9ffed',2.5);
        oval(c,ship.x+4,ship.y+3,r*.85,r*.42,'#08344a8d');
        if (!held && docked) {
          oval(c,ship.x+3,ship.y+1,r+4+Math.sin(t*3)*2,r+4+Math.sin(t*3)*2,'transparent');
          stroke(c,'#fffed5a6',1.8);
        }
      }
      if(!finale && splash && !host.reducedMotion) {
        const p = struck || ship;
        c.globalAlpha = splash;
        oval(c,p.x,p.y,39+(1-splash)*26,29+(1-splash)*20,'transparent');
        stroke(c,struck?'#ff9479':'#fffbc8',4);
      }
      c.restore();
    },
  };
  return round;
}

type Paint = CanvasRenderingContext2D;

function follower(wake:Point[],ship:Point) {
  let remain=67;
  let p=ship;
  for(let i=wake.length-1;i>=0;i--){
    const q=wake[i];
    const dx=p.x-q.x,dy=p.y-q.y;
    const len=Math.hypot(dx,dy);
    if(len>=remain)return {x:p.x-dx*remain/len,y:p.y-dy*remain/len,angle:Math.atan2(dy,dx)};
    remain-=len;
    p=q;
  }
  return {...p,angle:Math.atan2(ship.y-p.y,ship.x-p.x)};
}

function shell(c:Paint,x:number,y:number,r:number) {
  c.save();c.translate(x,y);c.scale(r/10,r/10);
  for(let i=-2;i<=2;i++){
    c.save();c.rotate(i*.46);
    oval(c,0,-4,4.4,7.6,i%2?'#f49c26':'#fff298');stroke(c,'#a15b29',1);
    c.restore();
  }
  oval(c,0,3,4,4,'#fffce0');stroke(c,'#b5723c',1.3);
  c.restore();
}

function budget(c:Paint,value:number) {
  c.save();
  c.beginPath();c.roundRect(111,9,138,17,9);
  c.fillStyle='#081c3cd9';c.fill();stroke(c,'#dbfafa91',1.35);
  if(value>0){
    c.beginPath();c.roundRect(133,14,value*111,7,4);
    c.fillStyle='#ffcb4f';c.fill();
  }else c.globalAlpha=.46;
  shell(c,121,20,10);
  c.restore();
}

function pearl(c:Paint,p:Point,t:number) {
  c.save();c.translate(p.x,p.y);
  const glow=c.createRadialGradient(0,0,7,0,0,43);
  glow.addColorStop(0,'#fff7cc');glow.addColorStop(.5,'#a9ffede0');glow.addColorStop(1,'#a4ffff00');
  c.fillStyle=glow;c.fillRect(-45,-45,90,90);
  oval(c,0,0,24,24,'#7df6fc6b');stroke(c,'#fbffda',2);
  c.rotate(.17*Math.sin(t*2));
  for(let i=-2;i<=2;i++){
    c.save();c.translate(0,11);c.rotate(i*.48);
    oval(c,0,-12,7,14,i%2?'#ce89d6':'#ffbedd');stroke(c,'#832e73',1.2);
    c.restore();
  }
  const shine=c.createRadialGradient(-4,-6,1,0,0,12);
  shine.addColorStop(0,'#fff');shine.addColorStop(.54,'#e0ffff');
  shine.addColorStop(.82,'#81ddff');shine.addColorStop(1,'#bb95f2');
  c.beginPath();c.arc(0,0,11.8,0,tau);c.fillStyle=shine;c.fill();stroke(c,'#4b2e79',1.4);
  c.rotate(t*.62);
  for(let i=0;i<3;i++){
    c.rotate(tau/3);
    const r=28+Math.sin(t*3+i)*2;
    shape(c,'#fffcba',r-5,0,r-1,-1,r,-7,r+1,-1,r+5,0,r+1,1,r,7,r-1,1);
  }
  c.restore();
}

function courseGuide(c:Paint,ship:Point,p:Point,hazard:boolean) {
  const ink=hazard?'#ff8e78':'#fff8bc';
  c.save();c.beginPath();c.moveTo(ship.x,ship.y);c.lineTo(p.x,p.y);
  stroke(c,'#14294eb3',6);
  c.setLineDash([4,6]);stroke(c,ink,3.2);c.setLineDash([]);
  oval(c,p.x,p.y,11,11,hazard?'#ac2638':'#1c7179');stroke(c,ink,2.5);
  c.translate(p.x,p.y);
  if(hazard){
    c.beginPath();c.moveTo(-4,-4);c.lineTo(4,4);c.moveTo(-4,4);c.lineTo(4,-4);stroke(c,'#fff9ce',3);
  }else oval(c,0,0,4,4,ink);
  c.restore();
}

function startArrow(c:Paint,ship:Point,turn:Point,t:number) {
  c.save();c.translate(ship.x,ship.y);c.rotate(Math.atan2(turn.y-ship.y,turn.x-ship.x));
  for(let i=0;i<2;i++) {
    const x=46+i*10+3*Math.sin(t*3.4);
    c.beginPath();c.moveTo(x,-6);c.lineTo(x+6,0);c.lineTo(x,6);
    stroke(c,'#174855c9',5.5);stroke(c,i?'#ffef92':'#fffbe2',3.1);
  }
  c.restore();
}

function stroke(c: Paint, color: string | CanvasGradient, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function oval(c: Paint, x: number, y: number, rx: number, ry: number, color: string) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,tau);
  c.fillStyle = color;
  c.fill();
}

function shape(c: Paint, color: string, ...coords: number[]) {
  c.beginPath();
  for (let i=0; i<coords.length; i+=2) c.lineTo(coords[i],coords[i+1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function trace(c:Paint,{points,distance}:ReturnType<typeof crossing>,i:number,age:number) {
  if(age<=0)return;
  const end=distance[distance.length-1]*Math.min(1,age);
  let {x,y}=points[0];
  c.beginPath();
  c.moveTo(x,y);
  for(let j=1;j<points.length;j++) {
    const target=points[j];
    const fraction=distance[j]<=end?1:(end-distance[j-1])/(distance[j]-distance[j-1]);
    x+=(target.x-x)*fraction;
    y+=(target.y-y)*fraction;
    c.lineTo(x,y);
    if(distance[j]>=end)break;
  }
  const ink=['#ffcf60','#7bffed','#ffac93'][i];
  stroke(c,'#0024499e',9);
  stroke(c,ink+'55',7);
  stroke(c,ink,3.2);
  c.setLineDash([1,8]);
  stroke(c,'#fffce4',3.5);
  c.setLineDash([]);
  if(age>=1)return;
  // A tiny letter carries the light. It always stays upright on a switchback.
  c.save();
  c.translate(x,y);
  const light=c.createRadialGradient(0,0,4,0,0,38);
  light.addColorStop(0,'#ffffcb');
  light.addColorStop(.42,ink+'b8');
  light.addColorStop(1,ink+'00');
  c.fillStyle=light;
  c.fillRect(-38,-38,76,76);
  c.rotate(-.16*Math.sin(age*tau));
  shape(c,'#fffbe4',-13,-9,13,-9,13,9,-13,9);
  stroke(c,'#7f391f',1.6);
  c.beginPath();c.moveTo(-12,-8);c.lineTo(0,2);c.lineTo(12,-8);
  stroke(c,'#bd5342',1.4);
  oval(c,0,1,3.3,3.3,'#db4a34');
  c.restore();
}

function ripples(c:Paint,p:Point,age:number,size:number,color:string) {
  if(age<0 || age>=1.35)return;
  c.save();
  const progress=age/1.35;
  c.globalAlpha=1-progress;
  const r=size+progress*35;
  oval(c,p.x,p.y,r,r*.87,'transparent');
  stroke(c,color,3-progress*2);
  c.translate(p.x,p.y);
  for(let i=0;i<16;i++){
    c.rotate(tau/16);
    const d=r+progress*(12+14*Math.cos(i*5));
    const w=(i%2?3:5)*(1-progress*.65);
    shape(c,i%2?color:'#fffde4',d-w*1.7,0,d,-w*.45,d+w*1.7,0,d,w*.45);
  }
  c.restore();
}

function beacon(c:Paint,p:Point,age:number,home:boolean) {
  if(age<0)return;
  ripples(c,p,age,home?44:32,'#ffeb86');
  if(home) {
    ripples(c,p,age-.5,48,'#8affeb');
    ripples(c,p,age-1,54,'#fff7cb');
  }
  c.save();
  c.translate(p.x,p.y);
  const lamp=c.createRadialGradient(0,-12,12,0,-12,80);
  lamp.addColorStop(0,'#ffedaadc');
  lamp.addColorStop(.47,'#ffb83e73');
  lamp.addColorStop(1,'#ffcc5800');
  c.fillStyle=lamp;
  c.fillRect(-80,-92,160,160);
  oval(c,0,0,home?43:36,home?43:31,'transparent');
  stroke(c,'#fff2a2',2.2);
  if(!home) {
    c.translate(0,-23);
    c.scale(p.x>180?-1:1,1);
    c.rotate((p.y>210?-1:1)*(.28+.86*Math.max(0,1-age/1.55)**2));
    const beam=c.createLinearGradient(0,0,155,0);
    beam.addColorStop(0,'#fff8adf2');
    beam.addColorStop(1,'#ffdd5a00');
    c.beginPath();c.moveTo(0,-3);c.lineTo(155,-30);c.lineTo(155,30);c.lineTo(0,3);
    c.fillStyle=beam;c.fill();
  }
  c.restore();
}

// Reflections stay behind the navigable layer. Soft flecks of light change
// per crossing without introducing new silhouettes to steer around.
function weather(c:Paint,t:number,index:number) {
  if(index===3) {
    for(let i=0;i<4;i++) {
      const y=52+i*116+Math.sin(t*.34+i)*8;
      const fog=c.createLinearGradient(0,y-50,0,y+50);
      fog.addColorStop(0,'#ecffe100');
      fog.addColorStop(.53,'#efffea42');
      fog.addColorStop(1,'#eaffff00');
      c.beginPath();
      c.moveTo(-20,y);
      c.bezierCurveTo(120,y+38,238,y-43,380,y-4);
      stroke(c,fog,65);
      stroke(c,'#edfff539',2);
    }
    for(const [x,y,k] of [[250,370,1],[74,248,-1],[183,110,1]]) {
      c.save();
      c.translate(x+k*Math.sin(.34*t)*10,y);
      c.scale(k,1);
      c.rotate(-.41);
      for(const [a,b,size] of [[-12,-5,4],[0,5,5],[12,-4,3]]) {
        const tail=b+Math.cos(t*4+a)*1.6;
        oval(c,a,b,size,size*.44,'#d1ffff89');
        shape(c,'#d1ffff89',a-size+1,b,a-size*1.9,tail-3,a-size*1.9,tail+3);
      }
      c.restore();
    }
    return;
  }
  const night=index===2;
  const x=night?246:92;
  const light=c.createRadialGradient(x,0,2,x,5,204);
  light.addColorStop(0,night?'#c0fff1b3':'#fff9a4b2');
  light.addColorStop(1,'#fcffe500');
  c.fillStyle=light;
  c.fillRect(0,0,360,215);
  for(let i=0;i<42;i++) {
    const y=(i/42)**1.6*350+18;
    const u=x+Math.cos(i*9.71)*(.24*y+9)+Math.sin(i+1.4*t)*6;
    const length=(1+Math.sin(.83*i+t))*5+2;
    oval(c,u,y,length,i%3===0?1.6:.8,night?'#cefff767':'#fff1a876');
  }
  if(night) {
    for(let i=0;i<72;i++) {
      oval(c,(i*109)%360,(i*97)%420,1.2+Math.sin(t*2+i)*.5,1.2,i%3?'#b9ffef62':'#bfe3ffb0');
    }
  }
}

function water(c: Paint,t: number,colors:Course['sea'],index:number) {
  const sea = c.createLinearGradient(52,0,290,420);
  sea.addColorStop(0,colors[0]);
  sea.addColorStop(.38,colors[1]);
  sea.addColorStop(.76,colors[2]);
  sea.addColorStop(1,colors[3]);
  c.fillStyle = sea;
  c.fillRect(0,0,360,420);
  for (let i=0; i<11; i++) {
    const y = i*49 - 35;
    c.beginPath();
    c.moveTo(-10,y);
    c.bezierCurveTo(120,y+90,205,y-93,370,y+17);
    stroke(c,'#e7fcec0d',19);
    stroke(c,'#dcfff433',1);
  }
  if(index)weather(c,t,index);
  for (let i=0; i<91; i++) {
    const x = (i*137)%360 + Math.sin(i+t*.8)*4, y = (i*53)%420;
    const w = 3 + (i%8);
    c.beginPath();
    c.moveTo(x-w,y);
    c.quadraticCurveTo(x-w/2,y+3,x,y);
    c.quadraticCurveTo(x+w/2,y+3,x+w,y);
    stroke(c,i%3 ? '#dcfff440' : '#06687938',1.5);
  }
  if(index<2)for (const [x,y,w] of [[104,29,10],[122,20,6],[113,42,5]]) {
    c.beginPath();
    c.moveTo(x-w,y);
    c.quadraticCurveTo(x-3,y-2,x,y+4);
    c.quadraticCurveTo(x+3,y-2,x+w,y);
    stroke(c,'#17667799',3);
    stroke(c,'#fffce0',1.5);
  }
  for (let i=0; i<16; i++) {
    const x = i*107%345+6, y = i*67%400+8;
    const size = 2.4+Math.sin(t*2+i*7)*1.6;
    shape(c,'#ffffd7bd',x,y-size*1.6,x+1,y-1,x+size,y,x+1,y+1,x,y+size*1.6,x-1,y+1,x-size,y,x-1,y-1);
  }
  // Compass rose along the southern margin.
  if(courses[index].escort)return;
  c.save();
  c.translate(94,393);
  c.beginPath(); c.arc(0,0,13,0,tau); stroke(c,'#e3f4db91',1);
  for (let i=0; i<4; i++) {
    shape(c,'#fff2bdba',0,-20,-4,0,0,0);
    shape(c,'#104f62ba',0,-20,4,0,0,0);
    c.rotate(Math.PI/2);
  }
  c.restore();
}

function drawBuoy(c:Paint,{x,y,lit}:Buoy,modeled:boolean,t:number) {
  c.save();
  c.translate(x,y);
  const radius=lit?16:24;
  const halo=c.createRadialGradient(0,-8,1,0,-8,radius*1.7);
  halo.addColorStop(0,lit?'#baffdd':'#fff8ad');
  halo.addColorStop(1,'#ffe88100');
  c.fillStyle=halo;
  c.fillRect(-48,-56,96,96);
  oval(c,0,0,radius,radius,lit?'#2abca3ac':'#fcaf1b6b');
  stroke(c,lit?'#acffd7':'#fff9bd',2.5);
  if(!lit) {
    const ripple=28+Math.sin(t*3)*2;
    oval(c,0,0,ripple,ripple,'transparent');
    stroke(c,'#fffabb98',1.5);
  }
  if(!modeled) {
    c.translate(0,Math.sin(t*2.6));
    if(lit)c.scale(.78,.78);
    oval(c,0,2,14,8,'#114653');
    oval(c,0,0,13,7,'#ffb321');
    oval(c,0,-3,11,5,'#fff1a9');
    oval(c,0,-13,10,10,'#763f2d');
    stroke(c,'#ffdc41',2);
    shape(c,'#ffbe18',0,-23,7,-13,0,-4,-7,-13);
    shape(c,'#ffffba',0,-23,0,-4,-7,-13);
  }
  for(const side of [-1,1]) {
    const dx=side*radius*.87;
    shape(c,'#fff9c6',dx,-18,dx+1,-12,dx+5,-11,dx+1,-10,dx,-4,dx-1,-10,dx-5,-11,dx-1,-12);
  }
  c.restore();
}

function postmark(c:Paint,name:string,letters:number,buoys:Buoy[],shells?:boolean[]) {
  c.save();
  c.translate(180,19);
  for(const side of [-1,1]) {
    for(const y of [-7,0,7]) {
      c.beginPath();
      c.moveTo(side*66,y);
      c.bezierCurveTo(side*82,y+6,side*91,y-4,side*100,y);
      stroke(c,'#fff8cac4',1.5);
    }
  }
  c.beginPath();
  c.roundRect(-69,-14,138,28,14);
  c.fillStyle='#123849';
  c.fill();
  stroke(c,'#fff3b8',1.5);
  c.font='bold 16px "Microsoft YaHei",sans-serif';
  c.textAlign='left';
  c.textBaseline='middle';
  c.fillStyle='#fff4c8';
  c.fillText(name,-57,1);
  for(let i=0;i<3;i++) {
    const x=11+20*i;
    if(shells) {
      c.globalAlpha=shells[i]?1:.32;
      shell(c,x,3,8);
    }else if(buoys.length) {
      shape(c,buoys[i].lit?'#ffd544':'#345164',x,-8,x+6,0,x,8,x-6,0);
      stroke(c,'#fff1a6',1.2);
    } else {
      c.fillStyle=i<letters?'#fff2bf':'#719197';
      c.fillRect(x-7,-5,14,10);
      c.beginPath();c.moveTo(x-7,-5);c.lineTo(x,1);c.lineTo(x+7,-5);
      stroke(c,'#935046',1.4);
    }
  }
  c.restore();
}

function foam(c: Paint,wake: Point[],t: number) {
  c.save();
  for(let i=wake.length-1;i>Math.max(0,wake.length-19);i--) {
    const a=wake[i-1],b=wake[i];
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    const age=wake.length-i;
    c.globalAlpha=.9*(1-age/19);
    for (const side of [-1,1]) {
      const drift=side*(6+age*.65+Math.sin(i+t*5)*2);
      const x=b.x-Math.sin(angle)*drift, y=b.y+Math.cos(angle)*drift;
      oval(c,x,y,1.8,1.6,'#e2fff5');
    }
  }
  c.restore();
}

function shore(c: Paint,p: Point,lit: boolean,t: number) {
  c.save();
  c.translate(p.x,p.y);
  oval(c,0,3,36,26,'#8af1d8a3');
  stroke(c,'#e4ffebbc',2);
  oval(c,5,6,29,21,'#0b6b789b');
  if (lit) {
    const glow = c.createRadialGradient(0,-20,4,0,-20,63);
    glow.addColorStop(0,'#fff897ed');
    glow.addColorStop(1,'#ffdd6100');
    c.fillStyle=glow;
    c.fillRect(-64,-84,128,128);
    const radius=34+Math.sin(t*3)*2;
    oval(c,0,0,radius,radius,'transparent');
    stroke(c,'#fff4a5',3);
    const sign = p.x>180 ? -1:1;
    c.scale(sign,1);
    c.save();
    c.translate(0,-25);
    c.rotate(.35*Math.sin(t*1.23));
    const beam=c.createLinearGradient(0,0,116,0);
    beam.addColorStop(0,'#fffd93db');
    beam.addColorStop(1,'#ffffb800');
    c.beginPath();c.moveTo(0,0);c.lineTo(116,-27);c.lineTo(116,27);c.closePath();
    c.fillStyle=beam;c.fill();
    c.restore();
    c.translate(0,Math.sin(t*3)*2);
    shape(c,'#fffefa',-15,-60,15,-60,15,-40,-15,-40);
    stroke(c,'#933f36',2);
    c.beginPath(); c.moveTo(-14,-59); c.lineTo(0,-48); c.lineTo(14,-59);
    stroke(c,'#bd6842',2);
    oval(c,0,-48,3,3,'#dc5040');
  }
  c.restore();
}

function rocks(c: Paint,reef: Reef,hit: boolean,finished:boolean) {
  c.save();
  c.translate(reef.x,reef.y);
  const r = reef.radius;
  if(!finished) {
    oval(c,0,0,r,r,hit ? '#fa7350ad':'#0f455b94');
    stroke(c,'#5d3747',3);
    c.setLineDash([5,5]);
    stroke(c,'#ff9371',3);
    c.setLineDash([]);
  }
  c.scale((reef.x<100 || reef.y>300 ? -1:1)*r/32,r/32);
  oval(c,0,7,24,11,'#a2e1dc');
  oval(c,0,6,22,10,'#264858');
  shape(c,'#25384f',-19,8,-11,-12,-4,-22,5,-18,16,1,20,8,8,14,-9,12);
  shape(c,'#6d8792',-19,8,-11,-12,-4,-22,0,-10,-6,7);
  shape(c,'#425c72',0,-10,5,-18,16,1,8,9);
  shape(c,'#bed6d0',-11,-12,-4,-22,5,-18,0,-15,-4,-17);
  shape(c,'#40576b',-8,13,1,0,7,-1,13,12,3,15);
  shape(c,'#8296a0',-8,13,1,0,7,-1,0,10);
  oval(c,18,-8,3,2,'#aecac4');
  oval(c,-13,16,4,1.5,'#ecfff4');
  if (reef.x > 240 || reef.y < 120) {
    shape(c,'#20384b',6,9,14,-9,21,-10,24,5,15,13);
    shape(c,'#79919b',6,9,14,-9,21,-10,13,5);
  }
  c.restore();
}

function island(c: Paint,p: Point,lit: boolean,t: number) {
  c.save();
  c.translate(p.x,p.y);
  if (lit) {
    const glow = c.createRadialGradient(0,-15,6,0,-15,60);
    glow.addColorStop(0,'#fff7a2dd');
    glow.addColorStop(1,'#ffdb6500');
    c.fillStyle = glow;
    c.fillRect(-60,-75,120,120);
    c.beginPath();
    c.arc(0,0,34+Math.sin(t*3)*2,0,tau);
    stroke(c,'#fff4a5',3);
  }
  oval(c,0,8,32,19,'#a5ead7aa');
  oval(c,0,7,27,16,'#fff3c5');
  oval(c,0,5,25,14,'#e9b777');
  oval(c,0,2,23,12,'#84bd67');
  for (const x of [-15,14]) {
    oval(c,x,-2,8,9,'#227965');
    oval(c,x-1,-5,6,6,'#59a965');
    oval(c,x-3,-8,3,2,'#b4d967');
  }
  shape(c,'#295368',-8,9,-6,-14,6,-14,9,9);
  shape(c,'#fff4d7',-7,7,-5,-14,4,-14,6,7);
  shape(c,'#d5553f',-6,-7,5,-7,6,-1,-6,-1);
  c.fillStyle = '#253f51'; c.fillRect(-2,2,4,6);
  c.fillRect(-7,-24,14,10);
  c.fillStyle = lit ? '#fff882':'#98c7c8'; c.fillRect(-5,-23,10,7);
  shape(c,'#b83b32',-10,-24,0,-33,10,-24);
  if (lit) {
    const sign = p.x>180 ? -1:1;
    c.scale(sign,1);
    shape(c,'#fff8bd77',4,-22,85,-43,85,4,4,-16);
    oval(c,0,-20,4,4,'#fffde0');
    shape(c,'#fffbee',-15,-57,15,-57,15,-37,-15,-37);
    stroke(c,'#925737',2);
    c.beginPath(); c.moveTo(-14,-56); c.lineTo(0,-45); c.lineTo(14,-56);
    stroke(c,'#bd6842',2);
    oval(c,0,-45,3,3,'#dc5040');
  }
  c.restore();
}

function boat(c: Paint,p: Point,held: boolean,afloat: boolean,t: number) {
  c.save();
  c.translate(p.x,p.y);
  if (afloat) c.scale(.65,.65);
  oval(c,0,0,30,30,'#054d65');
  stroke(c,held ? '#ffcf69':'#fffdfa',3);
  c.translate(0,Math.sin(t*2.6)*1.4);
  oval(c,0,14,22,4,'#a5f0e5');
  shape(c,'#863c2e',-22,5,23,5,14,15,-13,15);
  shape(c,'#f29a4f',-22,5,23,5,18,10,-18,10);
  c.fillStyle = '#764635'; c.fillRect(-2,-23,3,29);
  shape(c,'#ff6845',0,-24,15,-20,0,-16);
  shape(c,'#fffcdd',-4,-18,-4,3,-20,3);
  shape(c,'#ffd171',-4,-18,-4,3,-11,3);
  shape(c,'#fff7d5',3,-14,19,3,3,3);
  shape(c,'#ff7254',3,-8,9,-8,14,-3,3,-3);
  c.restore();
}

export default {
  title:'灯塔邮航',
  chapters:courses,
  instruction:'按住船拖动，绕开红圈到亮岛。',
  accent:'#096274', background:'#e3f7f1', bpm,
  arrangement:'coast',
  melody:[
    69,73,76,0,78,76,71,68, 66,69,73,78,76,71,69,0,
    74,78,81,80,78,76,74,0, 71,73,76,80,76,73,69,0,
  ],
  create,
} satisfies ShortDefinition;
