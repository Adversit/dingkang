import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import * as catalog from '../lib/hub/catalog.ts';
import * as art from '../lib/hub/cozy-room-art.ts';

import * as launchpad from '../lib/hub/launchpad.ts';
import * as theme from '../lib/hub/theme.ts';
import * as calendar from '../lib/hub/calendar-intent.ts';
import * as works from '../lib/hub/public-works.ts';

function compile(file){
  const source=readFileSync(new URL('../components/'+file+'.tsx',import.meta.url),'utf8');
  return compileFunction(ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,
  }}).outputText,['exports','require']);
}
const stage=compile('hub-scenes/CozyStage');
const personal=compile('hub-scenes/PersonalStage');
const directory=compile('HubLaunchpad');

function renderStage(){
  const slots=[];
  let slot=0;
  const imports={
    react:{useState(initial){
      const key=slot++;
      if(!(key in slots))slots[key]=initial;
      return [slots[key],value=>{slots[key]=value;}];
    },useRef:current=>({current}),useEffect(){},lazy:()=>null,Suspense:'suspense'},
    'react/jsx-runtime':jsx,'lucide-react':new Proxy({},{get:()=> 'svg'}),
    '@/lib/hub/catalog':catalog,'@/lib/hub/cozy-room-art':art,'@/lib/hub/launchpad':launchpad,
    '@/lib/hub/calendar-intent':calendar,'@/lib/hub/public-works':works,
    '@/lib/hub/theme':theme,'@/lib/short-games/registry':{shortGames:{}},
    './PersonalStage.module.css':{default:{}},
  };
  function load(run){
    const result={};
    run(result,key=>imports[key]??{default:'inactive'});
    return result;
  }
  const cozy=imports['./hub-scenes/CozyStage']=load(stage);
  const tools=imports['./hub-scenes/PersonalStage']=load(personal);
  const {default:HubLaunchpad}=load(directory);
  return (section,search='',disabled=false,expand=true)=>{
    const opened=[],buttons=[],links=[];
    const props={theme:theme.themeById('cozy'),section,search,disabled,recents:[],favorites:[],
      calendarShortcut:text=>calendar.calendarRequest(text)?{label:'请等待日历加载完成'}:undefined,
      onLaunch:entry=>opened.push(entry.id)};
    function visit(node){
      if(Array.isArray(node)){node.forEach(visit);return;}
      if(!node?.props)return;
      if([cozy.default,cozy.CozyRoomFinder,tools.default].includes(node.type)){
        const rendered=node.type(node.props);
        if(node.type===cozy.CozyRoomFinder){
          assert.equal(rendered.type,'details');
          rendered.props.onToggle({currentTarget:{open:expand}});
        }
        visit(rendered);
        return;
      }
      if(node.type==='button')buttons.push(node.props);
      if(node.type==='a')links.push(node.props.href);
      visit(node.props.children);
    }
    // Render once with the panel closed, then after its real toggle callback.
    for(let i=0;i<2;i++){slot=0;buttons.length=links.length=0;visit(HubLaunchpad(props));}
    const pins=buttons.filter(button=>button['data-number']||button['aria-label']==='晚灯手账');
    for(const pin of pins)if(!pin.disabled)pin.onClick();
    return {opened,buttons,pins,links};
  };
}

test('the two portfolio rooms launch all five active projects and exclude archives',()=>{
  const show=renderStage();
  assert.equal(show('portfolio','',false,false).pins.length,0);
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
  assert.equal(show('personal','查找').pins.length,0);
  const publication=show('personal','打开流金请柬');
  assert.equal(publication.pins.length,0);
  assert.ok(publication.links.includes('/studio/foil'));
  assert.ok(!show('personal','明天9点打开流金请柬').links.includes('/studio/foil'));
  assert.equal(show('play','',true).opened.length,0);
  assert.equal(show('show').pins.length,0);
  assert.equal(show('favorites').pins.length,0);
  const locked=show('portfolio','',true);
  assert.equal(locked.pins.length,3);
  assert.ok(locked.buttons.filter(button=>button['data-number']||button['aria-pressed']!==undefined).every(button=>button.disabled));
});
