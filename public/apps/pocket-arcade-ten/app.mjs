import { Puzzle } from './games/puzzle.mjs';
import { WaterSort, Parking, Arrows } from './puzzles.mjs';
import { setAtlas, W, H, reducedMotion } from './core.mjs';
import { Garden, Carrot, Frontline } from './defense.mjs';
import { Night } from './survival.mjs';
import { Runner, Merge, Bricks, Conquest, Archery } from './arcade.mjs';
import { BOOK_KEY, loadBook, scoreRecord, collectGarden, recommend } from './collection.mjs';
import {Relay, routeAt, relayRecord, tasks} from './relay.mjs';
import { ArcadeSound } from './sound.mjs';

const $ = s => document.querySelector(s);
const canvas = $('#stage'), ctx = canvas.getContext('2d');
const games=[
{id:'garden',title:'向阳花园',tag:'策略塔防',desc:'引金蜂换行，守住四季花田',time:'3–5 分钟',color:'#84ab55',class:Garden,music:'garden',hint:'点草地种花，再点左侧花徽让金蜂换行。它能加快产光和攻击、修复护盾。守住 8 波。',intro:'种下向阳花发展经济，用种子炮、铁栗盾和冰晶花守住 8 波进攻。每条防线有一次应急清场机会。',steps:['选植物再点草地', '点花徽调动金蜂', '守住 8 波进攻']},
{id:'carrot',title:'冰原萝卜堡',tag:'策略塔防',desc:'造塔和冰封，护送萝卜过冬',time:'2–3 分钟',color:'#aed2da',class:Carrot,music:'garden',hint:'快速布防后开始下一波。每波点一次雪花，冻住三只奖励 30 金币。守住 8 波。',intro:'敌人沿雪路靠近萝卜。连弩点杀，冰晶减速，轰鸣炮负责群伤。每波结束都有建设时间。',steps:['点地基建塔', '点雪花冻住敌人', '保卫萝卜 8 波']},
{id:'frontline',title:'最后一道线',tag:'轻松挑战',desc:'看符号接星，点亮最后一道线',time:'约 40 秒',color:'#bd8a62',class:Frontline,music:'battle',hint:'点轨道或左右拖动，接住顶部指定的符号。连对三次修复一格，守住 18 轮。',intro:'每轮只有一盏灯与顶部符号相同。沿虚线找落点，第 7 轮起，两条轨迹可能交叉。',steps:['看顶部符号', '点轨道接同形灯', '守住 18 轮']},
{id:'potato',url:'./rogue/',title:'土豆武装部',tag:'肉鸽生存',desc:'单指巡山，收齐三颗星薯回营',time:'约 1 分钟',color:'#d6a352'},
{id:'night',title:'月蚀幸存者',tag:'肉鸽生存',desc:'拾星连成三幅星座',time:'45 秒',color:'#615a9b',class:Night,music:'battle',hint:'点金星或拖动引路，45 秒内集齐 12 颗。月光新星能冻住夜影 3 秒，每幅星图可用一次。',intro:'走过四颗金星点亮一幅星图，避开追来的夜影。每点亮一幅星图，月光新星重新充能。',steps:['点金星引路', '冻住夜影', '点亮 3 幅星图']},
{id:'runner',title:'增幅冲冲队',tag:'轻松挑战',desc:'连对三扇门，赢得护圈',time:'约 1 分钟',color:'#72c9d7',class:Runner,music:'garden',hint:'点左右换道，上划跳红栏。连选三次人数更多的门，获得护圈。带 60 人到终点。',intro:'从 12 人出发，过门前选人数更多的一侧。连对三次获得护圈，可抵消一次碰撞。',steps:['轻点左边或右边选门', '上划跳过红栏', '带 60 人过桥']},
{id:'merge',title:'合成哨塔',tag:'策略塔防',desc:'合成灯塔，驱散冰湾雾潮',time:'约 1 分钟',color:'#9c6fbd',class:Merge,music:'battle',hint:'点空格建塔。依次点两座同级塔，合成时驱散目标列的雾。守住 8 波。',intro:'每座灯塔照亮一列。把两座同级塔合成在雾最浓的那一列，或者保留多座塔为同列加速。',steps:['点空位建塔', '点两座同级塔合成', '保护核心 8 波']},
{id:'bricks',title:'弹珠遗迹',tag:'轻松挑战',desc:'一发入魂，墙角都是好角度',time:'3–5 分钟',color:'#377c81',class:Bricks,music:'garden',hint:'拖动瞄准，松开发射。金色雷纹能震碎同排砖块，绿色加号增加弹珠。守住底线 16 回合。',intro:'瞄准金色雷纹，让一排砖块同时受击。利用墙面反弹收集绿色加号，每四回合选一次祝福。',steps:['沿虚线瞄准', '打碎金色雷纹', '守住底线 16 回合']},
{id:'conquest',title:'数字群岛',tag:'解谜益智',desc:'算好航线，让三座岛屿相连',time:'约 1 分钟',color:'#8cc4b5',class:Conquest,music:'garden',hint:'任选三座岛，让数字之和等于目标。点错可撤回，连过三片海域。',intro:'看清本片海域的目标，选出三座数字之和正好等于目标的岛。选第三座前可以撤回。',steps:['看目标数字', '选三座岛相加', '穿过三片海域']},
{id:'archery',title:'林间神射手',tag:'轻松挑战',desc:'跟着光圈敲响林间风铃',time:'约 30 秒',color:'#c9a66a',class:Archery,music:'garden',hint:'点亮起的风铃，敲完 12 拍。光圈合拢时敲准有加分，错三次就结束。',intro:'先敲中间的星铃，再按明亮光圈提示换铃。每四拍提速，判定圈重合时可额外得 80 分。',steps:['点中间的星铃开始', '看光圈换铃', '奏完三段共 12 拍']},
{id:'watersort',title:'流光调色局',tag:'解谜益智',desc:'选对瓶子，共鸣归色',time:'3–6 分钟',color:'#72dbc0',class:WaterSort,music:'garden',cover:'watersort',hint:'点瓶子再点同色瓶或空瓶。每关可共鸣一次，把多瓶相同的顶色收进选中的瓶子。',intro:'普通倒色把顶层连在一起的同色流光倒到目标瓶。选瓶后可用一次共鸣，将多瓶相同顶色汇到一起。',steps:['选一瓶流光', '倒入同色瓶或空瓶', '用共鸣节省步数']},
{id:'parking',title:'泊车解围',tag:'解谜益智',desc:'给红车让路，停进金色号码位',time:'2–5 分钟',color:'#f18496',class:Parking,music:'garden',cover:'parking',hint:'点车再点箭头，或沿车身拖动。送红车向右出场。第 4 关起，先把指定车停进金色号码位。',intro:'红车被困在六乘六的停车场。顺着车身方向腾挪，给它让出一条去往右侧的路。卡住时可撤销，或请求一步解法。',steps:['点选车辆', '沿车身移动', '停好指定车辆再出场']},
{id:'arrows',title:'箭头出逃',tag:'解谜益智',desc:'放行同向队伍，一步送走多枚箭头',time:'2–4 分钟',color:'#ad98e8',class:Arrows,music:'garden',cover:'arrows',hint:'点前方畅通的箭头，后方同向箭头会一起飞走。先清掉队伍中间的阻挡，能省步数。',intro:'每次放行一枚畅通的箭头，同一直线上后方相同方向的队伍会跟着出逃。选好次序能少走几步。',steps:['点金框箭头', '移开阻挡，连成同向队伍', '清空六座方向棋盘']}

];
const data = loadBook(localStorage);
const sound = new ArcadeSound(data, toast);
const overlay = $('#overlay');
const lobby = $('#lobby');
const player = $('#player');
const storage = window.HubStorage;
let current, definition, suggestion, lastTime = 0, frameId = 0, toastTimer;
let category = '全部游戏', mode = 'lobby', hudLast = '', controlLast = '';
let lastScroll = 0, pointerId = null;
const atlas = new Image();
setAtlas(atlas);
atlas.onload = () => draw();
atlas.src = 'assets/characters.webp';

function notice(message) {
  $('#notice').hidden = !message;
  $('#notice').textContent = message;
}
function save() {
  try {
    localStorage.setItem(BOOK_KEY, JSON.stringify(data));
    notice('');
    return true;
  } catch {
    notice('游玩记录未能保存，请在工作台菜单检查存档状态。');
    return false;
  }
}
function status() {
  const state = storage.status.state;
  $('.save-label').textContent = storage.guest ? (storage.status.message.includes('临时存储不可用') ? storage.status.message : '访客进度仅保留到关闭此标签页') :
    ({saved:'已保存', pending:'正在保存', saving:'正在保存', conflict:'请处理存档冲突', offline:'离线存档'})[state] || '请检查存档';
}
window.addEventListener('hub-storage-status', status);
status();

function progress() {
  return collectGarden(games, data.records, localStorage);
}

const gameById = id => games.find(g => g.id === id);
const panel = (title, content) => {
  overlay.innerHTML = `<div class="panel"><h2 id="panel-title">${title}</h2>${content}</div>`;
  if (!overlay.open) overlay.showModal();
  overlay.scrollTop = 0;
  overlay.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
};
const stampsLabel = s => s.stars !== undefined ? `${s.solved}/6 关 · ★ ${s.stars}` :
  s.wave ? `可继续第 ${s.wave} 波` : !s.plays ? '尚未游玩' :
  s.id === 'potato' ? (s.best ? `最深 ${s.best} 波` : `玩过 ${s.plays} 次`) : s.best ? `最佳 ${s.best} 分` : `玩过 ${s.plays} 次`;

function suggest(id, collection) {
  const game = gameById(id);
  const stamp = collection.stamps.find(s => s.id === id);
  suggestion = id;
  const resume = stamp.solved && stamp.next >= 0;
  $('#suggestion').textContent = game.desc;
  $('#quick').textContent = stamp.wave ? `继续远征 · 第 ${stamp.wave} 波`
    : resume ? `继续${game.title} · 第 ${stamp.next + 1} 关` : `开始玩 · ${game.title}`;
  const slot = [0,6,10,12,13,18,19,17,20,21,3,11,22][games.indexOf(game)];
  $('.mascot').style.backgroundPosition = `${slot%6*20}% ${Math.floor(slot/6)*100/3}%`;
}

function renderLobby() {
  const collection = progress();
  const {played, stars, stamps} = collection;
  $('#played-count').textContent = `已探索 ${played} / ${games.length}`;
  $('#star-count').textContent = `★ ${stars} / 54`;
  $('#blossoms').innerHTML = stamps.map(s => `<i class="${s.wins?'bloom':s.plays?'bud':''}"></i>`).join('');
  $('#stamps').innerHTML = stamps.map((stamp, index) =>
    `<button data-stamp="${stamp.id}"><span>${stamp.wins?'🌼':stamp.plays?'🌱':'○'} ${games[index].title}</span><small>${stampsLabel(stamp)}</small></button>`).join('');
  suggest(recommend(stamps, data.last), collection);
  renderCards();
}

function renderCards() {
  const {stamps} = progress();
  for (const b of $('#categories').children) b.setAttribute('aria-pressed', b.dataset.category === category);
  $('#games').innerHTML = games.map((game, i) => {
    if (category !== '全部游戏' && game.tag !== category) return '';
    const s = stamps[i];
    const cover = game.cover ? `<img src="assets/${game.cover}.webp" alt="" loading="lazy">`
      : `<span class="art" style="background-position:${(i%5)*25}% ${i<5?0:100}%"></span>`;
    return `<button class="game-card" data-game="${game.id}" aria-label="游玩 ${game.title}">
      <span class="card-art">${cover}${s.plays?`<small>${s.wins?'✦ ':''}${stampsLabel(s)}</small>`:''}</span>
      <span class="card-meta"><strong>${game.title}</strong><span>${game.tag} · ${game.time}</span></span>
    </button>`;
  }).join('');
}

const tags = ['全部游戏', ...new Set(games.map(g => g.tag))];
$('#categories').innerHTML = tags.map(t => `<button data-category="${t}">${t}</button>`).join('');
$('#categories').onclick = event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  category = button.dataset.category;
  renderCards();
};
$('#games').onclick = event => {
  const button = event.target.closest('[data-game]');
  if (button) openGame(button.dataset.game, true);
};
$('#collection').onclick = () => $('#album').showModal();
$('#stamps').onclick = event => {
  const button = event.target.closest('[data-stamp]');
  if (!button) return;
  $('#album').close();
  openGame(button.dataset.stamp, true);
};
$('#shuffle').onclick = () => {
  const i = games.indexOf(gameById(suggestion));
  suggest(games[(i+1) % games.length].id, progress());
};
$('#quick').onclick = () => openGame(suggestion, true);

let relay = null;
function introRelay(attempt = relayRecord(data.relay).attempts) {
  const record = relayRecord(data.relay);
  const route = routeAt(attempt);
  const personal = record.clears
    ? `通关 ${record.clears} 次 · 最快 ${record.fastest} 秒 · 最佳 ${record.best} 分。每关 30 秒，最多结转 10 秒。`
    : '单手点选或拖动。每关 30 秒，最多把 10 秒余时带入下一关。';
  mode = 'brief';
  panel('月灯接力', `<p>${personal}</p>
    <ol class="tutorial">${route.map(id=>`<li>${tasks[id].title}</li>`).join('')}</ol>
    <p>第一关 · ${tasks[route[0]].goal}</p>
    <div class="buttons"><button class="primary" data-run>出发</button>
      <button data-shuffle>换路线</button><button data-close>返回</button></div>`);
  overlay.onclick = event => {
    if(event.target.closest('[data-run]')) beginRelay(route);
    if(event.target.closest('[data-shuffle]')) introRelay(attempt+1);
    if(event.target.closest('[data-close]')) {mode='lobby';overlay.close()}
  };
}

function beginRelay(route) {
  relay = new Relay(route);
  data.relay = relayRecord(data.relay);
  data.relay.attempts++;
  save();
  lastScroll=window.scrollY;
  lobby.hidden=true;
  player.hidden=false;
  $('#relay-hud').hidden=false;
  enterStation();
}

function enterStation() {
  definition = gameById(relay.route[relay.index]);
  const title = relay.task.title;
  $('#game-title').textContent=title;
  $('#game-hint').textContent=relay.task.goal;
  $('#station').textContent=`第 ${relay.index+1} / 3 关`;
  $('#relay-time').max=relay.left;
  updateTimer();
  sizeBoard();
  newGame();
  window.scrollTo(0,0);
  enterPlay();
}

function updateTimer() {
  const whole=Math.ceil(relay.left);
  const label=whole+' 秒';
  if ($('#countdown').textContent === label) return;
  $('#countdown').textContent=label;
  $('#relay-time').value=whole;
  $('#relay-hud').classList.toggle('urgent',whole<=5);
}
function stationOver() {
  stop();
  mode='finish';
  const won=relay.state==='won';
  if (relay.state==='next') {
    sound.effect('upgrade');
    const bonus=Math.min(10, Math.floor(relay.left));
    const next=tasks[relay.route[relay.index+1]];
    panel(`下一关 · ${next.title}`, `<p>已得 ${relay.score} 分，下一关有 ${30+bonus} 秒。</p>
      <p>${next.goal}</p><div class="buttons"><button class="primary" data-next>继续接力</button>
      <button data-lobby>返回大厅</button></div>`);
    overlay.onclick=e=>{
      if(e.target.closest('[data-next]')) {relay.advance();enterStation()}
      else if(e.target.closest('[data-lobby]')) back();
    };
    return;
  }
  sound.effect(won?'win':'lose');
  data.relay=relay.settle(data.relay);
  save();
  const done=won ? 3 : relay.index;
  const title=won?'三关点亮！':relay.left===0?'时间到了':'本次接力结束';
  panel(title,`<p>完成 ${done} / 3 关 · 用时 ${relay.elapsed.toFixed(1)} 秒</p>
      <div class="result"><span>本局 <strong>${relay.score}</strong></span><span>最佳 <strong>${data.relay.best}</strong></span></div>
      <p>${won?`最快全程 ${data.relay.fastest} 秒`:relay.task.goal}</p>
      <div class="buttons"><button class="primary" data-retry>再跑一次</button>
      <button data-another>换路线</button><button data-lobby>返回大厅</button></div>`);
  overlay.onclick=e=>{
    if(e.target.closest('[data-retry]')) beginRelay(relay.route);
    else if(e.target.closest('[data-another]')) {back();introRelay()}
    else if(e.target.closest('[data-lobby]')) back();
  };
}
$('#relay-start').onclick = () => introRelay();

function hud(items) {
  const html = items.map(([label,value]) => `<div class="stat"><span>${label}</span><b>${value}</b></div>`).join('');
  if (html === hudLast) return;
  $('#hud').innerHTML = html;
  hudLast = html;
}
function controls(items) {
  const html = items.map(o => `<button class="control" aria-pressed="${Boolean(o.selected)}"
    data-action="${o.id}" ${o.disabled?'disabled':''}><span class="symbol" aria-hidden="true">${o.icon||''}</span>
    <span>${o.label}${o.sub?`<small>${o.sub}</small>`:''}</span></button>`).join('');
  if (html === controlLast) return;
  const selected = document.activeElement?.dataset.action;
  $('#controls').innerHTML = html;
  controlLast = html;
  if (selected) $('#controls').querySelector(`[data-action="${selected}"]`)?.focus({preventScroll:true});
}
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2200);
}

function releasePointer() {
  if (pointerId === null) return;
  const id = pointerId;
  pointerId = null;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  if (current?.pointer.down) current.onPointer('cancel', current.pointer.x, current.pointer.y);
}
function stop() {
  cancelAnimationFrame(frameId);
  if (current) current.keys = {};
  releasePointer();
  sound.pause();
}

function enterPlay() {
  mode = 'play';
  overlay.close();
  $('#pause').textContent = 'Ⅱ';
  canvas.focus({preventScroll:true});
  sound.unlock();
  sound.playMusic(definition.music || 'battle', definition.id);
  lastTime = performance.now();
  frameId = requestAnimationFrame(frame);
}

function choose(title, description, items, callback) {
  stop();
  mode = 'choose';
  panel(title,`<p>${description}</p>
    <div class="choices">${items.map((o,i) => `<button class="choice" data-choice="${i}" ${o.disabled?'disabled':''}>
      <b>${o.icon || '✦'} ${o.label}</b><small>${o.desc}</small></button>`).join('')}</div>`);
  overlay.onclick = event => {
    const b = event.target.closest('[data-choice]');
    if (!b || b.disabled) return;
    callback(+b.dataset.choice);
    if (!current.frozen && !current.done) enterPlay();
  };
}

function finish({win, score, text}) {
  if (relay) {
    relay.tick(0,current);
    stationOver();
    return;
  }
  mode = 'finish';
  stop();
  sound.effect(win ? 'win' : 'lose');
  const r = data.records[definition.id];
  const improved = score > r.best;
  r.best = Math.max(r.best, score);
  if (win) r.wins++;
  save();
  draw();
  const stamp = progress().stamps.find(s => s.id === definition.id);
  const title = win ? (stamp.wins ? '挑战成功，花开了！' : '本关完成') : '再来一局？';
  panel(title, `<p>${text}</p>
    <div class="result"><span>本局 <strong>${score}</strong></span><span>${improved?'新纪录':'最佳'} <strong>${r.best}</strong></span></div>
    <div class="buttons"><button class="primary" data-retry>再玩一次</button><button data-lobby>返回大厅</button></div>`);
  overlay.onclick = event => {
    if (event.target.closest('[data-retry]')) retry();
    else if (event.target.closest('[data-lobby]')) back();
  };
}
const ui = {hud, controls, toast, choose, finish, sound:(name,level) => {
  if (!['win','lose'].includes(name)) sound.effect(name,level);
}};

function retry() {
  start(!relay && current instanceof Puzzle ? current.stage : 0);
}

function newGame(startStage) {
  hudLast = '';
  controlLast = null;
  $('#toast').classList.remove('show');
  const Game = relay ? relay.task.play : definition.class;
  current = new Game({...ui,startStage,relay:Boolean(relay)});
  draw();
}

async function openGame(id, quick = false) {
  const game = gameById(id);
  if (!game || mode !== 'lobby') return;
  lastScroll = window.scrollY;
  if (game.url) {
    mode = 'leaving';
    try {
      await storage.flush();
      location.href = game.url + (quick ? '?play=1' : '');
    } catch {
      mode = 'lobby';
      notice('进度尚未保存，请先通过工作台菜单处理存档。');
    }
    return;
  }
  definition = game;
  mode = 'tutorial';
  lobby.hidden = true;
  player.hidden = false;
  sizeBoard();
  $('#game-title').textContent = game.title;
  $('#game-hint').textContent = game.hint;
  const stamp = progress().stamps.find(s => s.id === id);
  const stage = stamp.solved && stamp.next > 0 ? stamp.next : 0;
  history.replaceState(null, '', '#' + game.id);
  window.scrollTo(0,0);
  if (quick) return start(stage);
  newGame(stage);
  panel(game.title, `<p>${game.intro}</p>
    <ol class="tutorial">${game.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    <div class="buttons"><button class="primary" data-start>${stage?`继续第 ${stage+1} 关`:'开始游戏'}</button>
    ${stage?'<button data-first>从第一关玩</button>':''}<button data-lobby>返回大厅</button></div>`);
  overlay.onclick = event => {
    if (event.target.closest('[data-start]')) start(stage, true);
    else if (event.target.closest('[data-first]')) start();
    else if (event.target.closest('[data-lobby]')) back();
  };
}

function start(stage = 0, reuse = false) {
  if (relay) return beginRelay(relay.route);
  if (!reuse) newGame(stage);
  const id = definition.id;
  const record = scoreRecord(data.records[id]);
  record.plays++;
  data.records[id] = record;
  data.last = id;
  save();
  enterPlay();
}

function pause(reason = 'pause') {
  if (mode !== 'play') return;
  mode = 'paused';
  stop();
  const question = reason === 'restart' && relay ? '从第一关重新挑战？' : reason === 'restart' ? '重新开始这一局？' : reason === 'leave' ? '结束这局，返回大厅？' : '已暂停';
  panel(question, `<p>${reason === 'pause' ? (relay?.task.goal || definition.hint) : '本局将结束。已经取得的最佳分和关卡星级会保留。'}</p>
    <div class="buttons"><button class="primary" data-resume>继续游戏</button>
    ${reason !== 'leave' ? '<button data-retry>重新开始</button>' : ''}
    ${reason !== 'restart' ? '<button data-lobby>返回大厅</button>' : ''}</div>`);
  overlay.onclick = event => {
    if (event.target.closest('[data-resume]')) enterPlay();
    else if (event.target.closest('[data-retry]')) retry();
    else if (event.target.closest('[data-lobby]')) back();
  };
}

function back() {
  const id = definition.id;
  relay = null;
  $('#relay-hud').hidden = true;
  mode = 'lobby';
  stop();
  current = definition = null;
  overlay.close();
  player.hidden = true;
  lobby.hidden = false;
  history.replaceState(null, '', location.pathname + location.search);
  renderLobby();
  window.scrollTo(0,lastScroll);
  const card = lobby.querySelector(`[data-game="${id}"]`);
  if (card && card.getBoundingClientRect().top > 0 && card.getBoundingClientRect().bottom < innerHeight) card.focus({preventScroll:true});
  else $('#quick').focus({preventScroll:true});
}

$('#controls').onclick = e => {
  const button = e.target.closest('[data-action]');
  if (button && !button.disabled && mode === 'play') current.action(button.dataset.action);
};
$('#pause').onclick = () => pause();
$('#restart').onclick = () => pause('restart');
$('#back').onclick = () => pause('leave');
overlay.oncancel = event => {
  event.preventDefault();
  if (mode === 'brief') {mode='lobby';overlay.close()}
  else if (mode === 'paused') enterPlay();
  else if (mode === 'tutorial' || mode === 'finish') back();
};

function sizeBoard() {
  if (!definition) return;
  releasePointer();
  const compact = {arrows:514, parking:648, watersort:654, runner:706};
  canvas.width = (innerWidth <= 660 && innerWidth < innerHeight && compact[definition.id]) || W;
  draw();
}
window.addEventListener('resize', sizeBoard);
function point(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width/canvas.width,rect.height/H);
  return {
    x:(event.clientX-rect.left-(rect.width-W*scale)/2)/scale,
    y:(event.clientY-rect.top-(rect.height-H*scale)/2)/scale,
  };
}
canvas.onpointerdown = event => {
  if (mode !== 'play' || !event.isPrimary || event.button !== 0 || pointerId !== null) return;
  event.preventDefault();
  pointerId = event.pointerId;
  canvas.setPointerCapture(pointerId);
  canvas.focus({preventScroll:true});
  const {x,y} = point(event);
  current.onPointer('down', x, y);
};
canvas.onpointermove = event => {
  if (mode !== 'play' || !event.isPrimary || (pointerId !== null && pointerId !== event.pointerId)) return;
  const {x,y} = point(event);
  if (current.pointer.down) current.onPointer('move', x, y);
  else Object.assign(current.pointer,{x,y});
};
canvas.onpointerup = event => {
  if (mode !== 'play' || pointerId !== event.pointerId) return;
  pointerId = null;
  const {x,y} = point(event);
  if (current.pointer.down) current.onPointer('up', x, y);
};
canvas.onpointercancel = canvas.onlostpointercapture = event => {
  if (event.pointerId === pointerId) releasePointer();
};

window.addEventListener('keydown', event => {
  if (mode !== 'play' || $('#settings').open || event.altKey || event.metaKey || event.ctrlKey) return;
  const key = event.key;
  if (key === 'Escape') {
    event.preventDefault();
    pause();
    return;
  }
  if ((key === ' ' || key === 'Enter') && event.target.closest('button')) return;
  if (key.startsWith('Arrow') || key === ' ') event.preventDefault();
  current.keys[key.toLowerCase()] = current.keys[key] = true;
  if (event.repeat) return;
  if (definition.id === 'arrows') current.navigate(key);
  if (!relay && ['archery', 'frontline'].includes(definition.id) && /^[1-3]$/.test(key)) current.action(String(+key-1));
  if (definition.id === 'garden' && /^[1-5]$/.test(key)) current.action(String(+key-1));
  if (definition.id === 'watersort' && /^[1-7]$/.test(key)) {
    const bottle = current.positions()[+key-1];
    if (bottle) current.tap(bottle.x, bottle.y);
  }
  if (definition.id === 'parking') {
    const car = /^[1-9]$/.test(key) && current.cars[+key-1];
    if (car) current.tap(270 + (car.x+.5)*70, 112 + (car.y+.5)*70);
    const selected = current.cars[current.selected];
    if (selected && (selected.h ? ['ArrowLeft','ArrowRight'] : ['ArrowUp','ArrowDown']).includes(key)) {
      current.action(['ArrowLeft','ArrowUp'].includes(key) ? 'negative' : 'positive');
    }
  }
});
window.addEventListener('keyup', e => {
  if (current) current.keys[e.key.toLowerCase()] = current.keys[e.key] = false;
});
function onHide() {
  if (mode === 'play') pause();
  else sound.pause();
}
window.addEventListener('blur', onHide);
document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); });

function draw() {
  if (!current || document.hidden) return;
  ctx.save();
  ctx.clearRect(0,0,canvas.width,H);
  ctx.translate((canvas.width - W) / 2, 0);
  if (current.shake > 0 && !reducedMotion()) ctx.translate(Math.sin(current.time*83)*current.shake/2,Math.cos(current.time*107)*current.shake/2);
  current.draw(ctx);
  ctx.restore();
}
function frame(now) {
  if (mode !== 'play' || document.hidden) return;
  const elapsed = Math.max(0, (now-lastTime)/1000);
  lastTime = now;
  current.update(Math.min(.04, elapsed));
  draw();
  if (relay && mode==='play') {
    relay.tick(elapsed,current);
    updateTimer();
    if (relay.state!=='play') stationOver();
  }
  if (mode === 'play') frameId = requestAnimationFrame(frame);
}

function openSettings() {
  if (mode === 'play') {
    mode = 'settings';
    stop();
  }
  $('#settings').showModal();
}
$('#settings').onclose = () => {
  sound.pause();
  if (mode !== 'settings') return;
  if (document.hidden || !document.hasFocus()) {
    mode = 'play';
    pause();
  } else enterPlay();
};
$('#sound-open').onclick = openSettings;
$('#game-sound').onclick = openSettings;
$('#score').value = data.score === 'classic' ? 'classic' : 'bells';
$('#score').onchange = event => {
  data.score = event.target.value;
  sound.unlock();
  sound.effect('upgrade');
  save();
};
let previousVolumes;
const mute = $('#mute');
function showVolumes() {
  mute.textContent = data.music || data.sfx ? '全部静音' : '恢复声音';
  for (const kind of ['music','sfx']) {
    $('#'+kind+'-volume').value = data[kind];
    $('#'+kind+'-value').textContent = data[kind]+'%';
  }
}
showVolumes();
mute.onclick = () => {
  if (data.music || data.sfx) {
    previousVolumes = [data.music, data.sfx];
    data.music = data.sfx = 0;
    sound.pause();
  } else {
    [data.music, data.sfx] = previousVolumes || [40,65];
    sound.unlock();
    sound.effect('place');
  }
  showVolumes();
  save();
};
for (const kind of ['music','sfx']) {
  const input = $('#'+kind+'-volume');
  input.oninput = () => {
    data[kind] = +input.value;
    showVolumes();
    save();
    if (kind === 'sfx') {
      sound.unlock();
      sound.effect('place');
    }
  };
}
$('#credits-body').innerHTML=`<div class="credits-line">可倒目标图标：<a href="https://kenney.nl/assets/ui-pack">UI Pack · Kenney</a>，CC0。</div><div class="credits-line">游戏程序、关卡与界面为原创实现。封面与角色图由 OpenAI 图像生成工具创作。玩法灵感来自塔防、生存、跑酷等常见类型，无商业游戏角色或商标素材。</div><div class="credits-line">原创程序音乐「萤火铃音」及合成提示音。经典原声来自 <a href="https://opengameart.org/content/medieval-fair-loop" target="_blank" rel="noopener">Medieval Fair Loop · Woli34</a><br><a href="https://opengameart.org/content/battle-theme-a" target="_blank" rel="noopener">Battle Theme A · cynicmusic</a><br>授权：CC0（公共领域贡献）</div><div class="credits-line">音效：<a href="https://kenney.nl/assets/impact-sounds" target="_blank" rel="noopener">Impact Sounds · Kenney</a><br>授权：CC0 · 无需注册或下载第三方程序</div><div class="credits-line">登录后分数、探索记录与音量由平台保存。访客使用临时存档。</div>`;$('#credits-open').onclick=()=>$('#credits').showModal();

renderLobby();
lobby.hidden = false;
const initial = location.hash.slice(1);
if (initial) openGame(initial);
const mc=document.modelContext;if(mc?.registerTool){try{mc.registerTool({name:'list_arcade_games',description:'List the available original mini-games and device-local score records.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>({games:games.map(({id,title,tag})=>({id,title,tag,record:data.records[id]||null}))})});mc.registerTool({name:'open_arcade_game',description:'Open a mini-game tutorial. This does not start gameplay or change score records.',inputSchema:{type:'object',properties:{gameId:{type:'string',enum:games.map(g=>g.id)}},required:['gameId'],additionalProperties:false},execute:input=>{if(mode!=='lobby'||document.querySelector('dialog[open]'))throw Error('请先返回游乐场大厅');const entry=gameById(input?.gameId);if(!entry)throw Error('Unknown gameId');openGame(entry.id);return{gameId:entry.id,status:entry.url?'camp':'tutorial'}}})}catch(e){console.warn('WebMCP unavailable',e)}}
