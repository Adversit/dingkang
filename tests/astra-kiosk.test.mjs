import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {encodeLens, films, presets} from '../lib/astra/instrument.ts';
import bundle from '../lib/astra/kiosk-bundle.ts';
import {
  buildEdition, captions, checkTitle, isJpeg, maxBytes, prepareEdition,
} from '../lib/astra/kiosk.ts';

const recipe = encodeLens(presets[1]);
const jpeg = 'data:image/jpeg;base64,/9j/2Q==';
const texture = {image: {width: 900, toDataURL(type) {
  assert.equal(type, 'image/jpeg');
  return jpeg;
}}};
const print = (mask = 1) => prepareEdition('蓝印回声', recipe, 'indigo', mask, texture, false);
const embedded = html => JSON.parse(html.match(/<template id="edition">(.*?)<\/template>/s)[1]);

test('Astra kiosk titles retain visible Unicode and exclude hidden instructions and line breaks', () => {
  for (const value of ['', '   ', '\n曲', '演\u0000出', '纹\u202e章', '展\u2028名', '\u200d', '光'.repeat(25)]) {
    assert.throws(() => checkTitle(value), /展名/);
  }
  assert.equal(checkTitle('  流光 🌙  '), '流光 🌙');
  assert.equal(checkTitle('🌙'.repeat(24)), '🌙'.repeat(24));
});

test('Astra kiosk keeps markup inert, sanitizes the filename and counts the exact UTF-8 file', () => {
  for (const name of ['</template><img src=x>', '</script><script>x', '天/地:*?|\\盛宴', '花 " &lt; 瓷 > & <']) {
    const edition = {...print(), title: checkTitle(name)};
    const file = buildEdition(edition, bundle);
    assert.equal(file.bytes, Buffer.byteLength(file.html, 'utf8'));
    assert.doesNotMatch(file.name, /[<>:"/\\|?*]/);
    assert.match(file.name, /^万花琴-.+\.html$/);
    assert.equal(file.html.split('<script>').length, 2);
    assert.equal(file.html.split('</template>').length, 2);
    assert.doesNotMatch(file.html, /<img\b|<iframe\b|<form\b| on\w+=/i);
    assert.deepEqual(embedded(file.html), edition);
  }
});

test('Only the current selected texture can be packed and photo pixels require separate consent', () => {
  const calls = [];
  const photo = {...texture, custom: true, image: {width: 1024, toDataURL(type) {calls.push(type); return jpeg;}}};
  assert.throws(() => prepareEdition('家乡', recipe, 'photo', 1234, photo, false), /确认/);
  assert.throws(() => prepareEdition('家乡', recipe, 'film', 1234, photo, true), /取景/);
  assert.throws(() => prepareEdition('家乡', recipe, 'photo', 1234, texture, true), /取景/);
  const indigo = prepareEdition('家乡', recipe, 'indigo', 1234, photo, true);
  assert.deepEqual(indigo.art, {kind: 'indigo', mask: 1234});
  assert.equal(calls.length, 0);
  const approved = prepareEdition('家乡', recipe, 'photo', 1234, photo, true);
  assert.deepEqual(calls, ['image/jpeg']);
  assert.deepEqual(embedded(buildEdition(approved, bundle).html), {title: '家乡', recipe, art: {kind: 'photo', jpeg}});
  assert.throws(() => prepareEdition('家乡', recipe, 'film', null, {image: {width: 0}}, false), /取景/);
  assert.equal(films.length, captions.length);
  for (const [i, film] of films.entries()) {
    const selected = prepareEdition(film.name, encodeLens(presets[i]), 'film', 1234, texture, false);
    assert.deepEqual(selected.art, {kind: 'film', jpeg});
    assert.ok(captions[i].credit && captions[i].title && captions[i].detail);
  }
});

test('Invalid image sources, invalid masks and files above the delivery limit are rejected', () => {
  for (const invalid of ['', 'data:,', 'blob:example', 'https://example.com/', 'data:image/svg+xml;base64,abcd',
    'data:image/jpeg;base64,YWJj<script>', 'data:image/jpeg;base64,YWJj&request']) {
    assert.equal(isJpeg(invalid), false);
    const img = {image: {width: 400, toDataURL: () => invalid}};
    assert.throws(() => prepareEdition('展览', recipe, 'film', null, img, false), /取景/);
  }
  for (const mask of [0, null, 1.5, 65535, -1]) assert.throws(() => print(mask), /蓝印/);
  const stamp = print(65534);
  assert.equal(stamp.art.mask, 65534);
  const huge = {kind: 'photo', jpeg: 'data:image/jpeg;base64,' + 'Z'.repeat(maxBytes - 256)};
  assert.throws(() => buildEdition({...stamp, art: huge}, bundle), /5 MiB/);
});

test('The offline policy permits exactly the shipped script and stylesheet, without a network path', () => {
  const {html} = buildEdition(print(), bundle);
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for (const tag of ['script', 'style']) {
    const text = html.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'))[1];
    const hash = createHash('sha256').update(text).digest('base64');
    assert.ok(policy.includes(tag + "-src 'sha256-" + hash + "'"));
  }
  for (const name of ['default-src', 'base-uri', 'connect-src', 'form-action']) assert.ok(policy.includes(name + " 'none'"));
  assert.ok(policy.includes('img-src data:'));
  assert.doesNotMatch(policy, /unsafe-|https?:|blob:/);
  assert.doesNotMatch(bundle.script, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|eval\(|new Function|innerHTML|https?:\/\//);
  assert.doesNotMatch(bundle.css, /@import|url\s*\(/i);
});

test('The kiosk package rebuilds from the checked-in player and shared instrument', () => {
  const script = fileURLToPath(new URL('../scripts/build-astra-kiosk.mjs', import.meta.url));
  const report = execFileSync(process.execPath, [script, '--check'], {encoding: 'utf8'});
  assert.match(report, /Kiosk bundle/);
});
