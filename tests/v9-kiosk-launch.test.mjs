import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {exhibitMarkup} from '../public/apps/xilizhuang-koutou/kiosk.mjs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {games} from '../public/apps/xilizhuang-koutou/corridor/route.mjs';
import {corridorPlaces} from '../public/apps/xilizhuang-koutou/fair/geo.mjs';

const home=new URL('../public/apps/xilizhuang-koutou/',import.meta.url);
const data=JSON.parse(readFileSync(new URL('data/roads.json',home),'utf8'));
const html=exhibitMarkup(createWorld(data));
const actions=Array.from(html.matchAll(/<button\b[^>]*data-start="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gu),
  ([markup,id,contents])=>({id,markup,label:contents.replace(/<[^>]+>/gu,'')}));

test('exhibit keeps village, ride and printable map distinct from the flight, kite and sandbox',()=>{
  assert.deepEqual(actions.filter(a=>a.markup.includes('autofocus')).map(a=>a.id),['ride']);
  const ids=actions.map(a=>a.id);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(new Set(ids),new Set(['village','route','ride',...corridorPlaces]));
  for(const [id,text] of Object.entries({ride:'骑车赶集',village:'逛村子',route:'明信片',
    flight:'沿路飞览',sandbox:'全程沙盘',kite:'纸鸢同行'})){
    assert.ok(actions.find(a=>a.id===id)?.label.includes(text),id);
  }
  assert.match(html,/5\.32 公里/);
  assert.match(html,/© OpenStreetMap contributors/);
  assert.match(html,/href="\.\/compare\.html"/);
  assert.doesNotMatch(html,/https?:\/\/|d="undefined"/);
});

test('each road game has a label, a playable hint and a corresponding stop in map order',async()=>{
  const gamesInMenu=actions.filter(a=>games.some(g=>g.id===a.id));
  assert.deepEqual(gamesInMenu.map(a=>a.id),games.map(g=>g.id));
  for(const [i,game] of games.entries()){
    assert.ok(corridorPlaces.has(game.id));
    assert.ok(gamesInMenu[i].label.includes(game.label),game.label);
    assert.ok(gamesInMenu[i].label.includes(game.hint),game.hint);
    const {openStop}=await game.load();
    assert.equal(typeof openStop,'function');
  }
});
