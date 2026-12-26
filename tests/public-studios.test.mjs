import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import * as catalog from '../lib/hub/catalog.ts';

const code=ts.transpileModule(readFileSync(new URL('../components/GameHall.tsx',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},
}).outputText;
const load=compileFunction(code,['exports','require']);
const game={id:'starfall-creature-isles',name:'星屿大营救',capabilities:{}};
function buttons(hydrated,props) {
  const imports={
    'react/jsx-runtime':jsx,
    react:{useState:initial=>[initial,()=>{}],useEffect:()=>{}},
    'next/image':{default:'img'},
    './motion-studio/MotionStudio':{MotionStudio:()=>null},
    'lucide-react':new Proxy({},{get:()=> 'svg'}),
    '@/lib/hub/catalog':catalog,
    '@/lib/hub/game-catalog':{featuredGames:[game]},
    './GameHall.module.css':{default:{}},
    './use-hydrated':{useHydrated:()=>hydrated},
  };
  const result={};
  load(result,name=>imports[name]);
  const found=[];
  function scan(element) {
    if (Array.isArray(element)) return element.forEach(scan);
    if (!element?.props) return;
    if (element.type==='button') found.push(element.props);
    scan(element.props.children);
  }
  scan(result.default({favorites:[],recentIds:[],theme:'classic',...props}));
  return found;
}

test('only five named creation covers can open while account hydration is pending',()=>{
  const opened=[];
  const controls=buttons(true,{disabled:true,allowPublicStudios:true,onSection:id=>opened.push(id)});
  // Six covers, three in-page jumps, one filter, and three actions on this game.
  assert.equal(controls.length,13);
  assert.equal(controls.filter(item=>item.className?.endsWith('-cover')).length,6);
  for(const control of controls) if(!control.disabled)control.onClick();
  assert.deepEqual(opened,['music-box','astra','porcelain','bloom','tide']);
  assert.ok(controls.find(c=>c.className==='lantern-cover').disabled);
  assert.ok(controls.filter(c=>!c.className?.endsWith('-cover')).every(c=>c.disabled));
});

test('SSR, import and navigation locks take precedence, ordinary ready mode is unchanged',()=>{
  const pending={disabled:true,allowPublicStudios:true};
  assert.ok(buttons(false,pending).every(c=>c.disabled));
  assert.ok(buttons(true,{disabled:true,allowPublicStudios:false}).every(c=>c.disabled));
  assert.ok(buttons(true,{disabled:true}).every(c=>c.disabled));
  assert.ok(buttons(true,{disabled:false}).every(c=>!c.disabled));
});
