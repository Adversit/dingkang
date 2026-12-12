import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { archiveLantern, buildLantern } from '../scripts/build-lantern.mjs';

const saveKey = 'dingkang.lantern.v1';
const noop = () => {};
const platforms = ['douyin', 'kuaishou'];
const sdkName = { douyin: 'tt', kuaishou: 'ks' };

// Execute the actual distribution in a fresh game-like JS VM. No DOM or
// network, simulated native canvas and controllable platform clock/events.
function run(files, platform, { stored = '', quota = false, sidebar = false, ads = true } = {}) {
  const labels = [], sounds = [], gradients = [], scales = [], callbacks = {};
  const frames = new Map(), close = new Set(), errors = new Set();
  const data = new Map([[saveKey, stored]]);
  let now = 0, frame = 0;
  const ctx = {
    save: noop, restore: noop, translate: noop, rotate: noop, clip: noop, rect: noop,
    beginPath: noop, closePath: noop, lineTo: noop, moveTo: noop, arc: noop, arcTo: noop,
    fill: noop, fillRect: noop, stroke: noop, bezierCurveTo: noop,
    scale: (x, y) => scales.push([x, y]),
    createLinearGradient: () => ({ addColorStop: (_, color) => gradients.push(color) }),
    fillText: text => labels.push(text),
  };
  const canvas = { getContext: type => { assert.equal(type, '2d'); return ctx; } };
  const viewport = { windowWidth: 390, windowHeight: 800, pixelRatio: 2, safeArea: { top: 30, bottom: 780 } };
  const video = {
    close, errors, requests: [], shows: 0, reject: false,
    onClose: fn => close.add(fn), offClose: fn => close.delete(fn),
    onError: fn => errors.add(fn), offError: fn => errors.delete(fn),
    show() {
      this.shows++;
      return this.reject ? Promise.reject(Error('no fill')) : Promise.resolve();
    },
  };
  let visits = 0;
  const sdk = {
    createCanvas: () => canvas,
    getSystemInfoSync: () => viewport,
    getMenuButtonBoundingClientRect: () => ({ bottom: 50 }),
    createInnerAudioContext: () => ({
      play() { sounds.push([this.src, this.loop]); },
      pause() { sounds.push('pause'); }, stop() { sounds.push('stop'); }, destroy: noop,
    }),
    setStorageSync(key, value) {
      if (quota) throw Error('quota exceeded');
      data.set(key, value);
    },
    getStorageSync: key => data.get(key),
    onShow: fn => { callbacks.show = fn; },
    onHide: fn => { callbacks.hide = fn; },
    onWindowResize: fn => { callbacks.resize = fn; },
    onTouchStart: fn => { callbacks.touch = fn; },
    checkScene(options) {
      assert.equal(options.scene, 'sidebar');
      options.success({ isExist: sidebar });
    },
    navigateToScene(options) {
      assert.equal(options.scene, 'sidebar');
      visits++;
      options.success();
    },
  };
  if (ads) sdk.createRewardedVideoAd = ({ adUnitId }) => { video.requests.push(adUnitId); return video; };
  runInNewContext(files.get('game.js'), {
    [sdkName[platform]]: sdk,
    Date: class extends Date { static now() { return now; } },
    requestAnimationFrame(fn) { frames.set(++frame, fn); return frame; },
    cancelAnimationFrame: id => frames.delete(id),
  });
  function tick(elapsed) {
    now += elapsed;
    const pending = [...frames.values()];
    frames.clear();
    for (const fn of pending) fn();
    assert.ok(frames.size <= 1, 'duplicate animation loop');
  }
  function tap(x, y) { callbacks.touch({ touches: [{ clientX: x, clientY: y + 50 }] }); }
  return {
    data, video, labels, sounds, canvas, gradients, viewport, callbacks, scales, tap, tick,
    get visits() { return visits; },
    saved: () => JSON.parse(data.get(saveKey)),
    win() {
      tap(195, 416);
      tick(500);
      assert.ok(labels.includes('灯塔亮了'));
    },
  };
}

for (const platform of platforms) {
  let regular, configured;
  const unit = 'fixture-' + platform;
  const normal = () => regular ??= buildLantern(platform);
  const withVideo = () => configured ??= buildLantern(platform, unit);

  test(platform + ' default build boots offline, contains only game files and omits advertising code', async () => {
    const files = await normal();
    const names = ['game.js', 'game.json', 'audio/harbor.mp3', 'audio/turn.mp3', 'audio/light.mp3', 'audio/win.mp3'];
    if (platform === 'douyin') names.push('project.config.json');
    assert.deepEqual([...files.keys()].sort(), names.sort());
    const archived = unzipSync(archiveLantern(files));
    assert.deepEqual(Object.keys(archived).sort(), names.sort());
    for (const [name, data] of files) assert.deepEqual(Buffer.from(archived[name]), Buffer.from(data));
    assert.equal(JSON.parse(files.get('game.json')).deviceOrientation, 'portrait');
    assert.doesNotMatch(files.get('game.js'), /createRewardedVideoAd|document\.|window\.|\/api\/hub|process\.env/);
    for (const name of names.filter(n => n.endsWith('.mp3'))) {
      assert.deepEqual(files.get(name), readFileSync(new URL('../public/assets/lantern/' + name.slice(6), import.meta.url)));
    }
    const game = run(files, platform);
    assert.deepEqual([game.canvas.width, game.canvas.height], [780, 1600]);
    assert.deepEqual(game.scales[0], [2, 2]);
    assert.ok(game.labels.includes('潮汐灯港'));
    assert.deepEqual(game.sounds, []);
    game.callbacks.touch({ touches: [{ clientX: 195, clientY: 466 }, { clientX: 250, clientY: 300 }] });
    assert.equal(game.data.get(saveKey), '');
    game.tap(260, 28);
    assert.deepEqual(game.sounds.at(-1), ['audio/harbor.mp3', true]);
    game.tick(1200);
    game.callbacks.hide();
    assert.equal(game.sounds.at(-1), 'pause');
    game.tick(18000);
    game.tap(195, 416);
    game.callbacks.show({});
    game.tick(400);
    game.win();
    assert.ok(!game.labels.some(label => label.includes('视频广告')));
    assert.deepEqual(game.video.requests, []);
    assert.deepEqual(game.sounds.at(-1), ['audio/win.mp3', false]);
    const saved = game.saved();
    assert.equal(saved.rounds[saved.active].ms, 1600);
    assert.equal(saved.rounds[saved.active].moves, 1);
    assert.equal(saved.best[saved.active], 3);
    game.tap(195, 384);
    assert.notEqual(game.saved().active, saved.active);
    assert.deepEqual([...game.data.keys()], [saveKey]);
    const next = run(files, platform, { stored: game.data.get(saveKey) });
    assert.ok(next.labels.some(label => label.includes('弯月')));
    next.viewport.windowWidth = 360;
    next.callbacks.resize();
    assert.equal(next.canvas.width, 720);
  });

  test(platform + ' broken save data is preserved, quota errors surface and play remains possible', async () => {
    const files = await normal();
    for (const stored of ['{broken', { unknown: true }]) {
      const game = run(files, platform, { stored });
      game.win();
      assert.ok(game.labels.some(label => label.includes('存档读取失败')));
      assert.equal(game.data.get(saveKey), stored);
    }
    const game = run(files, platform, { quota: true });
    game.win();
    assert.ok(game.labels.some(label => label.includes('本机存档不可用')));
    const offline = run(await withVideo(), platform, { quota: true });
    offline.win();
    assert.ok(!offline.labels.some(label => label.includes('视频广告')));
  });

  test(platform + ' video starts only on request, handles interrupted display and grants one complete viewing', async () => {
    const files = await withVideo();
    const unavailable = run(files, platform, { ads: false });
    unavailable.win();
    assert.ok(!unavailable.labels.some(s => s.includes('视频广告')));
    const game = run(files, platform);
    const { video, labels, tap, tick, callbacks } = game;
    game.win();
    assert.ok(labels.some(s => s.includes('视频广告') && s.includes('海色')));
    assert.deepEqual(video.requests, []);
    tap(195, 517);
    tap(195, 517);
    await setImmediate();
    assert.deepEqual(video.requests, [unit]);
    assert.equal(video.shows, 1);
    assert.equal(video.close.size, 1);
    callbacks.hide();
    callbacks.show({});
    labels.length = 0;
    tick(45000);
    tap(195, 384);
    assert.deepEqual(labels, [], 'native onShow must not unfreeze an open video');
    const close = [...video.close][0];
    close(platform === 'kuaishou' ? { count: 1 } : { isEnded: true });
    close({ isEnded: false });
    await setImmediate();
    tick(1100);
    const savedReward = game.saved();
    assert.equal(savedReward.rounds[savedReward.active].claimed, true);
    assert.equal(Object.values(savedReward.rounds).filter(r => r.coral).length, 1);
    assert.ok(labels.some(s => s.includes('已领取')));
    assert.equal(video.close.size + video.errors.size, 0);
    tap(195, 517);
    assert.equal(video.shows, 1);
    const resumed = run(files, platform, { stored: game.data.get(saveKey) });
    assert.ok(!resumed.labels.some(s => s.includes('视频广告')));
    resumed.tick(500);
    resumed.tap(195, 384);
    assert.equal(resumed.saved().rounds[resumed.saved().active].coral, true);
    game.gradients.length = 0;
    tap(195, 384);
    assert.ok(game.gradients.includes('#452b71'), 'reward is visible on next level');
    tick(950);
    callbacks.hide();
    const saved = game.saved();
    assert.equal(saved.rounds[saved.active].ms, 950);
    if (platform === 'douyin') assert.ok(game.scales.some(([x, y]) => x === 20 / 28 && y === -20 / 28));
  });

  test(platform + ' skip, missing payload, unavailable inventory and late callbacks never grant a reward', async () => {
    const game = run(await withVideo(), platform);
    const { video, tap, tick, labels } = game;
    game.win();
    let stale;
    for (const reason of ['skip', 'empty', 'no-fill', 'error']) {
      labels.length = 0;
      video.reject = reason === 'no-fill';
      tap(195, 517);
      const close = [...video.close][0];
      stale?.({ isEnded: true });
      if (reason === 'skip') close(platform === 'kuaishou' ? { count: 0, isEnded: true } : { isEnded: false });
      if (reason === 'empty') close();
      if (reason === 'error') [...video.errors][0]();
      stale = close;
      await setImmediate();
      tick(1100);
      const expected = ['skip', 'empty'].includes(reason) ? '未完整观看' : '广告暂不可用';
      assert.ok(labels.some(s => s.includes(expected)), reason);
      assert.ok(!Object.values(game.saved().rounds).some(r => r.coral || r.claimed));
      assert.equal(video.close.size + video.errors.size, 0);
    }
    assert.equal(video.shows, 4);
    game.gradients.length = 0;
    tap(195, 384);
    assert.ok(!game.gradients.includes('#452b71'));
    assert.ok(labels.some(s => s.includes('弯月')));
  });

  test(platform + ' app hidden at video close remains silent and unresponsive until foregrounded', async () => {
    const game = run(await withVideo(), platform);
    game.tap(260, 28);
    game.win();
    game.tap(195, 517);
    game.callbacks.hide();
    const old = game.saved().active;
    const silent = game.sounds.length;
    [...game.video.close][0]({ isEnded: true });
    await setImmediate();
    game.tick(30000);
    game.tap(195, 384);
    assert.equal(game.saved().active, old);
    assert.equal(game.sounds.length, silent);
    game.callbacks.show({});
    game.tick(1100);
    game.tap(195, 384);
    assert.notEqual(game.saved().active, old);
    assert.equal(game.saved().rounds[game.saved().active].coral, true);
    assert.deepEqual(game.sounds.at(-1), ['audio/harbor.mp3', true]);
  });
}

test('Douyin checks sidebar support and handles a return through the latest launch event', async () => {
  const files = await buildLantern('douyin');
  const absent = run(files, 'douyin');
  absent.tap(342, 30);
  assert.ok(!absent.labels.some(s => s.includes('去首页侧边栏')));
  const game = run(files, 'douyin', { sidebar: true });
  game.tap(342, 30);
  assert.ok(game.labels.some(s => s.includes('去首页侧边栏')));
  assert.equal(game.visits, 0);
  game.tap(195, 450);
  assert.equal(game.visits, 1);
  game.callbacks.hide();
  game.callbacks.show({ scene: '021036', launch_from: 'homepage', location: 'sidebar_card' });
  game.tick(1100);
  assert.ok(game.labels.some(s => s.includes('侧边栏回访')));
  assert.equal(game.saved().rounds[game.saved().active].coral, true);
});
