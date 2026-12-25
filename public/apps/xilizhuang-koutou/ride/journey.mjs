import {encounters} from '../fair/encounters.mjs';

// Distances are measured from the first node, not the village place label.
// The goods and the baskets are part of the story. They do not mark trading places.
export const stations = [46, 353, 734, 1075, 1520, 1955, 2440, 2930, 3540, 4130, 4805, 5180];
export const goods = ['红枣', '蓝布', '纸鸢'];
export const orders = {same:'一色', mix:'三彩', loose:'散装'};
export const customers = ['village','orchard','market','lake'].map(key=>encounters[key]);

export function bundle(items) {
  if (items.length !== 3) return null;
  return [null,'same','loose','mix'][new Set(items).size];
}

export const completeSet = (first,second) => first===second ? first : 3-first-second;

function shuffle(seed, index) {
  let x = Math.imul((seed + index*13107) ^ 0x9e3779b9, 0x7feb352d);
  x = Math.imul(x ^ (x>>>16), 0x846ca68b);
  return (x ^ (x>>>16))>>>0;
}

export function offer(seed, basket, items) {
  const roll = shuffle(seed,basket*3+items.length);
  const a = items.length === 2 ? completeSet(...items) : items[0] ?? roll%3;
  const b = (a + 1 + ((roll>>>4) & 1))%3;
  return roll & 256 ? [a,b] : [b,a];
}

const angle = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
export function ridingLine(path,road) {
  function lane(m) {
    if(!road||m<=road.start||m>=road.end)return 0;
    const t=Math.min(1,(m-road.start)/42,(road.end-m)/42);
    return 2.51*t*t*(3-2*t);
  }
  const bends = [];
  for (let i=1;i<path.stops.length-1;i++) {
    const a = path.stops[i-1], b = path.stops[i], c = path.stops[i+1];
    if (Math.cos(angle(a,b)-angle(b,c))<.87) bends.push(b.m);
  }
  function pose(m) {
    const {x,z} = path.locate(m);
    // Keep wheels on the polyline. Smooth only the body and the look-ahead direction.
    const yaw = angle(path.locate(m-10), path.locate(m+10));
    const look = angle(path.locate(m-19), path.locate(m+26));
    return {x,z,yaw,look};
  }
  function pace(m) {
    const town = Math.min(m,path.length-m);
    const edge = Math.max(0,Math.min(1,(town-90)/1050));
    const cruise = 12 + 24*edge;
    const toTurn = Math.min(...bends.map(at=>Math.abs(m-at)));
    return Math.min(cruise,6+toTurn*.38);
  }
  return {pose,bends,pace,lane};
}

export function rideGame(path,seed,road) {
  const line = ridingLine(path,road);
  const picks = [], gifts = [];
  let m=0, speed=0, side=0;
  function basket() {
    return picks.slice(gifts.length*3);
  }
  function land() {
    picks.push(offer(seed,gifts.length,basket())[side>0?1:0]);
    side = 0;
    const items = basket();
    const kind = bundle(items);
    if (kind) {
      const wanted = order();
      gifts.push({items,kind,wanted,score:kind==='loose'?0:kind===wanted?150:100});
    }
  }
  function order() {
    return (gifts.length+(seed&1))%2 ? 'mix' : 'same';
  }
  return {
    line, picks, gifts, basket, paused:false, scenic:false,
    get m(){return m;},
    get speed(){return speed;},
    get side(){return side;},
    get pair(){return offer(seed,gifts.length,basket());},
    get order(){return order();},
    get remaining(){return (stations[picks.length]??Infinity)-m;},
    get score(){return gifts.reduce((sum,g)=>sum+g.score,0);},
    get finished(){return m===path.length;},
    get choosing(){return !side && this.remaining<=110;},
    pick(which) {
      if (this.paused || !this.choosing || (which!==0 && which!==1)) return false;
      side = which ? 1 : -1;
      return true;
    },
    advance(dt) {
      if (this.paused || this.finished) return;
      const left = this.remaining;
      const desired = Math.min(line.pace(m)*(this.scenic ? .44 : 1),side?21:Math.max(0,(left-5)*.65));
      speed += Math.max(-32*dt,Math.min(15*dt,desired-speed));
      const limit = side || picks.length===stations.length ? path.length : stations[picks.length]-7;
      m = Math.min(limit,m+speed*dt);
      if (m===limit) speed = 0;
      if (side && m>=stations[picks.length]) land();
    },
    // In step mode the player stays at a fixed still until they choose.
    step() {
      if (this.paused || this.finished) return;
      if (side) land();
      m = picks.length===stations.length ? path.length : stations[picks.length]-7;
      speed = 0;
    },
  };
}
