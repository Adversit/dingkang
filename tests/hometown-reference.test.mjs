import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {journey} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {coordinates, mapsUrl, earthUrl, crossings, verifiedRoad} from '../public/apps/xilizhuang-koutou/fair/geo-reference.mjs';

const load = file => readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+file, import.meta.url), 'utf8');
const world = createWorld(JSON.parse(load('roads.json')));
const {origin} = world.data;
const path = journey(world);

test('every Maps URL points at the WGS84 position in the shipped KML, latitude first', () => {
  const route = load('route.kml').match(/<Placemark id="route">[\s\S]*?<LineString>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/)[1].trim().split(/\s+/);
  assert.equal(route.length, 127);
  for (const [i,point] of path.stops.entries()) {
    const pair = route[i].split(',');
    assert.deepEqual(coordinates([point.x,point.z],origin), pair);
    for (const layer of ['satellite','terrain']) {
      const url = new URL(mapsUrl(origin, {...point, user:'secret'}, layer, 18));
      assert.equal(url.origin+url.pathname, 'https://www.google.com/maps/@');
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        api:'1',map_action:'map',center:pair[1]+','+pair[0],basemap:layer,zoom:layer==='terrain'?'14':'18',
      });
      assert.equal(url.hash,'');
    }
  }
});

test('crossing menu follows all road junctions and both ends in trip order', () => {
  const nodes = crossings(world,path);
  assert.deepEqual(nodes.map(node => node.i), [0,12,14,24,29,31,32,54,57,81,91,96,100,102,108,109,121,123,126]);
  assert.equal(nodes[0].m, 0);
  assert.equal(nodes.at(-1).m, path.length);
  for (const stop of nodes) {
    const {x,z} = path.locate(stop.m);
    assert.equal(x,stop.x);
    assert.equal(z,stop.z);
  }
});

test('unusable or out-of-area input cannot produce an unrelated outgoing map', () => {
  for(const bad of [NaN,Infinity,-1e5,undefined,'1']) {
    assert.throws(()=>mapsUrl(origin,{x:bad,z:0},'satellite',17),RangeError);
    assert.throws(()=>mapsUrl(origin,{x:0,z:bad},'terrain',14),RangeError);
  }
  assert.throws(()=>mapsUrl(origin,path.stops[0],'custom',17),RangeError);
  assert.throws(()=>mapsUrl([0,0],path.stops[0],'terrain',17),RangeError);
  assert.throws(()=>mapsUrl(origin,path.stops[0],'satellite',NaN),RangeError);
});

test('Earth uses the selected place or intersection without sending player data',()=>{
  for(const [key,range] of [['village',1500],['town',2200]]){
    const xy=world.data.places[key].xy;
    const [x,z]=xy;
    const [lon,lat]=coordinates(xy,origin);
    const href=earthUrl(origin,{x,z,key,owner:'ignored'});
    assert.equal(href,'https://earth.google.com/web/@'+lat+','+lon+',0a,'+range+'d,35y,0h,0t,0r');
  }
  assert.throws(()=>earthUrl(origin,{x:Infinity,z:0,key:'town'}),RangeError);
  for(const stop of path.stops){
    const [lon,lat]=coordinates([stop.x,stop.z],origin);
    const link=new URL(earthUrl(origin,stop));
    assert.equal(link.origin+link.pathname,'https://earth.google.com/web/@'+lat+','+lon+',0a,740d,35y,0h,0t,0r');
    assert.equal(link.search+link.hash,'');
  }
});

test('verified S241 follows the measured OSM section and never bridges gaps',()=>{
  const span=verifiedRoad(world,path);
  assert.equal(span.ref,'S241');
  assert.equal(+span.start.toFixed(2),1238.9);
  assert.equal(+span.end.toFixed(2),4445.82);
  assert.equal(+((span.end-span.start)/1000).toFixed(2),3.21);
  const changed=structuredClone(world.data);
  const interrupted=changed.edges.find(e=>e[2]===674034616);
  interrupted[2]=674594920;
  assert.equal(verifiedRoad(createWorld(changed),path),null);
});
