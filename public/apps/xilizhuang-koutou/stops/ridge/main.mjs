import { start, step, tick, goal, nearStone, current, cueLead } from './trail.mjs';
import { scenery } from './art.mjs';

const template = `
<style>
.xt-ridge{position:absolute;inset:0;overflow:hidden;isolation:isolate;color:#fff8e3;background:#17273a;user-select:none;-webkit-user-select:none;touch-action:none;font:600 16px/1.4 system-ui,sans-serif;container-type:size}
.xt-ridge canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.xt-ridge [hidden]{display:none!important}
.xt-ridge button,.xt-ridge .status,.xt-ridge .hint{background:#102035d9;border:1px solid #ffe6a773;box-shadow:0 3px 0 #10203388;color:inherit;border-radius:14px;font:inherit;padding:0 14px;min-height:44px;touch-action:none;cursor:pointer}
.xt-ridge button:focus-visible{outline:3px solid #fff4ab;outline-offset:2px}
.xt-ridge .bar,.xt-ridge .pad{position:absolute;left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));display:flex;gap:8px;align-items:center}
.xt-ridge .bar{top:max(14px,env(safe-area-inset-top))}
.xt-ridge .status{display:flex;align-items:center;gap:14px;cursor:default;font-variant-numeric:tabular-nums}
.xt-ridge .hearts{font:22px/1 Arial,sans-serif;color:#ff835d;letter-spacing:2px}
.xt-ridge .points{color:#ffe79a}
.xt-ridge .sound,.xt-ridge .pause{width:46px;padding:0;font-size:22px}
.xt-ridge .sound{margin-left:auto}
.xt-ridge .sound[aria-pressed=false]{text-decoration:line-through}
.xt-ridge .hint{position:absolute;left:50%;transform:translateX(-50%);text-align:center;top:max(14px,env(safe-area-inset-top));min-height:0;padding:10px 18px;cursor:default;white-space:nowrap}
.xt-ridge .pad{bottom:max(24px,env(safe-area-inset-bottom));gap:12px}
.xt-ridge .pad button{border-radius:50%;width:clamp(58px,8vw,80px);aspect-ratio:1;font-size:24px;padding:0;border:2px solid #fff5c38f;background:#142036bc;box-shadow:inset 0 -5px 0 #0003,0 4px 0 #07122c77}
.xt-ridge .pad [data-key=attack]{margin-left:auto;background:#aa3723ed}
.xt-ridge .pad [data-key=jump],.xt-ridge .primary{background:#ffd165;color:#292137}
.xt-ridge button:active,.xt-ridge button.held{transform:translateY(3px);background:#fff4bc;color:#35212a}
.xt-ridge .keys{position:absolute;bottom:36px;left:50%;transform:translateX(-50%);text-shadow:0 2px 3px #10152e;white-space:nowrap}
.xt-ridge .veil{position:absolute;inset:0;display:grid;place-items:center;background:#111d3380}
.xt-ridge .panel{padding:24px;text-align:center;border:2px solid #ffc868;background:#142236f5;border-radius:20px;box-shadow:0 10px 0 #11172b91;touch-action:pan-y}
.xt-ridge .panel strong{font-size:26px;color:#ffdf80}
.xt-ridge .panel p{margin:10px 0 20px}
.xt-ridge .panel button{margin:3px}
.xt-ridge .panel{max-width:min(94%,400px);max-height:95%;overflow:auto;box-sizing:border-box}
.xt-ridge .settings{margin-bottom:12px}
.xt-ridge .settings button[aria-pressed=true]{border-color:#8ffad5;color:#8ffad5}
.xt-ridge.river .pad{justify-content:center;gap:16px}
.xt-ridge.river .pad [data-key=left],.xt-ridge.river .pad [data-key=right]{display:none}
.xt-ridge.river .pad button{width:min(36cqw,146px);height:64px;aspect-ratio:auto;margin:0;border-radius:24px}
.xt-ridge.river .pad button.cue{outline:3px solid #fff;outline-offset:3px}
.xt-ridge.river .keys{bottom:108px}
.xt-ridge.river .hint{background:#101835ed}
.xt-ridge .panel p{white-space:pre-line}
@container (max-width:870px){
 .xt-ridge .hint{top:calc(max(14px,env(safe-area-inset-top)) + 54px);padding:7px 12px}
 .xt-ridge .keys{display:none}
}
@container (max-width:520px){
 .xt-ridge .bar,.xt-ridge .pad{left:10px;right:10px;gap:6px}
 .xt-ridge .bar button,.xt-ridge .status{padding:0 8px}
 .xt-ridge .status{gap:6px}
 .xt-ridge .hearts{font-size:18px;letter-spacing:0}
 .xt-ridge .pad{bottom:max(42px,env(safe-area-inset-bottom));gap:9px}
 .xt-ridge .pad button{width:18cqw}
 .xt-ridge .panel{padding:18px 8px}
}
@container (max-height:490px){
 .xt-ridge .bar{top:5px}
 .xt-ridge .hint{top:55px;font-size:14px;padding:4px 10px}
 .xt-ridge .pad{bottom:8px}
 .xt-ridge .pad button{width:54px}
 .xt-ridge .keys{display:none}
 .xt-ridge.river .pad button{height:46px}
 .xt-ridge .panel{padding:10px}
 .xt-ridge .panel p,.xt-ridge .settings{margin:5px 0}
}
</style>
<canvas aria-label="山径闯关"></canvas>
<div class="bar">
<button class="back" aria-label="返回地图">‹ 地图</button>
<div class="status"><span class="hearts"></span><span class="points"></span></div>
<button class="sound" aria-label="音乐和音效" aria-pressed="false">♫</button>
<button class="pause" aria-label="暂停">Ⅱ</button>
</div>
<div class="hint" role="status"></div>
<div class="keys">← → 移动　空格 二段跳　J 挥杖　P 暂停</div>
<div class="pad">
<button data-key="left" aria-label="向左">◀</button>
<button data-key="right" aria-label="向右">▶</button>
<button data-key="attack" aria-label="挥杖">击</button>
<button data-key="jump" aria-label="跳跃">跳</button>
</div>
<div class="veil" hidden>
<div class="panel" role="dialog" aria-labelledby="ridge-title" aria-modal="true">
<strong id="ridge-title"></strong><p></p>
<div class="settings"><button class="assist" aria-pressed="false">单手辅助</button><button class="music" aria-pressed="true">配乐</button></div>
<button class="switch"></button><button class="home" hidden>回山路</button>
<button class="resume primary">继续</button><button class="retry">重开</button><button class="leave">回地图</button>
</div></div>`;

const melody = [
  293, 440, 587, 0, 659, 587, 440, 392, 330, 0, 392, 440, 293, 0, 220, 0, 293, 330, 440, 587, 784, 0, 659,
  587, 440, 392, 330, 220, 293, 0, 0, 0,
];
const riverSong = [
  392, 494, 587, 0, 740, 659, 587, 494, 440, 0, 330, 392, 494, 0, 294, 0, 392, 587, 784, 740, 659, 0, 587,
  494, 440, 392, 330, 294, 392, 0, 0, 0,
];
const titles = { ridge: '山径闯关', river: '月下行舟', rapid: '急流追灯' };
const notes = {
  duck: 196,
  light: 784,
  jump: 520,
  swing: 145,
  hit: 96,
  defeat: 740,
  ring: 880,
  open: 1175,
  hurt: 75,
  wrong: 157,
  win: 1320,
};

function play(audio, frequency, length, volume, end = frequency) {
  const tone = audio.createOscillator(),
    amp = audio.createGain(),
    now = audio.currentTime;
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(frequency, now);
  tone.frequency.exponentialRampToValueAtTime(end, now + length);
  amp.gain.setValueAtTime(0, now);
  amp.gain.linearRampToValueAtTime(volume, now + 0.009);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + length);
  tone.connect(amp).connect(audio.destination);
  tone.start();
  tone.stop(now + length);
}

// A rapid mute or exit can close a context before its resume promise settles.
async function setPlayback(context, playing) {
  try {
    if (playing) await context.resume();
    else await context.suspend();
  } catch (error) {
    if (context.state !== 'closed') throw error;
  }
}

function instruction(s, assist, b, cue) {
  const x = s.hero.x;
  if (s.mode !== 'ridge') {
    if (!b) return '前方到岸 · ' + s.buoys.filter((b) => b.result === 'lit').length + ' 盏灯';
    const action = b.high ? '跳过尖石' : '伏身穿洞';
    return (cue ? '现在' : '准备') + action + '　连灯 ' + s.chain;
  }
  if (assist && x < 258) return '点方向行走，再点停步，自动挥杖';
  if (x < 258) return '向右走，按住「击」挥杖打怪';
  if (x < 642) return '连按两次「跳」跃过溪涧';
  if (s.solved < 3) {
    if (s.mistake) return '顺序有误，再试一次';
    return '靠近石磬按「敲」　' + ['二 → 一 → 三', '✓ → 一 → 三', '✓ → ✓ → 三'][s.solved];
  }
  if (x < 1000) return '山门已开，继续向右';
  if (x < 1330) return '二段跳过溪，空中也能挥杖';
  if (!s.foes[3].hp) return '守关兽已退，走进山亭';
  if (s.foes[3].charge > 0.52) return '跳起躲开冲撞！';
  return '击退守关兽，留意地面红线';
}

const bindings = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyJ: 'attack',
  KeyX: 'attack',
};

export function openStop(root, { reduced, exit, finish }) {
  const view = document.createElement('div');
  view.className = 'xt-ridge';
  view.innerHTML = template;
  root.append(view);
  const find = (selector) => view.querySelector(selector);
  const events = new AbortController();
  const on = (el, name, callback) => el.addEventListener(name, callback, { signal: events.signal });
  on(find('.back'), 'click', exit);
  const canvas = find('canvas');
  if (!canvas.getContext('2d')) {
    find('.hint').textContent = '无法启动画布，请返回地图';
    find('.pad').hidden = find('.sound').hidden = find('.pause').hidden = find('.keys').hidden = true;
    return () => {
      events.abort();
      view.remove();
    };
  }

  const held = new Map(),
    buttons = [...view.querySelectorAll('[data-key]')];
  const hint = find('.hint'),
    hearts = find('.hearts'),
    points = find('.points');
  const veil = find('.veil'),
    sound = find('.sound'),
    attackButton = find('[data-key=attack]');
  const assistButton = find('.assist'),
    musicButton = find('.music'),
    switchButton = find('.switch');
  const assists = { ridge: false, river: false, rapid: false };
  let cruise = 0,
    music = true;
  let s = start(),
    paused = false,
    draw,
    scroll = 0,
    audio,
    beat = -1;
  let frame,
    last,
    elapsed = 0,
    jump = false,
    attack = false,
    particles = [];
  function effect(name, x, y) {
    if (name === 'upCue' || name === 'downCue') {
      if (audio) play(audio, 523, 0.22, 0.09, name === 'upCue' ? 1046 : 261);
      return;
    }
    if (audio && notes[name]) {
      const f = name === 'light' ? 392 * 2 ** (Math.min(s.chain, 10) / 8) : notes[name];
      play(audio, f, name === 'swing' ? 0.09 : 0.32, 0.12, name === 'jump' ? 880 : name === 'swing' ? 55 : f);
      if (name === 'open' || name === 'win') play(audio, 587, 1.2, 0.1);
    }
    if (reduced() || name === 'swing') return;
    const count = name === 'defeat' ? 24 : name === 'land' ? 4 : 10;
    for (let i = 0; i < count; i++)
      particles.push({
        x,
        y,
        vx: Math.random() * 130 - 65,
        vy: -Math.random() * 96,
        life: 0.2 + Math.random() * 0.28,
        color: name === 'hurt' ? '#ff5837' : i % 2 ? '#fffbc6' : '#ffb535',
      });
  }
  function show() {
    draw(s, scroll, particles, reduced());
    const hp = '♥'.repeat(s.hero.hp) + '♡'.repeat(5 - s.hero.hp);
    if (hearts.textContent !== hp) {
      hearts.textContent = hp;
      hearts.setAttribute('aria-label', '生命 ' + s.hero.hp);
    }
    const score = s.score + ' 分';
    if (points.textContent !== score) points.textContent = score;
    const next = s.buoys.find((b) => !b.result);
    const cue = next && next.x - s.hero.x <= current[s.mode] * cueLead;
    const message = instruction(s, assists[s.mode], next, cue);
    if (hint.textContent !== message) hint.textContent = message;
    const action = s.mode !== 'ridge' ? '伏' : nearStone(s) && s.solved < 3 ? '敲' : '击';
    for (const b of buttons)
      b.classList.toggle('cue', !!cue && b.dataset.key === (next.high ? 'jump' : 'attack'));
    if (attackButton.textContent !== action) {
      attackButton.textContent = action;
      attackButton.setAttribute('aria-label', action === '敲' ? '敲磬' : action === '伏' ? '伏身' : '挥杖');
    }
  }
  function target() {
    return Math.max(0, Math.min(goal + 68 - canvas.width, s.hero.x - canvas.width * 0.32));
  }
  function resize() {
    const ratio = view.clientWidth / view.clientHeight;
    if (!Number.isFinite(ratio) || !ratio) return;
    canvas.width = Math.round(Math.max(238, Math.min(700, ratio * 270)));
    canvas.height = Math.round(Math.max(234, Math.min(580, canvas.width / ratio)));
    draw = scenery(canvas, s.mode);
    scroll = target();
    show();
  }
  function input() {
    const keys = new Set(held.values());
    if (cruise) keys.add(cruise > 0 ? 'right' : 'left');
    for (const b of buttons) b.classList.toggle('held', keys.has(b.dataset.key));
    const auto = assists.ridge && s.foes.some((f) => f.hp && Math.abs(f.x - s.hero.x) < (f.boss ? 56 : 46));
    return {
      dir: Number(keys.has('right')) - Number(keys.has('left')),
      attack: s.mode === 'ridge' ? auto || keys.has('attack') || attack : attack,
      jump,
    };
  }
  function press(id, key) {
    if (!veil.hidden) return;
    if (assists.ridge && s.mode === 'ridge' && (key === 'left' || key === 'right')) {
      const dir = key === 'left' ? -1 : 1;
      cruise = cruise === dir ? 0 : dir;
      input();
      return;
    }
    held.set(id, key);
    if (key === 'jump') jump = true;
    if (key === 'attack') attack = true;
    input();
  }
  function release(id) {
    if (held.delete(id)) input();
  }
  function clear() {
    held.clear();
    cruise = 0;
    jump = attack = false;
    input();
  }
  function stop() {
    clear();
    cancelAnimationFrame(frame);
    last = undefined;
    elapsed = 0;
    if (audio && s.phase === 'play') setPlayback(audio, false);
  }
  function panel() {
    stop();
    veil.hidden = false;
    find('.bar').inert = find('.pad').inert = true;
    const day = s.mode === 'ridge',
      won = s.phase === 'won';
    const title = s.mode === 'rapid' ? '急流追灯 · 水路 ' + (s.variant + 1) : titles[s.mode];
    find('strong').textContent = paused ? title : won ? (day ? '登上山亭' : '平安靠岸') : '体力耗尽';
    find('.settings').hidden = !paused;
    find('.home').hidden = day;
    switchButton.hidden = !(won || (day && paused));
    switchButton.textContent = day ? '月下行舟' : s.mode === 'river' ? '急流追灯' : '换条水路';
    switchButton.classList.toggle('primary', won);
    assistButton.textContent = day ? '单手辅助' : '慢速行舟';
    if (paused) help();
    else
      find('.panel p').textContent =
        s.score +
        ' 分 · ' +
        (day
          ? s.foes.filter((f) => !f.hp).length + ' 只山怪已击退'
          : '收灯 ' + s.buoys.filter((b) => b.result === 'lit').length + ' / 10');
    find('.resume').hidden = !paused;
    find('.retry').classList.toggle('primary', !paused && switchButton.hidden);
    find(paused ? '.resume' : won && !switchButton.hidden ? '.switch' : '.retry').focus();
  }
  function help() {
    find('.panel p').textContent =
      s.mode === 'ridge'
        ? assists.ridge
          ? '点方向持续走，再点停止。近敌自动挥杖，靠近石磬仍需点「敲」。'
          : '方向键移动，空格跳跃，J 挥杖'
        : '点「跳」越尖石，点「伏」穿低洞。\n连续收灯可加分。';
  }
  function run(now) {
    if (document.hidden || paused || s.phase !== 'play') return;
    if (!draw) {
      frame = requestAnimationFrame(run);
      return;
    }
    const dt = Math.min(0.08, (now - (last ?? now)) / 1000);
    last = now;
    elapsed += dt * (assists[s.mode] ? 0.72 : 1);
    const move = input();
    while (elapsed >= step) {
      tick(s, move, effect);
      if (s.mode !== 'ridge') move.attack = false;
      jump = move.jump = attack = false;
      elapsed -= step;
    }
    scroll += (target() - scroll) * (reduced() ? 1 : 1 - Math.exp(-dt * 13));
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.vy += 220 * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    const nextBeat = Math.floor(s.time / (s.mode === 'river' ? 0.31 : s.mode === 'rapid' ? 0.22 : 0.255));
    if (audio && music && beat !== nextBeat) {
      beat = nextBeat;
      const song = s.mode === 'ridge' ? melody : riverSong;
      const f = song[beat % song.length];
      if (f) play(audio, f, 0.53, 0.055);
      if (beat % 4 === 0) play(audio, [147, 196, 110, 147][(beat / 4) % 4], 0.98, 0.055);
    }
    show();
    if (s.phase !== 'play') {
      panel();
      if (s.phase === 'won') finish(s.score);
    } else frame = requestAnimationFrame(run);
  }
  function resume() {
    paused = false;
    veil.hidden = true;
    find('.bar').inert = find('.pad').inert = false;
    if (audio) setPlayback(audio, true);
    frame = requestAnimationFrame(run);
  }
  function pause() {
    if (s.phase !== 'play') return;
    paused = true;
    panel();
  }
  on(find('.pause'), 'click', pause);
  on(find('.resume'), 'click', resume);
  function restart(mode, route = 0) {
    const changed = mode !== s.mode;
    s = start(mode, route);
    scroll = 0;
    particles = [];
    beat = -1;
    if (changed) {
      assistButton.setAttribute('aria-pressed', String(assists[mode]));
      view.classList.toggle('river', mode !== 'ridge');
      canvas.setAttribute('aria-label', titles[mode]);
      find('.keys').textContent =
        mode === 'ridge' ? '← → 移动　空格 二段跳　J 挥杖　P 暂停' : '空格 跳跃　↓ 伏身　P 暂停';
      resize();
    }
    resume();
  }
  on(find('.retry'), 'click', () => restart(s.mode, s.variant));
  on(find('.home'), 'click', () => restart('ridge'));
  on(switchButton, 'click', () =>
    restart(s.mode === 'ridge' ? 'river' : 'rapid', s.mode === 'rapid' ? s.variant + 1 : 0),
  );
  on(assistButton, 'click', () => {
    assists[s.mode] = !assists[s.mode];
    assistButton.setAttribute('aria-pressed', String(assists[s.mode]));
    help();
  });
  on(musicButton, 'click', () => {
    music = !music;
    musicButton.setAttribute('aria-pressed', String(music));
  });
  on(find('.leave'), 'click', exit);
  on(sound, 'click', () => {
    if (audio) {
      audio.close();
      audio = undefined;
    } else {
      try {
        audio = new AudioContext();
        setPlayback(audio, true);
        beat = -1;
      } catch {
        sound.disabled = true;
        sound.textContent = '静音';
        return;
      }
    }
    sound.setAttribute('aria-pressed', String(!!audio));
  });
  for (const b of buttons) {
    on(b, 'pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(e.pointerId, b.dataset.key);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      on(b, name, (e) => release(e.pointerId));
  }
  on(window, 'keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (e.repeat) return;
      if (paused) resume();
      else pause();
      return;
    }
    const key = s.mode !== 'ridge' && ['ArrowDown', 'KeyS'].includes(e.code) ? 'attack' : bindings[e.code];
    if (!veil.hidden || !key) return;
    e.preventDefault();
    if (!e.repeat) press(e.code, key);
  });
  on(window, 'keyup', (e) => release(e.code));
  on(window, 'blur', clear);
  on(document, 'visibilitychange', () => {
    if (document.hidden) pause();
  });
  on(view, 'contextmenu', (e) => e.preventDefault());
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  resize();
  if (document.hidden) pause();
  else resume();
  return () => {
    events.abort();
    observer.disconnect();
    stop();
    if (audio) audio.close();
    view.remove();
  };
}
