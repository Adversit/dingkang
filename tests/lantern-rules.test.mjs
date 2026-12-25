import test from 'node:test';
import assert from 'node:assert/strict';
import {
  E, N, S, W, beaconFor, beaconLevel, dailyLevel, hint, initialBoard, levels, recentDays, rotate, stars, trace, validBoard, whaleLevel,
} from '../lib/lantern/rules.ts';

// Independent oracle: union adjacent pairs until no new tiles light up.
function connected(level, board) {
  const {size, cells} = level;
  const first = level.sourceRow * size;
  const last = (level.targetRow + 1) * size - 1;
  if (!(board[first] & 8) || !(board[last] & 2)) return false;
  const reached = new Set([first]);
  function connect(i, j) {
    if (reached.has(i)) reached.add(j);
    if (reached.has(j)) reached.add(i);
  }
  let before;
  do {
    before = reached.size;
    for (let i = 0; i < board.length; i++) {
      if (cells[i].whale !== undefined) connect(i, cells[i].whale);
      if (i % size !== size - 1 && (board[i] & 2) && (board[i + 1] & 8)) connect(i, i + 1);
      if (i + size < board.length && (board[i] & 4) && (board[i + size] & 1)) connect(i, i + size);
    }
  } while (before < reached.size);
  return reached.has(last) && cells.every((cell, i) => !cell.lamp || reached.has(i));
}

const clockwise = {0: 0, 3: 6, 5: 10, 6: 12, 7: 14, 9: 3, 10: 5, 11: 7, 12: 9, 13: 11, 14: 13, 15: 15};

function click(level, board, index) {
  const next = board.slice();
  next[index] = clockwise[board[index]];
  const pair = level.cells[index].pair;
  if (pair !== undefined) next[pair] = clockwise[board[pair]];
  return next;
}

// Small charts can be searched directly by click count without the path solver.
function shortestClicks(level, initial) {
  const seen = new Set([initial.join(',')]);
  const candidates = level.cells.flatMap((cell, i) => cell.fixed || cell.pair < i ? [] : [i]);
  let frontier = [initial];
  for (let depth = 0; frontier.length; depth++) {
    const nextFrontier = [];
    for (const board of frontier) {
      if (connected(level, board)) return depth;
      for (const i of candidates) {
        const next = click(level, board, i);
        const key = next.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        nextFrontier.push(next);
      }
    }
    frontier = nextFrontier;
  }
  return Infinity;
}

function play(level, initial) {
  let board = initial;
  for (let steps = 0; steps <= 3 * level.cells.length; steps++) {
    const solved = connected(level, board);
    assert.equal(trace(level, board).won, solved, level.id);
    const i = hint(level, board);
    if (solved) {
      assert.equal(i, null);
      return steps;
    }
    assert.ok(Number.isInteger(i) && !level.cells[i].fixed, 'legal hint in ' + level.id);
    const next = rotate(level, board, i);
    assert.deepEqual(next, click(level, board, i));
    assert.ok(validBoard(level, next));
    board = next;
  }
  assert.fail('hint loop in ' + level.id);
}

test('three original chapters teach turning, branches, anchored islands and paired shells', () => {
  assert.equal(levels.length, 30);
  assert.equal(new Set(levels.map(level => level.id)).size, 30);
  assert.equal(new Set(levels.map(level => initialBoard(level).join(','))).size, 30);
  assert.deepEqual(levels.slice(0, 3).map(level => level.par), [1, 2, 3]);
  assert.equal(hint(levels[0], initialBoard(levels[0])), 4);
  for (const [index, level] of levels.entries()) {
    assert.equal(level.size, 3 + Math.floor(index / 10));
    assert.equal(level.cells.length, level.size ** 2);
    assert.equal(level.id, String(index + 1).padStart(2, '0'));
    assert.ok(level.cells.every(cell => Object.hasOwn(clockwise, cell.mask)));
    assert.ok(level.cells.some(cell => cell.lamp));
    assert.equal(level.cells.filter(cell => cell.pair !== undefined).length, index >= 20 ? 2 : 0);
    assert.ok(Number.isInteger(level.par) && level.par > 0);
    const board = initialBoard(level);
    assert.ok(validBoard(level, board));
    assert.equal(connected(level, board), false);
    assert.equal(play(level, board), level.par);
    assert.deepEqual(initialBoard(level), board);
  }
  assert.ok(levels.at(-1).par >= 20);
});

test('minimum costs equal a breadth-first enumeration on every 3x3 and the first linked puzzle', () => {
  for (const level of [...levels.slice(0, 10), levels[20]]) {
    const board = initialBoard(level);
    assert.equal(shortestClicks(level, board), level.par, level.id);
    const altered = rotate(level, board, level.cells.findIndex(cell => !cell.fixed));
    assert.equal(shortestClicks(level, altered), play(level, altered), level.id + ' after a turn');
  }
});

test('reciprocal water edges, the west inlet and east exit are required; loops and open ends are legal', () => {
  const level = {size: 3, sourceRow: 0, targetRow: 1, cells: Array.from({length: 9}, (_, i) => ({lamp: i === 4}))};
  const rows = [10, 10, 10, 10, 10, 10, 0, 0, 0];
  assert.deepEqual(trace(level, rows).lit, [true, true, true, false, false, false, false, false, false]);
  assert.equal(trace(level, rows).target, false);
  level.targetRow = 0;
  assert.equal(trace(level, rows).target, true);
  assert.equal(trace(level, rows).won, false);
  const loop = [E | W | S, E | W | S, E | W, N | E, N | W, 0, 0, 0, 0];
  const flow = trace(level, loop);
  assert.deepEqual(flow, {
    lit: [true, true, true, true, true, false, false, false, false],
    distance: [0, 1, 2, 1, 2, -1, -1, -1, -1],
    target: true, lamps: 1, total: 1, won: true,
  });
  const closedExit = loop.slice(); closedExit[2] = S | W;
  assert.equal(trace(level, closedExit).lit[2], true);
  assert.equal(trace(level, closedExit).target, false);
  const closedEntrance = loop.slice(); closedEntrance[0] = N | E;
  assert.ok(trace(level, closedEntrance).lit.every(value => !value));
  assert.ok(trace(level, closedEntrance).distance.every(value => value === -1));
  const disconnected = [E | W, N | S, E | W, 0, 0, 0, 0, 0, 0];
  assert.equal(trace(level, disconnected).lit[1], false);
});

test('beacons identify the original 30 charts and any specific calendar day with no saved turns', () => {
  for (const level of levels) {
    assert.equal(beaconFor(level), 'c' + level.id);
    assert.equal(beaconLevel(beaconFor(level)), level);
  }
  for (const day of ['2024-02-29', '2026-12-19', '2027-01-01']) {
    const daily = dailyLevel(day);
    assert.deepEqual(beaconLevel(beaconFor(daily)), daily);
  }
  assert.deepEqual(recentDays('2024-03-02'),
    ['2024-03-01', '2024-02-29', '2024-02-28', '2024-02-27', '2024-02-26', '2024-02-25']);
  assert.equal(recentDays('2027-01-01')[0], '2026-12-31');
  for (const bad of [null, 1, {}, ['c01'], '', '01', 'c00', 'c1', 'c31', ' c02', 'c21#me', 'c02&moves=1',
    'd2026121', 'd2026-12-01', 'd20260229', 'd20261312', 'd20260431', 'd20260822\n', 'x'.repeat(8192)]) {
    assert.equal(beaconLevel(bad), null);
  }
});

test('illegal taps do nothing, and saved boards must preserve every shape and shell phase', () => {
  for (const level of levels) {
    const original = Object.freeze(initialBoard(level));
    assert.ok(!validBoard(level, null));
    assert.ok(!validBoard(level, original.slice(1)));
    assert.ok(!validBoard(level, original.map(String)));
    for (const index of [0.5, -1, NaN, original.length]) assert.equal(rotate(level, original, index), original);
    for (const [i, cell] of level.cells.entries()) {
      const altered = original.slice();
      altered[i] = cell.mask ? 0 : 10;
      assert.ok(!validBoard(level, altered));
      if (cell.fixed) {
        assert.equal(rotate(level, original, i), original);
        if (cell.mask && cell.mask !== 15) assert.ok(!validBoard(level, click(level, original, i)));
        continue;
      }
      const next = rotate(level, original, i);
      assert.deepEqual(next, click(level, original, i));
      assert.ok(validBoard(level, next));
      if (cell.pair !== undefined) {
        assert.equal(level.cells[cell.pair].pair, i);
        assert.deepEqual(rotate(level, original, cell.pair), next);
        if (cell.mask !== 5 && cell.mask !== 10) {
          const broken = next.slice();
          broken[cell.pair] = original[cell.pair];
          assert.ok(!validBoard(level, broken));
        }
      }
    }
  }
});

test('hints recover from arbitrary legal detours and never change the recorded score', () => {
  let seed = 91765;
  for (const level of levels) {
    const par = level.par;
    for (let run = 0; run < 12; run++) {
      let board = initialBoard(level);
      for (let n = 0; n < run * 5 + 1; n++) {
        seed = (Math.imul(seed, 22695477) + 1) >>> 0;
        board = rotate(level, board, seed % board.length);
      }
      play(level, board);
    }
    assert.equal(level.par, par);
    assert.equal(stars(level, par), 3);
    assert.equal(stars(level, par + 1), 2);
    const allowance = Math.max(2, Math.ceil(par * 0.35));
    assert.equal(stars(level, par + allowance), 2);
    assert.equal(stars(level, par + allowance + 1), 1);
  }
});

test('a full leap year of daily boards is deterministic, nontrivial and solvable to the shown par', () => {
  const fingerprints = new Set();
  for (const invalid of ['2026-02-29', '2027-2-03', '2028-04-31', '2028-13-01', 'today', '']) {
    assert.throws(() => dailyLevel(invalid), RangeError);
  }
  for (let i = 0; i < 366; i++) {
    const date = new Date(Date.UTC(2028, 0, i + 1)).toISOString().slice(0, 10);
    const level = dailyLevel(date);
    assert.equal(level.id, 'daily-' + date);
    assert.deepEqual(dailyLevel(date), level);
    const board = initialBoard(level);
    fingerprints.add(board.join(','));
    assert.ok(level.par >= 6 && Number.isInteger(level.par));
    assert.equal(play(level, board), level.par);
  }
  assert.equal(fingerprints.size, 366);
  assert.notDeepEqual(initialBoard(dailyLevel('2028-12-31')), initialBoard(dailyLevel('2029-01-01')));
});

test('the two-whale lesson carries light, but does not rotate, bypass either lamp or light a broken inlet', () => {
  const chart = beaconLevel('w0000');
  const start = initialBoard(chart);
  assert.equal(chart.par, 2);
  assert.equal(hint(chart, start), 10);
  assert.equal(rotate(chart, start, 11), start);
  assert.equal(rotate(chart, start, 13), start);
  const crossed = rotate(chart, start, 10);
  const light = trace(chart, crossed);
  assert.deepEqual(light.distance.filter(n => n >= 0), [0, 1, 2]);
  assert.equal(light.lamps, 1);
  assert.ok(!light.won && !light.target && light.lit[13]);
  assert.ok(!trace(chart, rotate(chart, crossed, 10)).lit.some(Boolean));
  assert.ok(!trace(chart, rotate(chart, start, 14)).lit.some(Boolean));
  const solved = rotate(chart, crossed, 14);
  assert.equal(hint(chart, solved), null);
  assert.ok(trace(chart, solved).won && connected(chart, solved));
  for (const n of [0, 1, 2, 12, 1734, 3601, 7201, 9999]) {
    const level = whaleLevel(n);
    assert.equal(level.par, shortestClicks(level, initialBoard(level)), level.id);
  }
  for (const invalid of ['w', 'w00', 'w00001', 'W0000', 'w-123', 'w0001 ', 'w1e40', 'w0000\n', 'w０１２３']) {
    assert.equal(beaconLevel(invalid), null);
  }
  for (const n of [NaN, -1, 1.25, 10000, '0000']) assert.throws(() => whaleLevel(n), RangeError);
});

test('every published whale code has a distinct board, two shores and a reproducible three-star route', () => {
  const charts = new Set();
  let shortest = Infinity, longest = 0, total = 0;
  for (let n = 0; n < 10000; n++) {
    const code = 'w' + String(n).padStart(4, '0');
    const level = beaconLevel(code);
    const {cells, sourceRow, targetRow, par} = level;
    assert.equal(beaconFor(level), code);
    charts.add(JSON.stringify([sourceRow, targetRow, cells]));
    const whales = cells.flatMap((cell, i) => cell.whale === undefined ? [] : [i]).sort((a, b) => a % 5 - b % 5);
    assert.equal(whales.length, 2);
    const [left, right] = whales;
    assert.equal(cells[left].whale, right);
    assert.equal(cells[right].whale, left);
    assert.equal(left % 5, 1);
    assert.equal(right % 5, 3);
    assert.ok(cells[left].fixed && cells[right].fixed);
    assert.ok(cells.every((cell, i) => i % 5 !== 2 || !cell.mask));
    let board = initialBoard(level);
    assert.ok(!trace(level, board).won);
    assert.ok(par >= 2 && par <= 11);
    for (let step = 0; step < par; step++) {
      const i = hint(level, board);
      assert.ok(Number.isInteger(i), code);
      board = rotate(level, board, i);
    }
    assert.ok(validBoard(level, board));
    assert.ok(connected(level, board), code);
    const end = trace(level, board);
    assert.equal(end.lamps, 2);
    assert.ok(end.won);
    assert.equal(end.distance[right], end.distance[left] + 1);
    assert.equal(stars(level, par), 3);
    assert.equal(stars(level, par + 1), 2);
    shortest = Math.min(shortest, par);
    longest = Math.max(longest, par);
    total += par;
  }
  assert.equal(charts.size, 10000);
  assert.deepEqual([shortest, longest, total], [2, 11, 52858]);
});
