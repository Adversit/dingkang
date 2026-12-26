import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assemble, questionsFor, secondsLeft} from '../modules/wandeng-evening/app/night-note.ts';
import {feelings, manuscript, maxBody, readLetter} from '../modules/wandeng-evening/app/letter-paper.ts';

const page = (body) => ({body, date:'2026-12-26', mood:'有点累'});

test('only filled lines appear, in writing order, without suggested text', () => {
  assert.equal(assemble('', ['', '　 ', '']), '');
  assert.equal(assemble('', ['', '那件事', '']), '想放下：那件事');
  assert.equal(assemble('前文\n', ['晚风', '', ' 煮茶 🍵']), '前文\n\n\n想记住：晚风\n留给明天： 煮茶 🍵');
  assert.equal(assemble('前文', ['', '', '']), '前文');
});

test('switching writing modes does not duplicate text or change the markdown contract', async () => {
  const body = assemble('一段原文。', ['月色 🌕','<script>','给妈妈打电话']);
  const original = page(body);
  const file = new File([manuscript(original)], '晚灯.md');
  assert.deepEqual(await readLetter(file, '2026-12-27'), original);
  assert.equal(assemble(body, ['', '', '']), body);
});

test('the entire assembled draft counts towards the limit, including separators and emoji', () => {
  const lines = ['🌙', ' ', ''];
  const base = '雨'.repeat(maxBody - '想记住：🌙'.length - 2);
  assert.equal(assemble(base, lines).length, maxBody);
  assert.equal(assemble(base + '雨', lines).length, maxBody + 1);
});

test('tone follows only the selected mood, with short prompts for each optional line', () => {
  const questions = feelings.map(mood => questionsFor(mood));
  assert.equal(new Set(questions.map(q => q.join(''))).size, feelings.length);
  for (const row of [...questions,questionsFor('')]) {
    assert.equal(row.length, 3);
    assert.ok(row.every(text => text.length > 2 && text.length <= 15));
  }
  assert.deepEqual(questionsFor('以前的自填值'), questionsFor(''));
});

test('the rest clock rounds up, pauses and resumes from the exact remainder', () => {
  assert.equal(secondsLeft(60000), 60);
  assert.equal(secondsLeft(59950), 60);
  assert.equal(secondsLeft(60000 - 11234), 49);
  assert.equal(secondsLeft(60000 - 11234 - 48765), 1);
  assert.equal(secondsLeft(0), 0);
  assert.equal(secondsLeft(-50), 0);
});
