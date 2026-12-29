import {
  createWorld,
  newJourney,
  restore,
  serialize,
  regionAt,
  nearbyStop,
  nearbyKeepsake,
  collectKeepsake,
  KEEPSAKES,
  recordStop,
  walk,
  direction,
  guidePath,
  forkLeg,
  followPath,
  pathLength,
  STOPS,
  REGION_NAMES,
  SAVE_KEY,
  detourKey,
  takeDetour,
} from './world.mjs';
import { asset, offline } from './files.mjs';
import { corridorPlaces, mapEntry, openMap, loadAtlas, publish } from './fair/geo.mjs';
import { createFair } from './fair/main.mjs';
import { createScore } from '../game-score.mjs';
const music = createScore('village');
const road = document.querySelector('.xk-app');
const town = document.querySelector('#hometown');
const bell=document.querySelector('#bell');
let fair,adventure;
let returnToAdventure=false,openingAdventure=false;

const canvas = document.querySelector('#village-world'),
  mapCanvas = document.querySelector('#route-map');
const waypoint = road.querySelector('[data-action="waypoint"]');
const mobile = matchMedia('(pointer: coarse)');
const walkControls = road.querySelectorAll('.xk-hud-top, .xk-notice-wrap, .xk-dpad, .xk-prompt-bar, .xk-interact-btn');
const field = (name) => document.querySelector(`[data-game="${name}"]`);
function setText(name, text) {
  const el = field(name);
  if (el && el.textContent !== text) el.textContent = text;
}
function button(label, action, value) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.dataset.action = action;
  if (value !== undefined) el.dataset.value = value;
  return el;
}
function findPanel(name) {
  return document.querySelector(`[data-panel="${name}"]`);
}
const controls = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};
const keys = new Set(),
  touches = new Map(),
  motion = matchMedia('(prefers-reduced-motion: reduce)');
const bridge = window.HubStorage;
const exchange = field('story-action');
const plate = field('story-plate');
const externalArt = field('story-art');
let world,
  state,
  paint,
  paintMap,
  paintExchange,
  drawKeepsake,
  pickMapNode,
  mapPanel = null,
  opened = null,
  previousFocus = null,
  story = null,
  paintPlate,
  temporaryReturn = null;
let guest = false,
  persisted = '',
  retryNeeded = false,
  unreadableSave = false,
  guide = [],
  guideGoal = null,
  pace = 0,
  t = 0,
  actionEnd = 0,
  marketAction = false;
let frameId = 0,
  lastTime = null,
  lastSaved = 0,
  lastHud = 0,
  lastPaint = 0,
  dirty = false,
  lastMove = false;
const reduced = () => motion.matches || ['off','reduce'].includes(document.documentElement.dataset.hubMotion);
let noticeEnd = 0;
function notify(message, duration = 4) {
  setText('notice', message);
  noticeEnd = t + duration;
}

function resumeMusic(event) {
  if (road.hidden || !state?.sound || music.enabled || event.target.closest?.('[data-action="sound"]')) return;
  void music.setEnabled(true).catch(error => {
    state.sound = false;
    notify(error.message);
  });
}
document.addEventListener('pointerdown', resumeMusic);
document.addEventListener('keydown', resumeMusic);

function syncSave() {
  if (retryNeeded) return;
  const status = bridge?.status?.state;
  const labels = {
    saved: '已存到账号',
    pending: '等待同步',
    saving: '正在同步',
    offline: '离线 · 本机保留',
    conflict: '存档冲突 · 打开暂停选版本',
    error: '账号存档不可用',
    loading: '正在读取存档',
  };
  const text = offline ? '离线展台 · 本次有效' : guest ? '访客试玩 · 本次有效' : labels[status] || '准备存档';
  setText('save', text);
  adventure?.status(status==='conflict'&&!guest?'存档冲突 · 选择版本':text,
    guest||offline?'guest':status);
  fair?.status(status === 'conflict' ? '存档冲突 · 在更多里打开存档与同步' : text,
    !guest && ['conflict', 'error', 'offline'].includes(status));
  findPanel('pause').querySelector('[data-action="retry"]').hidden = guest;
  for (const el of document.querySelectorAll('[data-action="keep-local"],[data-action="use-cloud"]'))
    el.hidden = status !== 'conflict' || guest;
}
function persist() {
  if (!state || guest || retryNeeded || unreadableSave || !dirty) return;
  const raw = serialize(world, state);
  if (raw !== persisted) {
    localStorage.setItem(SAVE_KEY, raw);
    persisted = raw;
  }
  dirty = false;
  lastSaved = t;
}
function safeSave() {
  try {
    persist();
  } catch (error) {
    if (!bell.hidden) adventure?.notice(`存档尚未保存。${error.message}`);
    if (!town.hidden) fair?.notice(`存档尚未保存。${error.message}`);
    notify(`存档尚未保存。${error.message}`, Infinity);
  }
}
window.HubBeforeLeave = () => {
  persist();
  return true;
};
window.addEventListener('hub-storage-status', syncSave);
// Save the latest position before the bridge's pagehide handler flushes it.
window.addEventListener('pagehide', safeSave, { capture: true });

function setPanel(name) {
  keys.clear();
  touches.clear();
  if (song) finishSong();
  if (name === 'story') {
    guide = [];
    guideGoal = null;
  }
  music.pause(name === 'pause');
  safeSave();
  if (!opened && name) previousFocus = document.activeElement === waypoint ? canvas : document.activeElement;
  opened = name;
  document.documentElement.dataset.gamePanel = name || '';
  const stage = canvas.closest('main');
  if (stage) stage.inert = Boolean(name);
  for (const el of document.querySelectorAll('[data-panel]')) el.hidden = el.dataset.panel !== name;
  for (const el of document.querySelectorAll(
    '[data-action="album"],[data-action="map"],[data-action="pause"]',
  ))
    el.setAttribute('aria-expanded', String(el.dataset.action === name));
  if (name === 'map' && mapCanvas && state) pickMapNode = paintMap(mapCanvas, world, state);
  if (name === 'album') renderAlbum();
  if (name) {
    const focusTarget =
      name === 'story'
        ? field('choices')?.querySelector('button')
        : findPanel(name)?.querySelector('button:not([hidden]),[tabindex="0"]');
    focusTarget?.focus({ preventScroll: true });
  } else {
    (previousFocus?.isConnected && previousFocus !== document.body ? previousFocus : canvas)?.focus({
      preventScroll: true,
    });
    previousFocus = null;
  }
  draw();
  renderHUD(true);
}
function closePanel() {
  story = null;
  setPanel(null);
}
function prepareArt(key) {
  const src = externalArt.dataset[key];
  if (externalArt.getAttribute('src') !== src) externalArt.src = src;
}
function refreshPlate() {
  if (opened !== 'story' || plate.hidden) return;
  const frame = plate.closest('figure');
  const retry = frame.querySelector('[data-action="retry-art"]');
  const failed = plate.dataset.place !== 'map' && externalArt.complete && !externalArt.naturalWidth;
  if (failed && !retry) frame.append(button('插图未加载 · 重试', 'retry-art'));
  if (!failed) retry?.remove();
  paintPlate(plate, world, externalArt);
}
externalArt.addEventListener('load', refreshPlate);
new ResizeObserver(refreshPlate).observe(plate);

function showStory(stop, review = false) {
  exchange.hidden = true;
  const page = state.pages.find((p) => p.id === stop.id);
  story = { stop, review: review || Boolean(page) };
  setText('story-title', story.review ? stop.card : stop.title);
  const place = stop.id === 'road' && !story.review ? 'map' : stop.art;
  if (place !== 'map') prepareArt(place);
  plate.dataset.place = place;
  plate.setAttribute('aria-label', {
    village: '村巷取景插画',
    map: '上北下南，口头镇的地名点在岔路的右上方。底图来自 OpenStreetMap 贡献者。',
    road: '进镇路途插画',
    market: '集市纸包插画',
  }[place]);
  plate.hidden = false;
  const choices = field('choices');
  choices.replaceChildren();
  if (story.review) {
    const selected = stop.choices.find((c) => c[0] === page.choice);
    setText('story-text', `${selected[1]}。${stop.source}。`);
    choices.append(button('返回纪念册', 'album'), button('继续走走', 'close'));
  } else {
    setText('story-text', stop.text);
    for (const [id, label] of stop.choices) choices.append(button(label, 'choose', id));
  }
  setPanel('story');
  refreshPlate();
}
function renderAlbum() {
  const album = field('album');
  if (!album) return;
  const fragment = document.createDocumentFragment();
  for (const stop of STOPS) {
    const page = state.pages.find((p) => p.id === stop.id);
    const row = button('', 'read', stop.id);
    row.disabled = !page;
    row.dataset.chapter = stop.art;
    row.dataset.collected = String(Boolean(page));
    row.className = 'album-card';
    const title = document.createElement('strong');
    title.textContent = page ? stop.card : `尚待收录 · ${stop.title}`;
    const detail = document.createElement('small');
    detail.textContent = page ? stop.source : REGION_NAMES[stop.region];
    row.append(title, detail);
    fragment.append(row);
  }
  if (state.pages.length === STOPS.length) {
    const end = document.createElement('p');
    end.className = 'album-ending';
    end.textContent = '结页 · 从西李庄到口头集，三枚印章已经落在纸上。合上纪念册，还能沿路回家。';
    fragment.append(end);
  }
  album.replaceChildren(fragment);
  const complete = state.keepsakes.length === KEEPSAKES.length;
  setText('find-count', `沿途拾珍 · ${state.keepsakes.length} / ${KEEPSAKES.length}`);
  setText('find-hint', complete ? '六件小物都收齐了。点选小物读回忆，或开始接龙，照亮起的顺序演奏。' : '点选未收集的小物，沿路走到它身边再拾取。');
  const collection = field('collection');
  collection.replaceChildren();
  for (const item of KEEPSAKES) {
    const found = state.keepsakes.includes(item.id);
    const row = button('', 'seek', item.id);
    const icon = document.createElement('canvas');
    icon.width = icon.height = 80;
    drawKeepsake(icon.getContext('2d'), item, 40, 40, 2);
    const text = document.createElement('span');
    text.textContent = found ? item.name + ' ✓' : '去找' + item.name;
    row.append(icon, text);
    row.dataset.found = String(found);
    collection.append(row);
  }
  field('return').hidden = state.pages.length !== STOPS.length;
  field('song').hidden = !complete;
}

// The same clock drives travel and the sequence, so hiding the tab freezes
// both. Silent players follow the named, numbered notes without a time limit.
const phrases = [[0, 2, 1], [1, 3, 4, 2], [5, 4, 3, 2, 0, 1]];
let song = null;
function highlightNote(index) {
  field('collection').querySelector('[aria-current]')?.removeAttribute('aria-current');
  if (index !== undefined) field('collection').children[index].setAttribute('aria-current', 'step');
}
function beginSong(round) {
  song = { round, next: t + 0.85, cursor: 0, playing: true };
  highlightNote();
  setText('song', '重播本句');
  field('leave-song').hidden = false;
  field('return').hidden = true;
  setText('find-hint', `第 ${round + 1} 句 · 记住亮起的 ${phrases[round].length} 件小物，接着照顺序点一遍。`);
  field('collection').scrollIntoView({ block: 'center' });
}
function playBeat() {
  const phrase = phrases[song.round];
  if (song.cursor === phrase.length) {
    highlightNote();
    song.playing = false;
    song.cursor = 0;
    setText('find-hint', `轮到你了 · 按顺序点 ${phrase.length} 件小物，忘了可重播。`);
    return;
  }
  const index = phrase[song.cursor++];
  highlightNote(index);
  song.next = t + 0.76;
  music.chime([KEEPSAKES[index].pitch]);
  setText('find-hint', `第 ${song.round + 1} 句 · ${song.cursor} / ${phrase.length}　${KEEPSAKES[index].name}`);
}
function finishSong() {
  song = null;
  highlightNote();
  setText('song', '旋律接龙 · 归途');
  field('leave-song').hidden = true;
  field('return').hidden = state.pages.length !== STOPS.length;
  setText('find-hint', '点选小物重读回忆，或开始接龙。');
}
function answerNote(item) {
  if (song.playing) return;
  const phrase = phrases[song.round];
  const index = phrase[song.cursor];
  if (item !== KEEPSAKES[index]) {
    song.cursor = 0;
    highlightNote();
    setText('find-hint', '差了一拍。从本句第一件小物开始再试一次。');
    music.chime([64, 61]);
    return;
  }
  highlightNote(index);
  music.chime([item.pitch]);
  song.cursor++;
  if (song.cursor < phrase.length) setText('find-hint', `弹对了 · ${song.cursor} / ${phrase.length}　接着点下一件。`);
  else if (song.round + 1 < phrases.length) beginSong(song.round + 1);
  else {
    finishSong();
    music.chime([69, 74, 78, 81, 86]);
    setText('find-hint', '《归途》三句都弹对了。远处炊烟又起，小狗循着歌声，跑回了家。');
  }
}
function choose(value) {
  if (!story || story.review) return;
  const stop = story.stop,
    result = recordStop(state, stop.id, value);
  if (!result.ok) {
    setText('story-text', result.message);
    return;
  }
  dirty = true;
  safeSave();
  marketAction = stop.id === 'market';
  exchange.hidden = !marketAction;
  actionEnd = t + (reduced() ? 0.25 : marketAction ? 1.2 : 0.52);
  story = null;
  setText('story-title', marketAction ? '三枚印章齐了' : `${stop.card} · 已落印`);
  if (stop.id === 'road') {
    const { direct, along } = forkLeg(world);
    setText('story-text', `东北方向。红虚线到镇名点约 ${formatDistance(direct)}，沿绿色候选路到集市约 ${formatDistance(along)}。`);
  } else {
    setText('story-text', marketAction
      ? '纸包已装进挎包。翻到结页看看这一路，或者回到地图继续走。'
      : `${result.message}。下一站，${STOPS[state.pages.length].title}。`);
  }
  const picks = field('choices');
  picks.replaceChildren(
    button(marketAction ? '翻开纪念册结页' : '继续赶路', marketAction ? 'album' : 'guide'),
    button('回到地图', 'close'),
  );
  picks.querySelector('button').focus();
  notify(result.message);
  renderHUD(true);
  music.chime(marketAction ? [69, 74, 78, 81, 86] : [67, 74]);
}
function startGuide(id) {
  if (!id) {
    setPanel('album');
    return;
  }
  if (opened) closePanel();
  guide = guidePath(world, state.position, id);
  guideGoal = id;
  if (!guide.length) {
    notify('此处与当前道路不连通。');
    guideGoal = null;
    return;
  }
  notify(mobile.matches ? '正在领路，点左下方向键可自己走。' : '正在沿路步行，按方向键即可接管。');
  renderHUD(true);
}
function interact() {
  const item = collectKeepsake(world, state);
  if (item) {
    if (guideGoal === item.node) {
      guide = [];
      guideGoal = null;
    }
    dirty = true;
    safeSave();
    const complete = state.keepsakes.length === KEEPSAKES.length;
    music.chime(complete ? KEEPSAKES.map(i => i.pitch) : [item.pitch, item.pitch + 12]);
    notify(complete ? '六件小物收齐了，纪念册已解锁《归途》。' :
      `拾到${item.name} · ${state.keepsakes.length}/${KEEPSAKES.length}　${item.note}`);
    draw();
    return;
  }
  const near = nearbyStop(world, state.position),
    next = STOPS[state.pages.length];
  if (near && (near === next || state.pages.some((p) => p.id === near.id))) {
    showStory(near);
    return;
  }
  if (near) {
    notify(`先完成「${next.title}」，再来这里。`);
    return;
  }
  if (guideGoal) {
    guide = [];
    guideGoal = null;
    notify('已停步，随时可以继续领路。');
    draw();
  } else if (next) startGuide(next.node);
  else setPanel('album');
}
function renderHUD(force = false) {
  if (!state || (!force && t - lastHud < 0.16)) return;
  lastHud = t;
  const next = STOPS[state.pages.length],
    near = nearbyStop(world, state.position),
    region = regionAt(world, state.position);
  document.documentElement.dataset.gameRegion = region;
  setText('region', REGION_NAMES[region]);
  const find = nearbyKeepsake(world, state);
  const seeking = KEEPSAKES.find(k => k.node === guideGoal);
  setText('quest', seeking ? '去找' + seeking.name : guideGoal === world.route[0].id ? '沿路回家' : next?.title || '自由漫游');
  setText('progress', `${state.pages.length} / 3`);
  let d = 0;
  if (next) {
    const p = world.nodes.get(next.node);
    d = Math.round(Math.hypot(state.position.x - p.x, state.position.y - p.y));
    if (!offline && !road.hidden && !opened && d <= 230 && next.id !== 'road') prepareArt(next.art);
  }
  setText(
    'distance',
    guide.length ? `沿路 ${formatDistance(pathLength(state.position, guide))}` :
      next ? `直线 ${formatDistance(d)}` : '纪念册已集齐',
  );
  const arrived = near && near === next;
  const visited = near && state.pages.some(p => p.id === near.id);
  let hint = '方向键行走 · E 互动';
  if (find) hint = `拾珍 ${state.keepsakes.length} / ${KEEPSAKES.length}`;
  else if (arrived) hint = mobile.matches && !waypoint.hidden ? '点路标互动' : near.action;
  else if (visited) hint = '重温此页';
  else if (guideGoal) hint = '留意路边的小物';
  else if (mobile.matches) {
    hint = waypoint.hidden ? '点右下角领路' : '点路标前往';
    if (!next) hint = '翻阅纪念册';
  }
  setText('hint', hint);
  for (const el of document.querySelectorAll('[data-action="guide"]'))
    el.setAttribute('aria-pressed', String(Boolean(guideGoal)));
  for (const el of document.querySelectorAll('[data-action="sound"]'))
    el.setAttribute('aria-pressed', String(state.sound));
  const label = document.querySelector('[data-action="interact"] [data-game="interact-label"]');
  if (label) label.textContent = find ? '拾取' + find.name :
    arrived ? near.action :
    visited ? '重温此页' :
    guideGoal ? '停步' : next ? '自动领路' : '纪念册';
  setText('sound-label', state.sound ? '音乐开' : '音乐关');
}
const formatDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} 公里` : `${Math.round(m)} 米`);

function placeWaypoint(point) {
  if (!point || opened) {
    waypoint.hidden = true;
    return;
  }
  const stop = STOPS[state.pages.length];
  setText('waypoint-label', stop.action);
  waypoint.hidden = false;
  const width = waypoint.offsetWidth, height = waypoint.offsetHeight;
  const left = Math.round(Math.max(8, Math.min(canvas.clientWidth - width - 8, point.x - width / 2)));
  const top = Math.round(point.y - height);
  if (top < 0 || left + width > canvas.clientWidth) {
    waypoint.hidden = true;
    return;
  }
  // The stop can pass behind the toolbar, notice, or on-screen controls while walking.
  for (const el of walkControls) {
    const r = el.getBoundingClientRect();
    if (r.height && left + width > r.left && left < r.right && top + height + 10 > r.top && top < r.bottom) {
      waypoint.hidden = true;
      return;
    }
  }
  waypoint.style.transform = `translate(${left}px, ${top}px)`;
  waypoint.style.setProperty('--point', `${Math.round(point.x - left)}px`);
}

function draw() {
  if (road.hidden || !state || !paint || document.hidden) return;
  let action = lastMove ? 'walk' : 'idle';
  if (actionEnd > t)
    action = marketAction
      ? actionEnd - t > 0.8
        ? 'pickup'
        : actionEnd - t > 0.45
          ? 'handover'
          : actionEnd - t > 0.18
            ? 'receive'
            : 'stamp'
      : 'stamp';
  placeWaypoint(paint(state, t, pace, action, reduced(), guide));
  if (opened === 'story' && !exchange.hidden)
    paintExchange(exchange, action === 'idle' ? 'stamp' : action, t, reduced());
}
function tick(now) {
  frameId = 0;
  if (road.hidden || document.hidden || !state) return;
  const dt = lastTime === null ? 0 : Math.min(0.055, (now - lastTime) / 1000);
  lastTime = now;
  t += dt;
  if (noticeEnd && t >= noticeEnd) {
    setText('notice', '');
    noticeEnd = 0;
  }
  if (song?.playing && t >= song.next) playBeat();
  let moved = 0;
  if (!opened) {
    const dirs = new Set([...keys, ...touches.values()]);
    const dx = Number(dirs.has('right')) - Number(dirs.has('left')),
      dy = Number(dirs.has('down')) - Number(dirs.has('up'));
    if (dx || dy) {
      guide = [];
      guideGoal = null;
      const len = Math.hypot(dx, dy),
        p = state.position;
      state.position = walk(world, p, (dx / len) * dt * 103, (dy / len) * dt * 103);
      moved = Math.hypot(state.position.x - p.x, state.position.y - p.y);
      state.facing = direction(dx, dy);
    } else if (guide.length) {
      moved = followPath(state, guide, dt * 163);
      if (!guide.length) {
        const home = guideGoal === world.route[0].id;
        guideGoal = null;
        const item = nearbyKeepsake(world, state);
        notify(home ? '回到西李庄了。年年出门，岁岁归来。' :
          item ? `看见${item.name}了，按拾取收进纪念册。` :
          mobile.matches ? '' : '到了，按右下角按钮或 E 互动。');
        music.chime(home ? [74, 71, 69, 66, 62] : [69, 74]);
      }
    }
  }
  if (moved > 0.001) {
    pace = (pace + moved * 0.145) % (Math.PI * 2);
    dirty = true;
    if (t - lastSaved > 4) safeSave();
  }
  const justStopped = lastMove && !moved;
  lastMove = moved > 0.001;
  if (justStopped) safeSave();
  if (moved || justStopped || actionEnd > t || (!opened && !reduced() && t - lastPaint >= 0.125)) {
    draw();
    lastPaint = t;
  }
  renderHUD();
  if (!opened || actionEnd > t || song?.playing) frameId = requestAnimationFrame(tick);
}
function wake() {
  if (!road.hidden && !frameId && state && !document.hidden) {
    lastTime = null;
    frameId = requestAnimationFrame(tick);
  }
}

document.addEventListener('keydown', (e) => {
  if (road.hidden || !state || e.metaKey || e.ctrlKey || e.altKey) return;
  if (opened && e.code === 'Tab') {
    const focusable = [...findPanel(opened).querySelectorAll('button:not([disabled]),a[href]')].filter(
      (x) => !x.hidden && x.getClientRects().length,
    );
    const first = focusable[0],
      last = focusable.at(-1);
    if (first && e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (last && !e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
    return;
  }
  if (unreadableSave) return;
  if (opened === 'story' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    const choices = [...field('choices').querySelectorAll('button:not([disabled])')];
    if (choices.length) {
      e.preventDefault();
      const at = choices.indexOf(document.activeElement),
        step = ['ArrowLeft', 'ArrowUp'].includes(e.code) ? -1 : 1;
      choices[(at + step + choices.length) % choices.length].focus();
    }
    return;
  }
  if (e.code === 'Escape') {
    e.preventDefault();
    if (opened) closePanel();
    else setPanel('pause');
    wake();
    return;
  }
  if (opened || e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
  if (controls[e.code]) {
    e.preventDefault();
    keys.add(controls[e.code]);
    wake();
    return;
  }
  if (
    (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') &&
    !e.repeat &&
    (e.code === 'KeyE' || !e.target.closest?.('button,a'))
  ) {
    e.preventDefault();
    interact();
    wake();
  }
  if (e.code === 'KeyM' && !e.repeat) setPanel('map');
  if (e.code === 'KeyJ' && !e.repeat) setPanel('album');
});
document.addEventListener('keyup', (e) => {
  if (controls[e.code]) keys.delete(controls[e.code]);
});
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest?.('[data-dir]');
  if (!el || !state || opened) return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, el.dataset.dir);
  wake();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(type, (e) => touches.delete(e.pointerId));
window.addEventListener('blur', () => {
  keys.clear();
  touches.clear();
  safeSave();
});
document.addEventListener('visibilitychange', () => {
  keys.clear();
  touches.clear();
  lastTime = null;
  if (document.hidden) {
    safeSave();
    cancelAnimationFrame(frameId);
    frameId = 0;
  } else wake();
});
window.addEventListener('resize', () => {
  if (!road.hidden && opened === 'map' && mapCanvas && world) pickMapNode = paintMap(mapCanvas, world, state);
  draw();
});
mapCanvas?.addEventListener('click', (e) => {
  if (!pickMapNode) return;
  const box = mapCanvas.getBoundingClientRect(),
    node = pickMapNode(e.clientX - box.left, e.clientY - box.top);
  if (node) {
    startGuide(node.id);
    wake();
  }
});
canvas?.addEventListener('click', () => canvas.focus({ preventScroll: true }));

let signPress;
waypoint.addEventListener('pointerdown', (e) => {
  signPress = e.isPrimary && e.button === 0 ? e : null;
});
waypoint.addEventListener('pointermove', (e) => {
  if (signPress && Math.hypot(e.clientX - signPress.clientX, e.clientY - signPress.clientY) > 10)
    signPress = null;
});
waypoint.addEventListener('pointercancel', () => { signPress = null; });

// Notices resize even when reduced motion has stopped the scene redraws.
const hudResize = new ResizeObserver(() => {
  if (road.hidden || !state) return;
  draw();
  renderHUD(true);
});
for (const el of walkControls) hudResize.observe(el);

function showRoad(pause) {
  fair?.hide();
  road.hidden = false;
  if (!state.sound && music.enabled) void music.setEnabled(false);
  setPanel(pause ? 'pause' : null);
  syncSave();
  wake();
}

function returnFromRide(destination) {
  publish(null);
  if (destination === 'route') {
    showGeography();
    return;
  }
  if (!destination && returnToAdventure) return showAdventure();
  showTown();
  if (destination === 'market') fair.arrive(destination);
  town.querySelector('[data-fair=ride]').focus({ preventScroll: true });
}

async function startRide() {
  const root = document.querySelector('#ride');
  publish('ride');
  root.hidden = false;
  root.innerHTML = '<div class="ride-loading" role="status">正在准备单车…</div>';
  try {
    const { openRide } = await import('./ride/main.mjs');
    openRide(root, world, { reduced, loadAtlas, leave: returnFromRide, print: state.fair.print });
  } catch (error) {
    console.error('骑行组件启动失败', error);
    root.hidden = true;
    root.replaceChildren();
    returnFromRide();
    (bell.hidden?fair:adventure)?.notice('骑行未能打开，请检查网络后重试。');
  }
}

const travelStamps = new Map();

async function showCorridor(place, revealCard) {
  const root = document.querySelector('#corridor');
  publish(place);
  root.hidden = false;
  root.innerHTML = '<div class="cr-wait" role="status">正在展开家乡沙盘…</div>';
  function leave(destination, card = false) {
    root.hidden = true;
    root.replaceChildren();
    if (destination) {
      showGeography(destination, card);
      return;
    }
    publish(null);
    if (returnToAdventure) return showAdventure();
    showTown();
    town.querySelector('[data-fair=sandbox]').focus({ preventScroll: true });
  }
  try {
    const { openCorridor } = await import('./corridor/main.mjs');
    openCorridor(root, world, { place, revealCard, reduced, loadAtlas, leave, publish, stamps: travelStamps });
  } catch (error) {
    console.error('家乡沙盘未能打开', error);
    leave();
    (bell.hidden?fair:adventure)?.notice('沙盘未能打开，请检查网络后重试。');
  }
}

function showGeography(place = 'route', revealCard = false) {
  fair?.hide();
  if (corridorPlaces.has(place)) {
    void showCorridor(place, revealCard);
    return;
  }
  if (place === 'ride') {
    void startRide();
    return;
  }
  openMap(document.querySelector('#geo'), world, {
    place,
    reduced,
    onReturn(destination) {
      if (destination === 'ride' || corridorPlaces.has(destination)) {
        showGeography(destination);
        return;
      }
      if (destination === 'road') {
        showRoad(false);
        return;
      }
      if (!destination && returnToAdventure) return showAdventure();
      showTown();
      if (destination) fair.arrive(destination);
      town.querySelector('.fair-overview').focus({ preventScroll: true });
    },
  });
}

function enterVillage(message){
  const entry=mapEntry();
  if(entry){
    showTown(entry);
    if(message)fair.notice(message);
  }else void showAdventure(message);
}

async function syncJourney(action){
  if(guest||offline||unreadableSave)return;
  persist();
  if(action==='retry'){
    await bridge.flush();
    if(bridge.status.state==='offline')location.reload();
  }else{
    await bridge.resolveConflict(action==='keep-local'?'local':'cloud');
  }
  syncSave();
}

function visitFromAdventure(destination){
  safeSave();
  if(destination==='fair'){
    showTown();
    town.querySelector('.fair-name').focus({preventScroll:true});
    return;
  }
  returnToAdventure=true;
  showGeography(destination);
}

function fallbackToFair(message){
  bell.hidden=true;
  showTown();
  fair.notice(message);
}

function leaveRoad() {
  returnToAdventure=false;
  keys.clear();
  touches.clear();
  guide = [];
  guideGoal = null;
  lastMove = false;
  cancelAnimationFrame(frameId);
  frameId = 0;
  safeSave();
  road.hidden = true;
  music.pause(true);
}

async function showAdventure(message){
  if(openingAdventure)return;
  openingAdventure=true;
  leaveRoad();
  fair?.hide();
  try{
    if(!adventure){
      bell.style.visibility='hidden';
      bell.hidden=false;
      const {openAdventure}=await import('./adventure/main.mjs');
      adventure=await openAdventure(bell,state,{
        reduced,change(){dirty=true;},flush:safeSave,sync:syncJourney,visit:visitFromAdventure,
        unavailable(visible){
          adventure=undefined;
          if(visible)fallbackToFair('探险画面已断开，点左上角可重新进村。');
        },
      });
    }
    town.hidden=true;
    bell.style.removeProperty('visibility');
    adventure.show();
    syncSave();
    if(message)adventure.notice(message);
  }catch(error){
    console.warn('探险场景未能打开',error);
    fallbackToFair('三维探险未能打开。可先逛乡集，或点左上角重试。');
  }finally{
    openingAdventure=false;
  }
}

function showTown(entry = null) {
  leaveRoad();
  town.hidden = false;
  fair ||= createFair(town, state, {
    reduced,
    save() {
      dirty = true;
      safeSave();
    },
    onRoad: showRoad,
    onMap: showGeography,
    onAdventure: showAdventure,
  });
  if (entry) {
    showGeography(entry);
    return;
  }
  fair.show();
  syncSave();
}

road.addEventListener('click', async (e) => {
  const el = e.target.closest?.('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'diorama') e.preventDefault();
  if (a === 'retry-art') {
    const img = el.closest('figure').querySelector('img');
    el.remove();
    if (img !== externalArt) img.hidden = false;
    img.src = img.src;
    return;
  }
  if (a === 'retry' && retryNeeded) {
    location.reload();
    return;
  }
  if (!state) return;
  try {
    if (opened === 'pause') setText('pause-save', '');
    if (a === 'guest' && unreadableSave) {
      if (temporaryReturn) state = temporaryReturn;
      temporaryReturn = null;
      unreadableSave = false;
      guest = true;
      retryNeeded = false;
      setPanel(null);
      enterVillage('临时试玩，原存档已保留。');
      return;
    } else if (unreadableSave) return;
    else if (a === 'fair') {
      if (returnToAdventure) return showAdventure();
      showTown();
      town.querySelector('.fair-dock [data-fair=road]').focus({ preventScroll: true });
      return;
    } else if (a === 'geography') {
      setPanel(null);
      showTown('route');
      return;
    } else if (a === 'retry') {
      await syncJourney('retry');
      if (bridge.status.state === 'saved') setText('pause-save', '旅程已同步到账号。');
    } else if (a === 'diorama') {
      if (guest) sessionStorage.setItem(detourKey(bridge.userId), serialize(world, state));
      else {
        persist();
        await bridge.flush();
      }
      location.assign(el.href);
      return;
    } else if (a === 'waypoint') {
      const next = STOPS[state.pages.length];
      if (opened || road.hidden || waypoint.hidden || !next || guideGoal === next.node) return;
      if (e.detail && (!signPress || !waypoint.contains(document.elementFromPoint(e.clientX, e.clientY)))) return;
      signPress = null;
      if (nearbyStop(world, state.position) === next) showStory(next);
      else startGuide(next.node);
    } else if (a === 'interact') interact();
    else if (a === 'choose') choose(el.dataset.value);
    else if (a === 'seek') {
      const item = KEEPSAKES.find(k => k.id === el.dataset.value);
      if (song) answerNote(item);
      else if (state.keepsakes.includes(item.id)) {
        setText('find-hint', item.name + ' · ' + item.note);
        music.chime([item.pitch]);
      } else startGuide(item.node);
    } else if (a === 'home') startGuide(world.route[0].id);
    else if (a === 'song') beginSong(song?.round ?? 0);
    else if (a === 'leave-song') finishSong();
    else if (a === 'guide') {
      if (guideGoal && !opened) {
        guide = [];
        guideGoal = null;
        notify('已转为自由步行。');
      } else {
        const next = STOPS[state.pages.length];
        if (next && nearbyStop(world, state.position) === next) {
          if (opened) closePanel();
          interact();
        } else startGuide(next?.node);
      }
    } else if (['album', 'map', 'pause'].includes(a)) {
      if (opened === a) closePanel();
      else setPanel(a);
    } else if (a === 'read') {
      const stop = STOPS.find((s) => s.id === el.dataset.value);
      if (stop && state.pages.some((p) => p.id === stop.id)) showStory(stop, true);
    } else if (a === 'close') closePanel();
    else if (a === 'sound') {
      await music.setEnabled(!state.sound);
      state.sound = music.enabled;
      dirty = true;
      safeSave();
      music.chime([67, 74]);
      notify(state.sound ? '音乐与音效已开启' : '音乐与音效已关闭');
    } else if (a === 'keep-local' || a === 'use-cloud') {
      await syncJourney(a);
    }
  } catch (error) {
    const message = a === 'diorama' ? `旅程未能保存，请重试后再打开手记。${error.message}` : error.message;
    if (opened === 'pause') setText('pause-save', message);
    else notify(message);
  }
  renderHUD(true);
  wake();
});

function reconnectJourney(canTry) {
  const cover = town.querySelector('.xk-arrival');
  const panel = document.createElement('section');
  panel.className = 'xk-reconnect';
  const heading = document.createElement('h2');
  heading.textContent = canTry ? '暂时连不上工作台' : '存档还没读到';
  const detail = document.createElement('span');
  detail.setAttribute('role', 'status');
  detail.textContent = canTry ? '可以先试玩，进度不保存。' : '请重新连接，继续原来的旅程。';
  const actions = document.createElement('div');
  const retry = button('重新连接', 'reconnect');
  retry.addEventListener('click', () => location.reload());
  actions.append(retry);
  panel.append(heading, detail, actions);
  cover.querySelector('p').replaceWith(panel);
  if (!canTry) return;
  return new Promise(resolve => {
    const trial = button('先试玩', 'preview');
    trial.addEventListener('click', resolve, { once: true });
    actions.prepend(trial);
  });
}

async function boot() {
  if (!canvas) throw Error('页面缺少游戏画布。');
  mapPanel = findPanel('map');
  if (mapPanel && !mapPanel.querySelector('[data-route-credit]')) {
    const credit = document.createElement('p');
    credit.dataset.routeCredit = '';
    credit.append(
      '快照 2026-12-01 · 5.32 公里候选线。村内街巷覆盖与实地通行待核。镇北的口头水库供地图查阅。沿途布景和委托为原创。 ',
    );
    for (const [title, url] of [
      ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
      ['数据说明', './data/SOURCES.txt'],
      ['下载路网', './data/roads.json'],
    ]) {
      const link = document.createElement('a');
      link.href = url.startsWith('./') ? asset(url.slice(2)) : url;
      link.textContent = title;
      if (url.endsWith('.json')) link.download = 'xilizhuang-koutou-roads.json';
      else {
        link.target = '_blank';
        link.rel = 'noopener';
      }
      credit.append(link, ' ');
    }
    (mapPanel.querySelector('.xk-map-body') || mapPanel).append(credit);
  }
  const [data, scene, storage] = await Promise.all([
    fetch(asset('data/roads.json')).then((response) => {
      if (!response.ok) throw Error('道路地图未能加载。');
      return response.json();
    }),
    import('./scene.mjs'),
    offline ? null : bridge?.ready.then(() => ({ ok: true })).catch((error) => ({ ok: false, error })) ??
      Promise.resolve({ ok: false, error: Error('账号存档组件未加载。') }),
  ]);
  world = createWorld(data);
  paint = scene.createScene(canvas, world);
  paintMap = scene.paintMap;
  paintExchange = scene.paintExchange;
  paintPlate = scene.paintPlate;
  drawKeepsake = scene.drawKeepsake;
  if (offline) {
    const {openExhibit} = await import('./kiosk.mjs');
    guest = true;
    state = newJourney(world);
    showTown();
    document.documentElement.dataset.gameReady = 'true';
    if (mapEntry() === 'route') showGeography();
    else openExhibit(world, showGeography);
    return;
  }
  const from = document.referrer && new URL(document.referrer);
  const sceneUrl = new URL('./diorama/', location.href);
  const fromDiorama = from && from.origin === sceneUrl.origin &&
    (from.pathname === sceneUrl.pathname || from.pathname === sceneUrl.pathname + 'index.html');
  const visitor = !storage.ok && storage.error.name === 'SecurityError' && !bridge.userId;
  if (!storage.ok && !visitor) {
    // When the account is unknown, a temporary trip must not adopt an existing save or detour.
    const trial = reconnectJourney(bridge?.canLeaveWithoutSaving === true && bridge.userId === null);
    if (!trial) return;
    await trial;
    guest = true;
    state = newJourney(world);
    document.documentElement.dataset.gameReady = 'true';
    enterVillage();
    return;
  }
  let returned;
  try {
    returned = takeDetour(sessionStorage, bridge.userId, fromDiorama);
  } catch (error) {
    if (!visitor || error.name !== 'SecurityError') throw error;
    notify('浏览器限制了临时存储，途中离开会丢失本次进度。');
  }
  if (storage.ok) {
    try {
      const raw = localStorage.getItem(SAVE_KEY),
        loaded = restore(world, raw);
      state = loaded.state;
      persisted = raw || '';
      if (loaded.migrated) {
        notify('地图版本已更新，已回到相邻的可走节点。');
        dirty = true;
        safeSave();
      }
    } catch (error) {
      unreadableSave = true;
      retryNeeded = true;
      state = newJourney(world);
      if (returned) temporaryReturn = restore(world, returned).state;
      setText('save', '旧存档需处理');
      setText('story-title', '暂时无法读取这份旅程');
      setText('story-text', `${error.message} 可以返回工作台导出存档，或开启本次临时试玩。`);
      field('choices').replaceChildren(button('临时试玩', 'guest'), button('重新读取', 'retry'));
      road.hidden = false;
      town.hidden = true;
      setPanel('story');
    }
  } else {
    guest = true;
    state = restore(world, returned).state;
  }
  if (!guest) {
    const container = field('save')?.parentElement;
    if (container && !document.querySelector('[data-action="keep-local"]'))
      container.append(button('保留本机版本', 'keep-local'), button('读取云端版本', 'use-cloud'));
  }
  document.documentElement.dataset.gameReady = 'true';
  if (!unreadableSave && !fromDiorama) {
    enterVillage();
    return;
  }
  road.hidden = false;
  town.hidden = true;
  syncSave();
  renderHUD(true);
  draw();
  wake();
}
road.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('figure')) return;
    if (img === externalArt) return refreshPlate();
    const figure = img.closest('figure');
    img.hidden = true;
    if (!figure.querySelector('[data-action="retry-art"]'))
      figure.append(button('插图未加载 · 重试', 'retry-art'));
  },
  true,
);
boot().catch((error) => {
  town.hidden = true;
  road.hidden = false;
  retryNeeded = true;
  document.documentElement.dataset.gameReady = 'error';
  notify(error.message);
  setText('save', '加载未完成');
  const target = field('notice')?.parentElement || road;
  if (!target.querySelector('[data-action="retry"]')) target.append(button('重新加载旅程', 'retry'));
});
