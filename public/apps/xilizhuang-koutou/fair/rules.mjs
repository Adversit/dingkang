// One set of rules feeds the 3D town and the low-power play surface.
export const PLACES = {
  village: { name:'西李庄', title:'西李庄村', action:'印一方蓝布', seal:'印', color:'#315da3' },
  orchard: { name:'枣园', title:'山坡枣园', action:'摘红枣', seal:'枣', color:'#a63a20' },
  market:  { name:'口头集', title:'口头集', action:'接唱小调', seal:'谣', color:'#933648' },
  lake:    { name:'水库', title:'远眺口头水库', action:'放纸鸢', seal:'风', color:'#1b716a' },
};

export const motifs = [
  {name:'枣花', mask:0x5a35},
  {name:'水纹', mask:0x2492},
  {name:'麦穗', mask:0x96cc},
];

export const FRUIT = [
  {x:.25,y:.39,ripe:true}, {x:.49,y:.23,ripe:true}, {x:.70,y:.36,ripe:true},
  {x:.38,y:.64,ripe:true}, {x:.77,y:.68,ripe:true},
  {x:.56,y:.51,ripe:false}, {x:.15,y:.68,ripe:false}, {x:.86,y:.46,ripe:false},
];
export const HARVEST_SIZE = FRUIT.filter(f=>f.ripe).length;
const basketFull = (1 << HARVEST_SIZE)-1;

// A new little tune for this game, not a recording of the heritage songs.
export const NOTES = [
  {name:'风', pitch:62}, {name:'水',pitch:66}, {name:'枣',pitch:69}, {name:'月',pitch:74},
];
export const VERSES = [
  {text:'枣花香',notes:[0,1,2]},
  {text:'风过山岗',notes:[2,1,3,2]},
  {text:'一篮红枣归',notes:[1,3,2,1,0]},
];
export const WIND = [{x:.27,y:.44},{x:.71,y:.32},{x:.54,y:.63}];

export function newFair() {
  return {place:'village', night:false, print:0, picked:0, verses:0, flight:0, encounters:0};
}
const bounded = (value,max) => Number.isInteger(value) && value >= 0 && value <= max;
export function readFair(value) {
  if (value === undefined) return newFair();
  if (!value || !Object.hasOwn(PLACES, value.place) || typeof value.place !== 'string' ||
    typeof value.night !== 'boolean' || !bounded(value.print,65534) || !bounded(value.picked,basketFull) ||
    !bounded(value.verses,VERSES.length) || !bounded(value.flight,WIND.length) ||
    (value.encounters !== undefined && !bounded(value.encounters,15))) {
    throw Error('乡集手记损坏，已保留原存档。');
  }
  const {place,night,print,picked,verses,flight,encounters=0} = value;
  return {place,night,print,picked,verses,flight,encounters};
}

export function hasSeal(fair, place) {
  switch (place) {
    case 'village': return fair.print !== 0;
    case 'orchard': return fair.picked === basketFull;
    case 'market': return fair.verses === VERSES.length;
    case 'lake': return fair.flight === WIND.length;
    default: return false;
  }
}
export const stamps = fair => Object.keys(PLACES).filter(place=>hasSeal(fair,place)).length;

// One 4×4 plate, reflected into four quarters. Set bits resist the indigo.
function tileBit(x,y) {
  if (!bounded(x,7) || !bounded(y,7)) return 0;
  return 1 << (Math.min(x,7-x) + 4*Math.min(y,7-y));
}
export const isWhite = (mask,x,y) => Boolean(mask & tileBit(x,y));
export const stampTile = (mask,x,y) => mask ^ tileBit(x,y);

export const basketCount = mask => FRUIT.reduce((sum,fruit,i) => sum + Number(fruit.ripe && !!(mask & (1<<i))),0);
export function harvest(fair,index) {
  const fruit = FRUIT[index];
  if (!fruit) return 'missing';
  if (!fruit.ripe) return 'green';
  const bit = 1 << index;
  if (fair.picked & bit) return 'empty';
  fair.picked |= bit;
  return 'picked';
}

export function reply(verse,index,note) {
  if (verse.notes[index] !== note) return 'miss';
  return index+1 === verse.notes.length ? 'done' : 'next';
}

export function fly(fair,x,y) {
  const mark = WIND[fair.flight];
  if (!mark || Math.hypot(mark.x-x,mark.y-y) > .085) return false;
  fair.flight++;
  return true;
}
