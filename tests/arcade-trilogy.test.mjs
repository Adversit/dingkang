import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chapters,chartFor,chartNames,Relay,relayRecord} from '../public/apps/pocket-arcade-ten/relay.mjs';
import {bellScore,noteMs,pitches} from '../public/apps/pocket-arcade-ten/score.mjs';
import {BOOK_KEY,loadBook,previousGames} from '../public/apps/pocket-arcade-ten/collection.mjs';

function tap(g,n) {
  g.onPointer('down',n.x,n.y);
  g.onPointer('up',n.x,n.y);
}

function choose(run,numbers) {
  for(const value of numbers) {
    tap(run.game,run.game.nodes.find(n=>n.count===value));
    run.tick(.1);
  }
}

function collect(run,sequence=[0,1,2,3]) {
  for (const index of run.order) {
    assert.equal(run.game.chart,index);
    const stars=run.game.stars;
    for(const [i,key] of sequence.entries()) {
      const s=stars[key];
      tap(run.game,s);
      if (i===0) run.game.action('pulse');
      for (let j=0;j<130&&!s.lit;j++) run.tick(.02);
      assert.equal(s.lit,true);
    }
  }
}

function ring(run) {
  for(const note of run.phrase) {
    const game=run.game;
    assert.equal(game.target,note);
    run.tick(game.period*.75);
    tap(game,game.targets[note]);
  }
}

test('every generated equation has multiple solutions, uses every island and pairs one island per chart',()=>{
  const charts=new Set();
  for(let i=0;i<18;i++) {
    const chart=chartFor(i);
    charts.add(JSON.stringify(chart));
    const g=new Relay({seed:i}).game;
    const islands=g.nodes.slice(1);
    const used=new Set();
    let count=0;
    for(let a=0;a<4;a++)for(let b=a+1;b<5;b++)for(let c=b+1;c<6;c++) {
      const selected=[islands[a],islands[b],islands[c]];
      if(selected.reduce((n,s)=>n+s.count,0)!==chart.target)continue;
      assert.deepEqual(selected.map(s=>s.region).sort(),[...chartNames].sort());
      count++;
      for(const n of selected) used.add(n.count);
    }
    assert.ok(count>=2);
    assert.equal(used.size,6);
  }
  assert.equal(charts.size,18);
});

test('six first-chapter orders traverse correspondingly different skies and reach the personalized final bell',()=>{
  const orders=new Set(),songs=new Set();
  for(const route of [[1,3,6],[1,6,3],[3,1,6],[3,6,1],[6,1,3],[6,3,1]]) {
    const run=new Relay({seed:0});
    choose(run,route);
    assert.equal(run.state,'next');
    assert.equal(run.score,500);
    assert.deepEqual(run.order,route.map(n=>[1,3,6].indexOf(n)));
    orders.add(run.order.join(''));
    run.advance();
    collect(run);
    assert.equal(run.state,'next');
    assert.equal(run.phrase.length,12);
    songs.add(run.phrase.join(''));
    run.advance();
    ring(run);
    assert.equal(run.state,'won');
    assert.equal(run.index,2);
    assert.equal(run.game.hearts,3);
    const result=run.settle({attempts:1});
    assert.equal(result.clears,1);
    assert.equal(result.best,run.score);
    assert.ok(result.fastest>10&&result.fastest<=90);
    assert.deepEqual(run.settle(result),result);
  }
  assert.equal(orders.size,6);
  assert.equal(songs.size,6);
});

test('a player can take 0.8 seconds to pick each next star on all six island orders',()=>{
  for(const route of [[1,3,6],[1,6,3],[3,1,6],[3,6,1],[6,1,3],[6,3,1]]) {
    const run=new Relay({seed:0});
    choose(run,route);
    run.advance();
    for(let i=0;i<12&&run.state==='play';i++){
      const point=run.game.stars.find(star=>!star.lit);
      tap(run.game,point);
      if(run.game.charged)run.game.action('pulse');
      for(let t=0;t<180&&!point.lit;t++)run.tick(1/60);
      assert.ok(point.lit,route+' at '+i);
      for(let t=0;t<48;t++)run.tick(1/60);
    }
    assert.equal(run.state,'next');
    assert.ok(run.left>0);
  }
});

test('the same island route can produce different songs when picking stars in a different order',()=>{
  const songs=[];
  for(const order of [[0,1,2,3],[1,2,3,0]]) {
    const run=new Relay({seed:0});
    choose(run,[1,3,6]);
    run.advance();
    collect(run,order);
    assert.equal(run.state,'next');
    songs.push(run.phrase);
  }
  assert.notDeepEqual(songs[0],songs[1]);
});

test('idle and between-chapter time are free, timeouts lose only the active chapter, replay cannot stack points',()=>{
  const run=new Relay({seed:0});
  run.tick(200);
  assert.equal(run.left,20);
  assert.equal(run.elapsed,0);
  choose(run,[1]);
  run.tick(60);
  assert.equal(run.state,'lost');
  assert.equal(run.elapsed,20);
  const old={attempts:11,clears:2,best:9000,fastest:15.2};
  assert.equal(run.settle(old),old);
  run.retry();
  choose(run,[1,3,6]);
  const elapsed=run.elapsed;
  run.tick(100);
  assert.equal(run.elapsed,elapsed);
  run.advance();
  run.tick(200);
  assert.equal(run.left,45);
  tap(run.game,run.game.stars[0]);
  for(let i=0;i<2400;i++)run.tick(.02);
  assert.equal(run.state,'lost');
  run.retry();
  assert.equal(run.score,500);
  collect(run);
  run.advance();
  const score=run.score;
  const phrase=[...run.phrase];
  for(let i=0;i<3;i++)run.game.action(String((run.game.target+1)%3));
  assert.equal(run.state,'lost');
  run.retry();
  assert.deepEqual(run.phrase,phrase);
  assert.equal(run.score,score);
  ring(run);
  const best=run.settle(old);
  assert.equal(best.clears,3);
  assert.equal(best.fastest,15.2);
  assert.equal(best.best,9000);
});

test('practice accepts three chapters only, uses the full controls, and cannot affect records',()=>{
  const saved=relayRecord({attempts:3,clears:1,best:2300,fastest:16.3});
  assert.deepEqual(chapters.map(s=>s.id),['conquest','night','archery']);
  for(const chapter of chapters) {
    const run=new Relay({practice:chapter.id,seed:0});
    if(run.index===0)choose(run,[1,3,6]);
    if(run.index===1)collect(run);
    if(run.index===2)for(let i=0;i<12;i++)run.game.action(String(run.game.target));
    assert.equal(run.state,'won');
    assert.equal(run.settle(saved),saved);
    run.advance();
    assert.equal(run.chapter.id,chapter.id);
  }
  assert.throws(()=>new Relay({practice:'garden'}));
  const home=readFileSync(new URL('../public/apps/pocket-arcade-ten/index.html',import.meta.url),'utf8');
  assert.deepEqual([...home.matchAll(/data-run="([^"]+)"/g)].map(m=>m[1]),chapters.map(c=>c.id));
  assert.doesNotMatch(home,/starfall-creature-isles|id="shuffle"|id="collection"/);
});

test('old personal bests, expedition and stars without moves survive a trilogy record update verbatim',()=>{
  const old={records:{garden:120,night:{best:450,wins:2}},relay:{best:1090,attempts:8,clears:2},last:'garden',music:0,sfx:33,score:'classic'};
  const values={
    [BOOK_KEY]:JSON.stringify(old),
    'pocket-puzzle-WaterSort':'{"1":{"stars":2}}',
    'pocket-puzzle-Parking':'{"0":{"stars":3}}',
    'pocket-puzzle-Arrows':'{"2":{"stars":1}}',
    'pocket-ash-expedition-v1':'{"run":{"wave":4},"stats":{"best":6}}',
  };
  const storage={getItem:key=>values[key]};
  const book=loadBook(storage);
  assert.deepEqual(book,old);
  const stamps=previousGames(book.records,storage);
  assert.equal(stamps.length,6);
  assert.equal(stamps.find(s=>s.id==='potato').wave,4);
  assert.deepEqual(stamps.filter(s=>s.stars).map(s=>s.stars),[2,3,1]);
  book.trilogy=relayRecord(book.trilogy);
  book.trilogy.attempts++;
  assert.equal(book.trilogy.best,0);
  assert.deepEqual(book.relay,old.relay);
  assert.deepEqual(book.records,old.records);
  assert.equal(values[BOOK_KEY],JSON.stringify(old));
  values[BOOK_KEY]=JSON.stringify(book);
  assert.deepEqual(loadBook(storage),book);
});

test('a broken optional archive cannot hide unrelated entries or invite an invalid resume',()=>{
  const storage={
    getItem:key=>({
      'pocket-puzzle-WaterSort':'[[bad',
      'pocket-puzzle-Parking':'{"0":{"stars":3}}',
      'pocket-ash-expedition-v1':'null',
    })[key],
    setItem:()=>assert.fail('read only'),
  };
  const previous=previousGames({garden:425},storage);
  assert.deepEqual(previous.filter(s=>s.unreadable).map(s=>s.id),['potato','watersort']);
  assert.equal(previous.find(s=>s.id==='garden').best,425);
  assert.equal(previous.find(s=>s.id==='parking').stars,3);
  assert.ok(!previous.some(s=>s.wave));
});

test('malformed current keys are rejected before any save',()=>{
  for(const raw of ['','{','[]','null','{"records":"x"}','{"trilogy":[]}','{"trilogy":{"clears":"x"}}']) {
    assert.throws(()=>loadBook({getItem:()=>raw,setItem:()=>assert.fail('no writes')}));
  }
});

test('the twelve notes export as a compact single-track score matching the playback tempo',()=>{
  const song=[0,1,1,2,2,1,2,0,1,0,2,0];
  const file=Buffer.from(bellScore(song));
  assert.equal(file.subarray(0,4).toString('ascii'),'MThd');
  assert.equal(file.readUInt32BE(4),6);
  assert.equal(file.readUInt16BE(8),0);
  assert.equal(file.readUInt16BE(10),1);
  const ticks=file.readUInt16BE(12);
  assert.equal(ticks,96);
  assert.equal(file.subarray(14,18).toString('ascii'),'MTrk');
  assert.equal(file.readUInt32BE(18),file.length-22);
  assert.deepEqual([...file.subarray(22,26)],[0,255,81,3]);
  const tempo=file.readUIntBE(26,3);
  assert.equal(tempo/2000,noteMs);
  assert.deepEqual([...file.subarray(29,32)],[0,192,10]);
  for(let i=0;i<12;i++) {
    const offset=32+8*i;
    const key=pitches[song[i]];
    assert.deepEqual([...file.subarray(offset,offset+8)],[i?4:0,144,key,i%4===0?106:85,44,128,key,0]);
  }
  assert.deepEqual([...file.subarray(128)],[4,255,47,0]);
  for(const invalid of [[],song.slice(1),[...song,1],song.map(()=>3)]) {
    assert.throws(()=>bellScore(invalid),/十二个/);
  }
});

test('expedition bookmarks and exits resolve even when the host strips a trailing slash', () => {
  const load = name => readFileSync(new URL('../public/apps/pocket-arcade-ten/' + name, import.meta.url), 'utf8');
  const lobby = 'https://example.org/apps/pocket-arcade-ten/index.html';
  const camp = new URL('rogue/index.html', lobby);
  const page = load('rogue/index.html');
  for (const suffix of ['rogue', 'rogue/', 'rogue/index.html']) {
    const address = new URL(suffix + '?play=1', lobby);
    const base = new URL(page.match(/<base href="([^"]+)"/)?.[1] ?? address.href, address);
    for (const asset of ['style.css','patrol.css','data.mjs','patrol.mjs','app.mjs']) {
      assert.equal(new URL(asset, base).href, new URL(asset, camp).href);
    }
    for (const source of [page, load('rogue/app.mjs'), load('rogue/patrol.mjs')]) {
      const exits = [...source.matchAll(/<a [^>]*href="(\.\.\/[^"]*)"/g)];
      assert.ok(exits.length);
      for (const [,path] of exits) assert.equal(new URL(path, base).href, lobby);
    }
  }
  const entry = load('app.mjs').match(/new URL\('([^']+\?play=1)'/)[1];
  assert.equal(new URL(entry,lobby).href, camp.href + '?play=1');
});
