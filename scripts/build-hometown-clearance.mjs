// Explicit refresh tool. No browser is needed by the site build.
// OSM derived data, ODbL 1.0. See public/apps/xilizhuang-koutou/data/SOURCES.txt.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {checkBuildings} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const output=new URL('../public/apps/xilizhuang-koutou/data/clearance.bin',import.meta.url);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const sources=createHash('sha256');
async function layer(name) {
  const data=JSON.parse(await readFile(new URL(name+'.json',output),'utf8'));
  sources.update(JSON.stringify(data));
  return data;
}
const world=createWorld(await layer('roads'));
const buildings=[];
for(const file of ['footprints','footprints-extra']){
  for(const building of checkBuildings(await layer(file),world))buildings.push(building.points);
}
const browser=await chromium.launch({channel:'chrome'});
let bytes;
try {
  const page=await browser.newPage();
  const encoded=await page.evaluate(({water,roads,buildings})=>{
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=2400;
    const c=sheet.getContext('2d');
    c.setTransform(.2,0,0,.2,780,1680);
    function boundary(points){
      c.moveTo(...points[0]);
      for(const p of points)c.lineTo(...p);
      c.closePath();
    }
    c.beginPath();
    for(const ring of water)boundary(ring);
    c.fill('evenodd');
    c.strokeStyle='#111';
    c.lineWidth=10;
    c.beginPath();
    for(const footprint of buildings)boundary(footprint);
    c.fill('evenodd');c.stroke();
    c.lineCap='round';c.lineWidth=18;
    c.beginPath();
    for(const [x,z,u,v] of roads){c.moveTo(x,z);c.lineTo(u,v);}
    c.stroke();
    const rgba=c.getImageData(0,0,2400,2400).data;
    const mask=new Uint8Array(2400*2400/8);
    for(let i=0;i<mask.length*8;i++)if(rgba[4*i+3])mask[i>>3]|=1<<(i&7);
    let packed='';
    for(let i=0;i<mask.length;i+=8192)packed+=String.fromCharCode(...mask.subarray(i,i+8192));
    return btoa(packed);
  },{water:world.data.reservoir.rings,roads:world.edges.map(({a,b})=>[a.x,a.y,b.x,b.y]),buildings});
  bytes=Buffer.from(encoded,'base64');
}finally{
  await browser.close();
}
if(bytes.length!==720000)throw new Error('Invalid clearance raster');
const packed=gzipSync(bytes,{level:9});
const flag=process.argv[2]??'--check';
console.log(JSON.stringify({chrome:browser.version(),source:sources.digest('hex'),mask:hash(bytes),size:packed.length}));
if(flag==='--write'){
  await writeFile(output,packed);
}else if(flag!=='--check'){
  throw new Error('Expected --check or --write');
}
if(!gunzipSync(await readFile(output)).equals(bytes)){
  throw new Error('The source data or browser raster changed. Review before using --write.');
}
