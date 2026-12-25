import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { link, mkdir, mkdtemp, readFile, readdir, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { archiveLantern, buildLantern, packageLantern } from '../scripts/build-lantern.mjs';

const saveKey = 'dingkang.lantern.v1';
const noop = () => {};
const platforms = ['douyin', 'kuaishou'];
const sdkName = { douyin: 'tt', kuaishou: 'ks' };

test('dual package preflight checks disk contents without creating or repairing files', async t => {
  const parent = dirname(fileURLToPath(import.meta.url));
  const workspace = await mkdtemp(join(parent, '.lantern-check-'));
  t.after(async () => {
    assert.equal(dirname(workspace), parent);
    await rm(workspace, { recursive: true });
  });
  const output = join(workspace, 'outputs', 'lantern');
  const check = () => packageLantern(workspace, { check: true });
  await assert.rejects(check(), /outputs/);
  assert.deepEqual(await readdir(workspace), []);
  const reports = await packageLantern(workspace);
  assert.deepEqual(await check(), reports);
  assert.deepEqual(reports.map(r => [r.platform, r.count, r.ads]), [['douyin', 7, false], ['kuaishou', 6, false]]);
  for (const report of reports) {
    const archive = await readFile(join(output, report.platform + '.zip'));
    assert.equal(report.sha256, createHash('sha256').update(archive).digest('hex'));
    const entries = Object.entries(unzipSync(archive));
    assert.equal(entries.length, report.count);
    for (const [name, data] of entries) {
      assert.deepEqual(await readFile(join(output, report.platform, name)), Buffer.from(data));
    }
  }

  const zip = join(output, 'kuaishou.zip');
  const original = await readFile(zip);
  const corrupt = Buffer.from(original);
  corrupt[100] ^= 1;
  await writeFile(zip, corrupt);
  await assert.rejects(check(), /kuaishou\.zip/);
  assert.deepEqual(await readFile(zip), corrupt);
  await writeFile(zip, original);
  const extra = join(output, 'douyin', 'audio', 'unexpected.txt');
  await writeFile(extra, 'fixture');
  await assert.rejects(check(), /unexpected\.txt/);
  await unlink(extra);
  const script = join(output, 'douyin', 'game.js');
  await writeFile(script, 'old build');
  await assert.rejects(check(), /game\.js/);
  const config = join(output, 'kuaishou', 'game.json');
  await writeFile(config, '{"edited":true}');
  await assert.rejects(packageLantern(workspace), /kuaishou.*game\.json/);
  assert.equal(await readFile(script, 'utf8'), 'old build', 'second project must be checked before writing the first');
  assert.equal(await readFile(config, 'utf8'), '{"edited":true}');

  await unlink(config);
  const outside = join(workspace, 'keep.txt');
  await writeFile(outside, 'keep');
  await unlink(zip);
  await link(outside, zip);
  await assert.rejects(packageLantern(workspace), /kuaishou\.zip/);
  assert.equal(await readFile(outside, 'utf8'), 'keep');

  const redirect = join(workspace, 'redirect');
  const project = join(redirect, 'outputs', 'lantern', 'douyin');
  const shared = join(workspace, 'media');
  await mkdir(project, { recursive: true });
  await mkdir(shared);
  await symlink(shared, join(project, 'audio'), 'junction');
  await assert.rejects(packageLantern(redirect), /audio/);
  assert.deepEqual(await readdir(shared), []);
});

// Execute the actual distribution in a fresh game-like JS VM. No DOM or
// network, simulated native canvas and controllable platform clock/events.
function run(files, platform, { stored = '', quota = false, sidebar = false, ads = true, beacon, share, audioApi } = {}) {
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
    close, errors, requests: [], shows: 0, failure: '',
    onClose: fn => close.add(fn), offClose: fn => close.delete(fn),
    onError: fn => errors.add(fn), offError: fn => errors.delete(fn),
    show() {
      this.shows++;
      if (this.failure === 'throw') throw Error('failed before display');
      return this.failure === 'no-fill' ? Promise.reject(Error('no fill')) : Promise.resolve();
    },
  };
  let visits = 0;
  const sdk = {
    getLaunchOptionsSync: () => ({ query: { beacon } }),
    shareAppMessage: share,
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
  if (audioApi) Object.assign(sdk, audioApi);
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

  test(platform + ' shares a chart only on tap; both cold and warm launch keep the main save intact', async () => {
    const requests=[];
    const game=run(await normal(),platform,{share:opts=>requests.push(opts)});
    game.tap(195,416);
    game.tick(500);
    assert.equal(requests.length,0);
    game.tap(266,509);
    assert.equal(requests.length,1);
    assert.equal(requests[0].query,'beacon=c01');
    requests[0].fail();
    await setImmediate();
    assert.ok(game.labels.some(label=>label.includes('分享不可用')));
    game.tap(266,509);
    assert.equal(requests.length,2);
    requests[1].success();
    await setImmediate();
    assert.ok(game.labels.includes('已调用平台分享'));
    const previous=game.data.get(saveKey);
    const friend=run(await normal(),platform,{stored:previous,beacon:'c01'});
    assert.ok(friend.labels.some(label=>label.includes('同题 · 01')));
    friend.tap(195,416);
    friend.tick(450);
    assert.ok(friend.labels.includes('同题挑战成功'));
    assert.ok(!friend.labels.includes('分享同题'),'device has no share API');
    assert.equal(friend.data.get(saveKey),previous);
    friend.callbacks.hide();
    friend.callbacks.show({query:{beacon:'c01'}});
    assert.ok(!friend.labels.includes('收到同题挑战'),'same launch event must not overwrite the completed challenge');
    friend.callbacks.hide();
    friend.callbacks.show({query:{beacon:'d20240229'}});
    assert.ok(friend.labels.includes('收到同题挑战'));
    friend.tap(195,363);
    assert.ok(friend.labels.some(label=>label.includes('同题 · 2024-02-29')));
    friend.tick(12000);
    assert.equal(friend.data.get(saveKey),previous);
    friend.tap(56,659);
    assert.ok(friend.labels.includes('灯塔亮了'));
  });

  test(platform + ' ships the two-whale round, chart-only sharing, launch transitions and no ad calls', async () => {
    const requests=[];
    const original=run(await normal(),platform);
    original.win();
    const stored=original.data.get(saveKey);
    const game=run(await normal(),platform,{stored,beacon:'w0000',share:args=>requests.push(args)});
    assert.ok(game.labels.some(label=>label.includes('跳潮双鲸 · w0000')));
    assert.equal(game.sounds.filter(Array.isArray).length,0);
    game.tap(260,28);
    game.tap(70,416);
    assert.ok(game.labels.some(label=>label.includes('双鲸已传光')));
    assert.ok(game.sounds.some(s=>s[0]==='audio/light.mp3'));
    assert.ok(game.sounds.some(s=>s[0]==='audio/turn.mp3'));
    game.tap(318,416);
    game.tick(450);
    assert.ok(game.labels.includes('双鲸送光到岸'));
    assert.equal(requests.length,0);
    game.tap(266,509);
    assert.equal(requests.length,1);
    assert.equal(requests[0].query,'beacon=w0000');
    requests[0].success();
    await setImmediate();
    game.tap(195,384);
    assert.ok(game.labels.some(label=>label.includes('跳潮双鲸 · w0001')));
    game.callbacks.hide();
    game.callbacks.show({query:{beacon:'w0000'}});
    assert.ok(!game.labels.includes('收到同题挑战'));
    game.callbacks.hide();
    game.callbacks.show({query:{beacon:'w9999'}});
    assert.ok(game.labels.includes('收到同题挑战'));
    game.tap(195,363);
    game.tick(11000);
    assert.ok(game.labels.some(label=>label.includes('跳潮双鲸 · w9999')));
    game.tap(56,659);
    assert.ok(game.labels.includes('灯塔亮了'));
    assert.equal(game.data.get(saveKey),stored);
    assert.deepEqual(game.video.requests,[]);
    assert.equal(game.video.shows,0);
    assert.equal(requests.length,1);
  });

  test(platform + ' shipped default bundle defers audio after mute across challenge, return and relaunch events', async () => {
    const bundle=archiveLantern(await normal());
    const files=new Map(Object.entries(unzipSync(bundle)));
    files.set('game.js',Buffer.from(files.get('game.js')).toString('utf8'));
    const stored=JSON.stringify({version:1,best:{},active:'01',music:true,rounds:{}});
    const p=run(files,platform,{stored,beacon:'w0000'});
    p.tap(260,28);
    p.tap(70,416);
    p.callbacks.hide();
    p.callbacks.show({query:{beacon:'w0000'}});
    p.tap(56,659);
    p.callbacks.hide();
    p.callbacks.show({});
    assert.equal(p.saved().music,true);
    assert.equal(p.sounds.filter(Array.isArray).length,0);
    p.tap(260,28);
    assert.deepEqual(p.sounds.at(-1),['audio/harbor.mp3',true]);
    p.callbacks.hide();
    p.callbacks.show({});
    p.callbacks.show({});
    assert.equal(p.sounds.filter(Array.isArray).length,2);
    assert.deepEqual(p.video.requests,[]);
    assert.equal(p.video.shows,0);
  });

  test(platform + ' a lost inner track cannot strand the app on hide or suppress the next authorized play', async () => {
    const tracks=[];
    const audioApi={createInnerAudioContext(){
      const track={
        onPlay(fn){this.onPlaying=fn;},onError(fn){this.fail=fn;},
        play(){this.playing=true;this.onPlaying();},
        pause(){if(this.revoked)throw Error('revoked track');this.playing=false;},
        stop(){this.pause();},destroy(){this.destroyed=true;this.playing=false;},
      };
      tracks.push(track);
      return track;
    }};
    const p=run(await normal(),platform,{audioApi});
    p.tap(260,28);
    assert.ok(tracks[0].playing);
    tracks[0].revoked=true;
    p.callbacks.hide();
    assert.ok(tracks[0].destroyed);
    p.tick(12000);
    assert.equal(p.saved().rounds['01'].ms,0);
    p.callbacks.show({});
    assert.equal(tracks.length,2);
    assert.ok(tracks[1].playing);
    tracks[1].fail();
    assert.ok(tracks[1].destroyed);
    p.tap(260,28);
    p.tap(260,28);
    assert.equal(tracks.length,3);
    assert.ok(tracks[2].playing);
    tracks[1].fail();
    assert.ok(!tracks[2].destroyed);
    assert.equal(tracks.length,3);
    p.win();
  });

  test(platform + ' unavailable audio is visible and cannot lock the puzzle', async () => {
    const game=run(await normal(),platform,{audioApi:{createInnerAudioContext(){throw Error('No sound');}}});
    game.tap(260,28);
    assert.ok(game.labels.some(label=>label.includes('音频不可用')));
    game.win();
    assert.equal(game.saved().best['01'],3);
    game.tap(195,384);
    assert.equal(game.saved().active,'02');
  });

  test(platform + ' touch preview starts the clock but persists only a confirmed move', async () => {
    const game = run(await normal(), platform);
    game.tick(12000);
    game.callbacks.hide();
    assert.equal(game.data.get(saveKey), '');
    game.callbacks.show({});
    game.tap(175, 30);
    game.tap(195, 416);
    assert.ok(game.labels.some(label => label.includes('试转后')));
    game.tick(650);
    game.callbacks.hide();
    const before = game.saved();
    assert.equal(before.rounds[before.active].moves, 0);
    assert.equal(before.rounds[before.active].ms, 650);
    assert.deepEqual(before.best, {});
    game.tick(18000);
    game.callbacks.show({});
    game.win();
    const after = game.saved();
    assert.equal(after.rounds[after.active].moves, 1);
    assert.equal(after.rounds[after.active].ms, 650);
    assert.equal(after.best[after.active], 3);
    assert.deepEqual(game.video.requests, []);
  });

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
    assert.doesNotMatch(files.get('game.js'), /https?:\/\/|dingkang\.vercel|qrcodegen|drawShareQr|扫码挑战/);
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
    for (const reason of ['skip', 'empty', 'malformed', 'throw', 'no-fill', 'error']) {
      labels.length = 0;
      video.failure = reason;
      tap(195, 517);
      const close = [...video.close][0];
      stale?.({ isEnded: true });
      if (reason === 'skip') close(platform === 'kuaishou' ? { count: 0, isEnded: true } : { isEnded: false });
      if (reason === 'empty') close();
      if (reason === 'malformed') close(platform === 'kuaishou' ? { count: 0.5, isEnded: true } : { isEnded: 'true' });
      if (reason === 'error') [...video.errors][0]();
      stale = close;
      await setImmediate();
      tick(1100);
      const expected = ['skip', 'empty', 'malformed'].includes(reason) ? '未完整观看' : '广告暂不可用';
      assert.ok(labels.some(s => s.includes(expected)), reason);
      assert.ok(!Object.values(game.saved().rounds).some(r => r.coral || r.claimed));
      assert.equal(video.close.size + video.errors.size, 0);
    }
    assert.equal(video.shows, 6);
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

test('Douyin decodes only the bundled notes on opt-in, varies pitch and stops on hide', async () => {
  const files=await buildLantern('douyin');
  const reads=[],nodes=[];
  const audioApi={
    getFileSystemManager:()=>({readFileSync(path){reads.push(path);return files.get(path);}}),
    getAudioContext:()=>({
      destination:{},decodeAudioData:async data=>data,
      createBufferSource(){
        return {playbackRate:{value:1},connect:noop,start(){nodes.push(this);},
          stop(){this.stopped=true;this.onended();},disconnect(){this.disconnected=true;}};
      },
    }),
  };
  const game=run(files,'douyin',{audioApi});
  assert.equal(reads.length,0);
  game.tap(260,28);
  await setImmediate();
  assert.deepEqual(reads,['audio/turn.mp3','audio/light.mp3']);
  game.win();
  game.tap(195,511);
  game.tick(320);
  assert.equal(nodes.length,2);
  assert.equal(nodes[0].buffer,files.get('audio/turn.mp3'));
  assert.equal(nodes[1].buffer,files.get('audio/light.mp3'));
  assert.deepEqual(nodes.map(node=>node.playbackRate.value),[1,9/8]);
  game.callbacks.hide();
  game.tick(12000);
  assert.ok(nodes.every(node=>node.stopped&&node.disconnected));
  assert.equal(nodes.length,2);
  game.callbacks.show({});
  game.tap(299,416);
  assert.equal(nodes.at(-1).playbackRate.value,5/4);
  const denied=run(files,'douyin',{audioApi:{...audioApi,getFileSystemManager:()=>({readFileSync(){throw Error('Unavailable');}})}});
  denied.tap(260,28);
  denied.win();
  denied.tap(195,511);
  assert.ok(denied.labels.some(label=>label.includes('原速节拍')));
  assert.deepEqual(denied.sounds.at(-1),['audio/turn.mp3',false]);
});

test('Kuaishou applies the note rate to its native inner tracks', async () => {
  const tones=[];
  const audioApi={
    createInnerAudioContext:()=>({
      playbackRate:1,pause:noop,stop:noop,destroy:noop,
      play(){tones.push([this.src,this.playbackRate]);},
    }),
  };
  const game=run(await buildLantern('kuaishou'),'kuaishou',{audioApi});
  game.tap(260,28);
  game.win();
  game.tap(195,511);
  game.tick(320);
  game.tick(320);
  assert.deepEqual(tones.slice(-3),[['audio/turn.mp3',1],['audio/light.mp3',9/8],['audio/turn.mp3',5/4]]);
});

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
