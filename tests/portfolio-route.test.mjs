import test from 'node:test';
import assert from 'node:assert/strict';
import {buildEdition} from '../lib/astra/kiosk.ts';
import bundle from '../lib/astra/kiosk-bundle.ts';
import {presets,encodeLens} from '../lib/astra/instrument.ts';

test('a portfolio edition may link its public eight beats without changing the offline player',()=>{
  const sample={art:{kind:'film',jpeg:'data:image/jpeg;base64,aGVsbG8='},title:'观众的试奏',recipe:encodeLens(presets[2])};
  const original=buildEdition(sample,bundle);
  const file=buildEdition(sample,bundle,true);
  assert.doesNotMatch(original.html,/<a href=/);
  assert.equal(file.bytes,Buffer.byteLength(file.html));
  const link=file.html.match(/<a href="([^"]+)"/)[1].replaceAll('&amp;','&');
  assert.equal(link,'https://dingkang.vercel.app/?space=play&demo=music-box&lens='+sample.recipe);
  for (const tag of ['script','style']) {
    const inner=html=>html.split('<'+tag+'>')[1].split('</'+tag+'>')[0];
    assert.equal(inner(original.html),inner(file.html));
  }
  for (const bad of [
    {...sample,recipe:sample.recipe+'&owner=fixture'},
    {...sample,recipe:'"><a href="https://other.invalid'},
    {...sample,art:{...sample.art,kind:'photo'}},
  ])assert.doesNotMatch(buildEdition(bad,bundle,true).html,/href="https:\/\/dingkang/);
});
