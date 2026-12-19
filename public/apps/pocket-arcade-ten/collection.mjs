import { SAVE_KEY } from './rogue/data.mjs';

export const BOOK_KEY = 'pocket-arcade-v1';
export const puzzleKeys = {
  watersort: 'pocket-puzzle-WaterSort',
  parking: 'pocket-puzzle-Parking',
  arrows: 'pocket-puzzle-Arrows',
};

function read(storage, key) {
  const raw = storage.getItem(key);
  if (raw==null) return {};
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('游乐场存档格式有误');
  return value;
}

const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const volume = (value, initial) => Number.isFinite(value) ? Math.max(0, Math.min(value, 100)) : initial;

export function loadBook(storage) {
  const data = read(storage, BOOK_KEY);
  for (const key of ['records','trilogy']) {
    if (key in data && (!data[key] || typeof data[key]!=='object' || Array.isArray(data[key]))) {
      throw Error('游玩记录结构有误，请先检查存档');
    }
  }
  if (data.trilogy) {
    const {attempts,best,clears,fastest}=data.trilogy;
    if (![attempts,best,clears].every(n=>Number.isSafeInteger(n)&&n>=0)
        || (fastest!==null && !(Number.isFinite(fastest)&&fastest>0))) {
      throw Error('三章记录格式有误，请先检查存档');
    }
  }
  data.records ??= {};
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
  const stamps = games.map(({id}) => {
    const stamp = {id, ...scoreRecord(records[id])};
    const key = id === 'potato' ? SAVE_KEY : puzzleKeys[id];
    if (!key) return stamp;
    let archive;
    try {
      archive = read(storage, key);
    } catch {
      return {...stamp, unreadable:true};
    }
    if (id === 'potato') {
      const {runs, wins, best} = archive.stats || {};
      const wave = count(archive.run?.wave);
      return {id, plays: count(runs) + (wave ? 1 : 0) + stamp.plays, wins: count(wins) + stamp.wins, best: count(best), wave};
    }
    const stars = Array.from({length: 6}, (_, i) => Math.min(3, count(archive[i]?.stars)));
    stamp.stars = stars.reduce((sum, n) => sum + n, 0);
    stamp.solved = stars.filter(Boolean).length;
    stamp.next = stars.indexOf(0);
    if (stamp.solved) stamp.plays ||= 1;
    stamp.wins = stamp.solved === 6 ? 1 : 0;
    return stamp;
  });
  return {
    stamps,
    played: stamps.filter(s => s.plays).length,
    won: stamps.filter(s => s.wins).length,
    stars: stamps.reduce((total, s) => total + (s.stars || 0), 0),
  };
}

const historyTitles = {
  garden:'向阳花园',carrot:'冰原萝卜堡',frontline:'最后一道线',potato:'土豆武装部',
  night:'月蚀幸存者',runner:'增幅冲冲队',merge:'合成哨塔',bricks:'弹珠遗迹',
  conquest:'数字群岛',archery:'林间神射手',watersort:'流光调色局',parking:'泊车解围',arrows:'箭头出逃',
};

export function previousGames(records,storage) {
  const games=Object.keys(historyTitles).map(id=>({id}));
  return collectGarden(games,records,storage).stamps
    .filter(s=>s.plays||s.unreadable)
    .map(s=>({...s,title:historyTitles[s.id]}));
}
