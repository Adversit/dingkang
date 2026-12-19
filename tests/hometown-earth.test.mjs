import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {XMLParser, XMLValidator} from 'fast-xml-parser';
import {mapPanel} from '../public/apps/xilizhuang-koutou/fair/geo-panel.mjs';
import {buildEarth} from '../scripts/build-hometown-earth.mjs';

const root = new URL('../public/apps/xilizhuang-koutou/data/', import.meta.url);
const input = JSON.parse(readFileSync(new URL('roads.json', root), 'utf8'));
const xml = readFileSync(new URL('route.kml', root), 'utf8');
const tree = new XMLParser({ignoreAttributes:false, parseTagValue:false}).parse(xml).kml;
const folder = tree.Document.Folder;
const features = folder.flatMap(group => group.Placemark);
const pins = Object.fromEntries(features.map(piece => [piece['@_id'],piece]));
const xy = new Map(input.nodes.map(([id,x,y]) => [id,[x,y]]));
const metresPerLon = 111320 * Math.cos(38.5955602 * Math.PI / 180);

function geometry(id) {
  const {Point,LineString} = pins[id];
  const item = Point ?? LineString;
  assert.equal(item.altitudeMode, 'clampToGround');
  if (LineString) assert.equal(item.tessellate, '1');
  return item.coordinates.trim().split(/\s+/).map(text => {
    assert.match(text, /^114\.\d{7},38\.\d{7}$/);
    return text.split(',').map(Number);
  });
}

function near(actual, expected) {
  const delta = Math.hypot((actual[0]-expected[0])*metresPerLon, (actual[1]-expected[1])*111320);
  assert.ok(delta < 0.08, actual+' differs from OSM '+expected+' by '+delta+' m');
}

function projected([lon,lat]) {
  return [Math.round((lon-114.3404406) * metresPerLon * 10)/10,Math.round((38.5955602-lat) * 111320 * 10)/10];
}

test('KML 2.2 is reproducible, local, and opens four homogeneous GIS layers', () => {
  assert.equal(XMLValidator.validate(xml),true);
  assert.equal(tree['@_xmlns'],'http://www.opengis.net/kml/2.2');
  assert.equal(buildEarth(input),xml);
  assert.equal(buildEarth({...input,buildings:[], owner:'private-person', account:'private@example.net'}),xml);
  assert.equal(features.length,6);
  assert.deepEqual(Object.keys(pins),['route','village','town','start','end','lake']);
  assert.deepEqual(folder.map(g=>g.name),['行唐乡路','村镇地名','路网端点','水库岸线']);
  for (const group of folder) {
    assert.equal(new Set([group.Placemark].flat().map(f=>Boolean(f.Point))).size,1);
  }
  const styles=new Set(tree.Document.Style.map(s => '#'+s['@_id']));
  for (const feature of features) {
    assert.ok(styles.has(feature.styleUrl));
    assert.match(feature.description,/© OpenStreetMap contributors · ODbL 1\.0 · 2026-12-01/);
  }
  assert.match(tree.Document.description,/WGS84/);
  assert.match(tree.Document.description,/不可用于导航/);
  assert.match(tree.Document.description,/GeoNames.*CC BY 4\.0/);
  assert.match(tree.Document.description,/https:\/\/www.openstreetmap.org\/copyright/);
  assert.doesNotMatch(xml,/<(?:href|NetworkLink|Icon\b|Model|GroundOverlay|ScreenOverlay|script|!\s*(?:DOCTYPE|ENTITY))|[?&](?:token|user|session)=/i);
  const cli = fileURLToPath(new URL('../scripts/build-hometown-earth.mjs',import.meta.url));
  assert.match(execFileSync(process.execPath,[cli,'--check'],{encoding:'utf8'}),/route.kml/);
});

test('the public place pins stay distinct from the first and last road vertices', () => {
  const route=geometry('route');
  const [[village],[town],[start],[end]]=['village','town','start','end'].map(geometry);
  assert.equal(pins.village.name,'西李庄村');
  assert.equal(pins.town.name,'口头镇');
  near(village,[114.3404406,38.5955602]);
  near(town,[114.3851530,38.6067559]);
  near(start,[114.3406753,38.5953632]);
  near(end,[114.3849653,38.6062507]);
  assert.deepEqual(route[0],start);
  assert.deepEqual(route.at(-1),end);
  assert.notDeepEqual(village,start);
  assert.notDeepEqual(town,end);
  assert.match(pins.village.description,/30 米/);
  assert.match(pins.town.description,/59 米/);
  assert.deepEqual(['village','town','start','end'].map(id => pins[id].ExtendedData.Data.value),
    ['6319038470','6312235444','6317591786','6317591834']);
});

test('all 127 WGS84 vertices return to their source nodes and all 126 connected edges', () => {
  const route=geometry('route');
  assert.equal(route.length,127);
  assert.deepEqual(route.map(projected),input.route.map(id=>xy.get(id)));
  const ways = new Set();
  let length=0;
  for(let i=1;i<route.length;i++) {
    const a=input.route[i-1], b=input.route[i];
    const edge=input.edges.find(([j,k])=>j===Math.min(a,b)&&k===Math.max(a,b));
    assert.ok(edge);
    ways.add(edge[2]);
    length+=Math.hypot((route[i][0]-route[i-1][0])*metresPerLon,(route[i][1]-route[i-1][1])*111320);
  }
  const fields=Object.fromEntries(pins.route.ExtendedData.Data.map(d=>[d['@_name'],d.value]));
  assert.equal(fields.osm_ways,[...ways].join(', '));
  assert.equal(ways.size,9);
  assert.equal(fields.local_metres,'5322.36');
  assert.ok(Math.abs(length-5322.36)<0.1);
  assert.match(pins.route.description,/候选路线|推算/);
  assert.match(pins.route.description,/不可用于导航/);
  // Independent observations from the 18 December Hebei Geofabrik PBF.
  near(route[20],[114.3477711,38.5977781]);
  near(route[63],[114.3688519,38.5997543]);
  near(route[97],[114.3808622,38.5974396]);
});

test('the reservoir is a closed outer shoreline, without filling in the unrecorded islands', () => {
  const shore=geometry('lake');
  assert.match(pins.lake.name,/口头水库/);
  assert.match(pins.lake.description,/3009608/);
  assert.equal(shore.length,1351);
  assert.equal(new Set(shore.map(p=>p.join(','))).size,1350);
  assert.deepEqual(shore[0],shore.at(-1));
  assert.deepEqual(shore.map(projected),input.reservoir.rings[0]);
  near(shore[0],[114.3383002,38.6276709]);
  near(shore[600],[114.3866625,38.6274899]);
  assert.doesNotMatch(xml,/<Polygon/);
});

test('reject mismatched snapshots, altered place names, missing edges and broken shorelines', () => {
  const fail=(edit,pattern)=>{
    const copy=structuredClone(input);
    edit(copy);
    assert.throws(()=>buildEarth(copy),pattern);
  };
  fail(d=>d.version='unknown',/快照/);
  fail(d=>d.origin.reverse(),/原点/);
  fail(d=>d.places.town.osm=1,/地名/);
  fail(d=>d.route[3]=d.route[2],/路线/);
  fail(d=>d.route.pop(),/路线/);
  fail(d=>d.nodes.splice(d.nodes.findIndex(n=>n[0]===d.route[6]),1),/节点/);
  fail(d=>d.edges=[],/断边/);
  fail(d=>d.reservoir.rings[0][1][0]=Infinity,/坐标/);
  fail(d=>d.reservoir.rings[0].at(-1)[1]=2,/闭合/);
  fail(d=>d.reservoir.osmRelation='unexpected',/水库/);
});

test('production preserves the KML download name shown in the atlas', () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const kml = '/apps/xilizhuang-koutou/data/route.kml';
  const rules = vercel.headers?.filter(rule => rule.source === kml) ?? [];
  assert.equal(rules.length, 1, 'The static host defaults to route.kml without a response header');
  const header = rules[0].headers.find(item => item.key.toLowerCase() === 'content-disposition');
  const [,fallback,encoded] = /^attachment; filename="([\w.-]+\.kml)"; filename\*=UTF-8''([^; ]+)$/.exec(header.value);
  const [,download] = /href="\.\/data\/route\.kml" download="([^"]+)"/.exec(mapPanel());
  assert.equal(decodeURIComponent(encoded), download);
  assert.equal(fallback, 'xilizhuang-koutou-' + download.slice(-12));
});
