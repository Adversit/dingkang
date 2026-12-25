import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {stopNames} from '../public/apps/xilizhuang-koutou/fair/geo-camera.mjs';
import {drawPostmark} from '../public/apps/xilizhuang-koutou/fair/geo-qr.mjs';

const game = new URL('../public/apps/xilizhuang-koutou/fair/geo-qr.mjs', import.meta.url);
const build = fileURLToPath(new URL('../scripts/build-xilizhuang-postmarks.mjs', import.meta.url));
const upstream = new URL('../lib/hub/vendor/qrcodegen.ts', import.meta.url);
const vendor = {};
runInNewContext(ts.transpileModule(readFileSync(upstream, 'utf8'), {
  compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
}).outputText, {exports: vendor});

const places = {route: '全程', village: '西李庄村', town: '口头镇', lake: '口头水库'};
const base = 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=';

function surface() {
  const draws = [];
  const stack = [];
  const ctx = {
    canvas: {width: 1200, height: 1600},
    globalAlpha: .2, globalCompositeOperation: 'multiply', filter: 'blur(5px)',
    transform: [2, 0, 0, 2, 16, 14], shadowColor: 'black', fillStyle: 'tomato',
    save() { stack.push({...this}); },
    restore() { Object.assign(this, stack.pop()); },
    setTransform(...values) { this.transform = values; },
    fillRect(x, y, w, h) {
      assert.deepEqual(this.transform, [1, 0, 0, 1, 0, 0]);
      assert.equal(this.globalAlpha, 1);
      assert.equal(this.globalCompositeOperation, 'source-over');
      assert.equal(this.shadowColor, 'transparent');
      assert.equal(this.filter, 'none');
      draws.push([this.fillStyle, x, y, w, h]);
    },
  };
  return {ctx, stack, draws};
}

test('postmark data regenerate offline from licensed vendor and existing public stops', () => {
  execFileSync(process.execPath, [build, '--check']);
  const generated = readFileSync(game, 'utf8').replaceAll('\r\n', '\n');
  assert.ok(generated.includes(vendor.QrCode.license.replaceAll('\r\n', '\n')));
  assert.deepEqual(stopNames, places);
  assert.doesNotMatch(generated, /\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|location|document|navigator|import)\b/);
  assert.equal(generated.match(/https:\/\/dingkang\.vercel\.app\//g).length, 5);
});

for (const place of [...Object.keys(places), 'ride']) {
  test(place + ' points exactly at the public stop, with clean native cells and four quiet modules', () => {
    const qr = vendor.QrCode.encodeText(base + place, vendor.Ecc.MEDIUM);
    for (const side of [300, 287, 164]) {
      const {ctx, stack, draws} = surface();
      const before = {...ctx};
      const x = 1200 - side, y = 1600 - side;
      assert.equal(drawPostmark(ctx, place, x, y, side), true);
      assert.deepEqual(ctx, before);
      assert.equal(stack.length, 0);
      assert.deepEqual(draws.shift(), ['#fff', x, y, side, side]);
      const step = draws[0][3];
      const gap = (side - step * qr.size) >> 1;
      assert.ok(gap >= 4 * step && side - gap - qr.size * step >= 4 * step);
      const grid = Array.from({length: qr.size}, () => Array(qr.size).fill(false));
      for (const [colour, left, top, w, h] of draws) {
        assert.equal(colour, '#102d31');
        assert.ok(w === step && h === step && Number.isInteger(step) && step >= 2);
        const i = (left - x - gap) / step, j = (top - y - gap) / step;
        assert.equal(grid[j][i], false);
        grid[j][i] = true;
      }
      for (let row = 0; row < qr.size; row++) {
        for (let column = 0; column < qr.size; column++) {
          assert.equal(grid[row][column], qr.getModule(column, row), place + ' row ' + row + ' column ' + column);
        }
      }
    }
  });
}

test('unknown names, rich inputs, private query fields and clipped stamps are rejected before painting', () => {
  const {ctx, stack, draws} = surface();
  const before = {...ctx};
  for (const value of [null, undefined, 0, '', 'Lake', ' town', 'route#note', 'town&user=guest',
    'village?camera=yes', '__proto__', 'toString', 'constructor', ['town'], {toString: () => 'lake'}, base + 'town']) {
    assert.equal(drawPostmark(ctx, value, 832, 1170, 300), false);
  }
  for (const rect of [[0,0,0], [0,0,50], [-1,0,300], [0,-1,300], [901,0,300], [0,1301,300],
    [NaN,0,300], [0,Infinity,300], [0,0,-Infinity], [0,0,'300']]) {
    assert.equal(drawPostmark(ctx, 'town', ...rect), false);
  }
  assert.deepEqual(ctx, before);
  assert.deepEqual(stack, []);
  assert.deepEqual(draws, []);
});
