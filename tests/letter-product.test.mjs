import assert from 'node:assert/strict';
import test from 'node:test';
import {calendarLabel, feelings, fileLimit, linesFor, localDay, manuscript, maxBody, paginate, printBook, readLetter, validDay} from '../modules/wandeng-evening/app/letter-paper.ts';
import {editorFor, readReply, readState, sourceIds, viewFrom} from '../modules/wandeng-evening/app/evening-state.ts';

const date = '2024-02-29';
const file = (body, name='晚灯.md') => new File([body], name);
const entry = {date, mood: '有点累', body:'星星✨\n\n今天早点休息。'};

test('the local calendar is Shanghai time, leap days are real and labels stay on that day', () => {
  assert.equal(localDay(new Date('2026-02-28T16:20:00Z')), '2026-03-01');
  assert.equal(calendarLabel(date), '2024年2月29日星期四');
  assert.equal(validDay(date), true);
  for (const day of ['2023-02-29','0000-01-01','2026-04-31','2025-00-22','2025-2-03','']) {
    assert.equal(validDay(day), false);
  }
});

test('old Windows Markdown, old mood-free pages and plain text open locally', async () => {
  const old = '\uFEFF# 晚灯 · 2024-02-29\r\n\r\n心情　有点累\r\n\r\n星星✨\r\n\r\n今天早点休息。';
  assert.deepEqual(await readLetter(file(old), '2025-01-10'), entry);
  assert.deepEqual(await readLetter(file('# 晚灯 · 2022-03-05\n\n旧稿\n'), date),
    {date:'2022-03-05', mood:'', body:'旧稿\n'});
  assert.deepEqual(await readLetter(file('  一行\r\n再一行。', '旧稿.TXT'), date),
    {date, mood:'', body:'  一行\n再一行。'});
});

test('a downloaded page round-trips all voluntary choices and literal lines that look like headers', async () => {
  for (const mood of ['', ...feelings]) {
    const original = {date, mood, body:'心情　还平静\n\n  <b>文字</b> 👨‍👩‍👧\t🙂\n\n\n'};
    assert.deepEqual(await readLetter(file(manuscript(original)), '2025-09-01'), original);
  }
  const longest = {date, mood:'不太好', body:'雨'.repeat(maxBody)};
  assert.deepEqual(await readLetter(file(manuscript(longest)), '2026-12-20'), longest);
});

test('malformed or excessive inputs are rejected before use', async () => {
  for (const item of [
    file(' '), file('正文', 'not-a-diary.pdf'), file(Uint8Array.of(0xC3, 0x28)),
    file('# 晚灯 · 2025-02-29\n\n不可能的一天'), file('# 晚灯 · 2025-01-31\n\n心情　其他\n\n原文'),
    file('# 晚灯 · 2025-04-02\n\n心情　有点累\n\n'), file('a'.repeat(maxBody+1)), file('a\0b'),
  ]) await assert.rejects(readLetter(item, date));
  let read = false;
  await assert.rejects(readLetter({name:'large.md', size:fileLimit+1, async arrayBuffer(){ read=true; }}, date), /64 KB/);
  assert.equal(read, false);
});

test('soft wraps preserve emoji families, short English words, punctuation and intentional paragraph breaks', () => {
  const family = '👨‍👩‍👧';
  assert.deepEqual(linesFor('今天' + family + '很好', 3, () => 1), ['今天' + family, '很好']);
  assert.deepEqual(linesFor('今夜的风，凉', 4, () => 1), ['今夜的', '风，凉']);
  assert.deepEqual(linesFor('故事（开篇）', 3, () => 1), ['故事', '（开', '篇）']);
  assert.deepEqual(linesFor('one two three', 6, () => 1), ['one ', 'two ', 'three']);
  assert.deepEqual(linesFor('甲\n\n\n乙', 20, () => 1), ['甲', '', '乙']);
  assert.deepEqual(linesFor('XYZ', 1, () => 500), ['X','Y','Z']);
});

test('long notes paginate without truncation or orphan duplicates, tiny notes use a larger face', () => {
  const body = '树影里的灯。'.repeat(2000);
  const paper = paginate(body, (_, size) => size);
  assert.ok(paper.pages.length > 30);
  assert.ok(paper.pages.every(page => page.length <= 14));
  assert.equal(paper.pages.flat().join(''), body);
  assert.ok(paginate('明天见。', (_, size) => size).size > paper.size);
});

test('offline pages preserve literal untrusted text without loading or executing any markup', () => {
  const payload = '</main><script>bad</script><img src="https://not-real.test/x">&';
  const paper = {size:49, pages:[[payload],['小船']]};
  const html = printBook({...entry, mood:'<em>心情</em>'}, paper, 'data:image/png;base64,AAAA');
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;') && html.includes('&lt;em&gt;'));
  assert.doesNotMatch(html, /<(?:script|img|iframe|link|object|form)[ >]/i);
  assert.match(html, /default-src 'none'/);
  assert.equal((html.match(/<section>/g) || []).length, 2);
  assert.throws(() => printBook(entry, paper, 'javascript:void(0)'));
  assert.throws(() => printBook({...entry, date:'</title><img src="/">'}, paper, 'data:image/png;base64,AAAA'));
});

test('prior pages keep their own mood and date, including a deliberate lack of mood', () => {
  const form = editorFor({kind:'page', data:{date, mood:null, content:'旧文'}, sources:['source-01']}, '2025-01-01', '很不错');
  assert.equal(form.mood, '');
  assert.equal(form.date, date);
  assert.deepEqual(form.sources, ['source-01']);
  assert.equal(editorFor({kind:'memory', data:{topic:'茶', content:'早餐', expires:'2026-02-03T15:00:00Z'}}).expires, '2026-02-03');
  assert.equal(viewFrom(new URLSearchParams('view=chat')), 'chat');
  assert.equal(viewFrom(new URLSearchParams('view=untrusted')), 'today');
});

test('state matches the signed-in owner and source arrays before a page can be opened', async () => {
  const state = {preferences:{owner:'local-fixture', history:1, memory:1, consent:0},
    provider:{configured:false}, pages:[{sources:'["from-01"]'}], memories:[], messages:[], conversations:[], runs:[]};
  assert.deepEqual(await readState(Response.json(state), 'local-fixture'), state);
  await assert.rejects(readState(Response.json(state), 'other-fixture'), /AUTH_REQUIRED/);
  await assert.rejects(readState(Response.json({...state, messages:null})), /STORAGE_UNAVAILABLE/);
  await assert.rejects(readState(Response.json({...state, pages:[{sources:'{}'}]})), /STORAGE_UNAVAILABLE/);
  assert.throws(() => sourceIds('[1]'));
  await assert.rejects(readReply(Response.json({}, {status:401})), /AUTH_REQUIRED/);
  await assert.rejects(readReply(Response.json({}, {status:403})), /ACCESS_DENIED/);
  await assert.rejects(readReply(Response.json({error:'STORAGE_UNAVAILABLE'}, {status:503})), /STORAGE_UNAVAILABLE/);
});
