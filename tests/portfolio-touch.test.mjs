import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {compileFunction} from 'node:vm';
import * as jsx from 'react/jsx-runtime';
import ts from 'typescript';
import * as instrument from '../lib/astra/instrument.ts';
import * as calendar from '../lib/hub/workspace-calendar.ts';

// Exercise the event handlers on the real preview button. The browser suite
// checks pointer capture, physical scroll offsets and the actual audio graph.
const file = new URL('../components/portfolio/WorkPreview.tsx', import.meta.url);
const {outputText} = ts.transpileModule(readFileSync(file,'utf8'), {compilerOptions:{
  module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX, target:ts.ScriptTarget.ES2022,
}});
const compile = compileFunction(outputText, ['exports', 'require', 'document']);

function pad() {
  const played = [], changes = [], captures = new Set(), listeners = new Map();
  class Chimes {
    context = {state:'running'};
    play(pitch, film, beat) { played.push({pitch,film,beat}); }
  }
  const imports = {
    'react/jsx-runtime':jsx,
    react:{useRef:current=>({current}), useState:value=>[value,()=>{}],
      useEffect(effect,deps){if(!deps.length)effect();}},
    'lucide-react':new Proxy({}, {get:()=>'svg'}),
    '@/lib/astra/instrument':instrument, '@/lib/astra/music':{Chimes}, '@/lib/astra/optics':{},
    '@/lib/hub/workspace-calendar':calendar, './WorkPreview.module.css':{default:{}},
    '@/modules/zhizheng-research/lib/reading-notes.json':{default:[]},
    './Takeaway':{Takeaway:'button'},
  };
  const exports = {};
  compile(exports, key=>imports[key], {addEventListener:(type,fn)=>listeners.set(type,fn)});
  const lens = instrument.presets[0];
  const preview = exports.default({work:{id:'astra'},motion:false,lens,onTune:next=>changes.push(next)});
  const child = preview.props.children;
  const glass = child.type(child.props).props.children[0].props;
  const currentTarget = {
    setPointerCapture:id=>captures.add(id),
    hasPointerCapture:id=>captures.has(id),
    getBoundingClientRect:()=>({left:20,top:30,width:200,height:200}),
  };
  function send(kind, timeStamp, x=60, y=60, fields={}) {
    const e = {type:kind.toLowerCase(), timeStamp, clientX:x, clientY:y, currentTarget,
      pointerType:'touch', pointerId:7, isPrimary:true, button:0, ...fields};
    listeners.get(e.type)?.(e);
    glass['on'+kind]?.(e);
    if (['PointerUp','PointerCancel','LostPointerCapture'].includes(kind)) captures.delete(e.pointerId);
  }
  return {send, played, changes};
}

test('touch makes no sound on press and commits one short tap at its release point',()=>{
  const {send,played,changes}=pad();
  send('PointerDown',0);
  send('PointerMove',50,63,62);
  assert.deepEqual([played.length,changes.length],[0,0]);
  send('PointerUp',100,64,62);
  send('LostPointerCapture',102);
  send('Click',105,64,62,{detail:1});
  assert.deepEqual(played,[{pitch:6,film:0,beat:1}]);
  assert.equal(changes.length,1);
  assert.equal(instrument.encodeLens(changes[0]),'1.0.22.16.92.06354213');
});

test('a vertical swipe, ambiguous diagonal or large displacement on release cannot become a tap',()=>{
  for (const [x,y] of [[62,78],[77,76],[85,112],[57,36]]) {
    const {send,played,changes}=pad();
    send('PointerDown',5);
    send('PointerMove',19,x,y);
    send('PointerMove',25,135,61);
    send('PointerUp',70);
    send('PointerDown',91);
    send('PointerUp',115,x,y);
    assert.deepEqual([played,changes],[[],[]]);
  }
});

test('an unconfirmed finger is discarded on cancellation, loss of capture, a menu or multi-touch',()=>{
  for(const end of ['PointerCancel','LostPointerCapture','ContextMenu','second finger']) {
    const {send,played,changes}=pad();
    send('PointerDown',0);
    if (end==='second finger') send('PointerDown',51,82,73,{pointerId:9,isPrimary:false});
    else send(end,51);
    send('PointerMove',90,110,60);
    send('PointerUp',115);
    assert.equal(played.length,0,end);
    assert.equal(changes.length,0,end);
    send('PointerDown',300,79,85,{pointerId:14});
    send('PointerUp',340,79,85,{pointerId:14});
    assert.equal(played.length,1,end);
    assert.equal(changes.length,1,end);
  }
});

test('a hold without motion never plays, even if a horizontal move follows it',()=>{
  const {send,played,changes}=pad();
  send('PointerDown',15);
  send('PointerUp',465);
  send('PointerDown',700);
  send('PointerMove',1260,140,65);
  send('PointerUp',1300);
  assert.deepEqual([played,changes],[[],[]]);
});

test('confirmed horizontal playing continues across beats and does not duplicate at release',()=>{
  const {send,played,changes}=pad();
  send('PointerDown',0);
  send('PointerMove',40,85,63);
  send('PointerMove',530,148,87);
  send('PointerUp',600,148,87);
  assert.deepEqual(played.map(n=>n.beat),[2,5]);
  assert.equal(changes.length,2);
  send('PointerDown',690);
  send('PointerCancel',709);
  assert.equal(changes.length,2);
});

test('mouse and pen still play on primary press and drag, not on hover or secondary clicks',()=>{
  for(const pointerType of ['mouse','pen']) {
    const {send,played,changes}=pad();
    const fields={pointerType};
    send('PointerMove',0,72,76,fields);
    send('PointerDown',11,72,76,{...fields,button:2});
    assert.equal(played.length,0);
    send('PointerDown',32,72,76,fields);
    assert.equal(played.length,1);
    send('PointerMove',97,111,128,fields);
    send('PointerUp',129,111,128,fields);
    send('Click',131,111,128,{...fields,detail:1});
    assert.deepEqual(played.map(n=>n.beat),[2,3]);
    assert.equal(changes.length,2);
  }
});
