import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {XMLParser, XMLValidator} from 'fast-xml-parser';
import {unzipSync} from 'three/addons/libs/fflate.module.js';
import {buildAtlas} from '../scripts/build-hometown-atlas.mjs';
import {mapPanel} from '../public/apps/xilizhuang-koutou/fair/geo-panel.mjs';

const base = new URL('../public/apps/xilizhuang-koutou/data/',import.meta.url);
const json = name=>JSON.parse(readFileSync(new URL(name+'.json',base),'utf8'));
const roads=json('roads'), main=json('footprints'), extra=json('footprints-extra');
const source=[main,extra].flatMap(layer=>layer.buildings);
const files=unzipSync(buildAtlas(roads,main,extra));
const xml=new TextDecoder().decode(files['doc.kml']);
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false});
const doc=parser.parse(xml).kml.Document;
const layers=doc.Folder.slice(0,-4);
const geometries=(id,type)=>[layers.find(layer=>layer['@_id']===id).Placemark]
  .flat().flatMap(pm=>pm.MultiGeometry[type]);
const scale=111320*Math.cos(38.5955602*Math.PI/180);
function samePoint(tuple,[x,z]){
  const [lon,lat]=tuple;
  assert.ok(Math.abs((lon-114.3404406)*scale-x)<.005);
  assert.ok(Math.abs((38.5955602-lat)*111320-z)<.006);
}
const coordinates=text=>text.trim().split(/\s+/).map(row=>row.split(',').map(Number));

test('a single self-contained document preserves the original four route folders and credits',()=>{
  assert.deepEqual(Object.keys(files),['doc.kml']);
  assert.equal(XMLValidator.validate(xml),true);
  assert.doesNotMatch(xml,/<(?:href|NetworkLink|Icon\b|Model|GroundOverlay|ScreenOverlay|script|!\s*(?:DOCTYPE|ENTITY))|[?&](?:token|user|session)=/i);
  for(const name of ['ODbL','OpenStreetMap','GeoNames','CC BY 4.0','3D-GloBFP','Che','Shi','Overture','28904453.v4','8174931','估高','非导航']){
    assert.ok(doc.description.includes(name),name);
  }
  const previous=parser.parse(readFileSync(new URL('route.kml',base),'utf8')).kml.Document;
  assert.deepEqual(doc.Folder.slice(-4),previous.Folder);
  const ids=Array.from(xml.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,ref] of xml.matchAll(/<styleUrl>#([^<]+)/g))assert.ok(ids.includes(ref));
  assert.deepEqual(unzipSync(buildAtlas({...roads,account:'private'},main,extra)),files);
});

test('every road segment is projected once, sharing the original graph',()=>{
  const nodes=new Map(roads.nodes.map(([id,x,z])=>[id,[x,z]]));
  const lines=geometries('streets','LineString');
  assert.equal(lines.length,891);
  const edges=new Map(roads.edges.map(([a,b,way],i)=>['edge-'+way+'-'+i,[a,b]]));
  for(const line of lines){
    const id=line['@_id'];
    const [a,b]=edges.get(id);
    const points=coordinates(line.coordinates);
    assert.equal(points.length,2);
    samePoint(points[0],nodes.get(a));
    samePoint(points[1],nodes.get(b));
    assert.equal(line.altitudeMode,'clampToGround');
    edges.delete(id);
  }
  assert.equal(edges.size,0);
});

test('all source rings close counterclockwise, only estimates become volumes',()=>{
  const refs=new Map(source.map(f=>[(f.source==='supplement'?'east-':'primary-')+f.id+'-'+f.part,f]));
  const counts={estimated:2671,missing:1120,review:292};
  for(const [id,count] of Object.entries(counts)){
    const polygons=geometries(id,'Polygon');
    assert.equal(polygons.length,count,id);
    for(const poly of polygons){
      const key=poly['@_id'], f=refs.get(key);
      assert.ok(f,key);
      const ring=coordinates(poly.outerBoundaryIs.LinearRing.coordinates);
      assert.deepEqual(ring[0],ring.at(-1));
      assert.equal(ring.length,f.points.length+1);
      let area=0;
      for(let i=0;i<f.points.length;i++){
        const [x,y,h]=ring[i],[u,v]=ring[i+1];
        area+=(x-114)*(v-38)-(y-38)*(u-114);
        samePoint(ring[i],f.points.at(-1-i));
        assert.equal(h,id==='estimated'?f.estimatedHeightM:undefined);
      }
      assert.ok(area>0,key);
      if(f.waterOverlap||f.roadOverlap)assert.equal(id,'review');
      if(f.source==='supplement')assert.equal(id,'missing');
      if(id==='estimated'){
        assert.equal(poly.extrude,'1');
        assert.equal(poly.altitudeMode,'relativeToGround');
        assert.ok(f.estimatedHeightM>0);
      }else{
        assert.equal(poly.altitudeMode,'clampToGround');
        assert.equal(poly.extrude,undefined);
      }
      refs.delete(key);
    }
  }
  assert.equal(refs.size,0);
});

test('importers can treat each roof feature as one disjoint MultiPolygon',()=>{
  for(const layer of layers.filter(item=>item['@_id']!=='streets')){
    for(const pm of [layer.Placemark].flat()){
      const extents=[pm.MultiGeometry.Polygon].flat().map(p=>{
        const points=coordinates(p.outerBoundaryIs.LinearRing.coordinates);
        const x=points.map(v=>v[0]), y=points.map(v=>v[1]);
        return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)];
      }).sort(([x],[u])=>x-u);
      for(let i=0;i<extents.length;i++){
        const [,right,lo,hi]=extents[i];
        for(let j=i+1;j<extents.length && extents[j][0]<=right;j++){
          const [,,south,north]=extents[j];
          assert.ok(south>hi||north<lo,pm.name);
        }
      }
    }
  }
});

test('the tour stays on the published line and has no network side effects',()=>{
  const route=coordinates(doc.Folder.at(-4).Placemark.LineString.coordinates);
  const list=doc['gx:Tour']['gx:Playlist']['gx:FlyTo'];
  assert.ok(list.length>=8);
  let last=-1, seconds=0;
  for(const step of list){
    const view=step.LookAt;
    const index=route.findIndex(([x,y])=>x===+view.longitude&&y===+view.latitude);
    assert.ok(index>=last&&index>=0);
    last=index;
    assert.ok(+view.range>=260&&+view.range<=4000);
    assert.ok(+view.tilt>=0&&+view.tilt<70);
    assert.ok(+view.heading>=0&&+view.heading<360);
    assert.equal(view.altitudeMode,'clampToGround');
    seconds+=Number(step['gx:duration']);
  }
  assert.equal(last,126);
  assert.ok(seconds>=30&&seconds<=65,seconds);
});

test('old route remains usable and file names agree with the host',()=>{
  const panel=mapPanel();
  assert.match(panel,/href="\.\/data\/route\.kml" download=/);
  const name=panel.match(/href="\.\/data\/atlas\.kmz" download="([^"]+)"/)[1];
  const cfg=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  const rule=cfg.headers.find(x=>x.source==='/apps/xilizhuang-koutou/data/atlas.kmz');
  const header=rule.headers.find(h=>h.key==='Content-Disposition').value;
  assert.equal(decodeURIComponent(header.split("UTF-8''")[1]),name);
  assert.equal(rule.headers.find(h=>h.key==='Content-Type').value,'application/vnd.google-earth.kmz');
});

test('rejects a shifted map, missing footprints, invalid heights or a lost side street',()=>{
  assert.throws(()=>buildAtlas(roads,{...main,origin:[1,2]},extra),/原点/);
  assert.throws(()=>buildAtlas(roads,main,{...extra,buildings:extra.buildings.slice(1)}),/图层/);
  const broken=structuredClone(extra);
  broken.buildings[0].estimatedHeightM=9;
  assert.throws(()=>buildAtlas(roads,main,broken),/高度/);
  assert.throws(()=>buildAtlas({...roads,edges:roads.edges.slice(1)},main,extra),/路网/);
});
