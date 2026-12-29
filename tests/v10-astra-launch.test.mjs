import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {books, invitationPreset, launchPlan, defaults} from '../lib/astra/launch.ts';
import {shelf, locate, readStory} from '../public/apps/novel-studio/stories/catalog.mjs';
import {designs, sampleCard, editIssue} from '../components/foil/contract.ts';

test('each quoted excerpt belongs to the precise public chapter that opens', async () => {
  assert.deepEqual(books.map(b=>b.id), ['whale', 'snow', 'scale']);
  for (const book of books) {
    const entry = shelf.find(b=>b.id===book.id);
    assert.equal(book.title,entry.title);
    const origin = await readFile(new URL('../public/apps/novel-studio/stories/'+entry.file,import.meta.url),'utf8');
    const story = readStory(entry,origin.replace(/\r\n?/g,'\n'));
    for (let i=0;i<3;i++) {
      const {href, caption, prompt, check} = launchPlan(book,{shelf:i, trailer:0, foil:0},designs).shelf;
      const {pathname, search} = new URL(href,'https://example.org');
      assert.equal(pathname,'/apps/novel-studio/shelf.html');
      assert.deepEqual(locate(search),{book:entry,index:i});
      assert.ok(story.chapters[i].paragraphs.join('\n').includes(caption),caption);
      assert.ok(prompt.includes(book.title) && prompt.includes(caption) && prompt.includes(check));
    }
  }
});

test('the active chapter sets the first shot and only its book and chapter leave the sketch', () => {
  for (const book of books) {
    const prompts = new Set();
    for (let shelf=0;shelf<3;shelf++) for(let trailer=0;trailer<3;trailer++) {
      const plan = launchPlan(book,{shelf,trailer,foil:0},designs);
      const {href,caption,prompt,check} = plan.trailer;
      assert.equal(href,'/apps/novel-studio/trailer.html?book='+book.id+'&chapter='+(shelf+1));
      assert.equal(plan.captions[0],book.excerpts[shelf]);
      assert.ok(prompt.includes(book.title) && prompt.includes(caption) && prompt.includes(check));
      assert.ok(prompt.includes(book.excerpts[shelf]));
      prompts.add(prompt);
    }
    assert.equal(prompts.size,9);
  }
});

test('nine fits between the public book samples, foil editor and invitation file', () => {
  assert.deepEqual(books.map(book=>book.design),['pine','orbit','bloom']);
  for (const book of books) {
    const preset = invitationPreset('?book='+book.id,designs);
    assert.equal(preset.title,book.title+'·首发');
    assert.equal(preset.design,book.design);
    const base = defaults(book,designs);
    assert.equal(designs[base.foil].id,book.design);
    assert.ok(preset.title.length<=8);
    for (const [i,design] of designs.entries()) {
      const {href,caption,prompt,check}=launchPlan(book,{shelf:0,trailer:0,foil:i},designs).foil;
      assert.equal(href,'/studio/foil?book='+book.id+'&design='+design.id);
      const sample = invitationPreset(new URL(href,'https://example.org').search,designs);
      assert.deepEqual(sample,{...preset,design:design.id});
      assert.equal(editIssue({...sampleCard(),...sample}),undefined);
      assert.equal(sample.note,caption);
      assert.ok(prompt.includes(design.label) && prompt.includes(caption) && prompt.includes(check));
    }
  }
});

test('unknown and ambiguous parameters never become personal invitation content', () => {
  const read = query => invitationPreset(query,designs);
  for (const bad of ['', '?book=%00&design=x', '?book=Whale&design=Pine',
    '?book=__proto__&design=toString', '?book=whale&book=snow&design=pine&design=pine',
    '?note=xx&title=yy&venue=zz&guest=Jane&when=2000-01-01T00%3A00&host=someone']) {
    assert.deepEqual(read(bad),{});
  }
  assert.deepEqual(read('?design=orbit'),{design:'orbit'});
  assert.deepEqual(read('?book=whale&design=zzz&guest=Jane'),read('?book=whale'));
  assert.deepEqual(read('?book=scale&book=snow&design=pine'),{design:'pine'});
  assert.deepEqual(read('?book=scale&title=foo&note=bar'),read('?book=scale'));
});

test('a printable launch file includes just the intended public assignments and no ambient URL fields', async () => {
  const {launchSheet} = await import('../lib/astra/launch-sheet.ts');
  for (const book of books) {
    const plan = launchPlan(book,{shelf:2,trailer:1,foil:0},designs);
    const file = launchSheet(plan,'https://example.test/path?lens=private#with-name');
    const html = await file.text();
    assert.equal(file.type,'text/html;charset=utf-8');
    assert.ok(html.includes('文字版') && !html.includes('private') && !html.includes('with-name'));
    assert.ok(html.includes('第三章') && html.includes('特写 · 重点镜头'));
    assert.equal([...html.matchAll(/<a href=/g)].length,3);
    for (const work of [plan.shelf,plan.trailer,plan.foil]) {
      assert.ok(html.includes('https://example.test'+work.href.replaceAll('&','&amp;')));
      assert.ok(html.includes(work.prompt));
    }
    assert.throws(() => launchSheet(plan,'file:///tmp/unsafe.html'));
    assert.throws(() => launchSheet({...plan,shelf:{...plan.shelf,href:'//elsewhere.test/'}},'https://example.test'));
    const symbols = await launchSheet({...plan,book:{...book,title:'</title><i>raw</i>'}},'https://example.test').text();
    assert.ok(symbols.includes('&lt;/title&gt;') && !symbols.includes('<i>raw</i>'));
  }
});
