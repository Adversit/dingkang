import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {works,workFor} from '../lib/hub/portfolio.ts';
import {roadProfile} from '../components/portfolio/road-profile.ts';

const network=JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/roads.json',import.meta.url),'utf8'));

test('四种能力各有项目，沙盘与沿路飞览固定为公开直达链接并保留原骑行',()=>{
  assert.equal(new Set(works.map(work=>work.skill)).size,4);
  for(const work of works)assert.ok(work.skill&&work.decision);
  const home=workFor('hometown');
  assert.deepEqual([home.experience,...home.maps].map(entry=>entry.url),
    ['ride','sandbox','flight'].map(map=>'https://dingkang.vercel.app/?app=xilizhuang-koutou&map='+map));
});

test('从真实路网按原节点顺序投影，累计路程与公开结果相符',()=>{
  const profile=roadProfile(network);
  assert.deepEqual(profile.stops.map(p=>p.id),network.route);
  assert.equal(profile.stops[0].metres,0);
  assert.equal(profile.stops.at(-1).metres,network.routeMetres);
  assert.equal(profile.streets.split('M').length-1,network.edges.length);
  const [x,y,w,h]=profile.viewBox.split(' ').map(Number);
  for(const p of profile.stops){
    assert.ok(p.x>x&&p.x<x+w&&p.y>y&&p.y<y+h);
    assert.deepEqual([p.id,p.x,p.y],network.nodes.find(n=>n[0]===p.id));
  }
});

test('空路线、断开的坐标引用与无效坐标都拒绝渲染',()=>{
  for(const route of [[],[1],[network.route[0],-1]])assert.throws(()=>roadProfile({...network,route}));
  assert.throws(()=>roadProfile({...network,edges:[[0,-1,0]]}));
  assert.throws(()=>roadProfile({...network,nodes:[...network.nodes,[network.route[0],NaN,1]]}));
});
