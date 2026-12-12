import { SAVE_KEY } from './rogue/data.mjs';

export const BOOK_KEY = 'pocket-arcade-v1';
export const puzzleKeys = {
  watersort: 'pocket-puzzle-WaterSort',
  parking: 'pocket-puzzle-Parking',
  arrows: 'pocket-puzzle-Arrows',
};

function read(storage, key) {
  const raw = storage.getItem(key);
  if (!raw) return {};
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('游乐场存档格式有误');
  return value;
}

const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const volume = (value, initial) => Number.isFinite(value) ? Math.max(0, Math.min(value, 100)) : initial;

export function loadBook(storage) {
  const data = read(storage, BOOK_KEY);
  if (!data.records || typeof data.records !== 'object' || Array.isArray(data.records)) data.records = {};
  data.music = volume(data.music, 40);
  data.sfx = volume(data.sfx, 65);
  return data;
}

export function scoreRecord(record) {
  const best = count(typeof record === 'number' ? record : record?.best);
  const wins = count(record?.wins);
  return { best, wins, plays: Math.max(count(record?.plays), wins, best ? 1 : 0) };
}

export function collectGarden(games, records, storage) {
  const expedition = read(storage, SAVE_KEY);
  const stamps = games.map(({id}) => {
    if (id === 'potato') {
      const {runs, wins, best} = expedition.stats || {};
      const wave = count(expedition.run?.wave);
      const patrol = scoreRecord(records[id]);
      return {id, plays: count(runs) + (wave ? 1 : 0) + patrol.plays, wins: count(wins) + patrol.wins, best: count(best), wave};
    }
    const stamp = {id, ...scoreRecord(records[id])};
    if (puzzleKeys[id]) {
      const levels = read(storage, puzzleKeys[id]);
      const stars = Array.from({length: 6}, (_, i) => Math.min(3, count(levels[i]?.stars)));
      stamp.stars = stars.reduce((sum, n) => sum + n, 0);
      stamp.solved = stars.filter(Boolean).length;
      stamp.next = stars.indexOf(0);
      if (stamp.solved) stamp.plays ||= 1;
      stamp.wins = stamp.solved === 6 ? 1 : 0;
    }
    return stamp;
  });
  return {
    stamps,
    played: stamps.filter(s => s.plays).length,
    won: stamps.filter(s => s.wins).length,
    stars: stamps.reduce((total, s) => total + (s.stars || 0), 0),
  };
}

// Pick one game for a single-tap start. Resume ongoing puzzles before a new challenge.
export function recommend(stamps, last) {
  const previous = stamps.find(s => s.id === last);
  if (previous?.wave || (previous?.solved && previous.next >= 0)) return previous.id;
  return stamps.find(s => s.wave)?.id || stamps.find(s => !s.plays)?.id
    || stamps.find(s => !s.wins)?.id || previous?.id || stamps[0].id;
}
