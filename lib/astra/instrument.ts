export const films = [
  {name: '珐琅', art: '1969.285', title: '明代缠枝花卉珐琅瓶', image: '1969.285.jpg'},
  {name: '云纹', art: '1976.1087', title: '清代龙云纹丝织品', image: '1976.1087-print.jpg'},
  {name: '百鸟', art: '1960.276', title: '清代百鸟刺绣', image: '1960.276.jpg'},
] as const;

export type Lens = {
  film: number;
  x: number;
  y: number;
  tempo: number;
  notes: number[];
};

export const presets: Lens[] = [
  {film: 0, x: 57, y: 43, tempo: 92, notes: [0, 2, 3, 5, 4, 2, 1, 3]},
  {film: 1, x: 86, y: 72, tempo: 126, notes: [2, 4, 5, 7, 5, 4, 2, 5]},
  {film: 2, x: 76, y: 24, tempo: 68, notes: [0, 3, 2, 0, 1, 2, 1, 0]},
];

export function encodeLens(lens: Lens) {
  return [1, lens.film, lens.x, lens.y, lens.tempo, lens.notes.join('')].join('.');
}

export function readLens(value: string): Lens | null {
  const fields = /^1\.([012])\.(\d{1,3})\.(\d{1,3})\.(\d{2,3})\.([0-7]{8})$/.exec(value);
  if (!fields) return null;
  const [, film, x, y, tempo, notes] = fields;
  const lens = {film: +film, x: +x, y: +y, tempo: +tempo, notes: Array.from(notes, Number)};
  if (lens.x > 100 || lens.y > 100 || lens.tempo < 60 || lens.tempo > 144) return null;
  return encodeLens(lens) === value ? lens : null;
}

export function indigoWhite(mask: number, x: number, y: number) {
  const bit = Math.min(x, 7 - x) + Math.min(y, 7 - y) * 4;
  return (mask & (1 << bit)) !== 0;
}

export function printLens(mask: number): Lens {
  const notes = Array.from({length: 8}, (_, x) => {
    let white = 0;
    for (let y = 0; y < 8; y++) if (indigoWhite(mask, x, y)) white++;
    return Math.round(white * 7 / 8);
  });
  return {...presets[0], notes};
}

export function shareLink(origin: string, lens: Lens, indigo: number | null = null) {
  const url = new URL('/', origin);
  url.search = new URLSearchParams({space: 'play', demo: 'astra', lens: encodeLens(lens)}).toString();
  if (indigo !== null) url.searchParams.set('indigo', String(indigo));
  return url.href;
}

export type Mode = 'play' | 'persistent' | 'skydive';
export type Source = 'film' | 'indigo' | 'photo';
export type Target = 'film' | 'tempo' | 'note';
type Mood = 'slow' | 'fast';
type Runner =
  | {kind: 'loop'; next: number}
  | {kind: 'arrange'; next: number; mood: Mood}
  | {kind: 'cue'; target: Target; tempoStep: number; stepsLeft: number}
  | {kind: 'idle'};

type Strike = {beat: number; pitch: number; film: number};
export type Instrument = {
  mode: Mode;
  source: Source;
  indigo: number | null;
  lens: Lens;
  run: Runner;
  strike: Strike | null;
  message: string;
};

export type Action =
  | {type: 'mode'; mode: Mode}
  | {type: 'source'; source: Source; lens: Lens; message: string}
  | {type: 'point'; x: number; y: number; press?: boolean}
  | {type: 'film'; film: number}
  | {type: 'tempo'; tempo: number}
  | {type: 'note'; beat: number}
  | {type: 'preset'; index: number}
  | {type: 'arrange'; mood: Mood}
  | {type: 'cue'; target: Target}
  | {type: 'tick' | 'loop' | 'stop' | 'reset'};

export function initialInstrument(value: string | null, stamp: string | null = null): Instrument {
  const indigo = stamp && /^[1-9]\d{0,4}$/.test(stamp) && Number(stamp) <= 65534 ? Number(stamp) : null;
  const initial = indigo ? printLens(indigo) : presets[0];
  const lens = value === null ? initial : readLens(value);
  return {
    mode: 'play', lens: lens ?? initial, run: {kind: 'idle'}, strike: null, indigo,
    source: indigo ? 'indigo' : 'film',
    message: !lens ? '分享参数有误，已载入初始旋律。'
      : indigo ? '西李庄的蓝印花，已经谱成八拍。' : stamp !== null ? '蓝印图案无效，已换用馆藏镜片。' : '',
  };
}

export const cueLabels = (lens: Lens) => ({
  film: '换成' + films[(lens.film + 1) % films.length].name,
  tempo: lens.tempo < 110 ? '再快一点' : '再慢一点',
  note: '改第三拍',
});

function strike(lens: Lens, beat: number): Strike {
  return {beat, pitch: lens.notes[beat], film: lens.film};
}

function changeNote(lens: Lens, beat: number, pitch: number): Lens {
  const notes = lens.notes.slice();
  notes[beat] = pitch;
  return {...lens, notes};
}

function changeKey(lens: Lens, beat: number, direction: number) {
  const pitch = (lens.notes[beat] + direction) % 8;
  const x = Math.round(beat * 100 / 7), y = Math.round(100 - pitch * 100 / 7);
  return changeNote({...lens, x, y}, beat, pitch);
}

export function stepDelay(run: Runner, tempo: number) {
  if (run.kind !== 'cue') return 60000 / tempo;
  return run.target === 'tempo' && run.stepsLeft < 4 ? 250 : 1400;
}

// A new target keeps the written bars. Once the playhead reaches the end,
// revisit exactly the notes which still differ from the updated request.
function compose(state: Instrument, mood: Mood, next: number): Instrument {
  const goal = presets[mood === 'slow' ? 2 : 1];
  const beat = next < 8 ? next : state.lens.notes.findIndex((note, i) => note !== goal.notes[i]);
  if (beat < 0) {
    return {...state, run: {kind: 'idle'}, strike: null, message: '八拍已核对，点回放听听或分享旋律。'};
  }
  const lens = changeNote({...goal, notes: state.lens.notes}, beat, goal.notes[beat]);
  return {
    ...state, lens, run: {kind: 'arrange', next: Math.min(8, next + 1), mood}, strike: strike(lens, beat),
    message: (mood === 'slow' ? '慢曲' : '快曲') + (next < 8 ? ' · 正在写第 ' : ' · 按新要求修订第 ') + (beat + 1) + ' 拍',
  };
}

export function perform(state: Instrument, action: Action): Instrument {
  const {lens, run} = state;
  const idle: Runner = {kind: 'idle'};
  const manual: Runner = run.kind === 'loop' ? run : idle;
  switch (action.type) {
    case 'source':
      return {...state, mode: 'play', source: action.source, lens: action.lens, strike: null, run: idle, message: action.message};
    case 'mode':
      return {...state, mode: action.mode, run: idle, strike: null, message: ''};
    case 'preset': {
      const next = presets[action.index];
      return {...state, mode: 'play', source: 'film', run: {kind: 'loop', next: 1}, lens: next, strike: strike(next, 0), message: ''};
    }
    case 'reset':
      return {...initialInstrument(null, state.indigo?.toString() ?? null), mode: state.mode};
    case 'stop':
      return run.kind === 'idle' ? state
        : {...state, run: idle, strike: null, message: run.kind === 'cue' ? '口令已取消' : '已停止，保留当前旋律'};
    case 'point': {
      const x = Math.round(Math.max(0, Math.min(100, action.x)));
      const y = Math.round(Math.max(0, Math.min(100, action.y)));
      const beat = Math.round(x * 7 / 100), pitch = Math.round((100 - y) * 7 / 100);
      const next = changeNote({...lens, x, y}, beat, pitch);
      const same = !action.press && state.strike?.beat === beat && state.strike.pitch === pitch;
      return {...state, lens: next, run: manual, strike: same ? state.strike : strike(next, beat), message: ''};
    }
    case 'note': {
      const beat = action.beat;
      const next = changeKey(lens, beat, 1);
      return {...state, lens: next, run: manual, strike: strike(next, beat), message: ''};
    }
    case 'tempo':
      return {...state, lens: {...lens, tempo: action.tempo}, run: manual, message: ''};
    case 'film': {
      const next = {...lens, film: action.film};
      return {...state, source: 'film', lens: next, run: manual, strike: strike(next, state.strike?.beat ?? 0), message: ''};
    }
    case 'arrange':
      return compose(state, action.mood, run.kind === 'arrange' ? run.next : 0);
    case 'cue':
      return {
        ...state, strike: null, message: '找到控件了，点另一句可以改口。',
        run: {kind: 'cue', target: action.target, stepsLeft: action.target === 'tempo' ? 4 : 1, tempoStep: lens.tempo < 110 ? 6 : -6},
      };
    case 'loop':
      return {...state, run: {kind: 'loop', next: 1}, strike: strike(lens, 0), message: ''};
    case 'tick':
      if (run.kind === 'idle') return state;
      if (run.kind === 'arrange') return compose(state, run.mood, run.next);
      if (run.kind === 'cue') {
        const next = run.target === 'film' ? {...lens, film: (lens.film + 1) % films.length}
          : run.target === 'tempo' ? {...lens, tempo: lens.tempo + run.tempoStep}
          : changeKey(lens, 2, 2);
        if (run.stepsLeft > 1) return {
          ...state, lens: next, run: {...run, stepsLeft: run.stepsLeft - 1},
          message: '正在调节速度，随时可以接手。',
        };
        const message = {
          film: '已换成' + films[next.film].name,
          tempo: '已调到每分钟 ' + next.tempo + ' 拍',
          note: '第三拍已换音',
        }[run.target];
        return {...state, source: run.target === 'film' ? 'film' : state.source,
          lens: next, run: idle, strike: strike(next, run.target === 'note' ? 2 : 0), message};
      }
      return {...state, run: {kind: 'loop', next: (run.next + 1) % 8}, strike: strike(lens, run.next)};
  }
}
