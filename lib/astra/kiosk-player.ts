import {films, initialInstrument, perform, readLens, stepDelay, type Action, type Instrument} from './instrument';
import {captions, checkTitle, isJpeg, kioskError, kioskExit, kioskReady, type Edition} from './kiosk';
import {Chimes} from './music';
import {animateLens, filmArea, indigoTexture, type FilmTexture} from './optics';

const root = document.querySelector('main')!;
const opening = document.querySelector<HTMLElement>('#opening')!;
const info = document.querySelector('dialog')!;
const hint = document.querySelector<HTMLElement>('#hint')!;
const status = document.querySelector<HTMLElement>('#status')!;
const sound = document.querySelector<HTMLButtonElement>('#sound')!;
const full = document.querySelector<HTMLButtonElement>('#screen')!;
const idleTime = 30_000;
const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14],
};
const keyNames = ['C', 'D', 'E', 'G', 'A', 'C⁺', 'D⁺', 'E⁺'];

function report(message: string) {
  // A sandboxed local preview can signal readiness, exit or failure. Never
  // include a title, an image, a tune, or a reference to the parent page.
  if (window !== window.parent) window.parent.postMessage(message, '*');
}

async function unpack(art: Edition['art'], film: number): Promise<FilmTexture> {
  if (art.kind === 'indigo' && Number.isInteger(art.mask) && art.mask > 0 && art.mask < 65535) {
    return indigoTexture(art.mask);
  }
  if ((art.kind !== 'film' && art.kind !== 'photo') || !isJpeg(art.jpeg)) throw new Error('image');
  const photo = new Image();
  photo.src = art.jpeg;
  await photo.decode();
  const image = document.createElement('canvas');
  image.width = photo.naturalWidth;
  image.height = photo.naturalHeight;
  image.getContext('2d')!.drawImage(photo, 0, 0);
  if (art.kind === 'photo') return {image, x: 0, y: 0, w: 1024, h: 1024, custom: true};
  return {image, ...filmArea(film)};
}

function label({source, lens}: Instrument, texture: FilmTexture) {
  const artwork = films[lens.film], caption = captions[lens.film];
  const local = source === 'photo';
  const name = source === 'film' ? artwork.title : local ? '展方提供的影像' : '西李庄 · 蓝印花';
  const sample = info.querySelector<HTMLElement>('.sample')!;
  sample.appendChild(texture.image);
  texture.image.setAttribute('role', 'img');
  texture.image.setAttribute('aria-label', name + '的镜面取景');
  info.querySelector('h2')!.textContent = name;
  info.querySelector('#story')!.textContent = source === 'film' ? caption.detail : local
    ? '请从左到右看看取景里的光影。图片最亮的区域最初分到高音，最暗的区域分到低音。展方可以在此基础上改写旋律。'
    : '四行四列的花样沿经纬各翻折一次，生出对称的白花。白花越密的一列，初始音高越高。';
  info.querySelector('#credit')!.textContent = source === 'film'
    ? caption.title + ' · The Cleveland Museum of Art · ' + caption.credit + ' · ' + artwork.art + ' · CC0 1.0'
    : local ? '本件展品内含取景图，复制使用请联系展方。' : '来自西李庄集市的互动图样，由创作者落印。';
  info.querySelector('#clock')!.textContent = '原曲每分钟 ' + lens.tempo + ' 拍。停手 30 秒后回到原曲。点「开声」可持续演奏。';
}

function performEdition(base: Instrument, texture: FilmTexture) {
  const canvas = root.querySelector('canvas')!;
  const c = canvas.getContext('2d')!;
  const strings = root.querySelector<HTMLElement>('.strings')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const position = {current: {x: base.lens.x, y: base.lens.y}};
  const keys = base.lens.notes.map((_, beat) => {
    const key = document.createElement('button');
    key.appendChild(document.createElement('i'));
    key.appendChild(document.createElement('span'));
    key.onclick = () => touch({type: 'note', beat});
    strings.appendChild(key);
    return key;
  });
  let state = base;
  let music: Chimes | null = null;
  let preference: 'touch' | 'mute' | 'on' = 'touch';
  let clock = 0, restart = 0, idle = 0, toast = 0;
  let holding: number | null = null;
  let edited = false;
  let cancelPaint: (() => void) | undefined;

  function announce(message: string) {
    clearTimeout(toast);
    status.hidden = !message;
    status.textContent = message;
    if (message) toast = window.setTimeout(() => { status.hidden = true; }, 4000);
  }

  function guidance() {
    sound.querySelector('span')!.textContent = music ? '静音' : '开声';
    sound.setAttribute('aria-label', music ? '静音' : '开启声音');
    sound.dataset.enabled = String(Boolean(music));
    hint.textContent = edited ? '左右换拍，上下变调。松手听新曲。'
      : music || preference === 'mute' ? '拖动镜面，或轻敲一根铜管' : '轻触镜面，听见纹样里的声音';
  }

  function silence() {
    if (music) void music.close();
    music = null;
    guidance();
  }

  function enableSound() {
    if (music || preference === 'mute' || document.hidden) return;
    const failed = () => {
      preference = 'mute';
      silence();
      announce('此设备暂时无法发声。可继续演奏或点开声重试。');
    };
    try {
      const player = music = new Chimes();
      if (player.context.state !== 'running') {
        void player.context.resume().catch(() => { if (player === music) failed(); });
      }
      guidance();
      return player;
    } catch { failed(); }
  }

  function draw(motion: boolean) {
    cancelPaint?.();
    cancelPaint = animateLens(c, texture, state, position, motion && !reduce.matches);
    keys.forEach((key, i) => {
      const note = String(state.lens.notes[i]);
      if (key.dataset.note !== note) {
        key.dataset.note = note;
        key.querySelector('span')!.textContent = keyNames[state.lens.notes[i]];
        key.setAttribute('aria-label', '第' + (i + 1) + '拍，音高' + (state.lens.notes[i] + 1));
      }
      key.setAttribute('aria-current', state.strike?.beat === i ? 'step' : 'false');
    });
  }

  function act(action: Action, motion = true) {
    const oldStrike = state.strike;
    state = perform(state, action);
    const strike = state.strike;
    if (strike && strike !== oldStrike) music?.play(strike.pitch, strike.film, strike.beat);
    draw(motion);
  }

  function pause() {
    clearInterval(clock);
    clearTimeout(restart);
    cancelPaint?.();
    state = perform(state, {type: 'stop'});
  }

  function play() {
    pause();
    if (document.hidden || info.open) return;
    act({type: 'loop'});
    clock = window.setInterval(() => act({type: 'tick'}), stepDelay(state.run, state.lens.tempo));
  }

  function restore() {
    clearTimeout(idle);
    if (info.open) info.close();
    if (holding !== null && canvas.hasPointerCapture(holding)) canvas.releasePointerCapture(holding);
    holding = null;
    edited = false;
    state = base;
    if (preference !== 'on') silence();
    guidance();
    play();
  }

  function waitForVisitor() {
    clearTimeout(idle);
    idle = window.setTimeout(restore, idleTime);
  }

  function listen() {
    waitForVisitor();
    clearTimeout(restart);
    restart = window.setTimeout(play, 1.4 * stepDelay(state.run, state.lens.tempo));
  }

  function touch(action: Action) {
    pause();
    edited = true;
    enableSound();
    guidance();
    act(action, false);
    if (holding === null) listen();
    else waitForVisitor();
  }

  function point(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    touch({type: 'point', press: event.type === 'pointerdown',
      x: (event.clientX - rect.left) * 100 / rect.width,
      y: (event.clientY - rect.top) * 100 / rect.height});
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    holding = event.pointerId;
    canvas.setPointerCapture(holding);
    point(event);
  };
  canvas.onpointermove = event => {
    if (event.pointerId === holding) point(event);
  };
  canvas.onlostpointercapture = event => {
    if (holding !== event.pointerId) return;
    holding = null;
    if (!document.hidden && !info.open) listen();
  };
  const changeKey = () => touch({type: 'note', beat: Math.round(state.lens.x * 7 / 100)});
  canvas.onclick = event => { if (event.detail === 0) changeKey(); };
  canvas.onkeydown = event => {
    if (Object.hasOwn(arrows, event.key)) {
      event.preventDefault();
      const [x, y] = arrows[event.key];
      touch({type: 'point', x: state.lens.x + x, y: state.lens.y + y, press: true});
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      changeKey();
    }
  };

  sound.onclick = () => {
    preference = music ? 'mute' : 'on';
    if (music) silence();
    else {
      const player = enableSound();
      const strike = state.strike;
      if (strike) player?.play(strike.pitch, strike.film, strike.beat);
    }
    if (edited) waitForVisitor();
  };
  root.querySelector<HTMLButtonElement>('#home')!.onclick = restore;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { announce('此设备未允许全屏，可在当前窗口演奏。'); }
  };
  document.onfullscreenchange = () => {
    full.querySelector('span')!.textContent = document.fullscreenElement ? '退出' : '全屏';
  };
  root.querySelector<HTMLButtonElement>('#about')!.onclick = () => {
    pause();
    info.showModal();
    waitForVisitor();
  };
  info.onkeydown = info.onscroll = info.onpointerdown = waitForVisitor;
  info.querySelector<HTMLButtonElement>('#close')!.onclick = () => info.close();
  info.onclose = () => {
    if (state.run.kind !== 'idle' || document.hidden) return;
    waitForVisitor();
    play();
  };
  document.onkeydown = event => {
    if (event.key === 'Escape' && !info.open && !document.fullscreenElement) report(kioskExit);
  };
  reduce.onchange = () => { if (!document.hidden) draw(false); };

  function hide() {
    clearTimeout(idle);
    clearTimeout(toast);
    status.hidden = true;
    if (preference === 'on') preference = 'touch';
    holding = null;
    pause();
    silence();
  }
  document.onvisibilitychange = () => {
    if (document.hidden) hide();
    else restore();
  };
  window.onpagehide = hide;
  window.onpageshow = event => { if (event.persisted) restore(); };
  guidance();
  play();
}

async function boot() {
  const payload = document.querySelector<HTMLTemplateElement>('#edition')!;
  const edition: Edition = JSON.parse(payload.content.textContent!);
  payload.remove();
  const title = checkTitle(edition.title);
  const lens = readLens(edition.recipe);
  if (!lens) throw new Error('recipe');
  const {art} = edition;
  const texture = await unpack(art, lens.film);
  const state = {...initialInstrument(null), lens, source: art.kind};
  document.title = title + ' · 万花琴';
  root.querySelector('h1')!.textContent = title;
  root.dataset.film = art.kind === 'indigo' ? 'indigo' : String(lens.film);
  root.dataset.long = String([...title].length > 10);
  label(state, texture);
  performEdition(state, texture);
  opening.remove();
  root.hidden = false;
  report(kioskReady);
}

void boot().catch(() => {
  opening.textContent = '展品未能打开。请确认文件完整，或用新版浏览器重新打开。';
  report(kioskError);
});
