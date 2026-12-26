// 《风过枣林》 · 24 bars in D. The road owns the clock, including seeks and holds.
import { KEEPSAKES } from '../world.mjs';

const meters = 5322.36;
const duration = meters / 94;
const beat = duration / 96;
const rate = 24000;
export const bellMeters = [358.46, 1128.85, 1993.11, 3088.56, 3934.65, 4763.97];

// Bass plus open string voicings. Keep the fourth moving against sustained D and A.
const D = [38, 50, 57, 62, 66, 76], Bm = [35, 54, 57, 62, 66, 71];
const G = [31, 50, 55, 59, 66, 69], A = [33, 52, 57, 62, 64, 71];
const F = [30, 50, 57, 62, 64, 69], Em = [40, 52, 59, 62, 67, 71];
const changes = [D, Bm, G, A, F, G, Bm, A, G, A, Bm, A, Em, F, G, A, F, G, Bm, A, G, A, D, D];
const roadBars = changes.map((_,i) => i);
const filmBars = [0, 1, 2, 3, 16, 17, 22, 23];
export const filmDuration = filmBars.length * 4 * beat;

// Two bars per scene. Keep the opening pluck, high market phrase and resolving D chord.
export function filmScore(context, signal) {
  return compose(context, () => !signal.aborted, filmBars);
}

// Each phrase spans two bars. [entrance in beats, pitch, held beats, touch].
const tune = [
  [[.42,69,.44],[1,74,1.2],[2.42,76,.43],[3,78,1.14],[4.48,76,.42],[5,74,1.18]],
  [[.1,71,1.25],[1.49,74,.46],[2,76,.81],[3,74,1.15],[4.45,69,.37],[5,66,.44],[5.5,69,1.75]],
  [[0,74,.65],[.75,76,.24,.7],[1,78,1.24],[2.47,81,.48],[3,78,1.65],[5,76,.85],[6,74,1.22]],
  [[0,71,.43],[.51,74,.76],[1.48,76,.45],[2,78,1.26],[3.48,74,.54],[4,76,1.95],[6.49,69,.7,.64]],
  [[0,71,.8],[.97,74,.25,.7],[1.26,76,.65],[2,74,1.39],[4.46,69,.43],[5,71,.66],[5.88,74,1.53]],
  [[0,78,1.27],[1.49,81,.46],[2,78,.66],[2.74,76,.24,.7],[3,74,1.03],[4.48,76,1.4]],
  [[.88,64,.84],[1.88,69,.34],[2.26,71,1.38],[4,69,1.16],[5.49,66,.47],[6,64,.92]],
  [[0,62,1.18],[1.47,66,.43],[2,69,1.34],[3.44,71,.54],[4,74,1.21],[5.42,76,.48],[6,78,.83]],
  [[0,81,1.28],[1.47,78,.48],[2,76,.62],[2.75,78,.28,.76],[3,81,1.38],[4.47,83,.46],[5,81,1.24]],
  [[0,78,.43],[.49,76,.45],[1,74,.82],[2,71,1.38],[3.48,74,.46],[4,76,1.28],[5.48,78,.45],[6,76,1.44]],
  [[0,71,.78],[1,74,1.25],[2.47,76,.45],[3,78,1.15],[4.46,76,.48],[5,74,.69],[6.5,69,.48],[7.02,71,.47]],
  [[0,74,.82],[1,76,.44],[1.51,78,1.27],[3,69,.88],[4,74,2.8]]
];

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const wave = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(i * Math.PI / 4096));
const sin = turn => wave[(turn * 8192) & 8191];
const cap = x => Math.min(1, Math.max(0, x));

/** One stereo clip per visit. No scheduling loop or audio graph per note. */
async function compose(context, active, bars = roadBars) {
  const length = bars.length * 4 * beat;
  const sound = context.createBuffer(2, Math.ceil(rate * length), rate);
  const l = sound.getChannelData(0), r = sound.getChannelData(1);
  const breathe = () => globalThis.scheduler?.postTask?.(() => {}, { priority: 'background' })
    ?? new Promise(resolve => setTimeout(resolve, 0));
  let seed = 6319038;
  const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
  function mix(at, seconds, level, pan, voice) {
    const start = Math.round(at * rate);
    const end = Math.min(l.length - start, Math.round(seconds * rate));
    const left = level * Math.sqrt(1 - pan), right = level * Math.sqrt(1 + pan);
    for (let i = 0; i < end; ++i) {
      const v = voice(i / rate) * Math.min(1, (end - i) / 140);
      l[start + i] += left * v;
      r[start + i] += right * v;
    }
  }

  // Long, overlapping string and wind voices write in place to avoid a temporary
  // sample bank or a JS callback for every sample on the phone's UI thread.
  function pluck(b, midi, level, pan, length = 1.8) {
    const f = hz(midi) / rate;
    const start = Math.round(b * beat * rate);
    const frames = Math.min(l.length - start, Math.round(length * rate));
    const left = level * Math.sqrt(1 - pan), right = level * Math.sqrt(1 + pan);
    let ring = 1, edge = 1;
    const decay = Math.exp(-4.6 / (length * rate));
    for (let i = 0; i < frames; ++i) {
      ring *= decay;
      edge *= .99945;
      const p = f * i + .026 * (1 - edge);
      const v = Math.min(1, i * (260 / rate), (frames - i) / 140) * ring *
        (.64 * sin(p) + .28 * sin(p * 1.003) + .37 * ring * sin(2.001 * p)
        + (i < rate * .5 ? edge * (.33 * sin(3.012 * p) + .24 * sin(4.04 * p) + .068 * noise()) : 0));
      l[start + i] += left * v;
      r[start + i] += right * v;
    }
  }

  function flute(b, midi, beats, level) {
    const f = hz(midi);
    const hold = beats * beat;
    const start = Math.round(b * beat * rate);
    const frames = Math.round((hold + .16) * rate);
    const attack = Math.min(.105, hold * .42);
    const strength = level * (1 - .014 * Math.max(0, midi - 71));
    let air = 0, bentAir = 0, bend = 1;
    for (let i = 0; i < frames; ++i) {
      const t = i / rate;
      bend *= .9985;
      const p = f * t + .36 * bend + cap((t - .1) * 2.9) * .064 * sin(5.18 * t + .1 * t * t);
      air = .3 * air + .7 * noise();
      bentAir = .86 * bentAir + .14 * air;
      const breath = cap(t / attack) * cap((hold + .16 - t) / .22);
      const v = strength * breath * (.9 + .1 * sin(t * 1.34)) *
        (sin(p) + breath * (.18 * sin(2 * p) + .083 * sin(3 * p)) + .027 * sin(5 * p)
         + (air - bentAir) * (.053 + .22 * (1 - breath)));
      l[start + i] += .964 * v;
      r[start + i] += 1.034 * v;
    }
  }

  function strings(b, midi, level, pan, beats) {
    const f = hz(midi);
    const length = beats * beat;
    const start = Math.round(b * beat * rate);
    const frames = Math.round(length * rate);
    const left = level * Math.sqrt(1 - pan), right = level * Math.sqrt(1 + pan);
    for (let i = 0; i < frames; ++i) {
      const t = i / rate;
      const p = f * t + .061 * sin(t * 4.06);
      const bow = cap(t * 3) * cap((length - t) * 2.45);
      const v = bow * (.65 * sin(p) + .34 * sin(p * 1.004) + .18 * sin(2 * p) + .055 * sin(3 * p));
      l[start + i] += left * v;
      r[start + i] += right * v;
    }
  }

  function bell(m, midi, pan) {
    const f = hz(midi);
    let sustain = 1, strike = 1;
    mix(m / 94, 2.65, .116, pan, t => {
      sustain *= .999928;
      strike *= .99965;
      const p = f * t;
      return Math.min(t * 380, 1) * sustain * (.69 * sin(p) + .31 * sin(1.004 * p)
        + sustain * .36 * sin(2.008 * p) + strike * (.31 * sin(2.73 * p) + .12 * sin(4.54 * p)));
    });
  }

  function chirp(b, pan, f) {
    mix(b * beat, .216, .024, pan, t => {
      const p = t * (f + t * (5900 - t * 28000));
      return sin(t / .432) ** 2 * (sin(p) + .18 * sin(2 * p));
    });
  }

  function step(b, level, wood = false) {
    let body = 1, skin = 1, prev = 0;
    mix(b * beat, wood ? .125 : .36, level, wood ? .43 : 0, t => {
      const v = noise();
      const tap = v - prev;
      prev = v;
      skin *= .995;
      body *= wood ? .99845 : .99948;
      const p = wood ? 493.88 * t : 68 * t + 1.48 * (1 - body ** 3);
      return Math.min(t * 510, 1) * body *
        (sin(p) + .37 * sin(p * (wood ? 1.72 : 2.08)) + .23 * skin * tap);
    });
  }

  function brush(b, level) {
    let prev = 0, edge = 1;
    mix(b * beat, .135, level, -.46, t => {
      const n = noise(), grain = n - prev;
      prev = n;
      edge *= .99888;
      return Math.min(t * 81, 1) * edge * grain;
    });
  }

  const pulse = [.36,.45,.52,.6, .74,.8,.86,.86, .71,.86,.79,.34, .26,.4,.56,.73,
    .94,.98,1,.94, .8,.72,.49,.19];
  const up = [[.49,2],[1,3],[1.49,4],[2.51,3],[3,5],[3.52,4]];
  const down = [[.53,3],[1,4],[1.52,3],[2,2],[2.52,4],[3.53,3]];
  for (const [index, bar] of bars.entries()) {
    const b = index * 4;
    const c = changes[bar], v = pulse[bar];
    const fork = bar === 11, last = bar === 23;
    const width = fork ? 2.41 : last ? 3.72 : 4.62;
    strings(b, c[2], .046 + v * .02, -.45, width);
    strings(b + .06, c[3], .044, .61, width - .06);
    if (bar > 1) strings(b, c[4], .027 + .018 * v, -.18, width);
    pluck(b, c[0], .118 + v * .048, 0, last ? 2.45 : 1.72);
    pluck(b + .04, c[1], .091, -.27, 1.29);
    if (last) {
      for (let n = 2; n <= 5; ++n) pluck(b + .062 * n, c[n], .084, .12 * n, 2.23);
    } else {
      for (const [offset, n] of bar % 2 ? down : up) {
        if ((fork && offset > 1.6) || (v < .56 && offset % 1 && offset < 2)) continue;
        const accent = offset % 1 ? .074 : .089;
        pluck(b + offset + .015 * noise(), c[n], accent * (.58 + .46 * v + .08 * noise()),
          bar % 2 ? .39 : -.37, 1.25);
      }
    }
    if (!(bar % 2)) {
      for (const [offset, pitch, hold, touch = 1] of tune[bar / 2]) {
        if (bar === 0 || bar === 12) {
          pluck(b + offset, pitch, .17 * touch, .15, 1.18 + hold * .36);
        } else {
          flute(b + offset, pitch, hold, (.134 + v * .032) * touch);
          if ((bar === 16 || bar === 20) && hold > 1)
            pluck(b + offset + .055, pitch - 12, .096, -.54, 1.9);
        }
      }
    }
    // A loose grace note at each new turn, then a three-string answer by the market.
    if (bar === 2 || bar === 8 || bar === 20) pluck(b - .137, 69, .091, -.5, .49);
    if (bar === 16) pluck(b - .13, 78, .081, -.35, .52);
    if (bar === 21) {
      pluck(b + 2.7, 62, .097, -.32, .84);
      pluck(b + 2.87, 66, .084, -.06, .68);
      pluck(b + 3.05, 69, .073, .32, .69);
    }
    if (v >= .56) {
      pluck(b + 2.48, c[0] + 7, .083 * v, -.11, 1.19);
      step(b, .108 * v);
      step(b + 1.52, .061 * v);
      step(b + 3.04, .045 * v, true);
      if (v > .79) {
        step(b + 2.76, .081 * v);
        step(b + 1.05, .034 * v, true);
      }
      for (let i = 0; i < 4; ++i) brush(b + i + .51 + noise() * .023, v * (i % 2 ? .045 : .027));
    }
    // Give the map a frame to handle a second tap or a close during preparation.
    await breathe();
    if (!active()) return null;
  }
  const short = bars === filmBars;
  KEEPSAKES.forEach(({ pitch }, i) => bell(bellMeters[i] * (short ? 1/3 : 1), pitch, i % 2 ? .52 : -.49));
  chirp(short ? 8.44 : 36.44, -.61, 1740);
  chirp(short ? 8.83 : 36.83, .68, 2040);
  for (let i = 0; i < 6; ++i) brush((short ? 22.18 : 86.18) + .17 * i, .048 - .004 * i);

  // Unequal cross-room reflections. Let the last chord settle before the map freezes.
  const far = 4111, near = 1597, block = 16 * rate;
  let echoL = 0, echoR = 0;
  for (let begin = near; begin < l.length; begin += block) {
    await breathe();
    if (!active()) return null;
    const end = Math.min(begin + block, l.length);
    for (let i = begin; i < end; ++i) {
      echoL = .52 * echoL + .48 * (r[i - near] + (i >= far ? .69 * l[i - far] : 0));
      echoR = .56 * echoR + .44 * (l[i - near] + (i >= far ? .73 * r[i - far] : 0));
      const fade = Math.min(1, (l.length - i - 1) / (.46 * rate));
      l[i] = (l[i] + .204 * echoL) * fade;
      r[i] = (r[i] + .206 * echoR) * fade;
    }
  }
  return sound;
}

export function travelMusic() {
  let context, sound, current, fading, cancelResume;
  let revision = 0, enabled = false, disposed = false;
  const fade = .024;

  function detach(part) {
    part.source.onended = null;
    part.source.disconnect();
    part.gate.disconnect();
    if (current === part) current = null;
    if (fading === part) fading = null;
  }
  let chime;
  function stopChime() {
    if (!chime) return;
    chime.onended = null;
    chime.stop();
    chime.disconnect();
    chime = undefined;
  }
  function shutter(number) {
    if (!enabled || globalThis.document?.hidden || context.state !== 'running') return;
    stopChime();
    const base = hz([74, 81, 86][number - 1]);
    const note = context.createBuffer(1, rate * .6, rate);
    const data = note.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate, a = t * base;
      // Two short wooden clicks and the same open fifth as the travel score.
      const click = .087 * sin(1070*t) * Math.exp(-180*t) +
        (t < .037 ? 0 : .055 * sin(830*(t-.037)) * Math.exp(-185*(t-.037)));
      const bell = .106 * (sin(a) + .26*sin(a*1.5) + .17*sin(a*3.07));
      data[i] = click + bell * cap(160*t) * Math.exp(-8*t) * cap((.6-t)*14);
    }
    const cue = chime = context.createBufferSource();
    cue.buffer = note;
    cue.connect(context.destination);
    cue.onended = () => {cue.disconnect();chime = undefined;};
    cue.start(context.currentTime);
  }
  function silence() {
    stopChime();
    if (current) {
      current.source.stop();
      detach(current);
    }
    if (fading) detach(fading); // Already scheduled to stop.
  }
  function coast() {
    if (!current) return;
    if (fading) detach(fading);
    const now = context.currentTime;
    const gain = current.gate.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(cap((now - current.start) / fade), now);
    gain.linearRampToValueAtTime(0, now + fade);
    current.source.stop(now + fade);
    fading = current;
    current = null;
  }
  function visibility() {
    if (globalThis.document?.hidden) silence();
  }

  async function enable(on) {
    if (disposed) return false;
    cancelResume?.();
    cancelResume = undefined;
    const token = ++revision;
    const active = () => token === revision;
    if (!on) {
      enabled = false;
      stopChime();
      coast();
      if (!fading && context?.state === 'running') await context.suspend();
      return false;
    }
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) throw Error('当前浏览器不支持配乐，请换用新版浏览器。');
    let timer;
    try {
      if (!context || context.state === 'closed') {
        context = new Audio();
        context.onstatechange = () => {
          if (context.state !== 'running') silence();
          else if (!enabled && !cancelResume && !fading) void context.suspend();
        };
      }
      const limit = new Promise((resolve, reject) => {
        cancelResume = resolve;
        timer = setTimeout(() => reject(Error('音频启动超时')), 3500);
      });
      await Promise.race([context.resume(), limit]);
      if (!active()) return false;
      if (context.state !== 'running') throw Error('音频被中断');
      if (!sound) {
        const clip = await compose(context, active);
        if (!active()) return false;
        sound = clip;
      }
      if (context.state !== 'running') throw Error('音频被中断');
      enabled = true;
      return true;
    } catch (cause) {
      if (!active()) return false;
      enabled = false;
      silence();
      release();
      throw Error('配乐未开启，请允许本页播放声音后再试。', { cause });
    } finally {
      clearTimeout(timer);
      if (active()) cancelResume = undefined;
    }
  }

  function update(fraction, playing, place) {
    if (!enabled) return;
    if (!playing || !place || !Number.isFinite(fraction) || fraction < 0 || fraction >= 1 ||
        globalThis.document?.hidden || context.state !== 'running') {
      coast();
      return;
    }
    const now = context.currentTime, position = fraction * duration;
    if (current && Math.abs(now - current.zero - position) < .19) return;
    coast();
    const source = context.createBufferSource(), gate = context.createGain();
    source.buffer = sound;
    source.connect(gate);
    gate.connect(context.destination);
    gate.gain.setValueAtTime(0, now);
    gate.gain.linearRampToValueAtTime(1, now + fade);
    const part = { source, gate, start: now, zero: now - position };
    source.onended = () => {
      detach(part);
      if (!enabled && !cancelResume && !disposed && context.state === 'running') void context.suspend();
    };
    source.start(now, position);
    current = part;
  }

  function release() {
    if (!context) return;
    context.onstatechange = null;
    if (context.state !== 'closed') void context.close();
    context = null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    enabled = false;
    ++revision;
    cancelResume?.();
    cancelResume = undefined;
    globalThis.document?.removeEventListener('visibilitychange', visibility);
    silence();
    release();
    sound = null;
  }

  globalThis.document?.addEventListener('visibilitychange', visibility);
  return { enable, update, shutter, stopChime, dispose };
}
