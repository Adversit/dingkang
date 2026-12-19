import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPath, cueSheet, initialProject, line, maxProjectBytes, paths, readProject } from '../lib/hub/tide-project.ts';
import { crestHour, loopSeconds, markTime, marks, openingHour, position, sampleProject, schedule, timeLabel, titleWindow } from '../lib/hub/tide-timeline.ts';

test('all six timed marks use the original clock and return smoothly to the first camera', () => {
  const show = structuredClone(initialProject);
  assert.equal(show.duration, loopSeconds);
  assert.equal(marks[0].hour, openingHour);
  assert.equal(marks[2].hour, crestHour);
  assert.equal(show.shots.length, marks.length);
  assert.deepEqual(marks.map(m => timeLabel(m.hour)), ['16:30','18:00','20:00','00:00','06:00','12:00']);
  const angles = [60, -55, 10, -20, 40, -10];
  show.shots.forEach((s,i) => { s.pan = angles[i]; s.light = 60 + 15*i; });
  for (const duration of [12,18,30]) {
    show.duration = duration;
    const {rows} = schedule(show);
    assert.equal(rows[0].from, 0);
    assert.equal(rows.at(-1).to, duration);
    for (let i = 0; i < marks.length; i++) {
      const {hour} = marks[i];
      const step = sampleProject(show, hour%24);
      assert.equal(step.index, i);
      assert.equal(step.pan, angles[i]);
      assert.equal(step.light, 60+15*i);
      assert.equal(step.opacity, 1);
      assert.equal(step.elapsed, markTime(i,duration));
      assert.equal(rows[i].from, position(hour%24)*duration);
      const middle = (hour + (marks[i+1]?.hour ?? openingHour + 24))/2 % 24;
      assert.equal(sampleProject(show, middle).pan, (angles[i]+angles[(i+1)%6])/2);
      const justBefore = sampleProject(show, (hour - .00001) % 24);
      assert.ok(Math.abs(justBefore.pan - step.pan) < .000001);
      assert.ok(Math.abs(justBefore.light - step.light) < .000001);
    }
  }
});

test('a camera path moves all six marks without touching light levels or notes', () => {
  const show = structuredClone(initialProject);
  show.shots[2] = {pan:42,light:88,note:'星鲸登场'};
  for (const key of Object.keys(paths)) {
    const shots = applyPath(show.shots,key);
    assert.deepEqual(shots.map(s=>s.pan),paths[key]);
    assert.deepEqual(shots[2],{pan:paths[key][2],light:88,note:'星鲸登场'});
    assert.deepEqual(readProject(JSON.stringify({...show,shots})).shots,shots);
    assert.equal(show.shots[2].pan,42);
  }
});
test('chapter-locked title opens exactly on its crest or sunrise and disappears by the next mark', () => {
  for (const [reveal,index] of [['crest',2],['dawn',4]]) {
    const show = {...initialProject,reveal};
    const {from,to,fade} = titleWindow(show);
    assert.equal(from + fade, markTime(index,show.duration));
    assert.equal(to, markTime(index+1,show.duration));
    assert.equal(sampleProject(show, openingHour).opacity, 0);
    assert.ok(sampleProject(show, marks[index].hour % 24).opacity > .99999);
    assert.equal(sampleProject(show, marks[index+1].hour % 24).opacity, 0);
    const half = sampleProject(show, (openingHour + 24 * (from + fade/2) / show.duration) % 24);
    assert.ok(Math.abs(half.opacity - .5) < .00001);
  }
});
test('files round-trip rich text, with strict limits, no hidden metadata or invalid camera values', () => {
  const original = structuredClone(initialProject);
  original.title = '鲸🐋'.repeat(9);
  original.shots[3] = {note:'给台口留三秒',pan:65,light:140};
  assert.deepEqual(readProject(JSON.stringify(original)), original);
  for (const patch of [{title:original.title + 'a'}, {title:'\ud800'}, {version:2}, {duration:17}, {grade:'url()'},
    {format:'other'}, {title:'\u202dwrong'}, {reveal:'unknown'}, {subtitle:'a'.repeat(37)}, {shots:original.shots.slice(1)}, {owner:'bad'}]) {
    assert.throws(() => readProject(JSON.stringify({...original,...patch})));
  }
  for (const patch of [{light:59},{light:141},{pan:-66},{pan:1.1},{note:'x'.repeat(49)},{id:'extra'}]) {
    const bad = structuredClone(original);
    Object.assign(bad.shots[5],patch);
    assert.throws(() => readProject(JSON.stringify(bad)));
  }
  assert.throws(() => readProject(' '.repeat(maxProjectBytes) + '{}'), /16 KB/);
  for (const text of ['','[', 'false','null']) assert.throws(() => readProject(text));
  assert.equal(line('A\n\u202b星🐋后',3), 'A星🐋');
  assert.equal(line('a'.repeat(48),48).length,48);
});
test('cue sheet is printable, script-free and keeps user notes as text', () => {
  const show = structuredClone(initialProject);
  show.reveal = 'crest';
  show.title = '<script>1</script>';
  show.subtitle = '</p><img src=x>';
  show.shots[2] = {pan:28, light:85, note:'<img onerror=1> & 收光'};
  const html = cueSheet(show,schedule(show));
  assert.ok(html.includes('2.025s – 5.625s'));
  assert.ok(html.includes('2.625s'));
  assert.ok(html.includes('&lt;img onerror=1&gt; &amp; 收光'));
  assert.ok(html.includes('+28°</td><td>85%'));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes('@media print'));
  assert.doesNotMatch(html, /<script|<img|<iframe|src=("|')https?:/i);
  assert.equal((html.match(/<tr>/g)||[]).length, 7);
  show.title = show.subtitle = '';
  assert.ok(cueSheet(show, schedule(show)).includes('纯画面'));
});
