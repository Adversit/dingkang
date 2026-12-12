// Four original chamber miniatures. Each phrase is eight eighth notes in MIDI,
// with rests left for footsteps, the shore and gameplay sounds.
const scores = {
  village: {
    bpm: 90, wave: 'triangle',
    roots: [50, 47, 43, 45, 50, 42, 43, 45],
    phrases: [
      [69, 0, 74, 76, 78, 0, 76, 0], [74, 0, 69, 0, 71, 69, 66, 0],
      [67, 0, 71, 74, 79, 0, 78, 76], [76, 0, 73, 0, 69, 0, 0, 0],
      [66, 69, 74, 0, 78, 0, 81, 0], [78, 76, 74, 0, 69, 0, 66, 0],
      [67, 69, 71, 0, 74, 0, 76, 78], [76, 73, 69, 0, 74, 0, 0, 0],
    ],
  },
  harbor: {
    bpm: 64, wave: 'sine',
    roots: [48, 43, 45, 41, 48, 40, 41, 43],
    phrases: [
      [76, 0, 0, 79, 83, 0, 81, 0], [79, 0, 74, 0, 0, 0, 71, 0],
      [72, 0, 76, 0, 81, 0, 83, 0], [84, 0, 0, 81, 77, 0, 0, 0],
      [79, 0, 76, 0, 72, 0, 76, 0], [71, 0, 0, 74, 76, 0, 0, 0],
      [69, 0, 72, 0, 77, 0, 76, 0], [74, 0, 0, 71, 72, 0, 0, 0],
    ],
  },
  moon: {
    bpm: 58, wave: 'triangle',
    roots: [45, 40, 43, 38, 41, 43, 40, 45],
    phrases: [
      [69, 0, 0, 72, 76, 0, 0, 0], [74, 0, 72, 0, 69, 0, 67, 64],
      [67, 0, 0, 0, 74, 0, 72, 0], [69, 0, 62, 0, 0, 0, 0, 0],
      [65, 0, 69, 72, 76, 0, 0, 0], [79, 0, 76, 0, 74, 0, 67, 0],
      [64, 0, 67, 69, 71, 0, 72, 0], [69, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  campus: {
    bpm: 80, wave: 'sine',
    roots: [48, 45, 41, 43, 40, 45, 41, 43],
    phrases: [
      [72, 0, 76, 79, 0, 76, 0, 72], [69, 0, 72, 0, 76, 0, 0, 0],
      [65, 0, 69, 0, 72, 0, 76, 77], [74, 0, 0, 71, 67, 0, 0, 0],
      [67, 0, 71, 0, 76, 0, 79, 0], [81, 0, 0, 79, 76, 0, 72, 0],
      [77, 0, 76, 0, 72, 0, 69, 0], [71, 0, 74, 0, 72, 0, 0, 0],
    ],
  },
};

export function createScore(name) {
  const score = scores[name];
  const step = 30 / score.bpm;
  let ctx, nextTime = 0, index = 0, timer, enabled = false, paused = false;
  function breeze() {
    const sea = name === 'harbor';
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let sample = 0;
    for (let i = 0; i < data.length; i++) {
      sample = (sample + Math.random() * 0.04 - 0.02) / 1.02;
      data[i] = sample;
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = sea ? 0.22 : 0.11;
    source.connect(gain).connect(ctx.destination);
    const wind = ctx.createOscillator(), depth = ctx.createGain();
    wind.frequency.value = sea ? 0.13 : 0.06;
    depth.gain.value = gain.gain.value * 0.68;
    wind.connect(depth).connect(gain.gain);
    wind.start();
    source.start();
  }

  function note(pitch, start, duration, level, wave = 'sine') {
    const voice = ctx.createOscillator(), envelope = ctx.createGain();
    voice.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    voice.type = wave;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + 0.022);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    voice.connect(envelope).connect(ctx.destination);
    voice.start(start);
    voice.stop(start + duration);
  }
  function schedule() {
    // The audio clock stops while paused. A slow frame must not play missed
    // notes as a burst when the browser regains focus.
    nextTime = Math.max(ctx.currentTime, nextTime);
    while (nextTime < ctx.currentTime + 0.32) {
      const beat = index % 8, bar = Math.floor(index / 8) % score.phrases.length;
      const melody = score.phrases[bar][beat], root = score.roots[bar];
      if (beat === 0 || beat === 4) note(root, nextTime, step * 5, 0.065);
      if (beat % 2 === 0) note(root + [12, 19, 24, 19][beat / 2], nextTime, step * 3, 0.026);
      if (melody) {
        note(melody, nextTime, step * 3, 0.045, score.wave);
        note(melody + 12, nextTime + step * 0.66, step * 2, 0.008);
      }
      nextTime += step;
      index++;
    }
  }
  async function sync() {
    clearInterval(timer);
    if (!ctx) return;
    if (!enabled || paused || document.hidden) {
      await ctx.suspend();
      return;
    }
    await ctx.resume();
    if (!enabled || paused || document.hidden) return;
    clearInterval(timer);
    schedule();
    timer = setInterval(schedule, 150);
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {
    clearInterval(timer);
    if (ctx) void ctx.suspend();
  });
  window.addEventListener('pageshow', sync);
  return {
    get enabled() { return enabled; },
    async setEnabled(value) {
      if (value && !ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw Error('当前浏览器不支持声音。');
        ctx = new Audio();
        if (name === 'harbor' || name === 'campus') breeze();
      }
      enabled = value;
      try { await sync(); }
      catch (error) { enabled = false; throw error; }
    },
    pause(value) {
      if (paused === value) return;
      paused = value;
      void sync();
    },
    chime(pitches) {
      if (!enabled || paused || document.hidden || ctx.state !== 'running') return;
      pitches.forEach((pitch, i) => note(pitch, ctx.currentTime + i * 0.105, 0.68, 0.082));
    },
  };
}
