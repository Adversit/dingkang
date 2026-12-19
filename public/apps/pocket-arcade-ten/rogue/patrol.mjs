import { BOOK_KEY, loadBook, scoreRecord } from '../collection.mjs';
import { ArcadeSound } from '../sound.mjs';

const trails = [
  {stars:[21,12,3], rocks:[5,13,19,23], bugs:[[15,16],[6,11],[9,8]]},
  {stars:[17,10,2], rocks:[0,8,14,23], bugs:[[15,16],[6,1],[18,13]]},
  {stars:[16,13,7], rocks:[5,9,11,24], bugs:[[15,10],[17,18],[2,1]]},
];
const row = n => Math.floor(n/5);
export class Patrol {
  constructor(level=0) {
    this.level = level % trails.length;
    const map = trails[this.level];
    this.stars = new Set(map.stars);
    this.rocks = map.rocks;
    this.bugs = map.bugs;
    this.position = 20;
    this.steps = 12;
    this.result = '';
  }
  danger(n, ahead=1) {
    const phase = Math.floor((12 - this.steps + ahead) / 2) % 2;
    return this.bugs.some(pair => pair[phase] === n);
  }
  canMove(n) {
    return !this.result && Number.isInteger(n) && n >= 0 && n < 25 && !this.rocks.includes(n) &&
      Math.abs(row(n) - row(this.position)) + Math.abs(n%5 - this.position%5) === 1;
  }
  move(n) {
    if (!this.canMove(n)) return;
    this.position = n;
    this.steps--;
    if (this.danger(n,0)) return this.result = 'caught';
    const picked = this.stars.delete(n);
    if (n === 4 && !this.stars.size) return this.result = 'win';
    if (!this.steps) return this.result = 'tired';
    return picked ? 'collect' : 'place';
  }
}

const art = {
  scout:'<path fill="#efa13e" d="M37 26Q58 16 60 24L39 35Z"/><path fill="#f6ce89" d="M17 51C2 43 17 7 34 11S64 57 28 54Z"/><path fill="#275661" d="M11 29Q19 1 40 11L51 26Z"/><path fill="#8ad2bc" d="M6 31L10 23L54 20L56 28Z"/><path fill="#ff7141" d="M14 44Q33 54 49 42L46 52Q32 61 15 53Z"/><circle cx="26" cy="36" r="2.6"/><circle cx="42" cy="35" r="2.6"/>',
  star:'<path fill="#fff498" d="M32 5L41 22L60 26L46 40L48 58L32 49L14 57L18 38L4 24L24 21Z"/><path fill="#f3a737" d="M32 16L37 28L49 30L39 37L41 46L32 42L23 46L25 36L16 29L28 28Z"/>',
  camp:'<path fill="#e75649" d="M32 24V4L53 10L32 16Z"/><path fill="#ffbe64" d="M7 54L31 16L57 54Z"/><path fill="#763f27" d="M23 54L31 34L41 54Z"/>',
  bug:'<path fill="none" stroke="#461c25" stroke-width="5" stroke-linecap="round" d="M7 39L54 25M10 23L56 39M12 52L32 40L51 52"/><circle cx="32" cy="20" r="14"/><ellipse cx="32" cy="37" rx="19" ry="20" fill="#fb6146"/><path stroke="#44212a" stroke-width="3" d="M32 17V57"/><circle cx="23" cy="31" r="4"/><circle cx="41" cy="41" r="4"/>',
  stone:'<path fill="#587376" d="M5 47L17 19L41 13L59 41L46 52L20 54Z"/><path fill="#aec5b6" d="M5 47L17 19L41 13L30 34Z"/><path fill="#759197" d="M30 34L41 13L59 41Z"/>',
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 64 64" fill="#332933">${art[key]}</svg>`;
const labels = {star:'星薯', bug:'下一步有甲虫', camp:'营地', scout:'土豆旅人', stone:'山石'};
const endings = {caught:'撞到甲虫了', tired:'脚力用尽', win:'星薯全员到营！'};

export function mountPatrol(root) {
  root.innerHTML = `<main class="patrol">
    <header><a href="../index.html">‹ 大厅</a><h1>星薯巡山</h1><button id="mute"></button><button id="pause">暂停</button></header>
    <section><div id="trail-status" aria-live="polite"></div><div id="trail-board"></div>
    <p id="trail-hint">点相邻格，收齐 3 颗星薯回到旗帜。红格是甲虫下一步的落点。</p>
    <div class="trail-actions"><button id="retry">重走本关</button><a href="./index.html">远征营地</a></div></section>
    <dialog aria-labelledby="trail-end"><h2 id="trail-end"></h2><p></p><button class="primary" id="again"></button>
    <button id="repeat">重走本关</button><a href="../index.html">返回大厅</a></dialog></main>`;
  const $ = selector => root.querySelector(selector);
  const board = $('#trail-board'), dialog = $('dialog'), mute = $('#mute');
  let saved;
  try { saved = JSON.parse(localStorage.getItem('ash-audio')); }
  catch { $('#trail-hint').append(' 音量设置无法读取，本局用默认音量。'); }
  const volume = (n, initial) => Number.isFinite(n) ? Math.min(100, Math.max(0,n)) : initial;
  const book = {music:volume(saved?.music,35), sfx:volume(saved?.sfx,55)};
  let muted = !book.music && !book.sfx;
  const sound = new ArcadeSound(book, message => { $('#trail-hint').textContent = message; });
  const album = loadBook(localStorage);
  const record = scoreRecord(album.records.potato);
  function stamp(first, won) {
    if (!first && !won) return;
    if (first) record.plays++;
    if (won) record.wins++;
    album.last = 'potato';
    album.records.potato = record;
    try { localStorage.setItem(BOOK_KEY, JSON.stringify(album)); }
    catch { $('#trail-hint').textContent = '图鉴未能保存。请在工作台菜单检查存档。'; }
  }
  let game = new Patrol(), playing = false;
  function play() {
    if (playing || muted || document.hidden || dialog.open) return;
    sound.unlock();
    sound.playMusic('battle','potato');
    playing = true;
  }
  function stop() { sound.pause(); playing = false; }
  function soundLabel() { mute.textContent = muted ? '开声音' : '静音'; }
  mute.onclick = () => {
    muted = !muted;
    if (muted) stop();
    else {
      if (!book.music && !book.sfx) Object.assign(book,{music:35,sfx:55});
      play();
    }
    soundLabel();
  };
  function render() {
    $('#trail-status').textContent = `山路 ${game.level+1} / 3　星薯 ${3-game.stars.size} / 3　剩 ${game.steps} 步`;
    board.innerHTML = Array.from({length:25},(_,i) => {
      const risk = game.danger(i);
      const item = i === game.position ? 'scout' : game.stars.has(i) ? 'star'
        : i === 4 ? 'camp' : game.rocks.includes(i) ? 'stone' : risk ? 'bug' : '';
      const available = game.canMove(i);
      return `<button data-cell="${i}" class="${risk?'risk':''} ${available?'reachable':''}"
        aria-label="第${row(i)+1}行第${i%5+1}列 ${labels[item] || '草地'}" ${available?'':'disabled'}>${item ? icon(item) : ''}</button>`;
    }).join('');
  }
  function showResult() {
    stop();
    const won = game.result === 'win';
    $('#trail-end').textContent = endings[game.result] || '已暂停';
    $('dialog p').textContent = won ? `收齐三颗星薯，花了 ${12-game.steps} 步。` :
      game.result ? '留意红格，每走两步甲虫会换位置。' : '收齐三颗星薯后，到右上角的营地集合。';
    $('#again').textContent = won ? (game.level===2 ? '从头再玩' : '走下一关') : game.result ? '再玩一次' : '继续游戏';
    $('#repeat').hidden = !won;
    dialog.showModal();
  }
  function move(i) {
    if (document.hidden || dialog.open) return;
    const event = game.move(i);
    if (!event) return;
    stamp(game.steps===11, event==='win');
    play();
    render();
    if (game.result) showResult();
    if (!muted) sound.effect(game.result && event!=='win' ? 'lose' : event);
  }
  function retry(level) {
    dialog.close();
    game = new Patrol(level);
    render();
    play();
  }
  function pause() {
    if (!dialog.open) showResult();
    else stop();
  }
  $('#again').onclick = () => {
    if (game.result) retry(game.level + Number(game.result==='win'));
    else { dialog.close(); play(); }
  };
  $('#pause').onclick = pause;
  $('#repeat').onclick = $('#retry').onclick = () => retry(game.level);
  board.onclick = e => {
    const cell = e.target.closest('[data-cell]');
    if (cell) move(+cell.dataset.cell);
  };
  dialog.oncancel = e => { e.preventDefault(); if (!game.result) $('#again').click(); };
  window.addEventListener('keydown', e => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    const delta = {ArrowLeft:-1,ArrowUp:-5,ArrowRight:1,ArrowDown:5}[e.key];
    if (delta || e.key==='Escape') {
      e.preventDefault();
      if (!e.repeat) delta ? move(game.position+delta) : pause();
    }
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', stop);
  root.addEventListener('click', async e => {
    const exit = e.target.closest('a');
    if (!exit) return;
    e.preventDefault();
    stop();
    try {
      await window.HubStorage.flush();
      location.assign(exit.href);
    } catch {
      pause();
      $('dialog p').textContent = '同步未完成，请先在工作台检查存档，再重试。';
    }
  });
  soundLabel();
  render();
}
