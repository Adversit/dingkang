import assert from 'node:assert/strict';
import test from 'node:test';
import { Runner, Archery } from '../public/apps/pocket-arcade-ten/arcade.mjs';
import { Arrows, Parking, WaterSort } from '../public/apps/pocket-arcade-ten/puzzles.mjs';
import { collectGarden, puzzleKeys, previousGames } from '../public/apps/pocket-arcade-ten/collection.mjs';
import { ArcadeSound, themes } from '../public/apps/pocket-arcade-ten/sound.mjs';
import { chapters } from '../public/apps/pocket-arcade-ten/relay.mjs';

test('three distinct tunes cover playable games, pausing and muting stop scheduling', t => {
  assert.deepEqual(Object.keys(themes).sort(), chapters.map(c=>c.id).sort());
  assert.equal(new Set(Object.values(themes).map(song => song.call.join(','))).size, 3);
  const original = globalThis.document;
  globalThis.document = {hidden:false};
  t.after(() => { globalThis.document = original; });
  let notes = 0;
  let disconnected = 0;
  const ctx = {
    currentTime:0,
    createGain:() => ({context:ctx,connect(){},disconnect(){disconnected++},
      gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}),
    createOscillator:() => ({frequency:{},connect:g=>g,start(){notes++},stop(){}}),
  };
  const sound = new ArcadeSound({music:40,sfx:30});
  sound.ctx = ctx;
  t.after(() => sound.pause());
  for (const id of Object.keys(themes)) {
    notes=0;
    sound.playMusic('garden',id);
    assert.ok(notes>8,id);
    sound.pause();
  }
  assert.equal(disconnected,3);
  notes=0;
  sound.playMusic('battle','potato'); // reachable from a saved expedition's camp
  assert.ok(notes>8);
  sound.pause();
  notes=0;
  sound.effect('collect');
  const strike = notes;
  sound.effect('collect');
  assert.ok(strike > 0);
  assert.equal(notes,2*strike);
  sound.pause();
  notes=0;
  globalThis.document.hidden = true;
  sound.playMusic('garden','conquest');
  sound.effect('collect');
  globalThis.document.hidden = false;
  sound.book.music = sound.book.sfx = 0;
  sound.playMusic('battle','night');
  sound.effect('win');
  assert.equal(notes,0);
});

test('sparks never consume gameplay randomness, every bell uses the saved note sequence', t => {
  const runner = new Runner({});
  const next = t.mock.method(Math,'random',()=>.5);
  runner.emit(240,470);
  assert.equal(next.mock.callCount(),0);
  const phrase=Array.from({length:12},(_,i)=>i%3);
  const bells = new Archery({phrase});
  for (const n of phrase) bells.action(String(n));
  assert.equal(bells.hits,12);
  assert.deepEqual(bells.played,phrase);
  assert.equal(next.mock.callCount(),0);
  assert.equal(bells.done,true);
});

test('three puzzle keys retain old stars, best moves and other levels on a final-stage retry', t => {
  const original = globalThis.localStorage;
  const saves = new Map();
  globalThis.localStorage = {
    getItem:key=>saves.get(key),
    setItem:(key,value)=>saves.set(key,value),
  };
  t.after(()=>{globalThis.localStorage=original});
  for (const [id, Game] of Object.entries({watersort:WaterSort, parking:Parking, arrows:Arrows})) {
    const key = puzzleKeys[id];
    const old = {0:{stars:2,moves:22}, 1:{stars:3}, 5:{stars:3,moves:1}};
    saves.set(key,JSON.stringify(old));
    const results = [];
    const g = new Game({startStage:5,finish:r=>results.push(r)});
    assert.equal(g.stage,5);
    assert.deepEqual(g.records,old);
    for (let i=0; i<60 && !g.done; i++) g.action('assist');
    assert.equal(results.length,1,id);
    assert.equal(results[0].win,true);
    assert.deepEqual(JSON.parse(saves.get(key)),old);
    const retry = new Game({startStage:g.stage});
    assert.equal(retry.moves,0);
    assert.equal(retry.done,false);
    assert.deepEqual(retry.records,old);
    const relay = new Game({relay:true});
    assert.deepEqual(relay.records,{});
    assert.deepEqual(JSON.parse(saves.get(key)),old);
  }
  assert.equal(saves.size,3);
});

test('patrol contributes to exploration and never replaces an expedition record',()=>{
  const records = {potato:{plays:2,wins:1,best:0}};
  const storage = {getItem:key=>key==='pocket-ash-expedition-v1'
    ?JSON.stringify({run:{wave:5},stats:{best:9,wins:2,runs:7}}):null};
  const garden=collectGarden([{id:'potato'},{id:'runner'}],records,storage);
  assert.deepEqual(garden.stamps[0],{id:'potato',plays:10,wins:3,best:9,wave:5});
  assert.equal(previousGames(records,storage)[0].wave,5);
  assert.equal(garden.played,1);
  assert.equal(garden.won,1);
});
