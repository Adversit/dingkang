import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as instrument from '../lib/astra/instrument.ts';
import {crankDelta,cuttingSvg,frequencies,holes,release,strikesAt,tones,trackY} from '../lib/astra/music-box-score.ts';

const code=ts.transpileModule(readFileSync(new URL('../lib/astra/music-box-link.ts',import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;
const link={};
runInNewContext(code,{exports:link,require:id=>{assert.equal(id,'./instrument');return instrument;}});

test('Only a canonical public lens reaches the hand-cranked box',()=>{
  const {musicBoxPath,readMusicBox}=link;
  const query=s=>readMusicBox(new URLSearchParams(s));
  const preset=instrument.presets[0];
  assert.equal(query('').issue,false);
  assert.equal(query('').lens,preset);
  const encoded=instrument.encodeLens(preset);
  assert.equal(musicBoxPath(preset),'/?space=play&demo=music-box&lens=1.0.57.43.92.02354213');
  for(const malformed of ['', '1.0.57.43.92.92354213',encoded+'&lens='+encoded,'1.0.57.43.59.02354213']) {
    const {issue,lens}=query('lens='+malformed);
    assert.equal(issue,true);
    assert.equal(lens,preset);
  }
  for(const lens of [...instrument.presets,instrument.printLens(5387)]) {
    const parsed=query(musicBoxPath(lens).slice(2)+'&indigo=55&theme=test&image=unused&shape=pear');
    assert.equal(parsed.issue,false);
    assert.deepEqual(parsed.lens,lens);
    assert.equal(musicBoxPath(parsed.lens),musicBoxPath(lens));
  }
});

test('15-tone pitch order maps the eight keys to the same holes as SVG',()=>{
  const scale=[0,1,2,3,4,5,6,7];
  assert.deepEqual(tones,['C4','D4','E4','G4','A4','C5','D5','E5']);
  assert.deepEqual(frequencies.map(x=>Math.round(x*100)),[26163,29366,32963,39200,44000,52325,58733,65926]);
  assert.equal(trackY(14),6.5);
  assert.equal(trackY(0),34.5);
  assert.deepEqual(holes(scale).map(p=>p.y),[34.5,32.5,30.5,26.5,24.5,20.5,18.5,16.5]);
  const svg=cuttingSvg(scale);
  assert.ok(svg.includes('width="180mm" height="41mm" viewBox="0 0 180 41"'));
  assert.equal(svg.match(/<circle /g).length,8);
  for(const {x,y} of holes(scale)) assert.ok(svg.includes(`<circle cx="${x}" cy="${y}" r="1"/>`));
  assert.doesNotMatch(svg,/<(?:image|script|a|text|style)\b|href=/);
});

test('Repetitions preserve room to reset and sufficient lead at each end',()=>{
  for(let p=0;p<8;p++){
    const strip=holes(Array(8).fill(p));
    assert.equal(strip[0].x,48);
    assert.equal(strip.at(-1).x,132);
    for(let i=1;i<8;i++) assert.equal(strip[i].x-strip[i-1].x,12);
  }
});

test('Each quarter-turn advances one step across the angle seam, including skipped frames',()=>{
  assert.equal(strikesAt(0),0);
  assert.equal(strikesAt(release),1);
  assert.equal(strikesAt(4.51)-strikesAt(.2),5);
  assert.equal(strikesAt(8),8);
  assert.ok(Math.abs(crankDelta(-Math.PI*.75,Math.PI*.75)-1)<1e-9);
  assert.ok(Math.abs(crankDelta(Math.PI*.75,-Math.PI*.75)+1)<1e-9);
});
