import {readLens,type Lens} from './instrument';

export type StripOrder={serial:number;lens:Lens};
export const perPage=5;
export const maxBatch=30;
export const exampleBatch='02344310@97\n24575425@126\n03201210@68\n72654320@90\n13576241@116';
export const serialTag=(serial:number)=>String(serial).padStart(2,'0');
export const stripCode=({tempo,notes}:Lens)=>notes.join('')+'@'+tempo;

function fromLink(line:string,origin:string) {
  if(!/^https?:\/\/[^/?#@\\\s]+\/\?[^\s#]+$/.test(line))return null;
  let link:URL;
  try{link=new URL(line);}catch{return null;}
  const official=link.protocol==='https:'&&link.hostname==='dingkang.vercel.app'&&!link.port;
  const here=link.origin===origin&&/^(localhost|127\.0\.0\.1|\[::1\])$/.test(link.hostname);
  if(!official&&!here)return null;
  const params=link.searchParams;
  const keys=Array.from(params.keys());
  if(new Set(keys).size!==keys.length||keys.some(k=>!['space','demo','style','lens'].includes(k)))return null;
  if(params.get('space')!=='play'||params.get('demo')!=='music-box')return null;
  const style=params.get('style');
  if(style!==null&&!['classic','night-harbor','cozy','kinetic'].includes(style))return null;
  return readLens(params.get('lens')??'');
}

// The physical pattern is independent of the mirror settings and playback
// speed. A recovered printed number must never displace a different strip.
export function addStrips(batch:StripOrder[],text:string,origin:string) {
  if(text.length>20000)throw Error('文字太长。请分批粘贴，每批最多 30 条不同的纸带。');
  const pending=text.split(/\r\n?|\n/).flatMap((raw,i)=>{
    const line=raw.trim();
    if(!line)return [];
    const code=/^(?:(\d{2})\s+)?([0-7]{8})@(\d{2,3})$/.exec(line);
    const serial=code?.[1]?Number(code[1]):undefined;
    const lens=code?readLens('1.0.0.0.'+code[3]+'.'+code[2]):readLens(line)??fromLink(line,origin);
    if(!lens||serial===0)throw Error('第 '+(i+1)+' 行无法识别。请粘贴八音盒链接或纸上的谱码。');
    return [{line:i+1,serial,lens}];
  });
  if(!pending.length)throw Error('请先粘贴旋律链接或谱码。');

  // Reserve the original paper numbers before assigning any new ones,
  // even when a link precedes its own numbered copy in the pasted list.
  const owners=new Map(batch.map(o=>[o.serial,o.lens.notes.join('')]));
  const printed=new Map(batch.map(o=>[o.lens.notes.join(''),o.serial]));
  for(const {line,serial,lens} of pending){
    if(!serial)continue;
    const pattern=lens.notes.join('');
    if(owners.has(serial)&&owners.get(serial)!==pattern)
      throw Error('第 '+line+' 行的 '+serialTag(serial)+' 号已有另一首曲子。去掉编号可自动分配。');
    owners.set(serial,pattern);
    if(!printed.has(pattern))printed.set(pattern,serial);
  }
  const orders=batch.slice();
  const occupied=new Set(printed.values());
  const repeated:number[]=[];
  let next=1;
  for(const {line,lens} of pending){
    const pattern=lens.notes.join('');
    const same=orders.find(o=>o.lens.notes.join('')===pattern);
    if(same){repeated.push(same.serial);continue;}
    if(orders.length>=maxBatch)throw Error('第 '+line+' 行超过 30 条上限，先下载这一批再开新批。');
    while(occupied.has(next))next++;
    const id=printed.get(pattern)??next;
    occupied.add(id);
    orders.push({serial:id,lens:{film:0,x:0,y:0,notes:lens.notes,tempo:lens.tempo}});
  }
  return {orders,repeated};
}
