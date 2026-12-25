import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {works,portfolioPath} from '../lib/hub/portfolio.ts';
import {proposalFor,productSheet} from '../lib/hub/product-sheet.ts';

const link=work=>'https://dingkang.vercel.app'+portfolioPath('cozy',work.id);
const cover=work=>'data:image/webp;base64,'+readFileSync(new URL('../public'+work.poster,import.meta.url)).toString('base64');

test('all twelve proposals have their own outcome, rehearsal, preparation and acceptance',()=>{
  const plans=[];
  for(const work of works){
    for(const scenario of work.scenarios){
      const plan=proposalFor(work,scenario);
      const html=productSheet(work,scenario,'',link(work),undefined,cover(work));
      assert.equal(plan.scenario,scenario);
      for(const key of ['outcome','tryIt','prepare','accept']){
        assert.ok(plan[key].length>=10&&html.includes(plan[key]),[scenario,key]);
      }
      assert.ok(html.includes(cover(work)));
      assert.equal(html.split('type="checkbox"').length-1,3);
      assert.ok(plan.checks.every(label=>html.includes(label)));
      assert.doesNotMatch(html,/<input [^>]*checked/);
      assert.ok(html.includes(work.method)&&html.includes(work.proof)&&html.includes(work.custom));
      assert.doesNotMatch(html,/<script|<form|<iframe|src="(?:https?:|\/)|我的使用要求|localStorage/);
      assert.ok(Buffer.byteLength(html)<50000);
      plans.push(plan);
    }
    const other=works.find(candidate=>candidate!==work);
    assert.deepEqual(proposalFor(work,other.scenarios[0]),proposalFor(work,work.scenarios[0]));
  }
  assert.equal(plans.length,12);
  assert.equal(new Set(plans.map(p=>p.checks.join('|'))).size,12);
  for(const key of ['outcome','tryIt','prepare','accept'])assert.equal(new Set(plans.map(p=>p[key])).size,12);
});

test('a private, multiline appendix survives printing as text and cannot alter links or supply external images',()=>{
  const work=works[2];
  const note='甲乙\n</section><script>x()</script>\n'+'审'.repeat(550)+'尾注';
  for(const data of ['https://other.invalid','data:image/svg+xml;base64,PHN2Zy8+','data:image/webp;base64,aW52YWxpZA==',cover(work)+'" onerror="alert(1)']){
    const html=productSheet(work,'研究组共读',note,link(work),undefined,data);
    assert.doesNotMatch(html,/<img|<script|onerror|other\.invalid/);
    assert.match(html,/甲乙\n&lt;\/section&gt;&lt;script&gt;x\(\)&lt;\/script&gt;\n审{550}尾注/);
    assert.match(html,/class="appendix"/);
    const links=[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
    assert.deepEqual(links,[link(work)]);
  }
});
