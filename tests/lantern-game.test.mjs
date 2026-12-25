import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { illustrator } from '../lib/lantern/art.ts';
import * as rules from '../lib/lantern/rules.ts';

const { levels, dailyLevel, initialBoard, hint, rotate } = rules;
const source = readFileSync(new URL('../lib/lantern/game.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
}}).outputText;
const date = '2026-12-12';

// Observe the real renderer's labels and highlighted island. Input goes only through
// the public game API, so the tests also exercise menu hit areas and modal blocking.
function openGame({saved = null, day = date, width = 390, height = 730, ...options} = {}) {
  let now = 0, frame = 0, depth = 0;
  const pending = new Map(), sound = [], labels = [], islands = [];
  let palette, town;
  const ctx = {
    beginPath() {}, closePath() {}, clip() {}, rect() {}, arc() {}, arcTo() {},
    translate() {}, scale() {}, rotate() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    save() { if (!depth++) labels.length = islands.length = 0; },
    restore() { depth--; },
    fillText(text, x, y) { labels.push({text, x, y}); },
    createLinearGradient() { return {addColorStop() {}}; },
  };
  const drawing = illustrator(ctx);
  const art = {
    illustrator: () => ({
      ...drawing,
      island(x, y, unit, cell, mask, lit, marked, rotation, t) {
        islands.push({x, y, mask, lit, marked});
        drawing.island(x, y, unit, cell, mask, lit, marked, rotation, t);
      },
      harbor(t, index, stage) { palette = index; town = stage; drawing.harbor(t, index, stage); },
    }),
  };
  const exports = {};
  runInNewContext(compiled, {exports, Date: class extends Date { static now() { return now; } },
    require: id => ({'./art': art, './rules': rules})[id],
  }, {filename: 'game.ts'});
  const game = exports.createGame({
    day, ctx, width, height,
    read: () => saved, write: value => { saved = value; },
    sound: name => sound.push(name), silence: () => sound.push('silent'),
    requestFrame(fn) { pending.set(++frame, fn); return frame; },
    cancelFrame(id) { pending.delete(id); },
    ...options,
  });
  function find(label) {
    return labels.findLast(item => typeof label === 'string' ? item.text === label : label.test(item.text));
  }
  function tap({x, y}) {
    const scale = Math.min(width / 390, height / 730);
    game.tap(width / 2 + (x - 195) * scale, height / 2 + (y - 365) * scale);
    assert.equal(depth, 0);
  }
  return {
    game, pending, sound, find, islands, tap,
    get palette() { return palette; },
    get town() { return town; },
    get raw() { return saved; },
    get progress() { return JSON.parse(saved); },
    get round() { return this.progress.rounds[this.progress.active]; },
    resize(w, h) { width = w; height = h; game.resize(w, h); },
    tick(ms) {
      now += ms;
      const tasks = [...pending.values()];
      pending.clear();
      for (const callback of tasks) callback();
      assert.ok(pending.size <= 1);
    },
    press(label) {
      const target = find(label);
      assert.ok(target, 'Missing button ' + label + ' in ' + labels.map(item => item.text).join(' / '));
      tap(target);
    },
    island(index) { tap(islands[index]); },
    useHint(level) {
      const board = islands.map(island => island.mask);
      const before = saved;
      this.press('提示');
      assert.equal(saved, before);
      const marked = islands.findIndex(island => island.marked);
      assert.equal(marked, hint(level, board));
      assert.ok(marked >= 0);
      this.island(marked);
      assert.deepEqual(this.round.board, rotate(level, board, marked));
    },
  };
}

test('first tap wins, menu taps are shielded, the next level can undo, restart and resume', () => {
  const p = openGame({width: 375, height: 812});
  assert.ok(p.find(/初潮/));
  assert.equal(p.islands.findIndex(tile => tile.marked), 4);
  p.island(0);
  assert.equal(p.raw, null);
  p.press('选关');
  p.press('02');
  assert.ok(p.find(/通过前一关/));
  p.press('回到本局');
  p.island(4);
  assert.ok(p.find('灯塔亮了'));
  assert.ok(!p.find(/广告/));
  assert.equal(p.progress.best['01'], 3);
  assert.equal(p.round.moves, 1);
  p.press('下一关');
  assert.equal(p.progress.active, '01');
  p.tick(500);
  p.press('下一关');
  assert.equal(p.progress.active, '02');
  const initial = p.round;
  p.useHint(levels[1]);
  assert.equal(p.round.moves, 1);
  p.press('撤销');
  assert.deepEqual(p.round, initial);
  p.useHint(levels[1]);
  p.press('重来');
  assert.deepEqual(p.round, initial);
  p.resize(1080, 720);
  p.tick(1200);
  p.useHint(levels[1]);
  p.game.dispose();
  assert.equal(p.pending.size, 0);

  const restored = openGame({saved: p.raw, reducedMotion: true});
  assert.ok(restored.find(/弯月/));
  assert.ok(restored.find(/1 步.+01$/));
  assert.deepEqual(restored.islands.map(tile => tile.mask), p.round.board);
  restored.useHint(levels[1]);
  assert.equal(restored.progress.best['02'], 3);
  restored.tick(500);
  restored.press('再玩一次');
  assert.deepEqual(restored.round.board, initial.board);
  assert.equal(restored.round.moves, 0);
  assert.equal(restored.round.ms, 0);
  assert.equal(restored.progress.best['02'], 3);
  restored.game.dispose();
});

test('an accidental inlet or outlet turn teaches the actual next repair in the first puzzle', () => {
  const p=openGame();
  p.island(3);
  assert.ok(p.find(/入口断开/));
  assert.equal(p.islands.findIndex(tile=>tile.marked),3);
  p.island(3);
  p.island(5);
  assert.equal(p.islands.findIndex(tile=>tile.marked),4);
  p.island(4);
  assert.ok(p.find(/右边的小岛/));
  assert.equal(p.islands.findIndex(tile=>tile.marked),5);
  p.island(5);
  assert.ok(p.find('灯塔亮了'));
  p.game.dispose();
});

test('all 30 levels clear through on-screen hints, including a paired turn and undo', () => {
  const p = openGame({reward: async () => true});
  for (const level of levels) {
    assert.deepEqual(p.islands.map(tile => tile.mask), initialBoard(level));
    if (level.id === '21') {
      const pair = level.cells.findIndex(cell => cell.pair !== undefined);
      const before = p.round;
      p.island(level.cells.findIndex(cell => cell.fixed && cell.mask));
      assert.deepEqual(p.round, before);
      p.island(pair);
      assert.equal(p.round.moves, 1);
      assert.equal(p.round.board.filter((mask, i) => mask !== before.board[i]).length, 2);
      p.press('撤销');
      assert.deepEqual(p.round, before);
    }
    for (let i = 0; i < level.par; i++) p.useHint(level);
    assert.equal(p.round.moves, level.par);
    assert.equal(p.progress.best[level.id], 3);
    p.tick(500);
    if (level !== levels.at(-1)) p.press('下一关');
  }
  assert.ok(p.find(/三片海域已点亮/));
  assert.equal(p.town,6);
  assert.ok(p.find(/极光天幕/));
  assert.ok(!p.find(/广告/));
  p.press('查看航海图');
  assert.ok(p.find(/星光 90 \/ 90/));
  p.game.dispose();
});

test('a restored soundtrack and timer wait for an actual gesture', () => {
  const p = openGame();
  p.press('声音');
  p.tick(750);
  p.game.dispose();
  const q = openGame({saved:p.raw});
  q.tick(20000);
  q.island(0);
  assert.equal(q.raw, p.raw);
  assert.ok(!q.sound.includes('harbor'));
  q.press('提示');
  assert.equal(q.sound.at(-1), 'harbor');
  q.tick(400);
  q.game.visible(false);
  assert.equal(q.round.ms, 1150);
  q.game.dispose();
});

test('trial reveals the whole route, but only confirmation can win or grow the harbor', () => {
  const p = openGame({reducedMotion:true});
  assert.equal(p.town, 0);
  p.press('试转');
  p.island(4);
  assert.ok(p.find(/再点.*确认/));
  assert.equal(p.islands.filter(i=>i.lit).length,3);
  assert.equal(p.raw, null);
  p.press('取消试转');
  assert.equal(p.islands.filter(i=>i.lit).length,1);
  p.press('试转');
  p.island(4);
  p.island(4);
  assert.equal(p.round.moves,1);
  assert.equal(p.town,1);
  assert.ok(p.find(/归帆码头/));
  p.tick(500);
  p.press('再玩一次');
  p.island(4);
  assert.equal(p.town,1);
  p.game.dispose();
  const q = openGame({saved:p.raw});
  assert.equal(q.town,1);
  q.tick(500);
  q.press('选关');
  assert.ok(q.find(/海风磨坊/));
  q.game.dispose();
});

test('shell trial compares candidates from one board and is discarded by menus or hints', () => {
  const level = levels[20], pair = level.cells.findIndex(c=>c.pair!==undefined);
  const saved = JSON.stringify({version:1,best:{20:3},rounds:{},active:'21',music:false});
  const p = openGame({saved});
  const board = initialBoard(level);
  const read = () => p.islands.map(i=>i.mask);
  p.press('试转');
  p.island(pair);
  assert.deepEqual(read(),rotate(level,board,pair));
  assert.equal(p.islands.filter(i=>i.marked).length,2);
  p.island(2);
  assert.deepEqual(read(),rotate(level,board,2));
  assert.equal(p.raw,saved);
  p.press('暂停');
  p.press('继续航行');
  assert.deepEqual(read(),board);
  p.press('试转');
  p.island(2);
  p.press('提示');
  assert.deepEqual(read(),board);
  p.press('试转');
  p.island(pair);
  p.island(pair);
  assert.equal(p.round.moves,1);
  assert.deepEqual(p.round.board,rotate(level,board,pair));
  p.press('撤销');
  assert.deepEqual(read(),board);
  p.game.dispose();
});

test('pause and hidden intervals freeze elapsed time, silence audio and reject taps', () => {
  const p = openGame();
  assert.ok(!p.sound.includes('harbor'));
  p.press('声音');
  assert.equal(p.sound.at(-1), 'harbor');
  p.tick(1500);
  p.press('暂停');
  assert.equal(p.sound.at(-1), 'silent');
  p.tick(12000);
  p.press('继续航行');
  p.tick(500);
  p.game.visible(false);
  assert.equal(p.sound.at(-1), 'silent');
  assert.equal(p.pending.size, 0);
  p.tick(15000);
  p.island(4);
  assert.equal(p.round.ms, 2000);
  assert.equal(p.round.moves, 0);
  p.game.visible(true);
  p.game.visible(true);
  assert.equal(p.pending.size, 1);
  assert.equal(p.sound.at(-1), 'harbor');
  p.tick(500);
  p.island(4);
  assert.equal(p.round.ms, 2500);
  assert.equal(p.sound.at(-1), 'win');
  p.game.dispose();
  assert.equal(p.sound.at(-1), 'silent');
  assert.equal(p.pending.size, 0);
});

test('daily challenge resumes on the same date and never advances campaign progress', () => {
  const daily = dailyLevel(date);
  const p = openGame();
  p.press('选关');
  p.press(/每日一题/);
  assert.equal(p.progress.active, daily.id);
  p.useHint(daily);
  p.game.dispose();
  const q = openGame({saved: p.raw, reward: async () => true});
  assert.deepEqual(q.islands.map(tile => tile.mask), p.round.board);
  for (let i = 1; i < daily.par; i++) q.useHint(daily);
  assert.ok(q.find('今日航线完成'));
  assert.equal(q.town,0);
  assert.ok(!q.find(/广告/));
  assert.deepEqual(q.progress.best, {[daily.id]: 3});
  q.tick(500);
  q.press('查看航海图');
  assert.ok(q.find(/星光 0 \/ 90/));
  q.game.dispose();
  const next = openGame({saved: q.raw, day: '2026-12-13'});
  assert.ok(next.find(/初潮/));
  next.press('选关');
  next.press(/每日一题/);
  assert.equal(next.progress.active, 'daily-2026-12-13');
  assert.equal(next.round.moves, 0);
  next.game.dispose();
});

test('damaged or unwritable storage is reported, playable and left intact', () => {
  const valid = {version:1, active:'01', music:false, best:{}, rounds:{}};
  for (const saved of ['{', '{"version":1,"best":{},"rounds":{"01":{"board":[],"moves":0,"ms":0}}}',
    JSON.stringify({...valid, best:{'01':99}}),
    JSON.stringify({...valid, rounds:[]}),
    JSON.stringify({...valid, rounds:{'01':{board:[],moves:0,ms:0}}}),
  ]) {
    const p = openGame({saved});
    assert.ok(p.find(/存档读取失败/));
    p.island(4);
    assert.ok(p.find('灯塔亮了'));
    p.game.dispose();
    assert.equal(p.raw, saved);
  }
  const p = openGame({write() { throw Error('Storage full'); }, reward: async () => true});
  p.island(4);
  assert.ok(p.find(/本机存档不可用/));
  assert.ok(!p.find(/看视频广告/));
  p.tick(500);
  p.press('下一关');
  assert.ok(p.find(/弯月/));
  p.game.dispose();
});

function watch() {
  const ads = [];
  const p = openGame({reward() {
    const ad = Promise.withResolvers();
    ads.push(ad);
    return ad.promise;
  }});
  p.island(4);
  p.tick(500);
  const adButton = p.find(/看视频广告/);
  assert.ok(adButton);
  assert.equal(ads.length, 0);
  p.tap(adButton);
  p.tap(adButton);
  p.press('下一关');
  assert.equal(ads.length, 1);
  assert.equal(p.progress.active, '01');
  assert.equal(p.sound.at(-1), 'silent');
  return {p, ads, adButton};
}

test('an interrupted or failed ad grants nothing, with free advance still available', async () => {
  for (const fail of [false, true]) {
    const {p, ads} = watch();
    const before = p.round;
    p.game.visible(false);
    p.tick(30000);
    p.game.visible(true);
    p.tick(15000);
    assert.deepEqual(p.round, before);
    if (fail) ads[0].reject(Error('No fill'));
    else ads[0].resolve(false);
    await setImmediate();
    p.tick(1000);
    assert.ok(p.find(fail ? /广告暂不可用/ : /未完整观看/));
    assert.ok(!p.find(/奖励已领取/));
    assert.ok(!p.round.claimed);
    assert.ok(!p.progress.rounds['02']?.coral);
    p.press('下一关');
    assert.equal(p.progress.active, '02');
    assert.equal(p.palette, 0);
    p.game.dispose();
  }
});

test('one completed ad unlocks one bonus, revisiting the same result cannot grant another', async () => {
  const {p, ads, adButton} = watch();
  p.game.visible(false);
  p.tick(30000);
  ads[0].resolve(true);
  await setImmediate();
  p.game.visible(true);
  p.tick(1000);
  assert.ok(p.find(/奖励已领取/));
  assert.equal(p.round.claimed, true);
  assert.equal(p.progress.rounds['02'].coral, true);
  assert.ok(!p.find(/看视频广告/));
  p.tap(adButton);
  assert.equal(ads.length, 1);
  p.press('选关');
  p.press('01');
  p.tick(1000);
  assert.ok(!p.find(/看视频广告/));
  p.game.dispose();

  const q = openGame({saved: p.raw, reward: async () => true});
  assert.ok(!q.find(/看视频广告/));
  q.tick(500);
  q.press('选关');
  q.press('02');
  assert.equal(q.palette, 3);
  q.press('重来');
  assert.equal(q.palette, 3);
  for (let i = 0; i < levels[1].par; i++) q.useHint(levels[1]);
  assert.equal(q.round.coral, false);
  q.tick(500);
  q.press('下一关');
  assert.equal(q.palette, 0);
  q.game.dispose();
});

test('a completion callback after disposal cannot write a reward or restart frames', async () => {
  const {p, ads} = watch();
  p.game.dispose();
  const saved = p.raw;
  ads[0].resolve(true);
  await setImmediate();
  p.tick(30000);
  assert.equal(p.pending.size, 0);
  assert.equal(p.raw, saved);
  assert.ok(!p.find(/奖励已领取/));
  assert.equal(p.sound.at(-1), 'silent');
});

test('keyboard activation of the result is immediate while touch replay is guarded', () => {
  let controls;
  const p = openGame({controls: items => { controls = items; }});
  p.island(4);
  const {x,y,w,h} = controls.find(item => item.label === '下一关');
  p.game.tap(x+w/2, y+h/2);
  assert.equal(p.progress.active, '01');
  p.game.tap(x+w/2, y+h/2, 'keyboard');
  assert.equal(p.progress.active, '02');
  p.game.dispose();
});

test('a cold beacon opens a fresh guest puzzle, with no campaign, offer or sidebar writes', () => {
  for (const code of ['c01','c02','d20240229','c30']) {
    const saved = JSON.stringify({version:1, active:'01', music:false, best:{}, rounds:{}});
    const p = openGame({saved,beacon:code,fromSidebar:true,reward:async()=>true});
    const chart = rules.beaconLevel(code);
    assert.ok(p.find(/同题/));
    assert.deepEqual(p.islands.map(tile=>tile.mask),initialBoard(chart));
    assert.equal(p.palette,code.startsWith('d')?2:Math.floor(levels.indexOf(chart)/10));
    p.press('声音');
    for (let i=0;i<chart.par;i++) {
      const board = p.islands.map(tile=>tile.mask);
      p.press('提示');
      p.island(hint(chart,board));
      p.tick(700);
    }
    assert.ok(p.find('同题挑战成功'));
    assert.ok(!p.find(/广告/));
    assert.ok(!p.find('下一关'));
    assert.equal(p.raw,saved);
    p.press('再玩一次');
    assert.deepEqual(p.islands.map(tile=>tile.mask),initialBoard(chart));
    p.tick(11500);
    p.game.visible(false);
    p.game.visible(true);
    p.game.dispose();
    assert.equal(p.raw,saved);
    assert.equal(p.pending.size,0);
  }
});

test('the archive and manual chart entry preserve the exact previous board, stopwatch and undo', () => {
  let cleared=0;
  const p=openGame({endChallenge:()=>cleared++});
  p.island(4);
  p.tick(500);
  p.press('下一关');
  p.useHint(levels[1]);
  p.tick(1320);
  p.press('选关');
  p.press('往期潮汐');
  p.press('12-11');
  assert.ok(p.find(/同题 · 2026-12-11/));
  const previous=p.raw;
  assert.equal(p.round.ms,1320);
  const special=dailyLevel('2026-12-11');
  const at=hint(special,initialBoard(special));
  p.island(at);
  p.tick(13500);
  assert.equal(p.raw,previous);
  p.press('回原局');
  assert.equal(cleared,1);
  assert.deepEqual(p.islands.map(tile=>tile.mask),p.round.board);
  assert.equal(p.round.ms,1320);
  p.press('撤销');
  assert.deepEqual(p.round.board,initialBoard(levels[1]));
  assert.equal(p.round.moves,0);
  assert.equal(p.game.playCode('d20260229'),false);
  assert.equal(p.game.playCode('c21'),true);
  assert.ok(p.find(/贝壳之约/));
  p.press('暂停');
  p.press('回到原局');
  assert.equal(p.progress.active,'02');
  assert.ok(p.find(/弯月/));
  p.game.dispose();
});

test('an invalid beacon keeps the current board; accepting or dismissing a new invitation is explicit', () => {
  const p=openGame({beacon:'x02'});
  assert.ok(p.find(/题号无效/));
  p.game.invite('c21');
  assert.ok(p.find('收到同题挑战'));
  p.press('继续本局');
  assert.ok(p.find(/初潮/));
  p.game.invite('d20240229');
  p.press('开始挑战');
  const chart=dailyLevel('2024-02-29');
  p.island(hint(chart,initialBoard(chart)));
  const played=p.islands.map(tile=>tile.mask);
  p.game.visible(false);
  p.game.visible(true);
  p.game.invite('d20240229');
  assert.ok(!p.find('收到同题挑战'));
  assert.deepEqual(p.islands.map(tile=>tile.mask),played);
  p.press('回原局');
  assert.ok(p.find(/初潮/));
  p.game.dispose();
});

test('sharing and downloading receive only the intended public result, and can be retried after errors', async () => {
  const codes=[],receipts=[];
  const p=openGame({
    shareChallenge:async code=>{codes.push(code);return '已复制同题链接';},
    saveResult:async result=>{receipts.push(result);if(receipts.length===1)throw Error('stopped');return '已请求下载';},
  });
  p.island(4);
  p.tick(450);
  const before=p.raw;
  p.press('分享同题');
  await setImmediate();
  assert.deepEqual(codes,['c01']);
  assert.ok(p.find('已复制同题链接'));
  p.press('保存战绩');
  await setImmediate();
  assert.ok(p.find(/战绩图片未生成/));
  p.press('保存战绩');
  await setImmediate();
  assert.ok(p.find('已请求下载'));
  assert.equal(receipts.length,2);
  assert.deepEqual({...receipts[1]},{
    beacon:'c01',name:'初潮',chapter:0,stage:1,stars:3,moves:1,time:'00 : 00',lamps:1,
  });
  assert.equal(p.raw,before);
  p.press('下一关');
  assert.ok(p.find(/弯月/));
  p.game.dispose();
});

test('the solved route can be played with a finger or replayed without changing time, turns or stars', () => {
  for (const reducedMotion of [false,true]) {
    const played=[];
    const p=openGame({reducedMotion,sound:(name,pitch)=>played.push([name,pitch])});
    p.press('声音');
    p.tick(1230);
    p.island(4);
    p.tick(500);
    const before=p.raw;
    p.press('水路弹奏');
    assert.deepEqual(played.at(-1),['turn',1]);
    assert.equal(p.islands.filter(tile=>tile.lit).length,reducedMotion?3:1);
    p.tick(320);
    assert.deepEqual(played.at(-1),['light',9/8]);
    p.tick(320);
    assert.deepEqual(played.at(-1),['turn',5/4]);
    assert.equal(p.islands.filter(tile=>tile.lit).length,3);
    p.press('再播一次');
    p.island(5);
    assert.deepEqual(played.at(-1),['turn',5/4]);
    const manualLength=played.length;
    p.tick(620);
    assert.equal(played.length,manualLength,'manual play interrupts the automatic melody');
    p.island(4);
    assert.deepEqual(played.at(-1),['light',9/8]);
    p.game.visible(false);
    p.tick(30000);
    assert.equal(p.pending.size,0);
    p.game.visible(true);
    p.press('返回战绩');
    assert.equal(p.raw,before);
    assert.equal(p.round.ms,1230);
    assert.equal(p.progress.best['01'],3);
    p.game.dispose();
  }
});

test('whales teach two taps without storing the challenge, honor undo and play the voices in order', async () => {
  const audio = [], shared = [], charts = [], cards = [];
  const p = openGame({
    sound: (name, pitch) => audio.push([name, pitch]),
    reward: async () => assert.fail('no reward in a whale round'),
    startChallenge: code => charts.push(code),
    endChallenge: () => charts.push('home'),
    shareChallenge: async code => { shared.push(code); return 'OK'; },
    saveResult: async result => { cards.push(result); return 'OK'; },
  });
  p.island(4);
  p.tick(500);
  assert.ok(p.find(/看视频广告/));
  const old = p.raw;
  p.press('跳潮双鲸');
  assert.equal(p.palette, 4);
  assert.ok(p.find(/w0000/));
  assert.equal(p.islands.length, 4);
  p.press('声音');
  p.island(1);
  assert.ok(p.find(/不用转动/));
  assert.ok(p.find(/^0 步/));
  p.press('试转');
  p.island(0);
  assert.ok(p.find(/试转后.*1 \/ 2/));
  assert.ok(p.islands[2].lit);
  p.press('取消试转');
  assert.ok(!p.islands.some(tile => tile.lit));
  p.island(0);
  assert.ok(p.find(/双鲸已传光/));
  assert.deepEqual(audio.slice(-2), [['turn', .75], ['light', 1.5]]);
  p.press('撤销');
  assert.ok(!p.islands.some(tile => tile.lit));
  assert.ok(p.islands[0].marked);
  p.island(0);
  assert.ok(p.islands[3].marked);
  p.island(3);
  assert.ok(p.find('双鲸送光到岸'));
  assert.ok(!p.find(/广告/));
  p.press('下一张海图');
  assert.ok(p.find(/w0000/), 'the same tap cannot pass through the result shield');
  p.tick(500);
  p.press('分享同题');
  await setImmediate();
  p.press('保存战绩');
  await setImmediate();
  assert.deepEqual(shared, ['w0000']);
  assert.equal(cards[0].beacon, 'w0000');
  assert.equal(cards[0].moves, 2);
  assert.equal(cards[0].stars, 3);
  assert.equal(cards[0].chapter, 4);
  assert.deepEqual(Object.keys(cards[0]).sort(), ['beacon','chapter','lamps','moves','name','stage','stars','time']);
  p.press('水路弹奏');
  p.tick(330);
  p.tick(330);
  assert.deepEqual(audio.slice(-2), [['turn', .75], ['light', 1.5]]);
  p.press('返回战绩');
  p.press('再玩一次');
  assert.ok(p.find(/w0000/));
  p.island(0);
  p.island(3);
  p.tick(500);
  p.press('下一张海图');
  assert.ok(p.find(/w0001/));
  assert.ok(p.find(/三星目标 4 步/));
  p.tick(15000);
  p.game.visible(false);
  p.tick(20000);
  p.game.visible(true);
  assert.equal(old, p.raw);
  p.press('回原局');
  assert.ok(p.find('灯塔亮了'));
  assert.deepEqual(charts, ['w0000','w0001','home']);
  p.game.dispose();
  assert.equal(p.progress.music, false);
  assert.deepEqual(p.progress.best, {'01':3});
  assert.deepEqual(Object.keys(p.progress.rounds), ['01']);
});

test('the next local chart wraps at w9999, with untouched main-line undo after returning home', () => {
  const p = openGame({reducedMotion:true});
  p.island(3);
  const saved = p.raw;
  assert.equal(p.round.moves, 1);
  p.press('选关');
  p.press('跳潮双鲸');
  assert.ok(p.game.playCode('w9999'));
  assert.ok(!p.game.playCode('w00000'));
  const chart = rules.whaleLevel(9999);
  for (let i=0; i<chart.par; i++) {
    p.press('提示');
    p.tap(p.islands.find(tile => tile.marked));
  }
  p.tick(420);
  p.press('下一张海图');
  assert.ok(p.find(/w0000/));
  assert.equal(p.raw, saved);
  p.press('暂停');
  p.press('回到原局');
  p.press('撤销');
  assert.equal(p.round.moves, 0);
  assert.deepEqual(p.round.board, initialBoard(levels[0]));
});

test('a muted challenge stays quiet on return, hide and replay without changing saved sound preferences', () => {
  const p=openGame();
  p.press('声音');
  assert.equal(p.progress.music,true);
  assert.ok(p.game.playCode('w0000'));
  const pristine=p.raw;
  p.press('静音');
  p.sound.length=0;
  p.island(0);
  p.island(3);
  p.tick(450);
  p.press('水路弹奏');
  p.tick(350);
  p.island(0);
  p.press('返回战绩');
  p.press('下一张海图');
  p.game.visible(false);
  p.game.visible(true);
  assert.equal(p.raw,pristine);
  p.press('回原局');
  p.game.visible(false);
  p.game.visible(true);
  p.press('暂停');
  p.press('继续航行');
  assert.deepEqual(p.sound.filter(n=>n!=='silent'),[]);
  assert.ok(p.find('声音'));
  assert.equal(p.progress.music,true);
  p.press('声音');
  assert.equal(p.sound.at(-1),'harbor');
  p.press('静音');
  assert.equal(p.progress.music,false);
});

test('temporary opt-in never enables a silent campaign and changing charts publishes just one new code',()=>{
  const codes=[];
  const p=openGame({startChallenge:code=>codes.push(code),endChallenge:()=>codes.push('home')});
  assert.ok(p.game.playCode('w0000'));
  p.press('声音');
  assert.equal(p.sound.at(-1),'harbor');
  assert.ok(p.game.playCode('d20240229'));
  assert.ok(!p.game.playCode('d20240230'));
  p.sound.length=0;
  p.press('回原局');
  p.island(4);
  assert.deepEqual(p.sound.filter(n=>n!=='silent'),[]);
  assert.equal(p.progress.music,false);
  assert.deepEqual(codes,['w0000','d20240229','home']);
});
