import {canStand,goals,relics,spawn} from './land.mjs';

export const newExpedition=()=>({...spawn,phase:0,yaw:0,finds:0,endings:0});
const between=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
export function readExpedition(data){
  if(data===undefined)return newExpedition();
  const {x,z,phase,yaw,finds,endings}=data??{};
  if(!between(phase,4)||!between(finds,7)||!between(endings,3)||Boolean(endings)!==(phase===4)||
    !Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(yaw)||Math.abs(yaw)>Math.PI||
    !canStand(x,z,phase))throw Error('探险记录损坏，已保留原存档。');
  return {x,z,phase,yaw,finds,endings};
}

export const goalFor=e=>goals[Math.min(e.phase,3)];
const inReach=(e,p)=>Math.hypot(e.x-p.x,e.z-p.z)<=p.range;
export function nearby(e){
  const next=goalFor(e);
  if(inReach(e,next))return next;
  return relics.find((item,i)=>!(e.finds&(1<<i))&&inReach(e,item));
}

export function collect(e,index){
  const item=relics[index];
  if(!item||item!==nearby(e))return false;
  e.finds|=1<<index;
  return true;
}

export function advance(e,step,choice){
  if(step!==Math.min(e.phase,3)||!inReach(e,goals[step]))return false;
  if(step===3){
    if(choice!==1&&choice!==2)return false;
    e.endings|=choice;
  }
  e.phase=step+1;
  return true;
}

export const chimes=[0,2,1];
export function ring(progress,note){
  return note===chimes[progress]?progress+1:Number(note===chimes[0]);
}

export const fruit=[
  {x:.16,y:.33,ripe:true},{x:.504,y:.235,ripe:false},
  {x:.841,y:.328,ripe:true},{x:.336,y:.711,ripe:true},{x:.681,y:.663,ripe:false},
];
export const harvestComplete=fruit.reduce((mask,item,i)=>item.ripe?mask|1<<i:mask,0);
export function harvest(picked,i){
  return fruit[i]?.ripe?picked|(1<<i):picked;
}
export const refrain=[
  {item:'枣花',icon:'flower',pitch:62},
  {item:'月亮',icon:'night',pitch:74},
  {item:'水纹',icon:'lake',pitch:69},
];
export const endings=[
  {name:'山歌起调',title:'山谷有回声',lines:['红枣晒在房檐下','河水绕了三道弯','我在桥头喊一声','口头集上有人还']},
  {name:'枣木打拍',title:'开场的第四拍',lines:['一声是木板','两声是铜铃','第三声，大伙儿拍手','第四声，它自己跺了蹄子']},
];

export const unlocked=e=>e.finds===((1<<relics.length)-1);
export function nextRelic(e,targetIndex){
  function available(i){return !(e.finds&(1<<i))&&(i!==2||e.phase>=3);}
  if(targetIndex!==undefined)return available(targetIndex)?relics[targetIndex]:undefined;
  const distance=item=>Math.hypot(e.x-item.x,e.z-item.z);
  return relics.filter((_,i)=>available(i)).sort((a,b)=>distance(a)-distance(b))[0];
}
