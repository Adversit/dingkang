import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {works,workFor,portfolioPath} from '../lib/hub/portfolio.ts';
import {moduleById,showcases} from '../lib/hub/catalog.ts';
import {productSheet} from '../lib/hub/product-sheet.ts';
import {buildHubUrl,hubThemes,parseThemeId} from '../lib/hub/theme.ts';
import {sectionSearch,routeSection} from '../lib/hub/space-navigation.ts';

test('展示作品可启动，预览来自当前站点且场景和交付物齐备',()=>{
  assert.deepEqual(works.map(({id})=>id),['astra','hometown','research','agent']);
  assert.equal(new Set(works.map(item=>item.target)).size,works.length);
  for(const item of works){
    assert.equal(workFor(item.id),item);
    const target=moduleById(item.target)??showcases.find(value=>value.id===item.target);
    assert.ok(target && !target.archived,item.name);
    assert.equal(new Set(item.scenarios).size,3);
    for(const field of ['name','action','deliver','proof','needs','method','custom','audience','result'])assert.ok(item[field].length);
    assert.match(item.poster,/^\/assets\//);
    assert.ok(readFileSync(new URL('../public'+item.poster,import.meta.url)).length>3000);
  }
  for(const key of [null,undefined,'toString','__proto__',[],{id:'agent'},'astra&key=unknown'])assert.equal(workFor(key),works[0]);
});

test('四种主题与四件作品的公开链接只保留展示参数，离开时清理',()=>{
  for(const {id:theme} of hubThemes){
    for(const {id} of works){
      const path=portfolioPath(theme,id);
      const url=new URL(path,'https://example.org');
      const p=url.searchParams;
      assert.equal(url.pathname,'/');
      assert.deepEqual(Object.fromEntries(p),{space:'portfolio',view:'show',work:id,style:theme});
      assert.equal(parseThemeId(p.get('style')),theme);
      assert.equal(routeSection(p.get('space'),null,p.get('view')),'show');
      assert.equal(routeSection('play',null,'show'),'play');
      for(const section of ['all','personal','favorites','play','data','astra']){
        const other=new URLSearchParams(sectionSearch(section,p));
        assert.equal(other.has('work'),false);
        assert.notEqual(other.get('view'),'show');
      }
      const back=new URLSearchParams(sectionSearch('show','lens=123&indigo=12&demo=astra&work='+id));
      assert.deepEqual(Object.fromEntries(back),{work:id,view:'show',space:'portfolio'});
      const updated=new URL(buildHubUrl(null,'cozy',sectionSearch('show',p)),'https://example.org');
      assert.equal(updated.searchParams.get('work'),id);
      assert.equal(updated.searchParams.get('style'),'cozy');
    }
  }
  assert.equal(routeSection('portfolio','astra','other'),'portfolio');
  assert.equal(portfolioPath('classic','unknown?owner=1'),'/?space=portfolio&view=show&work=astra&style=classic');
});

test('带走的方案包含验收与定制边界，客户文本独立编码且不进入分享地址',()=>{
  const input='冬至活动\nA&B <script>window.bad=1</script> "要求"';
  for(const work of works){
    const url='https://example.org'+portfolioPath('night-harbor',work.id);
    const html=productSheet(work,work.scenarios[2],input,url);
    for(const value of [work.name,work.scenarios[2],work.proof,work.needs,work.deliver,work.custom])assert.ok(html.includes(value));
    assert.match(html,/冬至活动\nA&amp;B &lt;script&gt;window.bad=1&lt;\/script&gt; &quot;要求&quot;/);
    assert.match(html,/default-src 'none'/);
    assert.doesNotMatch(html,/<script|<iframe|<form|<img/i);
    const links=Array.from(html.matchAll(/href="([^"]+)"/g),m=>m[1].replaceAll('&amp;','&'));
    assert.deepEqual(links,[url]);
    const blank=productSheet(work,'不适用','   ',url);
    assert.ok(blank.includes(work.scenarios[0]));
    assert.doesNotMatch(blank,/我的使用要求|不适用/);
    assert.throws(()=>productSheet(work,'','','javascript:void(0)'),/公开体验链接/);
  }
});

test('对外封面为 1200 × 630 的独立 PNG',()=>{
  const bytes=readFileSync(new URL('../public/assets/portfolio/share.png',import.meta.url));
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1200,630]);
});
