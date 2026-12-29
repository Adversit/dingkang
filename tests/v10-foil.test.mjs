import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calendarFile } from '../lib/hub/calendar-file.ts';
import { maxItems, packFiles } from '../components/WorkspaceFilesArchive.ts';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import {
  sampleCard, editIssue, cleanCard, eventForCalendar, buildTemplate, invitationDocument, assets,
  guestList, addressedCards, previewCard,
} from '../components/foil/contract.ts';

test('the suggested Saturday is in the next month, including the new year', () => {
  const draft = sampleCard(new Date('2026-12-31T15:59:59Z'));
  assert.equal(draft.when, '2027-01-16T19:30');
  assert.equal(editIssue(draft), undefined);
  assert.equal(sampleCard(new Date('2026-12-31T16:00:00Z')).when,'2027-02-20T19:30');
});

test('enforce the actual boundaries without cutting an emoji family or silently dropping a glyph', () => {
  const family = '👩‍👩‍👦‍👦', sample = sampleCard();
  assert.equal(editIssue({ ...sample, guest:'', host:'', note:family.repeat(48) }), undefined);
  for (const [key, limit] of Object.entries({ title:12, venue:24, guest:12, host:12, note:48 })) {
    assert.equal(editIssue({ ...sample, [key]:family.repeat(limit) }), undefined);
    assert.equal(editIssue({ ...sample, [key]:'字'.repeat(limit + 1) })?.field, key);
  }
  for (const field of ['title','when','venue','note']) {
    assert.equal(editIssue({ ...sample, [field]:'\t \n　' })?.field, field);
  }
  assert.equal(editIssue({ ...sample, title:'\u200b' })?.field, 'title');
  assert.equal(cleanCard({ ...sample,title:'  一起\t 读诗。 ' }).title,'一起 读诗。');
  assert.equal(cleanCard({ ...sample, note:'  见面\r\n 一起读诗。 ' }).note, '见面\n一起读诗。');
});

test('letters keep their line breaks and must fit entirely on the back', () => {
  const base = sampleCard();
  const note = '借一片树叶。\n\n寄给你。\n立秋';
  assert.equal(previewCard({...base,note}).note,note);
  assert.equal(editIssue({...base,note}), undefined);
  assert.equal(editIssue({...base,note:'一\n二\n三\n四\n五'})?.field, 'note');
  assert.equal(editIssue({...base,note:'铜'.repeat(27)+'\n玉\n石'})?.field, 'note');
  assert.equal(editIssue({...base,note:'铜'.repeat(27)+'\n玉'}), undefined);
});

test('accept a real leap day, reject malformed wall times and impossible dates', () => {
  for (const when of ['2028-02-29T00:01','2027-12-31T23:59']) {
    assert.equal(editIssue({ ...sampleCard(), when }), undefined);
  }
  for (const when of ['2027-02-29T19:30','2029-04-31T12:30','2027-05-01T24:00','2027-09-17T13:05Z','2027-03-01T1:00','']) {
    assert.equal(editIssue({ ...sampleCard(), when })?.field,'when');
  }
});

test('calendar carries the Beijing start, title and venue, never a private greeting', () => {
  const card = { ...sampleCard(), when:'2027-01-01T00:30', title:'小展', venue:'竹,纸;二层', guest:'仅访客', note:'隐私内容', host:'署名' };
  const file = calendarFile([eventForCalendar(card)], 'sample-id', new Date('2026-12-29T20:02:00Z'));
  assert.ok(file.includes('DTSTART:20261231T163000Z\r\n'));
  assert.ok(file.includes('SUMMARY:小展 · 竹\\,纸\\;二层\r\n'));
  assert.doesNotMatch(file,/仅访客|隐私内容|署名|ATTENDEE|DTEND/);
});

const template = async () => buildTemplate(await Promise.all(assets.map(name =>
  readFile(new URL('../public/assets/foil/' + name,import.meta.url),'utf8'))));

test('only a clean final card and calendar travel in a non-executable block; special text round trips', async () => {
  const pattern = /<script type="application\/json" id="invitation">(.*?)<\/script>/;
  const card = { ...sampleCard(), guest:'王 & 林', note:'</script><img src=x onerror=alert(1)>$&$1' };
  const calendar = calendarFile([eventForCalendar(card)],'guest-1');
  const source = await template();
  assert.equal(invitationDocument(source).match(pattern)?.[1], 'null');
  const file = invitationDocument(source, { card, calendar });
  assert.deepEqual(JSON.parse(file.match(pattern)[1]), { card, calendar });
  assert.doesNotMatch(file,/<img src=x|<script [^>]*src=|<link [^>]*href="https?:|url\(https?:|<\/script><img/i);
  assert.match(file,/default-src 'none'/);
});

test('a mismatched template fails before offering a download', async () => {
  assert.throws(() => buildTemplate(['<!doctype html>', '', '']));
  assert.throws(() => invitationDocument('<html></html>', { card: sampleCard(), calendar:'' }));
  const source = await template();
  assert.throws(() => invitationDocument(source,{card:{...sampleCard(), title:'  '},calendar:'invalid'}));
});

test('a preview marks overflow, preserving the input for editing', () => {
  const draft = {...sampleCard(), title: '春'.repeat(13), when:'2026-02-29T00:00'};
  assert.equal(previewCard(draft).title,'春'.repeat(11)+'…');
  assert.equal(previewCard(draft).when,'');
  assert.equal(draft.title,'春'.repeat(13));
  assert.equal(editIssue(draft).field,'title');
});

test('accept a single column of names, preserve repeat recipients and reject overflow', () => {
  assert.match(guestList('  \r\n　', maxItems).error, /称呼/);
  assert.match(guestList('甲\n乙\t额外字段', maxItems).error, /第 2 行/);
  assert.match(guestList('甲\n\n'+'叔'.repeat(13), maxItems).error, /第 3 行/);
  assert.equal(guestList('甲\n'.repeat(maxItems), maxItems).guests.length, maxItems);
  assert.match(guestList('甲\n'.repeat(maxItems + 1), maxItems).error, /50/);
  assert.deepEqual(guestList('  春雨　\r\n春风\r春雨\n ', maxItems).guests, ['春雨','春风','春雨']);
});

test('deliver individual members of a batch without a directory, old name or another guest', async () => {
  const draft = {...sampleCard(), guest:'先前样张称呼'};
  const guests = ['芒种','CON','../清明','芒种','秋*分', '星\u202e光','</script>'];
  const calendar = calendarFile([eventForCalendar(draft)],'public-event');
  const items = addressedCards(await template(), {card:draft,calendar}, guests);
  const bytes = await packFiles(items, async item => item.blob, new AbortController().signal);
  const entries = Object.entries(unzipSync(bytes));
  assert.equal(entries.length,guests.length);
  for (const [i,[name,bytes]] of entries.entries()) {
    assert.ok(name.endsWith('.html'));
    assert.doesNotMatch(name, /[\\/:*?"<>|\p{Bidi_Control}]/u);
    assert.ok(name.startsWith(String(i+1).padStart(2,'0')+'-'));
    const file = new TextDecoder().decode(bytes);
    assert.ok(!file.includes(draft.guest));
    const [json] = [...file.matchAll(/<script type="application\/json" id="invitation">(.*?)<\/script>/g)];
    assert.deepEqual(JSON.parse(json[1]),{card:{...draft,guest:guests[i]},calendar});
  }
});
