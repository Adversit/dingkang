import test from 'node:test';
import assert from 'node:assert/strict';
import {openingHour, crestHour, loopSeconds, panAngle, tideShot, crossedCue} from '../lib/hub/tide-timeline.ts';

test('a single day covers the original 432-frame capture with the apex at frame 63', () => {
  const hour = frame => (openingHour + frame * 24 / (24 * loopSeconds)) % 24;
  assert.equal(hour(0), 16.5);
  assert.equal(hour(432), openingHour);
  assert.equal(hour(63), crestHour);
  const opening = tideShot(openingHour, 0, 16 / 9);
  const apex = tideShot(crestHour, 0, 16 / 9);
  const landing = tideShot(0, 0, 16 / 9);
  assert.ok(opening.x < 0 && opening.y > 0 && opening.pitch > 0);
  assert.ok(Math.abs(apex.x) < 1e-8 && apex.y > 5 && apex.flight === 1);
  assert.ok(landing.x > 0 && landing.y < apex.y && landing.pitch < 0);
  const noon = tideShot(12, 0, 16 / 9);
  assert.ok(noon.y < -3 && noon.cameraHeight > apex.cameraHeight);
});

test('scrubbing reproduces every sample and midnight does not jump', () => {
  for (const aspect of [1.15, 16 / 9]) {
    for (const angle of [-65, 0, 65]) {
      const before = tideShot(24 - 1e-6, angle, aspect);
      const after = tideShot(0, angle, aspect);
      for (const key of Object.keys(before)) {
        if (key === 'phase') continue;
        assert.ok(Math.abs(before[key] - after[key]) < 1e-5, key);
      }
      const samples = Array.from({length: 432}, (_, i) => tideShot(i / 18, angle, aspect));
      for (let i = 431; i >= 0; i--) {
        assert.ok(Object.values(samples[i]).every(Number.isFinite));
        assert.deepEqual(tideShot(i / 18, angle, aspect), samples[i]);
      }
    }
  }
});

test('finger and mouse pan with the same bounded travel, independent of clock and zoom', () => {
  assert.equal(panAngle(0, 94, 376), 33);
  assert.equal(panAngle(0, 320, 1280), 33);
  assert.equal(panAngle(57, 80, 375), 65);
  assert.equal(panAngle(-13, -500, 375), -65);
  const left = tideShot(20, -65, 1.15);
  const right = tideShot(20, 65, 1.15);
  assert.ok(Math.abs(right.azimuth - left.azimuth - 130 * Math.PI / 180) < 1e-10);
  assert.deepEqual({...left, azimuth: right.azimuth}, right);
  assert.ok(left.distance > tideShot(20, -65, 16 / 9).distance);
});

test('each bell sounds once when crossing a boundary, including midnight and missed frames', () => {
  const cues = [];
  for (let i = 0; i < 432; i++) {
    const cue = crossedCue(i / 18, ((i + 1) / 18) % 24);
    if (cue) cues.push(cue);
  }
  assert.deepEqual(cues, [587.33, 440, 146.83, 329.63, 293.66, 220]);
  assert.equal(crossedCue(19.94, 20.07), 293.66);
  assert.equal(crossedCue(20, 20.01), undefined);
  assert.equal(crossedCue(0, 0), undefined);
});
