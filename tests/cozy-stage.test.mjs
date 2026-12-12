import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import * as catalog from '../lib/hub/catalog.ts';
import * as art from '../lib/hub/cozy-room-art.ts';

// Exercise the stage's own event handlers and React elements without a browser.
const source=readFileSync(new URL('../components/hub-scenes/CozyStage.tsx',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,
}});
function renderStage(){
  let workshop=false;
  const imports={
    react:{useState:()=>[workshop,value=>{workshop=value;}]},
    'react/jsx-runtime':jsx,'lucide-react':{ArrowUpRight:'svg',BookOpen:'svg',Hammer:'svg',House:'svg'},
    '@/lib/hub/catalog':catalog,'@/lib/hub/cozy-room-art':art,'../../app/themes/cozy.css':{},
  };
  const exported={};
  compileFunction(outputText,['exports','require'])(exported,key=>imports[key]);
  return (section,search='',disabled=false)=>{
    const opened=[],buttons=[];
    function visit(node){
      if(Array.isArray(node)){node.forEach(visit);return;}
      if(!node?.props)return;
      if(node.type==='button')buttons.push(node.props);
      visit(node.props.children);
    }
    visit(exported.default({section,search,disabled,recentModules:[],onLaunch:entry=>opened.push(entry.id)}));
    const pins=buttons.filter(button=>button['data-number']);
    for(const pin of pins)if(!pin.disabled)pin.onClick();
    return {opened,buttons,pins};
  };
}

test('the two portfolio rooms launch all five active projects and exclude archives',()=>{
  const show=renderStage();
  const study=show('portfolio');
  assert.equal(study.opened.length,3);
  study.buttons.find(button=>button['aria-pressed']===false).onClick();
  const shop=show('portfolio');
  assert.deepEqual(shop.opened,['evopm-workbench','novel-studio']);
  assert.deepEqual([...study.opened,...shop.opened].sort(),catalog.modules.filter(m=>m.space==='portfolio'&&!m.archived).map(m=>m.id).sort());
  assert.equal(show('portfolio','论文').pins.length,0);
  assert.deepEqual(show('portfolio').opened,shop.opened);
});

test('room pins open their own entries, respect disabled navigation and stay out of search',()=>{
  const show=renderStage();
  assert.deepEqual(show('personal').opened,['wandeng-evening']);
  assert.deepEqual(show('play').opened,['starfall-creature-isles','pocket-arcade-ten','mistbound-letters']);
  assert.equal(show('play','跑酷').pins.length,0);
  assert.equal(show('favorites').pins.length,0);
  assert.ok(show('portfolio','',true).buttons.every(button=>button.disabled));
});
